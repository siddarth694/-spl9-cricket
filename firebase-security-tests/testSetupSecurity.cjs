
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
        projectId: 'demo-spl-setup',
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
        withScore = true, changes = {}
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

            ...changes,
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

    const team = n => ({teamId:n,teamName:'Team '+n,captainId:n+'a',wicketkeeperId:n+'b',players:[{id:n+'a'},{id:n+'b'}]});
    const xi = {teamA:team(1),teamB:team(2)};
    const toss = {winnerTeamId:1,decision:'bat',battingFirstTeamId:1,bowlingFirstTeamId:2};
    const changed = {playingXI:{...xi,teamA:{...team(1),captainId:'1b',wicketkeeperId:'1a'}},toss:{winnerTeamId:2,decision:'bat',battingFirstTeamId:2,bowlingFirstTeamId:1},scoringStatus:'awaiting-openers'};
    async function seed(status='awaiting-openers',owner=null,seasonStatus='active') {
        await env.clearFirestore();
        await env.withSecurityRulesDisabled(async c=>{
            const db=c.firestore();
            for(const uid of [ADMIN,MANAGER]) await setDoc(doc(db,'accountSessions',uid),{sessionId:session(uid),active:true});
            await setDoc(doc(db,'seasons','season9'),{number:9,status:seasonStatus});
            await setDoc(m(db),{...base,scoringStatus:status,rulesSnapshot:{matchRules:{playingXI:2,overs:1,ballsPerOver:6,maxOversPerBowler:1}},playingXI:xi,toss});
            if(owner) await setDoc(lock(db),{uid:owner,sessionId:session(owner)});
        });
    }
    try {
        await seed(); await check('admin setup correction',()=>batch(admin,ADMIN,1,undefined,true,changed),true);
        await seed(); await check('manager setup correction',()=>batch(manager,MANAGER,1,undefined,true,changed),true);
        await seed(); await check('spectator denied',()=>batch(guest,'guest',1,undefined,true,changed),false);
        await seed('scoring'); await check('recorded scoring setup change denied',()=>batch(manager,MANAGER,1,undefined,true,changed),false);
        await seed('awaiting-openers',ADMIN); await check('active admin lock protected',()=>batch(manager,MANAGER,1,undefined,true,changed),false);
        await seed(); await check('invalid XI count denied',()=>batch(manager,MANAGER,1,undefined,true,{...changed,playingXI:{...xi,teamA:{...team(1),players:[]}}}),false);
        await seed(); await check('invalid toss denied',()=>batch(manager,MANAGER,1,undefined,true,{...changed,toss:{...toss,bowlingFirstTeamId:1}}),false);
        await seed(); await check('unpaired setup denied',()=>batch(manager,MANAGER,1,undefined,false,changed),false);
        await seed('awaiting-openers',null,'archived'); await check('archived season denied',()=>batch(manager,MANAGER,1,undefined,true,changed),false);
        console.log(`Passed: ${count}/9; failures: ${failures}`); if(failures)process.exitCode=1;
    } finally { await env.cleanup(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
