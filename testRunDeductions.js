
import assert from "node:assert/strict";

import {
    prepareRunDeduction,
    validateRunDeduction
} from "./src/utils/runDeductionEngine.js";

import {
    calculateDelivery
} from "./src/utils/scoringEngine.js";

import {
    createInitialScore,
    getCurrentInnings
} from "./src/utils/inningsEngine.js";

import {
    applyValidatedEvent,
    replayValidatedEvents,
    validateDeliveryRuns
} from "./src/utils/scoringValidation.js";

let passed = 0;
let failed = 0;

function test(name, fn) {
    try {
        fn();
        passed++;
        console.log("PASS: " + name);
    } catch (error) {
        failed++;
        console.error("FAIL: " + name);
        console.error(error.message);
    }
}

const participants = {
    strikerId: "a1",
    nonStrikerId: "a2",
    bowlerId: "b1"
};

function delivery(overrides = {}) {
    return {
        id: "delivery-1",
        type: "delivery",
        deliveryType: "normal",
        runs: 3,
        completedRuns: 3,
        boundary: null,
        noBallRunsType: "bat",
        participants: { ...participants },
        ...overrides
    };
}

function decision(overrides = {}) {
    return {
        type: "short-run",
        deliveryId: "delivery-1",
        reason: "Umpire called short run",
        umpireApproved: true,
        deliberate: false,
        shortRuns: 1,
        strikerId: "a2",
        nonStrikerId: "a1",
        ...overrides
    };
}

function revise(event = delivery(), ruling = decision()) {
    return prepareRunDeduction({
        delivery: event,
        decision: ruling
    });
}

function calculate(event) {
    return calculateDelivery({
        ...event,
        type: event.deliveryType
    });
}

test("Three physical runs, one short", () => {
    const revised = revise();

    assert.equal(revised.runs, 2);
    assert.equal(revised.completedRuns, 3);

    const result = calculate(revised);

    assert.equal(result.totalRuns, 2);
    assert.equal(result.batterRuns, 2);
    assert.equal(result.bowlerRuns, 2);
    assert.equal(result.legalBall, true);
});

test("Multiple short runs", () => {
    const result = calculate(
        revise(delivery(), decision({ shortRuns: 2 }))
    );

    assert.equal(result.totalRuns, 1);
    assert.equal(result.completedRuns, 3);
});

test("All running runs deducted", () => {
    const result = calculate(
        revise(delivery(), decision({ shortRuns: 3 }))
    );

    assert.equal(result.totalRuns, 0);
    assert.equal(result.legalBall, true);
    assert.equal(result.isDotBall, true);
});

test("Wide penalty preserved", () => {
    const result = calculate(
        revise(delivery({ deliveryType: "wide" }))
    );

    assert.equal(result.totalRuns, 3);
    assert.equal(result.extras.wides, 3);
    assert.equal(result.batterRuns, 0);
    assert.equal(result.bowlerRuns, 3);
    assert.equal(result.legalBall, false);
});

test("No-ball penalty and free hit preserved", () => {
    const result = calculate(
        revise(delivery({ deliveryType: "no-ball" }))
    );

    assert.equal(result.totalRuns, 3);
    assert.equal(result.batterRuns, 2);
    assert.equal(result.extras.noBalls, 1);
    assert.equal(result.bowlerRuns, 3);
    assert.equal(result.freeHitAfter, true);
    assert.equal(result.legalBall, false);
});

test("No-ball with byes", () => {
    const result = calculate(
        revise(delivery({
            deliveryType: "no-ball",
            noBallRunsType: "bye"
        }))
    );

    assert.equal(result.totalRuns, 3);
    assert.equal(result.extras.byes, 2);
    assert.equal(result.extras.noBalls, 1);
    assert.equal(result.batterRuns, 0);
    assert.equal(result.bowlerRuns, 1);
});

test("Bye deduction", () => {
    const result = calculate(
        revise(delivery({ deliveryType: "bye" }))
    );

    assert.equal(result.extras.byes, 2);
    assert.equal(result.bowlerRuns, 0);
});

test("Leg-bye deduction", () => {
    const result = calculate(
        revise(delivery({ deliveryType: "leg-bye" }))
    );

    assert.equal(result.extras.legByes, 2);
    assert.equal(result.batterRuns, 0);
});

test("Partial disallowed runs", () => {
    const revised = revise(
        delivery(),
        decision({
            type: "disallowed-runs",
            disallowedRuns: 2
        })
    );

    assert.equal(calculate(revised).totalRuns, 1);
    assert.equal(revised.completedRuns, 3);
});

test("All ordinary runs disallowed", () => {
    const revised = revise(
        delivery(),
        decision({
            type: "disallowed-runs",
            disallowedRuns: 3
        })
    );

    assert.equal(calculate(revised).totalRuns, 0);
});

test("Missing umpire approval rejected", () => {
    assert.throws(() =>
        revise(delivery(), decision({
            umpireApproved: false
        }))
    );
});

test("Excessive deduction rejected", () => {
    assert.throws(() =>
        revise(delivery(), decision({ shortRuns: 4 }))
    );
});

test("Duplicate deduction rejected", () => {
    assert.throws(() => revise(revise()));
});

test("Tampered awarded runs rejected", () => {
    const revised = revise();
    revised.runs = 1;

    assert.throws(() => validateRunDeduction(revised));
});

test("Tampered physical runs rejected", () => {
    const revised = revise();
    revised.completedRuns = 2;

    assert.throws(() => validateRunDeduction(revised));
});

test("Delivery type cannot be changed", () => {
    const revised = revise();
    revised.deliveryType = "wide";

    assert.throws(() => validateRunDeduction(revised));
});

test("Invalid batting ends rejected", () => {
    assert.throws(() =>
        revise(delivery(), decision({
            strikerId: "a3"
        }))
    );
});

test("Boundary combination blocked", () => {
    assert.throws(() =>
        revise(delivery({
            runs: 4,
            completedRuns: 0,
            boundary: 4
        }))
    );
});

test("Wicket combination blocked", () => {
    assert.throws(() =>
        revise(delivery({
            wicket: {
                type: "run-out",
                playerId: "a1"
            }
        }))
    );
});

test("Ordinary invalid physical runs rejected", () => {
    assert.throws(() =>
        validateDeliveryRuns(delivery({
            runs: 2,
            completedRuns: 3
        }))
    );
});

test("Authorized deduction passes validation", () => {
    assert.equal(validateDeliveryRuns(revise()), true);
});

test("Original delivery remains unchanged", () => {
    const original = delivery();
    const before = JSON.stringify(original);

    revise(original);

    assert.equal(JSON.stringify(original), before);
});

test("Original delivery identity preserved", () => {
    assert.equal(revise().id, "delivery-1");
});

const match = {
    id: "deduction-test",

    rulesSnapshot: {
        matchRules: {
            overs: 2,
            ballsPerOver: 6,
            maxOversPerBowler: 1
        },

        extrasRules: {
            wideRuns: 1,
            noBallRuns: 1,
            wideExtraBall: true,
            noBallExtraBall: true,
            freeHit: true
        }
    },

    playingXI: {
        teamA: {
            teamId: 1,
            teamName: "Team A",
            players: [
                { id: "a1", name: "A1" },
                { id: "a2", name: "A2" },
                { id: "a3", name: "A3" }
            ]
        },

        teamB: {
            teamId: 2,
            teamName: "Team B",
            players: [
                { id: "b1", name: "B1" },
                { id: "b2", name: "B2" },
                { id: "b3", name: "B3" }
            ]
        }
    },

    toss: {
        battingFirstTeamId: 1,
        bowlingFirstTeamId: 2
    }
};

const openers = {
    type: "select-openers",
    ...participants
};

function start() {
    return applyValidatedEvent(
        match,
        createInitialScore(match),
        openers
    ).state;
}

test("Innings totals and player statistics", () => {
    const result = applyValidatedEvent(
        match,
        start(),
        revise()
    );

    const innings = getCurrentInnings(result.state);

    assert.equal(innings.runs, 2);
    assert.equal(innings.legalBalls, 1);
    assert.equal(innings.batting.a1.runs, 2);
    assert.equal(innings.bowling.b1.runs, 2);
    assert.equal(innings.strikerId, "a2");
});

test("Confirmed batting ends override physical parity", () => {
    const revised = revise(
        delivery(),
        decision({
            strikerId: "a1",
            nonStrikerId: "a2"
        })
    );

    const result = applyValidatedEvent(
        match,
        start(),
        revised
    );

    assert.equal(
        getCurrentInnings(result.state).strikerId,
        "a1"
    );
});

test("End-of-over rotation follows confirmed ends", () => {
    let state = start();

    for (let i = 0; i < 5; i++) {
        state = applyValidatedEvent(
            match,
            state,
            delivery({
                id: "dot-" + i,
                runs: 0,
                completedRuns: 0
            })
        ).state;
    }

    state = applyValidatedEvent(
        match,
        state,
        revise()
    ).state;

    const innings = getCurrentInnings(state);

    assert.equal(innings.legalBalls, 6);
    assert.equal(innings.runs, 2);
    assert.equal(innings.strikerId, "a1");
    assert.equal(innings.status, "awaiting-bowler");
    assert.equal(innings.completedOvers[0].runs, 2);
});

test("Historical replay preserves umpire ruling", () => {
    const replay = replayValidatedEvents(
        match,
        [openers, revise()]
    );

    assert.equal(replay.success, true);

    const innings = getCurrentInnings(replay.state);

    assert.equal(innings.runs, 2);
    assert.equal(innings.umpireDecisions.length, 1);
    assert.equal(innings.deliveries[0].completedRuns, 3);
});

test("Replay detects subsequent participant conflict", () => {
    const replay = replayValidatedEvents(
        match,
        [
            openers,
            revise(),
            delivery({
                id: "delivery-2",
                runs: 0,
                completedRuns: 0
            })
        ]
    );

    assert.equal(replay.success, false);
    assert.equal(replay.failedEventIndex, 2);
});

test("Replay accepts correct subsequent participants", () => {
    const replay = replayValidatedEvents(
        match,
        [
            openers,
            revise(),
            delivery({
                id: "delivery-2",
                runs: 1,
                completedRuns: 1,
                participants: {
                    strikerId: "a2",
                    nonStrikerId: "a1",
                    bowlerId: "b1"
                }
            })
        ]
    );

    assert.equal(replay.success, true);
    assert.equal(getCurrentInnings(replay.state).runs, 3);
});

console.log("\n====================================");
console.log("RUN DEDUCTION ENGINE TEST RESULTS");
console.log("====================================");
console.log("Total: ", passed + failed);
console.log("Passed:", passed);
console.log("Failed:", failed);
console.log("====================================");

if (failed > 0) {
    process.exitCode = 1;
}
