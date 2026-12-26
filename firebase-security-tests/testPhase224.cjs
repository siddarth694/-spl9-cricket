
const {
    initializeTestEnvironment,
    assertSucceeds,
    assertFails
} = require('@firebase/rules-unit-testing');

const {
    doc,
    setDoc,
    getDoc,
    writeBatch,
    serverTimestamp
} = require('firebase/firestore');

const fs = require('node:fs');

const rules = fs.readFileSync(
    __dirname + '/firestore.rules',
    'utf8'
);

function extractUid(role) {
    const pattern = new RegExp(
        `function\\s+is${role}\\s*\\(\\s*\\)\\s*\\{([^}]*)\\}`
    );

    const body = rules.match(pattern)?.[1];

    const uid = body?.match(
        /request\.auth\.uid\s*==\s*"([^"]+)"/
    )?.[1];

    if (!uid) {
        throw new Error(`Unable to extract ${role} UID`);
    }

    return uid;
}

const ADMIN = extractUid('Admin');
const MANAGER = extractUid('Manager');

const session = uid => 'test-session-' + uid;

(async () => {

    const env = await initializeTestEnvironment({
        projectId: 'demo-spl-manager-start',
        firestore: {
            host: '127.0.0.1',
            port: 8080,
            rules
        }
    });

    const id = 'phase224-match';

    const m = db => doc(db, 'matches', id);
    const s = db => doc(db, 'scorecards', id);
    const lock = db => doc(db, 'scoringLocks', id);

    const base = {
        id,
        tournamentId: 'season9',
        season: 9,
        schemaVersion: 1,
        teamAId: 1,
        teamBId: 2,
        matchNumber: 1,
        scheduledAt: '2027-01-01T09:00:00Z',
        venue: 'Demo',
        stage: 'league',
        history: [],
        status: 'live',
        rulesSnapshot: {},
        playingXI: {},
        toss: {},
        result: null,
        version: 1,
        scoringVersion: 0,
        scoringStatus: 'scoring',
        createdAt: new Date(),
        updatedAt: new Date(),
        updatedBy: ADMIN
    };

    const actor = uid =>
        env.authenticatedContext(uid, {
            splSessionId: session(uid)
        }).firestore();

    const admin = actor(ADMIN);
    const manager = actor(MANAGER);

    const guest =
        env.unauthenticatedContext().firestore();

    const projection = v => ({
        version: v,
        json: JSON.stringify({
            regularSession: {
                state: {
                    matchId: id,
                    innings: []
                },
                events: []
            }
        })
    });

    function batch(
        db,
        uid,
        v,
        compact,
        withScore = true
    ) {

        const b = writeBatch(db);

        b.set(lock(db), {
            uid,
            sessionId: session(uid)
        });

        b.update(m(db), {
            version: v + 1,
            scoringVersion: v,
            scoringStatus: 'scoring',
            status: 'live',
            result: null,
            updatedAt: serverTimestamp(),
            updatedBy: uid,

            ...(compact === undefined
                ? {}
                : { compactLive: compact })
        });

        if (withScore) {
            b.set(s(db), {
                schemaVersion: 1,
                matchId: id,
                version: v,
                sessionJson: '{}',
                status: 'live',
                result: null,
                updatedAt: serverTimestamp(),
                updatedBy: uid
            });
        }

        return b.commit();
    }

    let count = 0;
    let failures = 0;

    async function check(label, fn, allowed) {

        try {

            await (
                allowed
                    ? assertSucceeds(fn())
                    : assertFails(fn())
            );

            console.log('PASS ' + label);
            count++;

        } catch (e) {

            console.error('FAIL ' + label);
            console.error(e.message);
            failures++;
        }
    }

    try {

        await env.clearFirestore();

        await env.withSecurityRulesDisabled(async c => {

            const db = c.firestore();

            for (const uid of [ADMIN, MANAGER]) {

                await setDoc(
                    doc(db, 'accountSessions', uid),
                    {
                        sessionId: session(uid),
                        active: true
                    }
                );
            }

            await setDoc(
                doc(db, 'seasons', 'season9'),
                {
                    number: 9,
                    status: 'active'
                }
            );

            await setDoc(m(db), base);

            await setDoc(lock(db), {
                uid: ADMIN,
                sessionId: session(ADMIN)
            });
        });

        await check(
            'guest atomic write denied',
            () => batch(guest, 'guest', 1, projection(1)),
            false
        );

        await check(
            'unpaired projection denied',
            () => batch(admin, ADMIN, 1, projection(1), false),
            false
        );

        await check(
            'stale projection version denied',
            () => batch(admin, ADMIN, 1, projection(0)),
            false
        );

        await check(
            'oversized projection denied',
            () => batch(admin, ADMIN, 1, {
                version: 1,
                json: 'x'.repeat(24001)
            }),
            false
        );

        await check(
            'unexpected projection field denied',
            () => batch(admin, ADMIN, 1, {
                ...projection(1),
                extra: true
            }),
            false
        );

        await check(
            'valid atomic score and projection',
            () => batch(admin, ADMIN, 1, projection(1)),
            true
        );

        await check(
            'public projection read',
            () => getDoc(m(guest)),
            true
        );

        await check(
            'legacy writer remains compatible',
            () => batch(admin, ADMIN, 2, undefined),
            true
        );

        await check(
            'projection restored by next save',
            () => batch(admin, ADMIN, 3, projection(3)),
            true
        );

        await check(
            'oversize fallback null allowed',
            () => batch(admin, ADMIN, 4, null),
            true
        );

        await check(
            'manager cannot bypass active admin lock',
            () => batch(manager, MANAGER, 5, projection(5)),
            false
        );

        // Simulate admin logout locally.
        await env.withSecurityRulesDisabled(async c => {

            await setDoc(
                doc(c.firestore(), 'accountSessions', ADMIN),
                {
                    sessionId: session(ADMIN),
                    active: false
                }
            );
        });

        await check(
            'manager takes over after admin logout',
            () => batch(manager, MANAGER, 5, projection(5)),
            true
        );

        await check(
            'manager continues live scoring',
            () => batch(manager, MANAGER, 6, projection(6)),
            true
        );

        await check(
            'inactive admin session denied',
            () => batch(admin, ADMIN, 7, projection(7)),
            false
        );

        console.log('\n================================');
        console.log('PHASE 22.4 SECURITY REGRESSION');
        console.log('Passed:', count, '/ 14');
        console.log('Failures:', failures);
        console.log('================================');

        if (failures) {
            process.exitCode = 1;
        }

    } finally {

        await env.cleanup();
    }

})().catch(e => {

    console.error(e);
    process.exitCode = 1;

});
