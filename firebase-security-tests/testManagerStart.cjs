
const {
    initializeTestEnvironment,
    assertSucceeds,
    assertFails
} = require('@firebase/rules-unit-testing');

const {
    doc,
    setDoc,
    runTransaction,
    serverTimestamp
} = require('firebase/firestore');

const fs = require('node:fs');

const rules = fs.readFileSync(
    __dirname + '/firestore.rules',
    'utf8'
);

// Extract UID regardless of session validation order
function extractUid(role) {
    const pattern = new RegExp(
        `function\\s+is${role}\\s*\\(\\s*\\)\\s*\\{([^}]*)\\}`
    );

    const body = rules.match(pattern)?.[1];

    const uid = body?.match(
        /request\.auth\.uid\s*==\s*"([^"]+)"/
    )?.[1];

    if (!uid) {
        throw new Error(
            `Unable to extract ${role} UID from firestore.rules`
        );
    }

    return uid;
}

const admin = extractUid('Admin');
const manager = extractUid('Manager');

(async () => {

    const env = await initializeTestEnvironment({
        projectId: 'demo-spl-manager-start',
        firestore: {
            host: '127.0.0.1',
            port: 8080,
            rules
        }
    });

    const ref = (db, c, id) => doc(db, c, id);

    const session = uid => 'test-' + uid;

    const actor = uid =>
        env.authenticatedContext(uid, {
            splSessionId: session(uid)
        }).firestore();

    const team = n => ({
        teamId: n,
        teamName: 'Team ' + n,
        captainId: n + 'a',
        wicketkeeperId: n + 'b',
        players: [
            { id: n + 'a' },
            { id: n + 'b' }
        ]
    });

    async function seed(id, season = 9, lock = false) {

        await env.withSecurityRulesDisabled(async c => {

            const db = c.firestore();

            for (const uid of [admin, manager]) {
                await setDoc(
                    ref(db, 'accountSessions', uid),
                    {
                        sessionId: session(uid),
                        active: true
                    }
                );
            }

            await setDoc(
                ref(db, 'seasons', 'season' + season),
                {
                    number: season,
                    status: season === 9
                        ? 'active'
                        : 'archived'
                }
            );

            await setDoc(
                ref(db, 'tournaments', 'season' + season),
                {
                    version: 1,
                    settings: { season }
                }
            );

            await setDoc(
                ref(db, 'auction', 'season' + season),
                {
                    version: 1,
                    settings: { season }
                }
            );

            await setDoc(ref(db, 'matches', id), {
                id,
                tournamentId: 'season' + season,
                season,
                schemaVersion: 1,
                teamAId: 1,
                teamBId: 2,
                matchNumber: 1,
                scheduledAt: '2027-01-01T09:00:00Z',
                venue: 'Demo',
                stage: 'league',
                history: [],
                status: 'scheduled',
                rulesSnapshot: null,
                playingXI: null,
                toss: null,
                result: null,
                version: 1,
                scoringVersion: 0,
                createdAt: new Date(),
                updatedAt: new Date(),
                updatedBy: admin
            });

            if (lock) {
                await setDoc(
                    ref(db, 'scoringLocks', id),
                    {
                        uid: admin,
                        sessionId: session(admin)
                    }
                );
            }

        });
    }

    function start(db, uid, id, season = 9) {

        return runTransaction(db, async tx => {

            const m = ref(db, 'matches', id);

            const old = (await tx.get(m)).data();

            await tx.get(
                ref(db, 'tournaments', 'season' + season)
            );

            await tx.get(
                ref(db, 'auction', 'season' + season)
            );

            tx.set(
                ref(db, 'scoringLocks', id),
                {
                    uid,
                    sessionId: session(uid)
                }
            );

            tx.update(m, {
                status: 'live',
                version: old.version + 1,
                setupVersion: 1,
                startedAt: serverTimestamp(),
                startedBy: uid,
                scoringStatus: 'not-initialized',

                history: [
                    ...old.history,
                    {
                        action: 'started',
                        updatedBy: uid
                    }
                ],

                updatedAt: serverTimestamp(),
                updatedBy: uid,

                rulesSnapshot: {
                    tournamentId: 'season' + season,
                    season,
                    schemaVersion: 1,
                    settingsVersion: 1,

                    matchRules: {
                        overs: 1,
                        playingXI: 2,
                        ballsPerOver: 6,
                        maxOversPerBowler: 1
                    }
                },

                playingXI: {
                    teamA: team(1),
                    teamB: team(2)
                },

                toss: {
                    winnerTeamId: 1,
                    decision: 'bat',
                    battingFirstTeamId: 1,
                    bowlingFirstTeamId: 2
                }
            });

        });
    }

    let failures = 0;

    async function check(label, fn, allowed) {

        try {

            await (
                allowed
                    ? assertSucceeds(fn())
                    : assertFails(fn())
            );

            console.log('PASS ' + label);

        } catch (e) {

            failures++;

            console.error(
                'FAIL ' + label,
                e.message
            );
        }
    }

    try {

        await env.clearFirestore();

        // Test 1: Admin starts scheduled match
        await seed('admin-start');

        await check(
            'admin starts',
            () => start(
                actor(admin),
                admin,
                'admin-start'
            ),
            true
        );

        // Test 2: Manager starts scheduled match
        await seed('manager-start');

        await check(
            'manager starts',
            () => start(
                actor(manager),
                manager,
                'manager-start'
            ),
            true
        );

        // Test 3: Spectator cannot start match
        await seed('guest-start');

        await check(
            'spectator denied',
            () => start(
                env.unauthenticatedContext().firestore(),
                'guest',
                'guest-start'
            ),
            false
        );

        // Test 4: Active admin scoring lock protected
        await seed('locked-start', 9, true);

        await check(
            'active admin lock protected',
            () => start(
                actor(manager),
                manager,
                'locked-start'
            ),
            false
        );

        // Test 5: Archived season protected
        await seed('archived-start', 8);

        await check(
            'archived season protected',
            () => start(
                actor(manager),
                manager,
                'archived-start',
                8
            ),
            false
        );

        console.log('\n----------------------------');
        console.log('Passed:', 5 - failures, '/ 5');
        console.log('Failures:', failures);
        console.log('----------------------------');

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
