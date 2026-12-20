
import assert from "node:assert/strict";

import {
    prepareOverthrow
} from "./src/utils/overthrowEngine.js";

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
        runs: 2,
        completedRuns: 2,
        boundary: null,
        noBallRunsType: "bat",
        participants: { ...participants },
        ...overrides
    };
}

function overthrow(
    event = delivery(),
    options = {}
) {
    return prepareOverthrow({
        delivery: event,
        mode: "boundary",
        completedRuns: 2,
        crossedAtThrow: false,
        reason: "Umpire confirmed overthrow",
        umpireApproved: true,
        ...options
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

test("Six runs credited to batter", () => {
    const result = calculate(overthrow());

    assert.equal(result.totalRuns, 6);
    assert.equal(result.batterRuns, 6);
    assert.equal(result.bowlerRuns, 6);
    assert.equal(result.legalBall, true);
});

test("Six overthrow runs are not a six", () => {
    assert.equal(
        calculate(overthrow()).isSix,
        false
    );
});

test("Four overthrow runs are not a four", () => {
    const result = calculate(
        overthrow(delivery(), {
            completedRuns: 0
        })
    );

    assert.equal(result.totalRuns, 4);
    assert.equal(result.isFour, false);
});

test("Seven runs including crossing", () => {
    const result = calculate(
        overthrow(delivery(), {
            crossedAtThrow: true
        })
    );

    assert.equal(result.totalRuns, 7);
    assert.equal(result.rotateStrike, true);
});

test("Even running credit preserves strike", () => {
    assert.equal(
        calculate(overthrow()).rotateStrike,
        false
    );
});

test("Wide with overthrow boundary", () => {
    const result = calculate(
        overthrow(delivery({
            deliveryType: "wide"
        }))
    );

    assert.equal(result.totalRuns, 7);
    assert.equal(result.extras.wides, 7);
    assert.equal(result.batterRuns, 0);
    assert.equal(result.bowlerRuns, 7);
    assert.equal(result.legalBall, false);
});

test("No-ball with overthrow boundary", () => {
    const result = calculate(
        overthrow(delivery({
            deliveryType: "no-ball"
        }))
    );

    assert.equal(result.totalRuns, 7);
    assert.equal(result.batterRuns, 6);
    assert.equal(result.extras.noBalls, 1);
    assert.equal(result.bowlerRuns, 7);
    assert.equal(result.freeHitAfter, true);
    assert.equal(result.legalBall, false);
});

test("No-ball with bye overthrow", () => {
    const result = calculate(
        overthrow(delivery({
            deliveryType: "no-ball",
            noBallRunsType: "bye"
        }))
    );

    assert.equal(result.totalRuns, 7);
    assert.equal(result.extras.byes, 6);
    assert.equal(result.extras.noBalls, 1);
    assert.equal(result.bowlerRuns, 1);
    assert.equal(result.batterRuns, 0);
});

test("Bye overthrow attribution", () => {
    const result = calculate(
        overthrow(delivery({
            deliveryType: "bye"
        }))
    );

    assert.equal(result.extras.byes, 6);
    assert.equal(result.bowlerRuns, 0);
});

test("Leg-bye overthrow attribution", () => {
    const result = calculate(
        overthrow(delivery({
            deliveryType: "leg-bye"
        }))
    );

    assert.equal(result.extras.legByes, 6);
    assert.equal(result.batterRuns, 0);
    assert.equal(result.bowlerRuns, 0);
});

test("Custom wide penalty preserved", () => {
    const result = calculate(
        overthrow(delivery({
            deliveryType: "wide"
        })),
        { wideRuns: 2 }
    );

    assert.equal(result.totalRuns, 8);
});

test("Free hit persists after wide overthrow", () => {
    const result = calculate(
        overthrow(delivery({
            deliveryType: "wide"
        })),
        {},
        true
    );

    assert.equal(result.freeHitAfter, true);
});

test("Legal overthrow delivery consumes free hit", () => {
    assert.equal(
        calculate(overthrow(), {}, true).freeHitAfter,
        false
    );
});

test("Running overthrow without boundary", () => {
    const result = calculate(
        overthrow(delivery(), {
            mode: "running",
            completedRuns: 3
        })
    );

    assert.equal(result.totalRuns, 3);
    assert.equal(result.rotateStrike, true);
});

test("Valid overthrow passes scoring validation", () => {
    assert.equal(
        validateDeliveryRuns(overthrow()),
        true
    );
});

test("Unapproved overthrow rejected", () => {
    const event = overthrow();
    event.overthrow.umpireApproved = false;

    assert.throws(() => calculate(event));
});

test("Tampered score rejected", () => {
    const event = overthrow();
    event.runs = 8;

    assert.throws(() =>
        validateDeliveryRuns(event)
    );
});

test("Tampered batting ends rejected", () => {
    const event = overthrow();

    event.overthrow.battingEnds.strikerId = "a3";

    assert.throws(() => calculate(event));
});

test("Ordinary mismatched running runs rejected", () => {
    assert.throws(() =>
        validateDeliveryRuns(delivery({
            runs: 6,
            completedRuns: 2
        }))
    );
});

const match = {
    id: "overthrow-integration",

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

function apply(state, event) {
    return applyValidatedEvent(
        match,
        state,
        event
    ).state;
}

test("Innings and player statistics updated", () => {
    const innings = getCurrentInnings(
        apply(start(), overthrow())
    );

    assert.equal(innings.runs, 6);
    assert.equal(innings.legalBalls, 1);
    assert.equal(innings.batting.a1.runs, 6);
    assert.equal(innings.batting.a1.sixes, 0);
    assert.equal(innings.batting.a1.fours, 0);
    assert.equal(innings.bowling.b1.runs, 6);
});

test("Overthrow crossing changes striker", () => {
    const innings = getCurrentInnings(
        apply(
            start(),
            overthrow(delivery(), {
                crossedAtThrow: true
            })
        )
    );

    assert.equal(innings.strikerId, "a2");
    assert.equal(innings.nonStrikerId, "a1");
});

test("Overthrow stored in delivery history", () => {
    const innings = getCurrentInnings(
        apply(start(), overthrow())
    );

    assert.equal(
        innings.deliveries[0].overthrow.awardedRuns,
        6
    );

    assert.equal(
        innings.deliveries[0].completedRuns,
        2
    );
});

test("Overthrow stored in umpire decisions", () => {
    const innings = getCurrentInnings(
        apply(start(), overthrow())
    );

    assert.equal(innings.umpireDecisions.length, 1);

    assert.equal(
        innings.umpireDecisions[0].type,
        "overthrow"
    );

    assert.equal(
        innings.umpireDecisions[0].deliveryId,
        "ball-1"
    );
});

test("End-of-over rotation and summary", () => {
    let state = start();

    for (let i = 0; i < 5; i++) {
        state = apply(
            state,
            delivery({
                id: "dot-" + i,
                runs: 0,
                completedRuns: 0
            })
        );
    }

    state = apply(
        state,
        overthrow(delivery(), {
            crossedAtThrow: true
        })
    );

    const innings = getCurrentInnings(state);

    assert.equal(innings.runs, 7);
    assert.equal(innings.legalBalls, 6);
    assert.equal(innings.strikerId, "a1");
    assert.equal(innings.status, "awaiting-bowler");
    assert.equal(innings.completedOvers[0].runs, 7);
});

test("Historical replay reproduces overthrow", () => {
    const replay = replayValidatedEvents(
        match,
        [openers, overthrow()]
    );

    assert.equal(replay.success, true);

    assert.equal(
        getCurrentInnings(replay.state).runs,
        6
    );
});

test("Replay detects participant conflict", () => {
    const replay = replayValidatedEvents(
        match,
        [
            openers,
            overthrow(delivery(), {
                crossedAtThrow: true
            }),
            delivery({
                id: "ball-2",
                runs: 0,
                completedRuns: 0
            })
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
            overthrow(delivery(), {
                crossedAtThrow: true
            }),
            delivery({
                id: "ball-2",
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
        8
    );
});

test("Wrong bowler rejected", () => {
    const event = overthrow();

    event.participants.bowlerId = "b2";

    assert.throws(() => apply(start(), event));
});

test("Winning overthrow requires timing confirmation", () => {
    const state = start();

    getCurrentInnings(state).target = 5;

    assert.throws(
        () => apply(state, overthrow()),
        /Confirm that the overthrow boundary/
    );
});

test("Non-winning chase overthrow accepted", () => {
    const state = start();

    getCurrentInnings(state).target = 10;

    const innings = getCurrentInnings(
        apply(state, overthrow())
    );

    assert.equal(innings.runs, 6);
    assert.equal(innings.status, "scoring");
});


// ========================================
// D2F.4 — WINNING OVERTHROW BOUNDARIES
// ========================================

function startChase(firstScore = 4, customMatch = match) {
    let state = createInitialScore(customMatch);
    const events = [];

    function record(event) {
        const result = applyValidatedEvent(
            customMatch,
            state,
            event
        );

        state = result.state;
        events.push(result.event);
    }

    record(openers);

    for (let i = 0; i < 12; i++) {
        if (i === 6) {
            record({
                type: "select-bowler",
                playerId: "b2"
            });
        }

        const innings = getCurrentInnings(state);

        const runs = i === 0 ? firstScore : 0;

        record(delivery({
            id: "first-" + i,
            runs,
            completedRuns: runs,

            participants: {
                strikerId: innings.strikerId,
                nonStrikerId: innings.nonStrikerId,
                bowlerId: innings.bowlerId
            }
        }));
    }

    assert.equal(state.status, "innings-break");

    record({
        type: "start-second-innings"
    });

    record({
        type: "select-openers",
        strikerId: "b1",
        nonStrikerId: "b2",
        bowlerId: "a1"
    });

    return {
        state,
        events,
        match: customMatch
    };
}

function chaseDelivery(chase, overrides = {}) {
    const innings = getCurrentInnings(chase.state);

    return delivery({
        id: "chase-" + chase.events.length,

        participants: {
            strikerId: innings.strikerId,
            nonStrikerId: innings.nonStrikerId,
            bowlerId: innings.bowlerId
        },

        ...overrides
    });
}

function winningBoundary(
    chase,
    options = {},
    overrides = {}
) {
    return overthrow(
        chaseDelivery(chase, overrides),
        {
            boundaryReachedBeforeWinningRun: true,
            ...options
        }
    );
}

function recordChase(chase, event) {
    const result = applyValidatedEvent(
        chase.match,
        chase.state,
        event
    );

    chase.state = result.state;
    chase.events.push(result.event);

    return getCurrentInnings(chase.state);
}

test("Winning overthrow may exceed target", () => {
    const chase = startChase(4);

    const innings = recordChase(
        chase,
        winningBoundary(chase)
    );

    assert.equal(innings.target, 5);
    assert.equal(innings.runs, 6);
    assert.equal(chase.state.status, "completed");
    assert.equal(innings.endReason, "target-reached");
});

test("Winning overthrow produces correct winner", () => {
    const chase = startChase(4);

    recordChase(chase, winningBoundary(chase));

    assert.equal(chase.state.result.type, "win");
    assert.equal(chase.state.result.winnerTeamId, 2);
    assert.equal(chase.state.result.margin, 2);
    assert.equal(chase.state.result.marginType, "wickets");
});

test("Overthrow exactly reaches target", () => {
    const chase = startChase(5);

    const innings = recordChase(
        chase,
        winningBoundary(chase)
    );

    assert.equal(innings.runs, 6);
    assert.equal(chase.state.status, "completed");
});

test("Non-winning overthrow continues chase", () => {
    const chase = startChase(6);

    const innings = recordChase(
        chase,
        winningBoundary(chase)
    );

    assert.equal(innings.runs, 6);
    assert.equal(innings.target, 7);
    assert.equal(chase.state.status, "scoring");
});

test("Winning boundary includes crossing credit", () => {
    const chase = startChase(4);

    const innings = recordChase(
        chase,
        winningBoundary(chase, {
            completedRuns: 1,
            crossedAtThrow: true
        })
    );

    assert.equal(innings.runs, 6);
    assert.equal(chase.state.status, "completed");
});

test("Winning overthrow with zero completed runs", () => {
    const chase = startChase(0);

    const innings = recordChase(
        chase,
        winningBoundary(chase, {
            completedRuns: 0
        })
    );

    assert.equal(innings.runs, 4);
    assert.equal(chase.state.status, "completed");
});

test("Winning run before throw rejects boundary", () => {
    const chase = startChase(1);

    assert.throws(
        () => recordChase(
            chase,
            winningBoundary(chase)
        ),
        /Target already reached/
    );
});

test("Winning wide before throw rejects boundary", () => {
    const chase = startChase(0);

    assert.throws(
        () => recordChase(
            chase,
            winningBoundary(
                chase,
                { completedRuns: 0 },
                { deliveryType: "wide" }
            )
        ),
        /Target already reached/
    );
});

test("Winning no-ball before throw rejects boundary", () => {
    const chase = startChase(0);

    assert.throws(
        () => recordChase(
            chase,
            winningBoundary(
                chase,
                { completedRuns: 0 },
                { deliveryType: "no-ball" }
            )
        ),
        /Target already reached/
    );
});

test("Winning wide overthrow preserves extras", () => {
    const chase = startChase(4);

    const innings = recordChase(
        chase,
        winningBoundary(
            chase,
            {},
            { deliveryType: "wide" }
        )
    );

    assert.equal(innings.runs, 7);
    assert.equal(innings.extras.wides, 7);
    assert.equal(innings.legalBalls, 0);
    assert.equal(innings.batting.b1.runs, 0);
    assert.equal(innings.bowling.a1.runs, 7);
});

test("Winning no-ball overthrow preserves attribution", () => {
    const chase = startChase(4);

    const innings = recordChase(
        chase,
        winningBoundary(
            chase,
            {},
            { deliveryType: "no-ball" }
        )
    );

    assert.equal(innings.runs, 7);
    assert.equal(innings.extras.noBalls, 1);
    assert.equal(innings.batting.b1.runs, 6);
    assert.equal(innings.bowling.a1.runs, 7);
    assert.equal(innings.legalBalls, 0);
});

test("Winning bye overthrow preserves attribution", () => {
    const chase = startChase(4);

    const innings = recordChase(
        chase,
        winningBoundary(
            chase,
            {},
            { deliveryType: "bye" }
        )
    );

    assert.equal(innings.runs, 6);
    assert.equal(innings.extras.byes, 6);
    assert.equal(innings.batting.b1.runs, 0);
    assert.equal(innings.bowling.a1.runs, 0);
    assert.equal(innings.legalBalls, 1);
});

test("Winning leg-bye overthrow preserves attribution", () => {
    const chase = startChase(4);

    const innings = recordChase(
        chase,
        winningBoundary(
            chase,
            {},
            { deliveryType: "leg-bye" }
        )
    );

    assert.equal(innings.extras.legByes, 6);
    assert.equal(innings.bowling.a1.runs, 0);
});

test("Winning no-ball bye overthrow preserves attribution", () => {
    const chase = startChase(4);

    const innings = recordChase(
        chase,
        winningBoundary(
            chase,
            {},
            {
                deliveryType: "no-ball",
                noBallRunsType: "bye"
            }
        )
    );

    assert.equal(innings.runs, 7);
    assert.equal(innings.extras.byes, 6);
    assert.equal(innings.extras.noBalls, 1);
    assert.equal(innings.bowling.a1.runs, 1);
    assert.equal(innings.batting.b1.runs, 0);
});

test("Winning overthrow does not count as ordinary six", () => {
    const chase = startChase(4);

    const innings = recordChase(
        chase,
        winningBoundary(chase)
    );

    assert.equal(innings.batting.b1.runs, 6);
    assert.equal(innings.batting.b1.sixes, 0);
    assert.equal(innings.batting.b1.fours, 0);
});

test("Winning boundary confirmation stored in audit", () => {
    const chase = startChase(4);

    const innings = recordChase(
        chase,
        winningBoundary(chase)
    );

    assert.equal(
        innings.umpireDecisions[0]
            .boundaryReachedBeforeWinningRun,
        true
    );

    assert.equal(
        innings.deliveries[0].overthrow
            .boundaryReachedBeforeWinningRun,
        true
    );
});

test("Explicitly false timing confirmation rejected", () => {
    const chase = startChase(4);

    assert.throws(
        () => recordChase(
            chase,
            winningBoundary(chase, {
                boundaryReachedBeforeWinningRun: false
            })
        ),
        /Confirm that the overthrow boundary/
    );
});

test("Non-boolean timing confirmation rejected", () => {
    const chase = startChase(4);

    assert.throws(
        () => winningBoundary(chase, {
            boundaryReachedBeforeWinningRun: "yes"
        }),
        /Invalid winning boundary confirmation/
    );
});

test("Ordinary excessive running remains rejected", () => {
    const chase = startChase(0);

    assert.throws(
        () => recordChase(
            chase,
            chaseDelivery(chase, {
                runs: 2,
                completedRuns: 2
            })
        ),
        /Record only the runs/
    );
});

test("Ordinary winning run remains supported", () => {
    const chase = startChase(0);

    const innings = recordChase(
        chase,
        chaseDelivery(chase, {
            runs: 1,
            completedRuns: 1
        })
    );

    assert.equal(innings.runs, 1);
    assert.equal(chase.state.status, "completed");
});

test("Winning overthrow replay reproduces result", () => {
    const chase = startChase(4);

    recordChase(chase, winningBoundary(chase));

    const replay = replayValidatedEvents(
        chase.match,
        chase.events
    );

    assert.equal(replay.success, true);
    assert.deepEqual(
        replay.state.result,
        chase.state.result
    );

    assert.equal(
        getCurrentInnings(replay.state).runs,
        6
    );
});

test("Undo winning overthrow reopens chase", () => {
    const chase = startChase(4);

    recordChase(chase, winningBoundary(chase));

    const replay = replayValidatedEvents(
        chase.match,
        chase.events.slice(0, -1)
    );

    assert.equal(replay.success, true);
    assert.equal(replay.state.status, "scoring");
    assert.equal(replay.state.result, null);

    assert.equal(
        getCurrentInnings(replay.state).runs,
        0
    );
});

test("Further scoring after winning overthrow rejected", () => {
    const chase = startChase(4);

    recordChase(chase, winningBoundary(chase));

    assert.throws(
        () => recordChase(
            chase,
            chaseDelivery(chase)
        )
    );
});

test("Winning overthrow on sixth legal ball", () => {
    const chase = startChase(4);

    for (let i = 0; i < 5; i++) {
        recordChase(
            chase,
            chaseDelivery(chase, {
                runs: 0,
                completedRuns: 0
            })
        );
    }

    const innings = recordChase(
        chase,
        winningBoundary(chase)
    );

    assert.equal(innings.legalBalls, 6);
    assert.equal(innings.completedOvers.length, 1);
    assert.equal(chase.state.status, "completed");
});

test("Custom wide penalty ends chase before boundary", () => {
    const customMatch = JSON.parse(
        JSON.stringify(match)
    );

    customMatch.rulesSnapshot.extrasRules.wideRuns = 2;

    const chase = startChase(1, customMatch);

    assert.throws(
        () => recordChase(
            chase,
            winningBoundary(
                chase,
                { completedRuns: 0 },
                { deliveryType: "wide" }
            )
        ),
        /Target already reached/
    );
});

test("Winning legal overthrow consumes free hit", () => {
    const chase = startChase(5);

    recordChase(
        chase,
        chaseDelivery(chase, {
            deliveryType: "no-ball",
            runs: 0,
            completedRuns: 0
        })
    );

    assert.equal(
        getCurrentInnings(chase.state).freeHit,
        true
    );

    const innings = recordChase(
        chase,
        winningBoundary(chase)
    );

    assert.equal(innings.freeHit, false);
    assert.equal(innings.runs, 7);
    assert.equal(chase.state.status, "completed");
});

test("Crossing alone is not a completed winning run", () => {
    const chase = startChase(0);

    const innings = recordChase(
        chase,
        winningBoundary(chase, {
            completedRuns: 0,
            crossedAtThrow: true
        })
    );

    assert.equal(innings.runs, 5);
    assert.equal(chase.state.status, "completed");
});

console.log("\n====================================");
console.log("OVERTHROW INTEGRATION TEST RESULTS");
console.log("====================================");
console.log("Total: ", passed + failed);
console.log("Passed:", passed);
console.log("Failed:", failed);
console.log("====================================");

if (failed > 0) {
    process.exitCode = 1;
}
