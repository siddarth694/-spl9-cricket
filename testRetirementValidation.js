
import assert from "node:assert/strict";

import {
    createInitialScore,
    getCurrentInnings
} from "./src/utils/inningsEngine.js";

import {
    validateScoringEvent,
    applyValidatedEvent,
    replayValidatedEvents,
    previewValidatedCorrection
} from "./src/utils/scoringValidation.js";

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
        id: "retirement-validation-test",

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
// SESSION
// ========================================

function createSession() {

    const match = createMatch();

    let state = createInitialScore(match);

    const events = [];

    function record(event) {

        const result = applyValidatedEvent(
            match,
            state,
            {
                ...event,
                id: `event-${events.length + 1}`,
                recordedAt: new Date().toISOString()
            }
        );

        state = result.state;

        events.push(result.event);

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

function retirementEvent(
    playerId = "a1",
    retirementType = "retired-hurt"
) {

    return {
        type: "retirement",
        playerId,
        retirementType,
        reason: "Umpire confirmed retirement"
    };
}

function returnEvent(
    playerId = "a1",
    umpireApproved = true
) {

    return {
        type: "return-retired-batter",
        playerId,
        reason: "Recovered and fit to bat",
        umpireApproved
    };
}

function timedOutEvent(playerId = "a3") {

    return {
        type: "timed-out",
        playerId,
        reason: "Umpire declared timed out",
        umpireApproved: true
    };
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

function createReturnSession() {

    const session = createSession();

    session.record({
        type: "delivery",
        deliveryType: "normal",
        runs: 4,
        completedRuns: 0,
        boundary: 4
    });

    session.record(retirementEvent());

    session.record({
        type: "select-batter",
        playerId: "a3"
    });

    wicket(session);

    return session;
}

// ========================================
// RETIREMENT VALIDATION
// ========================================

test("Valid retired hurt event", () => {

    const session = createSession();

    assert.equal(
        validateScoringEvent(
            session.state,
            retirementEvent()
        ),
        true
    );
});

test("Valid retired out event", () => {

    const session = createSession();

    assert.equal(
        validateScoringEvent(
            session.state,
            retirementEvent("a1", "retired-out")
        ),
        true
    );
});

test("Invalid retirement type rejected", () => {

    const session = createSession();

    assert.throws(() =>
        session.record(
            retirementEvent("a1", "invalid")
        )
    );
});

test("Empty player ID rejected", () => {

    const session = createSession();

    assert.throws(() =>
        session.record(retirementEvent(""))
    );
});

test("Wrong team retirement rejected", () => {

    const session = createSession();

    assert.throws(() =>
        session.record(retirementEvent("b1"))
    );
});

test("Inactive batsman retirement rejected", () => {

    const session = createSession();

    assert.throws(() =>
        session.record(retirementEvent("a3"))
    );
});

test("Missing retirement reason rejected", () => {

    const session = createSession();

    assert.throws(() =>
        session.record({
            ...retirementEvent(),
            reason: ""
        })
    );
});

test("Excessively long reason rejected", () => {

    const session = createSession();

    assert.throws(() =>
        session.record({
            ...retirementEvent(),
            reason: "a".repeat(501)
        })
    );
});

test("Valid retirement updates state", () => {

    const session = createSession();

    session.record(retirementEvent());

    assert.equal(
        session.innings.batting.a1.status,
        "retired-hurt"
    );

    assert.equal(session.innings.wickets, 0);
});

// ========================================
// RETURN VALIDATION
// ========================================

test("Immediate return after retirement rejected", () => {

    const session = createSession();

    session.record(retirementEvent());

    assert.throws(() =>
        session.record(returnEvent())
    );
});

test("Return during active partnership rejected", () => {

    const session = createSession();

    session.record(retirementEvent());

    session.record({
        type: "select-batter",
        playerId: "a3"
    });

    assert.throws(() =>
        session.record(returnEvent())
    );
});

test("Return after another injury rejected", () => {

    const session = createSession();

    session.record(retirementEvent());

    session.record({
        type: "select-batter",
        playerId: "a3"
    });

    session.record(retirementEvent("a3"));

    assert.throws(() =>
        session.record(returnEvent())
    );
});

test("Return after wicket accepted", () => {

    const session = createReturnSession();

    session.record(returnEvent());

    assert.equal(session.innings.strikerId, "a1");

    assert.equal(
        session.innings.batting.a1.runs,
        4
    );
});

test("Return without umpire approval rejected", () => {

    const session = createReturnSession();

    assert.throws(() =>
        session.record(
            returnEvent("a1", false)
        )
    );
});

test("Return with invalid player rejected", () => {

    const session = createReturnSession();

    assert.throws(() =>
        session.record(returnEvent("a5"))
    );
});

test("Retired out batsman cannot return", () => {

    const session = createSession();

    session.record(
        retirementEvent("a1", "retired-out")
    );

    assert.throws(() =>
        session.record(returnEvent())
    );
});

// ========================================
// TIMED OUT VALIDATION
// ========================================

test("Valid timed out event", () => {

    const session = createSession();

    wicket(session);

    session.record(timedOutEvent());

    assert.equal(session.innings.wickets, 2);

    assert.equal(session.innings.legalBalls, 1);

    assert.equal(
        session.innings.bowling.b1.wickets,
        1
    );
});

test("Timed out without vacancy rejected", () => {

    const session = createSession();

    assert.throws(() =>
        session.record(timedOutEvent())
    );
});

test("Timed out active batsman rejected", () => {

    const session = createSession();

    wicket(session);

    assert.throws(() =>
        session.record(timedOutEvent("a2"))
    );
});

test("Timed out without approval rejected", () => {

    const session = createSession();

    wicket(session);

    assert.throws(() =>
        session.record({
            ...timedOutEvent(),
            umpireApproved: false
        })
    );
});

// ========================================
// STATE SAFETY
// ========================================

test("Invalid retirement leaves state unchanged", () => {

    const session = createSession();

    const original = JSON.stringify(session.state);

    const eventCount = session.events.length;

    assert.throws(() =>
        session.record(retirementEvent("b1"))
    );

    assert.equal(
        JSON.stringify(session.state),
        original
    );

    assert.equal(
        session.events.length,
        eventCount
    );
});

test("Invalid return leaves state unchanged", () => {

    const session = createReturnSession();

    const original = JSON.stringify(session.state);

    assert.throws(() =>
        session.record(returnEvent("a1", false))
    );

    assert.equal(
        JSON.stringify(session.state),
        original
    );
});

// ========================================
// VALIDATED REPLAY
// ========================================

test("Retirement history replays successfully", () => {

    const session = createReturnSession();

    session.record(returnEvent());

    const replay = replayValidatedEvents(
        session.match,
        session.events
    );

    assert.equal(replay.success, true);

    assert.deepEqual(
        replay.state,
        session.state
    );
});

test("Replay rejects unauthorized return", () => {

    const session = createReturnSession();

    const replay = replayValidatedEvents(
        session.match,
        [
            ...session.events,
            returnEvent("a1", false)
        ]
    );

    assert.equal(replay.success, false);

    assert.equal(
        replay.failedEventIndex,
        session.events.length
    );
});

test("Replay rejects return without wicket", () => {

    const session = createSession();

    session.record(retirementEvent());

    const replay = replayValidatedEvents(
        session.match,
        [
            ...session.events,
            returnEvent()
        ]
    );

    assert.equal(replay.success, false);
});

// ========================================
// HISTORICAL CORRECTIONS
// ========================================

test("Retirement reason correction succeeds", () => {

    const session = createSession();

    session.record(retirementEvent());

    const correction = previewValidatedCorrection({
        match: session.match,
        events: session.events,
        eventIndex: 1,

        replacementEvent: {
            ...retirementEvent(),
            reason: "Corrected injury reason"
        },

        reason: "Update umpire notes"
    });

    assert.equal(correction.success, true);

    assert.equal(
        correction.events[1].reason,
        "Corrected injury reason"
    );
});

test("Invalid retirement correction requires review", () => {

    const session = createSession();

    session.record(retirementEvent());

    const correction = previewValidatedCorrection({
        match: session.match,
        events: session.events,
        eventIndex: 1,

        replacementEvent:
            retirementEvent("b1"),

        reason: "Review selected batsman"
    });

    assert.equal(correction.success, false);

    assert.equal(correction.requiresReview, true);
});

test("Changing retirement to retired out invalidates later return", () => {

    const session = createReturnSession();

    session.record(returnEvent());

    const eventIndex = session.events.findIndex(
        event => event.type === "retirement"
    );

    const correction = previewValidatedCorrection({
        match: session.match,
        events: session.events,
        eventIndex,

        replacementEvent:
            retirementEvent("a1", "retired-out"),

        reason: "Correct retirement classification"
    });

    assert.equal(correction.success, false);

    assert.equal(correction.requiresReview, true);
});

// ========================================
// RESULTS
// ========================================

console.log("\n====================================");
console.log("RETIREMENT VALIDATION TEST RESULTS");
console.log("====================================");
console.log(`Total:  ${passed + failed}`);
console.log(`Passed: ${passed}`);
console.log(`Failed: ${failed}`);
console.log("====================================");

if (failed > 0) {
    process.exitCode = 1;
}
