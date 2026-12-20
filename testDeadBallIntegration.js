
import assert from "node:assert/strict";

import {
    prepareDeadBallDecision
} from "./src/utils/deadBallEngine.js";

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
        console.log("PASS:", name);
    } catch (error) {
        failed++;
        console.error("FAIL:", name);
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
        id: "ball-1",
        type: "delivery",
        deliveryType: "normal",
        runs: 3,
        completedRuns: 3,
        boundary: null,
        wicket: null,
        shot: null,
        noBallRunsType: "bat",
        participants: { ...participants },
        ...overrides
    };
}

function deadBall(event = delivery(), overrides = {}) {
    return prepareDeadBallDecision({
        delivery: event,

        decision: {
            type: "dead-ball",
            deliveryId: event.id,
            mode: "cancel-delivery",
            reason: "Umpire declared dead ball",
            umpireApproved: true,
            countsAsBall: false,
            retainWicket: false,
            retainedRuns: 0,
            strikerId: event.participants.strikerId,
            nonStrikerId: event.participants.nonStrikerId,
            ...overrides
        }
    });
}

function retained(event = delivery(), overrides = {}) {
    return deadBall(event, {
        mode: "retain-umpire-awarded-score",
        countsAsBall: true,
        retainedRuns: 2,
        ...overrides
    });
}

function calculate(event, rules = {}, freeHit = false) {
    return calculateDelivery(
        {
            ...event,
            type: event.deliveryType
        },
        rules,
        freeHit
    );
}

// ========================================
// DELIVERY CALCULATION
// ========================================

test("Cancelled delivery scores zero", () => {
    const result = calculate(deadBall());

    assert.equal(result.totalRuns, 0);
    assert.equal(result.batterRuns, 0);
    assert.equal(result.bowlerRuns, 0);
});

test("Cancelled delivery consumes no ball", () => {
    const result = calculate(deadBall());

    assert.equal(result.legalBall, false);
    assert.equal(result.ballFaced, false);
});

test("Cancelled delivery preserves free hit", () => {
    assert.equal(
        calculate(deadBall(), {}, true).freeHitAfter,
        true
    );
});

test("Cancelled delivery is not a dot ball", () => {
    assert.equal(
        calculate(deadBall()).isDotBall,
        false
    );
});

test("Cancelled wicket has no wicket credit", () => {
    const result = calculate(
        deadBall(delivery({
            runs: 0,
            completedRuns: 0,
            wicket: {
                type: "bowled",
                playerId: "a1"
            }
        }))
    );

    assert.equal(result.wicketCount, 0);
    assert.equal(result.bowlerWicket, 0);
});

test("Cancelled boundary has no boundary credit", () => {
    const result = calculate(
        deadBall(delivery({
            runs: 6,
            completedRuns: 0,
            boundary: 6
        }))
    );

    assert.equal(result.totalRuns, 0);
    assert.equal(result.isSix, false);
});

test("Retained ordinary runs credited correctly", () => {
    const result = calculate(retained());

    assert.equal(result.totalRuns, 2);
    assert.equal(result.batterRuns, 2);
    assert.equal(result.bowlerRuns, 2);
    assert.equal(result.legalBall, true);
});

test("Retained legal delivery consumes free hit", () => {
    assert.equal(
        calculate(retained(), {}, true).freeHitAfter,
        false
    );
});

test("Retained dot ball counts normally", () => {
    const result = calculate(
        retained(delivery(), {
            retainedRuns: 0
        })
    );

    assert.equal(result.isDotBall, true);
    assert.equal(result.ballFaced, true);
});

test("Wide penalty preserved", () => {
    const result = calculate(
        retained(
            delivery({ deliveryType: "wide" }),
            {
                countsAsBall: false,
                retainedRuns: 0
            }
        )
    );

    assert.equal(result.totalRuns, 1);
    assert.equal(result.extras.wides, 1);
    assert.equal(result.legalBall, false);
});

test("Wide with retained runs", () => {
    const result = calculate(
        retained(
            delivery({ deliveryType: "wide" }),
            { countsAsBall: false }
        )
    );

    assert.equal(result.totalRuns, 3);
    assert.equal(result.extras.wides, 3);
    assert.equal(result.batterRuns, 0);
});

test("No-ball penalty creates free hit", () => {
    const result = calculate(
        retained(
            delivery({ deliveryType: "no-ball" }),
            {
                countsAsBall: false,
                retainedRuns: 0
            }
        )
    );

    assert.equal(result.totalRuns, 1);
    assert.equal(result.extras.noBalls, 1);
    assert.equal(result.freeHitAfter, true);
    assert.equal(result.legalBall, false);
});

test("No-ball with retained batting runs", () => {
    const result = calculate(
        retained(
            delivery({ deliveryType: "no-ball" }),
            { countsAsBall: false }
        )
    );

    assert.equal(result.totalRuns, 3);
    assert.equal(result.batterRuns, 2);
    assert.equal(result.bowlerRuns, 3);
});

test("No-ball with retained byes", () => {
    const result = calculate(
        retained(
            delivery({
                deliveryType: "no-ball",
                noBallRunsType: "bye"
            }),
            { countsAsBall: false }
        )
    );

    assert.equal(result.totalRuns, 3);
    assert.equal(result.extras.byes, 2);
    assert.equal(result.extras.noBalls, 1);
    assert.equal(result.bowlerRuns, 1);
});

test("Retained byes credited correctly", () => {
    const result = calculate(
        retained(delivery({ deliveryType: "bye" }))
    );

    assert.equal(result.extras.byes, 2);
    assert.equal(result.batterRuns, 0);
    assert.equal(result.bowlerRuns, 0);
});

test("Retained leg byes credited correctly", () => {
    const result = calculate(
        retained(delivery({
            deliveryType: "leg-bye"
        }))
    );

    assert.equal(result.extras.legByes, 2);
    assert.equal(result.bowlerRuns, 0);
});

test("Confirmed ends override run parity", () => {
    const result = calculate(
        retained(delivery(), {
            strikerId: "a2",
            nonStrikerId: "a1"
        })
    );

    assert.equal(result.rotateStrike, true);
});

test("Custom wide penalty preserved", () => {
    const result = calculate(
        retained(
            delivery({ deliveryType: "wide" }),
            { countsAsBall: false }
        ),
        { wideRuns: 2 }
    );

    assert.equal(result.totalRuns, 4);
});

test("Conflicting custom ball count rejected", () => {
    const event = retained(
        delivery({ deliveryType: "wide" }),
        { countsAsBall: false }
    );

    assert.throws(() =>
        calculate(event, { wideExtraBall: false })
    );
});

test("Tampered runs rejected by validation", () => {
    const event = retained();

    event.runs = 3;

    assert.throws(() =>
        validateDeliveryRuns(event)
    );
});

test("Tampered approval rejected", () => {
    const event = deadBall();

    event.deadBallDecision.decision.umpireApproved =
        false;

    assert.throws(() => calculate(event));
});

// ========================================
// MATCH FIXTURE
// ========================================

const match = {
    id: "dead-ball-integration",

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

            players: [
                { id: "a1", name: "A1" },
                { id: "a2", name: "A2" },
                { id: "a3", name: "A3" }
            ]
        },

        teamB: {
            teamId: 2,
            teamName: "Team B",
            wicketkeeperId: "b3",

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

function apply(state, event) {
    return applyValidatedEvent(
        match,
        state,
        event
    ).state;
}

function dot(id) {
    return delivery({
        id,
        runs: 0,
        completedRuns: 0
    });
}

// ========================================
// INNINGS INTEGRATION
// ========================================

test("Cancelled delivery preserves innings score", () => {
    const innings = getCurrentInnings(
        apply(start(), deadBall())
    );

    assert.equal(innings.runs, 0);
    assert.equal(innings.legalBalls, 0);
    assert.equal(innings.wickets, 0);
});

test("Cancelled delivery preserves player stats", () => {
    const innings = getCurrentInnings(
        apply(start(), deadBall())
    );

    assert.equal(innings.batting.a1.runs, 0);
    assert.equal(innings.batting.a1.balls, 0);
    assert.equal(innings.batting.a1.dots, 0);
    assert.equal(innings.bowling.b1.balls, 0);
    assert.equal(innings.bowling.b1.runs, 0);
});

test("Cancelled delivery excluded from current over", () => {
    const innings = getCurrentInnings(
        apply(start(), deadBall())
    );

    assert.equal(innings.currentOver.length, 0);
    assert.equal(innings.deliveries.length, 1);
});

test("Original delivery retained in history", () => {
    const innings = getCurrentInnings(
        apply(start(), deadBall())
    );

    assert.equal(
        innings.deliveries[0]
            .deadBallDecision.originalDelivery.runs,
        3
    );
});

test("Dead-ball umpire audit recorded", () => {
    const innings = getCurrentInnings(
        apply(start(), deadBall())
    );

    assert.equal(innings.umpireDecisions.length, 1);

    assert.equal(
        innings.umpireDecisions[0].type,
        "dead-ball"
    );

    assert.equal(
        innings.umpireDecisions[0].deliveryId,
        "ball-1"
    );
});

test("Retained runs update player statistics", () => {
    const innings = getCurrentInnings(
        apply(start(), retained())
    );

    assert.equal(innings.runs, 2);
    assert.equal(innings.legalBalls, 1);
    assert.equal(innings.batting.a1.runs, 2);
    assert.equal(innings.batting.a1.balls, 1);
    assert.equal(innings.bowling.b1.runs, 2);
});

test("Confirmed batting ends applied", () => {
    const innings = getCurrentInnings(
        apply(
            start(),
            retained(delivery(), {
                strikerId: "a2",
                nonStrikerId: "a1"
            })
        )
    );

    assert.equal(innings.strikerId, "a2");
    assert.equal(innings.nonStrikerId, "a1");
});

test("Cancelled sixth delivery does not end over", () => {
    let state = start();

    for (let i = 0; i < 5; i++) {
        state = apply(state, dot("dot-" + i));
    }

    state = apply(state, deadBall());

    const innings = getCurrentInnings(state);

    assert.equal(innings.legalBalls, 5);
    assert.equal(innings.completedOvers.length, 0);
    assert.equal(innings.status, "scoring");
});

test("Retained sixth delivery completes over", () => {
    let state = start();

    for (let i = 0; i < 5; i++) {
        state = apply(state, dot("dot-" + i));
    }

    state = apply(state, retained());

    const innings = getCurrentInnings(state);

    assert.equal(innings.legalBalls, 6);
    assert.equal(innings.completedOvers.length, 1);
    assert.equal(innings.completedOvers[0].runs, 2);
    assert.equal(innings.status, "awaiting-bowler");
});

test("Confirmed ends applied before over rotation", () => {
    let state = start();

    for (let i = 0; i < 5; i++) {
        state = apply(state, dot("dot-" + i));
    }

    state = apply(
        state,
        retained(delivery(), {
            strikerId: "a2",
            nonStrikerId: "a1"
        })
    );

    const innings = getCurrentInnings(state);

    assert.equal(innings.strikerId, "a1");
    assert.equal(innings.nonStrikerId, "a2");
});

test("Free hit survives cancelled delivery in innings", () => {
    let state = start();

    state = apply(
        state,
        delivery({
            id: "nb-1",
            deliveryType: "no-ball",
            runs: 0,
            completedRuns: 0
        })
    );

    state = apply(state, deadBall());

    const innings = getCurrentInnings(state);

    assert.equal(innings.freeHit, true);
    assert.equal(innings.legalBalls, 0);
    assert.equal(innings.runs, 1);
});

test("Retained wide included in over totals", () => {
    const innings = getCurrentInnings(
        apply(
            start(),
            retained(
                delivery({ deliveryType: "wide" }),
                { countsAsBall: false }
            )
        )
    );

    assert.equal(innings.runs, 3);
    assert.equal(innings.extras.wides, 3);
    assert.equal(innings.legalBalls, 0);
    assert.equal(innings.currentOver.length, 1);
    assert.equal(innings.currentOverBowlerRuns, 3);
});

test("Cancelled catch removes fielding credit", () => {
    const event = deadBall(delivery({
        runs: 0,
        completedRuns: 0,

        wicket: {
            type: "caught",
            playerId: "a1",
            fielderId: "b2"
        }
    }));

    const innings = getCurrentInnings(
        apply(start(), event)
    );

    assert.equal(innings.wickets, 0);
    assert.equal(innings.fielding.b2.catches, 0);
    assert.equal(innings.bowling.b1.wickets, 0);
    assert.equal(innings.batting.a1.status, "batting");
});

// ========================================
// HISTORICAL REPLAY
// ========================================

test("Historical replay preserves dead-ball ruling", () => {
    const replay = replayValidatedEvents(
        match,
        [openers, deadBall(), dot("next-ball")]
    );

    assert.equal(replay.success, true);

    const innings = getCurrentInnings(replay.state);

    assert.equal(innings.legalBalls, 1);
    assert.equal(innings.deliveries.length, 2);
    assert.equal(innings.umpireDecisions.length, 1);
});

test("Replay detects changed striker conflict", () => {
    const replay = replayValidatedEvents(
        match,
        [
            openers,

            retained(delivery(), {
                strikerId: "a2",
                nonStrikerId: "a1"
            }),

            dot("next-ball")
        ]
    );

    assert.equal(replay.success, false);
    assert.equal(replay.failedEventIndex, 2);
});

test("Replay accepts correct subsequent striker", () => {
    const replay = replayValidatedEvents(
        match,
        [
            openers,

            retained(delivery(), {
                strikerId: "a2",
                nonStrikerId: "a1"
            }),

            delivery({
                id: "next-ball",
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

    assert.equal(
        getCurrentInnings(replay.state).runs,
        3
    );
});

test("Incorrect original bowler rejected", () => {
    const event = deadBall(delivery({
        participants: {
            ...participants,
            bowlerId: "b2"
        }
    }));

    assert.throws(() => apply(start(), event));
});

test("Historical cancellation removes previous runs", () => {
    const original = delivery();

    const before = replayValidatedEvents(
        match,
        [openers, original]
    );

    const after = replayValidatedEvents(
        match,
        [openers, deadBall(original)]
    );

    assert.equal(before.success, true);
    assert.equal(after.success, true);

    assert.equal(
        getCurrentInnings(before.state).runs,
        3
    );

    assert.equal(
        getCurrentInnings(after.state).runs,
        0
    );
});

test("Ordinary delivery remains unaffected", () => {
    const innings = getCurrentInnings(
        apply(start(), delivery())
    );

    assert.equal(innings.runs, 3);
    assert.equal(innings.legalBalls, 1);
    assert.equal(innings.strikerId, "a2");
    assert.equal(innings.umpireDecisions.length, 0);
});

console.log("\n====================================");
console.log("DEAD BALL INTEGRATION TEST RESULTS");
console.log("====================================");
console.log("Total: ", passed + failed);
console.log("Passed:", passed);
console.log("Failed:", failed);
console.log("====================================");

if (failed > 0) {
    process.exitCode = 1;
}
