
import assert from "node:assert/strict";

import {
    createInitialScore,
    getCurrentInnings
} from "./src/utils/inningsEngine.js";

import {
    applyValidatedEvent,
    replayValidatedEvents
} from "./src/utils/scoringValidation.js";

import {
    prepareRunDeduction
} from "./src/utils/runDeductionEngine.js";

import {
    prepareOverthrow
} from "./src/utils/overthrowEngine.js";

import {
    prepareDeadBallDecision
} from "./src/utils/deadBallEngine.js";

let passed = 0;
let failed = 0;

function test(name, fn) {
    try {
        fn();
        passed++;
        console.log("PASS:", name);
    } catch (error) {
        failed++;
        console.error("FAIL:", name);
        console.error(error.message);
    }
}

// ========================================
// MATCH FIXTURE
// ========================================

const match = {
    id: "combined-umpire-test",

    rulesSnapshot: {
        matchRules: {
            overs: 4,
            ballsPerOver: 6,
            maxOversPerBowler: 2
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
            wicketkeeperId: "a11",

            players: Array.from(
                { length: 11 },
                (_, i) => ({
                    id: `a${i + 1}`,
                    name: `Batter ${i + 1}`
                })
            )
        },

        teamB: {
            teamId: 2,
            teamName: "Team B",
            wicketkeeperId: "b11",

            players: Array.from(
                { length: 11 },
                (_, i) => ({
                    id: `b${i + 1}`,
                    name: `Bowler ${i + 1}`
                })
            )
        }
    },

    toss: {
        battingFirstTeamId: 1,
        bowlingFirstTeamId: 2
    }
};

// ========================================
// SESSION HELPERS
// ========================================

function start() {
    const session = {
        state: createInitialScore(match),
        events: []
    };

    apply(session, {
        type: "select-openers",
        strikerId: "a1",
        nonStrikerId: "a2",
        bowlerId: "b1"
    });

    return session;
}

function current(session) {
    return getCurrentInnings(session.state);
}

function apply(session, event) {
    const result = applyValidatedEvent(
        match,
        session.state,
        event
    );

    session.state = result.state;
    session.events.push(result.event);

    return current(session);
}

function ball(session, runs = 0, overrides = {}) {
    const innings = current(session);

    return {
        id: `event-${session.events.length}`,
        recordedAt: "2026-12-15T10:00:00.000Z",
        type: "delivery",
        deliveryType: "normal",
        runs,
        completedRuns: runs,
        boundary: null,
        wicket: null,
        shot: null,
        noBallRunsType: "bat",

        participants: {
            strikerId: innings.strikerId,
            nonStrikerId: innings.nonStrikerId,
            bowlerId: innings.bowlerId
        },

        ...overrides
    };
}

function score(session, runs = 0, overrides = {}) {
    return apply(
        session,
        ball(session, runs, overrides)
    );
}

function swap(session) {
    return apply(session, {
        type: "strike-change",
        reason: "Umpire Decision",
        notes: "Umpire confirmed batting ends."
    });
}

function shortRun(
    session,
    physicalRuns = 3,
    shortRuns = 1,
    overrides = {}
) {
    const original = ball(
        session,
        physicalRuns,
        overrides
    );

    const p = original.participants;
    const rotate = physicalRuns % 2 !== 0;

    return apply(
        session,
        prepareRunDeduction({
            delivery: original,

            decision: {
                type: "short-run",
                deliveryId: original.id,
                umpireApproved: true,
                reason: "Umpire declared short run",
                deliberate: false,
                shortRuns,

                strikerId: rotate
                    ? p.nonStrikerId
                    : p.strikerId,

                nonStrikerId: rotate
                    ? p.strikerId
                    : p.nonStrikerId
            }
        })
    );
}

function overthrow(
    session,
    completedRuns = 1,
    crossedAtThrow = false,
    overrides = {}
) {
    const original = ball(
        session,
        completedRuns,
        overrides
    );

    return apply(
        session,
        prepareOverthrow({
            delivery: original,
            mode: "boundary",
            completedRuns,
            crossedAtThrow,
            reason: "Umpire confirmed overthrow",
            umpireApproved: true
        })
    );
}

function deadBall(session, original = ball(session, 3)) {
    return apply(
        session,
        prepareDeadBallDecision({
            delivery: original,

            decision: {
                type: "dead-ball",
                deliveryId: original.id,
                mode: "cancel-delivery",
                reason: "Umpire declared dead ball",
                umpireApproved: true,
                countsAsBall: false,
                retainWicket: false,
                retainedRuns: 0,

                strikerId:
                    original.participants.strikerId,

                nonStrikerId:
                    original.participants.nonStrikerId
            }
        })
    );
}

function replay(session) {
    const result = replayValidatedEvents(
        match,
        session.events
    );

    assert.equal(
        result.success,
        true,
        result.message
    );

    return getCurrentInnings(result.state);
}

function fiveDots(session) {
    for (let i = 0; i < 5; i++) {
        score(session);
    }
}

// ========================================
// D2F.2 — STRIKE MANAGEMENT
// ========================================

test("Manual swap changes active striker", () => {
    const s = start();

    swap(s);

    assert.equal(current(s).strikerId, "a2");
    assert.equal(current(s).nonStrikerId, "a1");
});

test("Manual swap adds no runs or balls", () => {
    const s = start();

    swap(s);

    assert.equal(current(s).runs, 0);
    assert.equal(current(s).legalBalls, 0);
});

test("Two manual swaps restore original ends", () => {
    const s = start();

    swap(s);
    swap(s);

    assert.equal(current(s).strikerId, "a1");
});

test("Runs credited to manually selected striker", () => {
    const s = start();

    swap(s);
    score(s, 2);

    assert.equal(current(s).batting.a2.runs, 2);
    assert.equal(current(s).batting.a1.runs, 0);
});

test("Single after manual swap rotates strike", () => {
    const s = start();

    swap(s);
    score(s, 1);

    assert.equal(current(s).strikerId, "a1");
});

test("Wide after manual swap preserves ends", () => {
    const s = start();

    swap(s);

    score(s, 0, {
        deliveryType: "wide"
    });

    assert.equal(current(s).strikerId, "a2");
    assert.equal(current(s).legalBalls, 0);
});

test("Wide with running single rotates strike", () => {
    const s = start();

    swap(s);

    score(s, 1, {
        deliveryType: "wide"
    });

    assert.equal(current(s).strikerId, "a1");
    assert.equal(current(s).runs, 2);
});

test("Manual swap survives historical replay", () => {
    const s = start();

    swap(s);
    score(s, 2);

    const restored = replay(s);

    assert.equal(restored.strikerId, "a2");
    assert.equal(restored.batting.a2.runs, 2);
});

test("Manual swap without reason rejected", () => {
    const s = start();

    assert.throws(() =>
        apply(s, {
            type: "strike-change",
            reason: ""
        })
    );
});

test("Manual swap before sixth ball", () => {
    const s = start();

    fiveDots(s);
    swap(s);
    score(s);

    assert.equal(current(s).legalBalls, 6);
    assert.equal(current(s).strikerId, "a1");
    assert.equal(current(s).status, "awaiting-bowler");
});

// ========================================
// D2F.3 — COMBINED UMPIRE DECISIONS
// ========================================

test("Short run awards correct score", () => {
    const s = start();

    shortRun(s);

    assert.equal(current(s).runs, 2);
    assert.equal(current(s).legalBalls, 1);
});

test("Short run preserves actual batting ends", () => {
    const s = start();

    shortRun(s);

    assert.equal(current(s).strikerId, "a2");
});

test("Short run followed by normal scoring", () => {
    const s = start();

    shortRun(s);
    score(s, 2);

    assert.equal(current(s).runs, 4);
    assert.equal(current(s).batting.a1.runs, 2);
    assert.equal(current(s).batting.a2.runs, 2);
});

test("Short run followed by overthrow", () => {
    const s = start();

    shortRun(s);
    overthrow(s);

    assert.equal(current(s).runs, 7);
    assert.equal(current(s).legalBalls, 2);
    assert.equal(current(s).strikerId, "a1");
});

test("Combined decisions credit correct batters", () => {
    const s = start();

    shortRun(s);
    overthrow(s);

    assert.equal(current(s).batting.a1.runs, 2);
    assert.equal(current(s).batting.a2.runs, 5);
});

test("Overthrow does not increase ordinary fours", () => {
    const s = start();

    shortRun(s);
    overthrow(s);

    assert.equal(current(s).batting.a2.fours, 0);
});

test("Overthrow followed by dead ball", () => {
    const s = start();

    overthrow(s);
    deadBall(s);

    assert.equal(current(s).runs, 5);
    assert.equal(current(s).legalBalls, 1);
    assert.equal(current(s).strikerId, "a2");
});

test("Dead ball followed by short run", () => {
    const s = start();

    deadBall(s);
    shortRun(s);

    assert.equal(current(s).runs, 2);
    assert.equal(current(s).legalBalls, 1);
});

test("All three umpire decisions in one innings", () => {
    const s = start();

    shortRun(s);
    overthrow(s);
    deadBall(s);

    assert.equal(current(s).runs, 7);
    assert.equal(current(s).legalBalls, 2);
    assert.equal(current(s).umpireDecisions.length, 3);
});

test("Dead ball excluded from over delivery count", () => {
    const s = start();

    shortRun(s);
    overthrow(s);
    deadBall(s);

    assert.equal(current(s).currentOver.length, 2);
    assert.equal(current(s).deliveries.length, 3);
});

test("Combined decisions preserve bowling totals", () => {
    const s = start();

    shortRun(s);
    overthrow(s);
    deadBall(s);

    assert.equal(current(s).bowling.b1.runs, 7);
    assert.equal(current(s).bowling.b1.balls, 2);
});

test("No-ball followed by dead ball preserves free hit", () => {
    const s = start();

    score(s, 0, {
        deliveryType: "no-ball"
    });

    deadBall(s);

    assert.equal(current(s).freeHit, true);
    assert.equal(current(s).runs, 1);
    assert.equal(current(s).legalBalls, 0);
});

test("Free hit survives dead ball and wide", () => {
    const s = start();

    score(s, 0, {
        deliveryType: "no-ball"
    });

    deadBall(s);

    score(s, 0, {
        deliveryType: "wide"
    });

    assert.equal(current(s).freeHit, true);
    assert.equal(current(s).runs, 2);
    assert.equal(current(s).legalBalls, 0);
});

test("Legal short-run delivery consumes free hit", () => {
    const s = start();

    score(s, 0, {
        deliveryType: "no-ball"
    });

    deadBall(s);
    shortRun(s);

    assert.equal(current(s).freeHit, false);
    assert.equal(current(s).runs, 3);
    assert.equal(current(s).legalBalls, 1);
});

test("Legal overthrow consumes free hit", () => {
    const s = start();

    score(s, 0, {
        deliveryType: "no-ball"
    });

    overthrow(s);

    assert.equal(current(s).freeHit, false);
    assert.equal(current(s).runs, 6);
    assert.equal(current(s).legalBalls, 1);
});

test("Wide short run preserves wide extra", () => {
    const s = start();

    shortRun(s, 3, 1, {
        deliveryType: "wide"
    });

    assert.equal(current(s).runs, 3);
    assert.equal(current(s).extras.wides, 3);
    assert.equal(current(s).legalBalls, 0);
});

test("No-ball overthrow preserves free hit", () => {
    const s = start();

    overthrow(s, 1, false, {
        deliveryType: "no-ball"
    });

    assert.equal(current(s).runs, 6);
    assert.equal(current(s).freeHit, true);
    assert.equal(current(s).legalBalls, 0);
});

test("Short run on sixth ball completes over", () => {
    const s = start();

    fiveDots(s);
    shortRun(s);

    assert.equal(current(s).legalBalls, 6);
    assert.equal(current(s).completedOvers.length, 1);
    assert.equal(current(s).strikerId, "a1");
});

test("Overthrow on sixth ball completes over", () => {
    const s = start();

    fiveDots(s);
    overthrow(s);

    assert.equal(current(s).legalBalls, 6);
    assert.equal(current(s).completedOvers[0].runs, 5);
    assert.equal(current(s).strikerId, "a1");
});

test("Dead ball cannot complete an over", () => {
    const s = start();

    fiveDots(s);
    deadBall(s);

    assert.equal(current(s).legalBalls, 5);
    assert.equal(current(s).completedOvers.length, 0);
});

test("Dead ball followed by sixth legal ball", () => {
    const s = start();

    fiveDots(s);
    deadBall(s);
    score(s);

    assert.equal(current(s).legalBalls, 6);
    assert.equal(current(s).completedOvers.length, 1);
});

test("Next bowler after combined decisions", () => {
    const s = start();

    fiveDots(s);
    deadBall(s);
    overthrow(s);

    apply(s, {
        type: "select-bowler",
        playerId: "b2"
    });

    score(s, 2);

    assert.equal(current(s).bowling.b1.runs, 5);
    assert.equal(current(s).bowling.b2.runs, 2);
    assert.equal(current(s).legalBalls, 7);
});

// ========================================
// REPLAY AND UNDO
// ========================================

test("Combined decisions replay same total", () => {
    const s = start();

    shortRun(s);
    overthrow(s);
    deadBall(s);
    swap(s);
    score(s, 2);

    const restored = replay(s);

    assert.equal(restored.runs, 9);
    assert.equal(restored.legalBalls, 3);
});

test("Combined replay preserves batting statistics", () => {
    const s = start();

    shortRun(s);
    overthrow(s);
    deadBall(s);

    const restored = replay(s);

    assert.deepEqual(
        restored.batting,
        current(s).batting
    );
});

test("Combined replay preserves bowling statistics", () => {
    const s = start();

    shortRun(s);
    overthrow(s);
    deadBall(s);

    assert.deepEqual(
        replay(s).bowling,
        current(s).bowling
    );
});

test("Combined replay preserves umpire audit count", () => {
    const s = start();

    shortRun(s);
    overthrow(s);
    deadBall(s);

    assert.equal(
        replay(s).umpireDecisions.length,
        3
    );
});

test("Replay-based undo removes latest overthrow", () => {
    const s = start();

    shortRun(s);
    overthrow(s);

    const result = replayValidatedEvents(
        match,
        s.events.slice(0, -1)
    );

    assert.equal(result.success, true);

    const innings = getCurrentInnings(result.state);

    assert.equal(innings.runs, 2);
    assert.equal(innings.legalBalls, 1);
    assert.equal(innings.umpireDecisions.length, 1);
});

test("Replay-based undo removes dead-ball audit", () => {
    const s = start();

    shortRun(s);
    deadBall(s);

    const result = replayValidatedEvents(
        match,
        s.events.slice(0, -1)
    );

    assert.equal(result.success, true);

    const innings = getCurrentInnings(result.state);

    assert.equal(innings.runs, 2);
    assert.equal(innings.umpireDecisions.length, 1);
});

test("Replay-based undo restores original strike", () => {
    const s = start();

    swap(s);

    const result = replayValidatedEvents(
        match,
        s.events.slice(0, -1)
    );

    assert.equal(result.success, true);

    assert.equal(
        getCurrentInnings(result.state).strikerId,
        "a1"
    );
});

test("Invalid participant after strike change rejected", () => {
    const s = start();

    swap(s);

    assert.throws(() =>
        score(s, 1, {
            participants: {
                strikerId: "a1",
                nonStrikerId: "a2",
                bowlerId: "b1"
            }
        })
    );
});

test("Failed delivery leaves session unchanged", () => {
    const s = start();

    shortRun(s);

    const before = JSON.stringify(s);

    assert.throws(() =>
        score(s, -1)
    );

    assert.equal(JSON.stringify(s), before);
});

// ========================================
// RESULTS
// ========================================

console.log("\n====================================");
console.log("COMBINED UMPIRE REGRESSION RESULTS");
console.log("====================================");
console.log("Total: ", passed + failed);
console.log("Passed:", passed);
console.log("Failed:", failed);
console.log("====================================");

if (failed > 0) {
    process.exitCode = 1;
}
