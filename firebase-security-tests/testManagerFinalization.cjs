
const {
    initializeTestEnvironment,
    assertSucceeds,
    assertFails
} = require('@firebase/rules-unit-testing');

const {
    doc,
    setDoc,
    updateDoc,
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

const PROJECT = 'demo-spl-manager-start';

const session = uid => 'test-session-' + uid;

const RESULT = {
    type: 'win',
    winnerTeamId: 1,
    margin: 10,
    marginType: 'runs'
};

const SESSION_JSON = '{}';

(async () => {

    const env = await initializeTestEnvironment({
        projectId: PROJECT,
        firestore: {
            host: '127.0.0.1',
            port: 8080,
            rules
        }
    });

    const actor = uid =>
        env.authenticatedContext(uid, {
            splSessionId: session(uid)
        }).firestore();

    const admin = actor(ADMIN);
    const manager = actor(MANAGER);

    const guest =
        env.unauthenticatedContext().firestore();

    const matchRef = (db, id) =>
        doc(db, 'matches', id);

    const scoreRef = (db, id) =>
        doc(db, 'scorecards', id);

    const lockRef = (db, id) =>
        doc(db, 'scoringLocks', id);

    const auditRef = (db, id, version) =>
        doc(
            db,
            'matches',
            id,
            'lifecycle',
            String(version)
        );

    async function seed(id, owner = MANAGER) {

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

            await setDoc(matchRef(db, id), {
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
                version: 2,
                scoringVersion: 1,
                scoringStatus: 'scoring',
                createdAt: new Date(),
                updatedAt: new Date(),
                updatedBy: owner
            });

            await setDoc(scoreRef(db, id), {
                schemaVersion: 1,
                matchId: id,
                version: 1,
                sessionJson: SESSION_JSON,
                status: 'live',
                result: null,
                updatedAt: new Date(),
                updatedBy: owner
            });

            await setDoc(lockRef(db, id), {
                uid: owner,
                sessionId: session(owner)
            });
        });
    }

    function finalize(
        db,
        uid,
        id,
        options = {}
    ) {

        const b = writeBatch(db);

        const scoreResult = options.mismatch
            ? { ...RESULT, winnerTeamId: 2 }
            : RESULT;

        b.set(lockRef(db, id), {
            uid,
            sessionId: session(uid)
        });

        b.update(matchRef(db, id), {
            status: 'completed',
            scoringStatus: 'completed',
            version: 3,
            scoringVersion: 2,
            result: RESULT,
            updatedAt: serverTimestamp(),
            updatedBy: uid
        });

        b.set(scoreRef(db, id), {
            schemaVersion: 1,
            matchId: id,
            version: 2,
            sessionJson: SESSION_JSON,
            status: 'completed',
            result: scoreResult,
            updatedAt: serverTimestamp(),
            updatedBy: uid
        });

        if (!options.noAudit) {

            b.set(auditRef(db, id, 2), {
                schemaVersion: 1,
                matchId: id,
                version: 2,
                action: 'finalize',
                reason: 'Official match completion',
                result: scoreResult,
                sessionJson: SESSION_JSON,
                recordedBy: uid,
                recordedAt: serverTimestamp()
            });
        }

        return b.commit();
    }

    function reopen(db, uid, id) {

        const b = writeBatch(db);

        b.set(lockRef(db, id), {
            uid,
            sessionId: session(uid)
        });

        b.update(matchRef(db, id), {
            status: 'live',
            scoringStatus: 'completed',
            version: 4,
            scoringVersion: 3,
            result: null,
            updatedAt: serverTimestamp(),
            updatedBy: uid
        });

        b.set(scoreRef(db, id), {
            schemaVersion: 1,
            matchId: id,
            version: 3,
            sessionJson: SESSION_JSON,
            status: 'live',
            result: null,
            updatedAt: serverTimestamp(),
            updatedBy: uid
        });

        b.set(auditRef(db, id, 3), {
            schemaVersion: 1,
            matchId: id,
            version: 3,
            action: 'reopen',
            reason: 'Official score correction',
            result: RESULT,
            sessionJson: SESSION_JSON,
            recordedBy: uid,
            recordedAt: serverTimestamp()
        });

        return b.commit();
    }

    let passed = 0;
    let failures = 0;

    async function check(label, fn, allowed) {

        try {

            await (
                allowed
                    ? assertSucceeds(fn())
                    : assertFails(fn())
            );

            console.log('PASS ' + label);
            passed++;

            return true;

        } catch (e) {

            console.error('FAIL ' + label);
            console.error(e.message);
            failures++;

            return false;
        }
    }

    try {

        await env.clearFirestore();

        // TEST 1
        await seed('manager-finalize');

        const finalized = await check(
            'manager completes match with valid audit',
            async () => {

                await finalize(
                    manager,
                    MANAGER,
                    'manager-finalize'
                );

                const snapshot = await getDoc(
                    matchRef(manager, 'manager-finalize')
                );

                if (snapshot.data().status !== 'completed') {
                    throw new Error(
                        'Match status was not completed'
                    );
                }
            },
            true
        );

        // TEST 2
        await seed('missing-audit');

        await check(
            'manager finalization without audit denied',
            () => finalize(
                manager,
                MANAGER,
                'missing-audit',
                { noAudit: true }
            ),
            false
        );

        // TEST 3
        await seed('mismatched-result');

        await check(
            'mismatched result denied',
            () => finalize(
                manager,
                MANAGER,
                'mismatched-result',
                { mismatch: true }
            ),
            false
        );

        if (finalized) {

            // TEST 4
            await check(
                'existing lifecycle audit immutable',
                () => updateDoc(
                    auditRef(manager, 'manager-finalize', 2),
                    { reason: 'Unauthorized modification' }
                ),
                false
            );

            // TEST 5
            await check(
                'manager reopening completed match denied',
                () => reopen(
                    manager,
                    MANAGER,
                    'manager-finalize'
                ),
                false
            );

            // Simulate manager logout locally.
            await env.withSecurityRulesDisabled(async c => {

                await setDoc(
                    doc(
                        c.firestore(),
                        'accountSessions',
                        MANAGER
                    ),
                    {
                        sessionId: session(MANAGER),
                        active: false
                    }
                );
            });

            // TEST 6
            await check(
                'admin reopens completed match',
                async () => {

                    await reopen(
                        admin,
                        ADMIN,
                        'manager-finalize'
                    );

                    const snapshot = await getDoc(
                        matchRef(admin, 'manager-finalize')
                    );

                    if (snapshot.data().status !== 'live') {
                        throw new Error(
                            'Match was not reopened'
                        );
                    }
                },
                true
            );

        } else {

            console.error(
                'SKIPPED tests 4-6: finalization prerequisite failed'
            );

            failures += 3;
        }

        // TEST 7
        await seed('guest-finalize');

        await check(
            'spectator finalization denied',
            () => finalize(
                guest,
                'guest',
                'guest-finalize'
            ),
            false
        );

        console.log('\n================================');
        console.log('MANAGER FINALIZATION REGRESSION');
        console.log('Passed:', passed, '/ 7');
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
