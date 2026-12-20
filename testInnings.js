import assert from "node:assert/strict";

import {
    createInitialScore,
    getCurrentInnings,
    applyScoringEvent,
    replayScoringEvents,
    undoLastEvent,
    previewEventCorrection,
    getInningsSummary,
    getBattingScorecard,
    getBowlingScorecard,
    getFieldingScorecard,
    getEligibleBatters,
    getEligibleBowlers
} from "./src/utils/inningsEngine.js";

// ========================================
// SAMPLE MATCH
// ========================================

function createTestMatch(overs = 2) {
    return {
        id: "test-match-1",

        rulesSnapshot: {
            matchRules: {
                overs,
                playingXI: 11,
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
            },

            pointsRules: {
                win: 2,
                loss: 0,
                tieResolution: "super-over"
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
                        name: `A Player ${index + 1}`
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
                        name: `B Player ${index + 1}`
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

const match = createTestMatch();

const openers = {
    type: "select-openers",

    strikerId: "a1",

    nonStrikerId: "a2",

    bowlerId: "b1"
};

function ball(runs = 0, extra = {}) {
    return {
        type: "delivery",

        deliveryType: "normal",

        runs,

        ...extra
    };
}

function started(testMatch = match) {
    return applyScoringEvent(
        testMatch,

        createInitialScore(testMatch),

        openers
    );
}

function apply(state, event, testMatch = match) {
    return applyScoringEvent(
        testMatch,
        state,
        event
    );
}

function current(state) {
    return getCurrentInnings(state);
}

function finishFirstInnings() {
    const shortMatch = createTestMatch(1);

    let state = started(shortMatch);

    state = apply(
        state,
        ball(4, { boundary: 4 }),
        shortMatch
    );

    for (let i = 0; i < 5; i++) {
        state = apply(
            state,
            ball(),
            shortMatch
        );
    }

    return {
        shortMatch,
        state
    };
}

function startChase() {
    const result = finishFirstInnings();

    let state = apply(
        result.state,
        { type: "start-second-innings" },
        result.shortMatch
    );

    state = apply(
        state,
        {
            type: "select-openers",

            strikerId: "b1",

            nonStrikerId: "b2",

            bowlerId: "a1"
        },
        result.shortMatch
    );

    return {
        shortMatch: result.shortMatch,
        state
    };
}

let passed = 0;
let total = 0;

function test(name, callback) {
    total++;

    try {
        callback();

        passed++;

        console.log("PASS:", name);

    } catch (error) {
        console.error("FAIL:", name);

        console.error(error.message);

        process.exitCode = 1;
    }
}

// ========================================
// INITIALIZATION TESTS
// ========================================

test("Initialize first innings", () => {
    const state = createInitialScore(match);

    assert.equal(state.status, "awaiting-openers");

    assert.equal(current(state).runs, 0);

    assert.equal(current(state).maxBalls, 12);

    assert.equal(current(state).maxWickets, 10);
});

test("Select opening batsmen", () => {
    const state = started();

    assert.equal(current(state).strikerId, "a1");

    assert.equal(current(state).nonStrikerId, "a2");

    assert.equal(state.status, "scoring");
});

test("Reject duplicate opening batsmen", () => {
    assert.throws(() => {
        apply(
            createInitialScore(match),
            {
                ...openers,
                nonStrikerId: "a1"
            }
        );
    });
});

test("Reject player from wrong team", () => {
    assert.throws(() => {
        apply(
            createInitialScore(match),
            {
                ...openers,
                strikerId: "b2"
            }
        );
    });
});

// ========================================
// RUNS AND EXTRAS
// ========================================

test("Dot ball updates legal balls", () => {
    const state = apply(started(), ball());

    assert.equal(current(state).legalBalls, 1);

    assert.equal(current(state).runs, 0);

    assert.equal(current(state).batting.a1.balls, 1);
});

test("Single changes strike", () => {
    const state = apply(started(), ball(1));

    assert.equal(current(state).runs, 1);

    assert.equal(current(state).strikerId, "a2");
});

test("Boundary four updates batting stats", () => {
    const state = apply(
        started(),
        ball(4, { boundary: 4 })
    );

    assert.equal(current(state).batting.a1.fours, 1);

    assert.equal(current(state).runs, 4);
});

test("Boundary six updates batting stats", () => {
    const state = apply(
        started(),
        ball(6, { boundary: 6 })
    );

    assert.equal(current(state).batting.a1.sixes, 1);
});

test("Wide plus single rotates strike", () => {
    const state = apply(
        started(),
        ball(1, { deliveryType: "wide" })
    );

    assert.equal(current(state).runs, 2);

    assert.equal(current(state).legalBalls, 0);

    assert.equal(current(state).strikerId, "a2");
});

test("No-ball activates free hit", () => {
    const state = apply(
        started(),
        ball(0, { deliveryType: "no-ball" })
    );

    assert.equal(current(state).runs, 1);

    assert.equal(current(state).freeHit, true);
});

test("Byes do not charge bowler", () => {
    const state = apply(
        started(),
        ball(2, { deliveryType: "bye" })
    );

    assert.equal(current(state).runs, 2);

    assert.equal(current(state).bowling.b1.runs, 0);
});

test("Free hit survives another wide", () => {
    let state = apply(
        started(),
        ball(0, { deliveryType: "no-ball" })
    );

    state = apply(
        state,
        ball(0, { deliveryType: "wide" })
    );

    assert.equal(current(state).freeHit, true);
});

// ========================================
// WICKETS
// ========================================

test("Bowled wicket updates statistics", () => {
    const state = apply(
        started(),
        ball(0, {
            wicket: {
                type: "bowled",
                playerId: "a1"
            }
        })
    );

    assert.equal(current(state).wickets, 1);

    assert.equal(current(state).bowling.b1.wickets, 1);

    assert.equal(state.status, "awaiting-batter");
});

test("Select replacement batsman", () => {
    let state = apply(
        started(),
        ball(0, {
            wicket: {
                type: "bowled",
                playerId: "a1"
            }
        })
    );

    state = apply(
        state,
        {
            type: "select-batter",
            playerId: "a3"
        }
    );

    assert.equal(current(state).strikerId, "a3");

    assert.equal(state.status, "scoring");
});

test("Caught behind credits wicketkeeper", () => {
    const state = apply(
        started(),
        ball(0, {
            wicket: {
                type: "caught-behind",
                playerId: "a1"
            }
        })
    );

    assert.equal(current(state).fielding.b3.catches, 1);
});

test("Caught and bowled credits bowler catch", () => {
    const state = apply(
        started(),
        ball(0, {
            wicket: {
                type: "caught-and-bowled",
                playerId: "a1"
            }
        })
    );

    assert.equal(current(state).fielding.b1.catches, 1);

    assert.equal(current(state).bowling.b1.wickets, 1);
});

test("Stumping on wide", () => {
    const state = apply(
        started(),
        ball(0, {
            deliveryType: "wide",

            wicket: {
                type: "stumped",
                playerId: "a1"
            }
        })
    );

    assert.equal(current(state).runs, 1);

    assert.equal(current(state).wickets, 1);

    assert.equal(current(state).legalBalls, 0);

    assert.equal(current(state).fielding.b3.stumpings, 1);
});

test("Run-out with one fielder", () => {
    const state = apply(
        started(),
        ball(0, {
            wicket: {
                type: "run-out",

                playerId: "a2",

                firstFielderId: "b4",

                survivingBatterEnd: "striker",

                directHit: true
            }
        })
    );

    assert.equal(current(state).wickets, 1);

    assert.equal(current(state).bowling.b1.wickets, 0);

    assert.equal(
        current(state).fielding.b4.directHitRunOuts,
        1
    );

    assert.equal(
        current(state).pendingBatterEnd,
        "non-striker"
    );
});

test("Run-out with two fielders", () => {
    const state = apply(
        started(),
        ball(1, {
            wicket: {
                type: "run-out",

                playerId: "a1",

                firstFielderId: "b4",

                secondFielderId: "b3",

                survivingBatterEnd: "striker"
            }
        })
    );

    assert.equal(current(state).wickets, 1);

    assert.equal(current(state).runs, 1);

    assert.equal(
        current(state).fielding.b4.assistedRunOuts,
        1
    );

    assert.equal(
        current(state).fielding.b3.assistedRunOuts,
        1
    );
});

test("Before-delivery non-striker run-out", () => {
    const state = apply(
        started(),
        ball(0, {
            deliveryType: "before-delivery",

            wicket: {
                type: "run-out",

                playerId: "a2",

                firstFielderId: "b1",

                survivingBatterEnd: "striker"
            }
        })
    );

    assert.equal(current(state).legalBalls, 0);

    assert.equal(current(state).wickets, 1);
});

// ========================================
// OVER MANAGEMENT
// ========================================

test("Six legal balls complete an over", () => {
    let state = started();

    for (let i = 0; i < 6; i++) {
        state = apply(state, ball());
    }

    assert.equal(current(state).legalBalls, 6);

    assert.equal(current(state).completedOvers.length, 1);

    assert.equal(state.status, "awaiting-bowler");
});

test("Maiden over credited", () => {
    let state = started();

    for (let i = 0; i < 6; i++) {
        state = apply(state, ball());
    }

    assert.equal(current(state).bowling.b1.maidens, 1);
});

test("Consecutive bowler rejected", () => {
    let state = started();

    for (let i = 0; i < 6; i++) {
        state = apply(state, ball());
    }

    assert.throws(() => {
        apply(
            state,
            {
                type: "select-bowler",
                playerId: "b1"
            }
        );
    });
});

test("Next bowler selection", () => {
    let state = started();

    for (let i = 0; i < 6; i++) {
        state = apply(state, ball());
    }

    state = apply(
        state,
        {
            type: "select-bowler",
            playerId: "b2"
        }
    );

    assert.equal(current(state).bowlerId, "b2");

    assert.equal(state.status, "scoring");
});

test("Wicket on final ball changes vacant end", () => {
    let state = started();

    for (let i = 0; i < 5; i++) {
        state = apply(state, ball());
    }

    state = apply(
        state,
        ball(0, {
            wicket: {
                type: "bowled",
                playerId: "a1"
            }
        })
    );

    assert.equal(
        current(state).pendingBatterEnd,
        "non-striker"
    );

    assert.equal(current(state).strikerId, "a2");

    state = apply(
        state,
        {
            type: "select-batter",
            playerId: "a3"
        }
    );

    assert.equal(state.status, "awaiting-bowler");
});

// ========================================
// UMPIRE AND SHOT TRACKING
// ========================================

test("Manual strike change adds no balls or runs", () => {
    const state = apply(
        started(),
        {
            type: "strike-change",

            reason: "Umpire Decision"
        }
    );

    assert.equal(current(state).strikerId, "a2");

    assert.equal(current(state).runs, 0);

    assert.equal(current(state).legalBalls, 0);

    assert.equal(current(state).umpireDecisions.length, 1);
});

test("Wicketkeeper glove records dot ball metadata", () => {
    const state = apply(
        started(),
        ball(0, {
            shot: {
                x: 0,
                y: 0.3,

                collectedByKeeper: true
            }
        })
    );

    const delivery = current(state).deliveries[0];

    assert.equal(delivery.shot.region, "Wicketkeeper");

    assert.equal(delivery.isDotBall, true);
});

test("Shot placement stored with delivery", () => {
    const state = apply(
        started(),
        ball(4, {
            boundary: 4,

            shot: {
                x: 0.6,
                y: -0.4,

                region: "Cover",

                shotType: "Drive"
            }
        })
    );

    assert.equal(
        current(state).deliveries[0].shot.region,
        "Cover"
    );
});

// ========================================
// INNINGS AND MATCH RESULTS
// ========================================

test("First innings completes", () => {
    const { state } = finishFirstInnings();

    assert.equal(state.status, "innings-break");

    assert.equal(current(state).runs, 4);
});

test("Second innings target calculated", () => {
    const { state } = startChase();

    assert.equal(current(state).target, 5);

    assert.equal(current(state).battingTeamId, 2);
});

test("Chasing team wins by wickets", () => {
    let { state, shortMatch } = startChase();

    state = apply(
        state,
        ball(6, { boundary: 6 }),
        shortMatch
    );

    assert.equal(state.status, "completed");

    assert.equal(state.result.winnerTeamId, 2);

    assert.equal(state.result.margin, 10);

    assert.equal(state.result.marginType, "wickets");
});

test("Defending team wins by runs", () => {
    let { state, shortMatch } = startChase();

    for (let i = 0; i < 6; i++) {
        state = apply(
            state,
            ball(),
            shortMatch
        );
    }

    assert.equal(state.result.winnerTeamId, 1);

    assert.equal(state.result.margin, 4);

    assert.equal(state.result.marginType, "runs");
});

test("Match tie detected", () => {
    let { state, shortMatch } = startChase();

    state = apply(
        state,
        ball(4, { boundary: 4 }),
        shortMatch
    );

    for (let i = 0; i < 5; i++) {
        state = apply(
            state,
            ball(),
            shortMatch
        );
    }

    assert.equal(state.status, "tied");

    assert.equal(state.result.type, "tie");
});

test("All-out completes innings", () => {
    const smallMatch = createTestMatch();

    smallMatch.playingXI.teamA.players =
        smallMatch.playingXI.teamA.players.slice(0, 3);

    let state = started(smallMatch);

    state = apply(
        state,
        ball(0, {
            wicket: {
                type: "bowled",
                playerId: "a1"
            }
        }),
        smallMatch
    );

    state = apply(
        state,
        {
            type: "select-batter",
            playerId: "a3"
        },
        smallMatch
    );

    state = apply(
        state,
        ball(0, {
            wicket: {
                type: "bowled",
                playerId: "a3"
            }
        }),
        smallMatch
    );

    assert.equal(state.status, "innings-break");

    assert.equal(current(state).endReason, "all-out");
});

// ========================================
// HISTORY AND CORRECTIONS
// ========================================

test("Replay produces correct score", () => {
    const state = replayScoringEvents(
        match,
        [
            openers,
            ball(1),
            ball(4, { boundary: 4 })
        ]
    );

    assert.equal(current(state).runs, 5);

    assert.equal(current(state).batting.a2.runs, 4);
});

test("Undo last delivery", () => {
    const result = undoLastEvent(
        match,
        [
            openers,
            ball(1),
            ball(4, { boundary: 4 })
        ]
    );

    assert.equal(current(result.state).runs, 1);

    assert.equal(result.events.length, 2);
});

test("Historical correction recalculates strike", () => {
    const result = previewEventCorrection(
        match,

        [
            openers,
            ball(1),
            ball(4, { boundary: 4 })
        ],

        1,

        ball(2),

        "Corrected running score"
    );

    assert.equal(current(result.state).runs, 6);

    assert.equal(
        current(result.state).batting.a1.runs,
        6
    );

    assert.equal(
        current(result.state).batting.a2.runs,
        0
    );
});

test("Invalid historical correction rejected", () => {
    assert.throws(() => {
        previewEventCorrection(
            match,

            [
                openers,
                ball(1),

                ball(0, {
                    wicket: {
                        type: "bowled",
                        playerId: "a2"
                    }
                })
            ],

            1,

            ball(2),

            "Correct previous delivery"
        );
    });
});

test("Original state remains unchanged", () => {
    const original = started();

    const updated = apply(original, ball(2));

    assert.equal(current(original).runs, 0);

    assert.equal(current(updated).runs, 2);
});

// ========================================
// SCORECARD HELPERS
// ========================================

test("Innings summary calculates run rate", () => {
    const state = apply(
        started(),
        ball(4, { boundary: 4 })
    );

    const summary = getInningsSummary(current(state));

    assert.equal(summary.runRate, 24);

    assert.equal(summary.overs, "0.1");
});

test("Batting scorecard calculates strike rate", () => {
    const state = apply(
        started(),
        ball(4, { boundary: 4 })
    );

    const scorecard = getBattingScorecard(
        current(state)
    );

    assert.equal(scorecard[0].strikeRate, 400);
});

test("Bowling scorecard calculates economy", () => {
    const state = apply(
        started(),
        ball(2)
    );

    const scorecard = getBowlingScorecard(
        current(state)
    );

    assert.equal(scorecard[0].economy, 12);
});

test("Fielding scorecard contains all fielders", () => {
    const scorecard = getFieldingScorecard(
        current(started())
    );

    assert.equal(scorecard.length, 11);
});

test("Eligible batsmen exclude active batsmen", () => {
    const players = getEligibleBatters(
        current(started())
    );

    assert.equal(players.length, 9);
});

test("Bowling limit excludes completed bowler", () => {
    let state = started();

    for (let i = 0; i < 6; i++) {
        state = apply(state, ball());
    }

    const players = getEligibleBowlers(
        match,
        current(state)
    );

    assert.equal(
        players.some(player => player.playerId === "b1"),
        false
    );
});

console.log("\n================================");

console.log(`${passed}/${total} innings tests passed`);

console.log("================================");