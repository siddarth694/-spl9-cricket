
import assert from "node:assert/strict";

import {
    createInitialScore,
    getCurrentInnings,
    applyScoringEvent,
    getEligibleBatters,
    getEligibleReturningBatters,
    getBattingScorecard,
    replayScoringEvents,
    undoLastEvent
} from "./src/utils/inningsEngine.js";

let passed = 0;
let failed = 0;

function test(name, callback) {
    try {
        callback();
        passed++;
        console.log(`PASS: ${name}`);
    } catch (error) {
        failed++;
        console.error(`FAIL: ${name}`);
        console.error(error.message);
    }
}

// ========================================
// TEST MATCH
// ========================================

function createMatch() {

    return {
        id: "retirement-test",

        rulesSnapshot: {
            matchRules: {
                overs: 10,
                ballsPerOver: 6,
                maxOversPerBowler: 2,
                playingXI: 11
            },

            extrasRules: {
                wideRuns: 1,
                noBallRuns: 1,
                wideExtraBall: true,
                noBallExtraBall: true,
                freeHit: true,
                byes: true,
                legByes: true
            }
        },

        playingXI: {
            teamA: {
                teamId: 1,
                teamName: "Team A",
                wicketkeeperId: "a3",

                players: Array.from(
                    { length: 11 },
                    (_, index) => ({
                        id: `a${index + 1}`,
                        name: `Batsman ${index + 1}`
                    })
                )
            },

            teamB: {
                teamId: 2,
                teamName: "Team B",
                wicketkeeperId: "b3",

                players: Array.from(
                    { length: 11 },
                    (_, index) => ({
                        id: `b${index + 1}`,
                        name: `Bowler ${index + 1}`
                    })
                )
            }
        },

        toss: {
            battingFirstTeamId: 1,
            bowlingFirstTeamId: 2
        }
    };
}

// ========================================
// TEST SESSION
// ========================================

function createSession() {

    const match = createMatch();

    let state = createInitialScore(match);

    const events = [];

    function record(event) {

        const prepared = {
            ...event,
            id: `event-${events.length + 1}`,
            recordedAt: new Date().toISOString()
        };

        const nextState = applyScoringEvent(
            match,
            state,
            prepared
        );

        state = nextState;

        events.push(prepared);

        return getCurrentInnings(state);
    }

    record({
        type: "select-openers",
        strikerId: "a1",
        nonStrikerId: "a2",
        bowlerId: "b1"
    });

    return {
        match,
        events,
        record,

        get state() {
            return state;
        },

        get innings() {
            return getCurrentInnings(state);
        }
    };
}

function ball(session, runs = 0) {

    const boundary =
        runs === 4 || runs === 6
            ? runs
            : null;

    return session.record({
        type: "delivery",
        deliveryType: "normal",
        runs,
        completedRuns: boundary ? 0 : runs,
        boundary
    });
}

function wicket(session) {

    return session.record({
        type: "delivery",
        deliveryType: "normal",
        runs: 0,
        completedRuns: 0,

        wicket: {
            type: "bowled",
            playerId: session.innings.strikerId
        }
    });
}

function retire(
    session,
    playerId = "a1",
    retirementType = "retired-hurt"
) {

    return session.record({
        type: "retirement",
        playerId,
        retirementType,
        reason: "Umpire confirmed retirement"
    });
}

function selectBatter(session, playerId) {

    return session.record({
        type: "select-batter",
        playerId
    });
}

function returnBatter(
    session,
    playerId = "a1",
    umpireApproved = true
) {

    return session.record({
        type: "return-retired-batter",
        playerId,
        reason: "Recovered and fit to bat",
        umpireApproved
    });
}

function timedOut(session, playerId) {

    return session.record({
        type: "timed-out",
        playerId,
        reason: "Umpire declared timed out",
        umpireApproved: true
    });
}

function createReturnSession() {

    const session = createSession();

    ball(session, 4);
    ball(session, 6);

    retire(session);

    selectBatter(session, "a3");

    wicket(session);

    return session;
}

// ========================================
// RETIRED HURT TESTS
// ========================================

test("Retired hurt does not increase wickets", () => {

    const session = createSession();

    retire(session);

    assert.equal(session.innings.wickets, 0);
});

test("Retired hurt consumes no legal ball", () => {

    const session = createSession();

    ball(session, 4);

    retire(session);

    assert.equal(session.innings.legalBalls, 1);
});

test("Retired hurt preserves runs and balls", () => {

    const session = createSession();

    ball(session, 4);
    ball(session, 6);

    retire(session);

    const player = session.innings.batting.a1;

    assert.equal(player.runs, 10);
    assert.equal(player.balls, 2);
    assert.equal(player.fours, 1);
    assert.equal(player.sixes, 1);
    assert.equal(player.status, "retired-hurt");
});

test("Retirement creates vacant striker end", () => {

    const session = createSession();

    retire(session);

    assert.equal(session.innings.strikerId, null);

    assert.equal(
        session.innings.pendingBatterEnd,
        "striker"
    );

    assert.equal(
        session.state.status,
        "awaiting-batter"
    );
});

test("Non-striker can retire hurt", () => {

    const session = createSession();

    retire(session, "a2");

    assert.equal(
        session.innings.pendingBatterEnd,
        "non-striker"
    );

    assert.equal(session.innings.strikerId, "a1");
});

test("Retirement vacancy reason recorded", () => {

    const session = createSession();

    retire(session);

    assert.equal(
        session.innings.pendingBatterReason,
        "retirement"
    );
});

test("New batsman replaces retired batsman", () => {

    const session = createSession();

    retire(session);

    selectBatter(session, "a3");

    assert.equal(session.innings.strikerId, "a3");
    assert.equal(session.state.status, "scoring");
});

test("Retirement does not create delivery", () => {

    const session = createSession();

    retire(session);

    assert.equal(session.innings.deliveries.length, 0);
});

test("Retirement history is recorded", () => {

    const session = createSession();

    retire(session);

    assert.equal(
        session.innings.retirementHistory.length,
        1
    );
});

// ========================================
// RETURNING BATSMAN TESTS
// ========================================

test("Cannot return immediately after retirement", () => {

    const session = createSession();

    retire(session);

    assert.throws(() => returnBatter(session));
});

test("Cannot return during active partnership", () => {

    const session = createSession();

    retire(session);

    selectBatter(session, "a3");

    assert.throws(() => returnBatter(session));
});

test("Cannot return after another injury retirement", () => {

    const session = createSession();

    retire(session);

    selectBatter(session, "a3");

    retire(session, "a3");

    assert.throws(() => returnBatter(session));
});

test("Can return after wicket falls", () => {

    const session = createReturnSession();

    returnBatter(session);

    assert.equal(session.innings.strikerId, "a1");

    assert.equal(
        session.innings.batting.a1.status,
        "batting"
    );
});

test("Return requires umpire approval", () => {

    const session = createReturnSession();

    assert.throws(() =>
        returnBatter(session, "a1", false)
    );
});

test("Returning batsman preserves previous statistics", () => {

    const session = createReturnSession();

    returnBatter(session);

    const player = session.innings.batting.a1;

    assert.equal(player.runs, 10);
    assert.equal(player.balls, 2);
    assert.equal(player.fours, 1);
    assert.equal(player.sixes, 1);
});

test("Returning batsman continues scoring", () => {

    const session = createReturnSession();

    returnBatter(session);

    ball(session, 4);

    const player = session.innings.batting.a1;

    assert.equal(player.runs, 14);
    assert.equal(player.balls, 3);
    assert.equal(player.fours, 2);
});

test("Returning batsman has no duplicate batting order", () => {

    const session = createReturnSession();

    returnBatter(session);

    assert.equal(
        session.innings.battingOrder.filter(
            id => id === "a1"
        ).length,
        1
    );
});

test("Returning batsman clears retired dismissal", () => {

    const session = createReturnSession();

    returnBatter(session);

    assert.equal(
        session.innings.batting.a1.dismissal,
        null
    );
});

test("Returning batsman appears in eligible return list", () => {

    const session = createReturnSession();

    assert.equal(
        getEligibleReturningBatters(
            session.innings
        ).some(player => player.playerId === "a1"),
        true
    );
});

test("Retired hurt excluded from ordinary batter selection", () => {

    const session = createReturnSession();

    assert.equal(
        getEligibleBatters(
            session.innings
        ).some(player => player.playerId === "a1"),
        false
    );

    assert.throws(() =>
        selectBatter(session, "a1")
    );
});

test("Return creates retirement history entry", () => {

    const session = createReturnSession();

    returnBatter(session);

    assert.equal(
        session.innings.retirementHistory.length,
        2
    );
});

// ========================================
// RETIRED OUT TESTS
// ========================================

test("Retired out increases wicket count", () => {

    const session = createSession();

    retire(session, "a1", "retired-out");

    assert.equal(session.innings.wickets, 1);
});

test("Retired out gives no bowler wicket", () => {

    const session = createSession();

    retire(session, "a1", "retired-out");

    assert.equal(
        session.innings.bowling.b1.wickets,
        0
    );
});

test("Retired out consumes no ball", () => {

    const session = createSession();

    retire(session, "a1", "retired-out");

    assert.equal(session.innings.legalBalls, 0);
    assert.equal(session.innings.batting.a1.balls, 0);
});

test("Retired out batsman cannot return", () => {

    const session = createSession();

    retire(session, "a1", "retired-out");

    assert.throws(() => returnBatter(session));
});

test("Retired out creates fall of wicket", () => {

    const session = createSession();

    retire(session, "a1", "retired-out");

    assert.equal(
        session.innings.fallOfWickets[0].dismissal,
        "retired-out"
    );
});

// ========================================
// TIMED OUT TESTS
// ========================================

test("Timed out increases wicket count", () => {

    const session = createSession();

    wicket(session);

    timedOut(session, "a3");

    assert.equal(session.innings.wickets, 2);
});

test("Timed out gives no additional bowler wicket", () => {

    const session = createSession();

    wicket(session);

    timedOut(session, "a3");

    assert.equal(
        session.innings.bowling.b1.wickets,
        1
    );
});

test("Timed out consumes no additional delivery", () => {

    const session = createSession();

    wicket(session);

    timedOut(session, "a3");

    assert.equal(session.innings.legalBalls, 1);
    assert.equal(session.innings.deliveries.length, 1);
    assert.equal(session.innings.batting.a3.balls, 0);
});

test("Timed out requires another batsman", () => {

    const session = createSession();

    wicket(session);

    timedOut(session, "a3");

    assert.equal(
        session.state.status,
        "awaiting-batter"
    );

    selectBatter(session, "a4");

    assert.equal(session.state.status, "scoring");
});

test("Timed out cannot dismiss active batsman", () => {

    const session = createSession();

    assert.throws(() =>
        timedOut(session, "a1")
    );
});

test("Timed out requires umpire approval", () => {

    const session = createSession();

    wicket(session);

    assert.throws(() =>
        session.record({
            type: "timed-out",
            playerId: "a3",
            reason: "Late arrival",
            umpireApproved: false
        })
    );
});

// ========================================
// OVER COMPLETION TESTS
// ========================================

test("Retirement allowed between overs", () => {

    const session = createSession();

    for (let i = 0; i < 6; i++) {
        ball(session);
    }

    assert.equal(
        session.state.status,
        "awaiting-bowler"
    );

    retire(session, session.innings.strikerId);

    assert.equal(
        session.state.status,
        "awaiting-batter"
    );

    selectBatter(session, "a3");

    assert.equal(
        session.state.status,
        "awaiting-bowler"
    );

    session.record({
        type: "select-bowler",
        playerId: "b2"
    });

    assert.equal(session.state.status, "scoring");
});

test("Returning after final-ball wicket preserves correct end", () => {

    const session = createSession();

    retire(session);

    selectBatter(session, "a3");

    for (let i = 0; i < 5; i++) {
        ball(session);
    }

    wicket(session);

    assert.equal(
        session.innings.pendingBatterEnd,
        "non-striker"
    );

    returnBatter(session);

    assert.equal(
        session.innings.nonStrikerId,
        "a1"
    );

    assert.equal(
        session.state.status,
        "awaiting-bowler"
    );
});

// ========================================
// INNINGS COMPLETION TESTS
// ========================================

test("No eligible replacement completes innings", () => {

    const session = createSession();

    for (let i = 3; i <= 11; i++) {

        retire(
            session,
            session.innings.strikerId
        );

        selectBatter(session, `a${i}`);
    }

    retire(
        session,
        session.innings.strikerId
    );

    assert.equal(
        session.state.status,
        "innings-break"
    );

    assert.equal(session.innings.wickets, 0);

    assert.equal(
        session.innings.endReason,
        "no-eligible-batter"
    );
});

// ========================================
// SCORECARD TESTS
// ========================================

test("Scorecard displays retired hurt", () => {

    const session = createSession();

    retire(session);

    const player = getBattingScorecard(
        session.innings
    ).find(item => item.playerId === "a1");

    assert.equal(
        player.dismissalDescription,
        "retired hurt"
    );
});

test("Scorecard displays retired out", () => {

    const session = createSession();

    retire(session, "a1", "retired-out");

    const player = getBattingScorecard(
        session.innings
    ).find(item => item.playerId === "a1");

    assert.equal(
        player.dismissalDescription,
        "retired out"
    );
});

test("Scorecard displays timed out", () => {

    const session = createSession();

    wicket(session);

    timedOut(session, "a3");

    const player = getBattingScorecard(
        session.innings
    ).find(item => item.playerId === "a3");

    assert.equal(
        player.dismissalDescription,
        "timed out"
    );
});

test("Scorecard displays bowled description", () => {

    const session = createSession();

    wicket(session);

    const player = getBattingScorecard(
        session.innings
    ).find(item => item.playerId === "a1");

    assert.equal(
        player.dismissalDescription,
        "b Bowler 1"
    );
});

// ========================================
// REPLAY AND UNDO TESTS
// ========================================

test("Retirement history replay matches original state", () => {

    const session = createReturnSession();

    returnBatter(session);

    ball(session, 4);

    const replayed = replayScoringEvents(
        session.match,
        session.events
    );

    assert.deepEqual(replayed, session.state);
});

test("Undo retirement restores active batsman", () => {

    const session = createSession();

    ball(session, 4);

    retire(session);

    const result = undoLastEvent(
        session.match,
        session.events
    );

    const innings = getCurrentInnings(
        result.state
    );

    assert.equal(innings.strikerId, "a1");
    assert.equal(innings.batting.a1.status, "batting");
    assert.equal(innings.batting.a1.runs, 4);
});

test("Undo return restores retired hurt status", () => {

    const session = createReturnSession();

    returnBatter(session);

    const result = undoLastEvent(
        session.match,
        session.events
    );

    const innings = getCurrentInnings(
        result.state
    );

    assert.equal(
        innings.batting.a1.status,
        "retired-hurt"
    );

    assert.equal(
        result.state.status,
        "awaiting-batter"
    );
});

test("Undo timed out restores wicket count", () => {

    const session = createSession();

    wicket(session);

    timedOut(session, "a3");

    const result = undoLastEvent(
        session.match,
        session.events
    );

    const innings = getCurrentInnings(
        result.state
    );

    assert.equal(innings.wickets, 1);

    assert.equal(
        innings.batting.a3.status,
        "yet-to-bat"
    );
});

// ========================================
// RESULTS
// ========================================

console.log("\n====================================");
console.log("RETIREMENT INTEGRATION TEST RESULTS");
console.log("====================================");
console.log(`Total:  ${passed + failed}`);
console.log(`Passed: ${passed}`);
console.log(`Failed: ${failed}`);
console.log("====================================");

if (failed > 0) {
    process.exitCode = 1;
}
