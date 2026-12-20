
import assert from "node:assert/strict";

import {
    createSuperOverSession,
    applySuperOverEvent,
    startSuperOverInnings,
    startSuperOverChase,
    getSuperOverOpeningOptions,
    getSuperOverSummary,
    undoSuperOverEvent
} from "./src/utils/superOverEngine.js";

import {
    createInitialScore,
    getCurrentInnings,
    getEligibleBatters,
    getEligibleBowlers
} from "./src/utils/inningsEngine.js";

import {
    replayValidatedEvents
} from "./src/utils/scoringValidation.js";

const makeTeam = (teamId, prefix) => ({
    teamId,
    teamName: `Team ${prefix.toUpperCase()}`,
    wicketkeeperId: `${prefix}5`,

    players: Array.from(
        { length: 11 },
        (_, i) => ({
            id: `${prefix}${i + 1}`,
            name: `${prefix.toUpperCase()} Player ${i + 1}`
        })
    )
});

const match = {
    id: "regular-match-1",

    rulesSnapshot: {
        matchRules: {
            overs: 10,
            ballsPerOver: 6,
            playingXI: 11,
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
        },

        pointsRules: {
            tieResolution: "super-over"
        }
    },

    playingXI: {
        teamA: makeTeam(1, "a"),
        teamB: makeTeam(2, "b")
    },

    toss: {
        battingFirstTeamId: 1,
        bowlingFirstTeamId: 2
    }
};

const regularState = {
    matchId: match.id,

    status: "tied",

    result: {
        type: "tie",
        teamAId: 1,
        teamBId: 2
    },

    innings: [
        {
            battingTeamId: 1,
            bowlingTeamId: 2,
            runs: 80,
            status: "completed"
        },
        {
            battingTeamId: 2,
            bowlingTeamId: 1,
            runs: 80,
            status: "completed"
        }
    ]
};

const nominations = [
    {
        teamId: 1,
        batterIds: ["a1", "a2", "a3"],
        bowlerId: "a4"
    },
    {
        teamId: 2,
        batterIds: ["b1", "b2", "b3"],
        bowlerId: "b4"
    }
];

const options = {
    match,
    regularState,
    nominations
};

const fresh = () =>
    createSuperOverSession(options);

const innings = session =>
    getCurrentInnings(session.state);

const opened = () =>
    startSuperOverInnings(
        fresh(), "b1", "b2"
    );

function ball(session, runs = 0, extra = {}) {
    return applySuperOverEvent(session, {
        type: "delivery",
        deliveryType: "normal",
        runs,
        completedRuns: runs,
        boundary: null,
        ...extra
    });
}

function wicket(session) {
    return ball(session, 0, {
        wicket: {
            type: "bowled",
            playerId: innings(session).strikerId
        }
    });
}

function sixBalls(session, runs = 0) {
    for (let i = 0; i < 6; i++) {
        session = ball(session, runs);
    }

    return session;
}

function chase(firstInningsRuns = 1) {
    let session = sixBalls(
        opened(), firstInningsRuns
    );

    session = startSuperOverChase(session);

    return startSuperOverInnings(
        session, "a1", "a2"
    );
}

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

test("Independent Super Over match ID", () => {
    assert.notEqual(fresh().match.id, match.id);
});

test("Parent match ID preserved", () => {
    assert.equal(fresh().parentMatchId, match.id);
});

test("Chasing team bats first", () => {
    assert.equal(innings(fresh()).battingTeamId, 2);
});

test("Six legal balls limit", () => {
    assert.equal(innings(fresh()).maxBalls, 6);
});

test("Two wickets limit", () => {
    assert.equal(innings(fresh()).maxWickets, 2);
});

test("Only three nominated batsmen", () => {
    assert.equal(
        getEligibleBatters(innings(fresh())).length,
        3
    );
});

test("Only nominated bowler eligible", () => {
    const session = fresh();

    const bowlers = getEligibleBowlers(
        session.match,
        innings(session)
    );

    assert.equal(bowlers.length, 1);
    assert.equal(bowlers[0].playerId, "a4");
});

test("All eleven fielders remain available", () => {
    assert.equal(
        Object.keys(innings(fresh()).fielding).length,
        11
    );
});

test("Wicketkeeper preserved", () => {
    assert.equal(innings(fresh()).wicketkeeperId, "a5");
});

test("Correct opening options", () => {
    assert.deepEqual(
        getSuperOverOpeningOptions(fresh()).batterIds,
        ["b1", "b2", "b3"]
    );
});

test("Opening players selected", () => {
    assert.equal(opened().state.status, "scoring");
});

test("Non-nominated opener rejected", () => {
    assert.throws(() =>
        startSuperOverInnings(fresh(), "b1", "b6")
    );
});

test("Duplicate opener rejected", () => {
    assert.throws(() =>
        startSuperOverInnings(fresh(), "b1", "b1")
    );
});

test("Wrong bowler rejected", () => {
    assert.throws(() =>
        applySuperOverEvent(fresh(), {
            type: "select-openers",
            strikerId: "b1",
            nonStrikerId: "b2",
            bowlerId: "a6"
        })
    );
});

test("Ordinary runs recorded", () => {
    assert.equal(innings(ball(opened(), 2)).runs, 2);
});

test("Boundary recorded", () => {
    const session = ball(opened(), 4, {
        boundary: 4,
        completedRuns: 0
    });

    assert.equal(innings(session).runs, 4);
});

test("Wide does not consume legal ball", () => {
    const session = ball(opened(), 0, {
        deliveryType: "wide"
    });

    assert.equal(innings(session).runs, 1);
    assert.equal(innings(session).legalBalls, 0);
});

test("No-ball activates free hit", () => {
    const session = ball(opened(), 0, {
        deliveryType: "no-ball"
    });

    assert.equal(innings(session).freeHit, true);
    assert.equal(innings(session).legalBalls, 0);
});

test("Free hit survives a wide", () => {
    let session = ball(opened(), 0, {
        deliveryType: "no-ball"
    });

    session = ball(session, 0, {
        deliveryType: "wide"
    });

    assert.equal(innings(session).freeHit, true);
});

test("Free hit consumed by legal delivery", () => {
    let session = ball(opened(), 0, {
        deliveryType: "no-ball"
    });

    session = ball(session);

    assert.equal(innings(session).freeHit, false);
});

test("First wicket requires next batter", () => {
    assert.equal(
        wicket(opened()).state.status,
        "awaiting-batter"
    );
});

test("Only third nominated batter available", () => {
    const session = wicket(opened());

    assert.deepEqual(
        getEligibleBatters(innings(session))
            .map(player => player.playerId),
        ["b3"]
    );
});

test("Non-nominated replacement rejected", () => {
    assert.throws(() =>
        applySuperOverEvent(wicket(opened()), {
            type: "select-batter",
            playerId: "b6"
        })
    );
});

test("Two wickets complete innings", () => {
    let session = wicket(opened());

    session = applySuperOverEvent(session, {
        type: "select-batter",
        playerId: "b3"
    });

    session = wicket(session);

    assert.equal(innings(session).wickets, 2);
    assert.equal(session.state.status, "innings-break");
});

test("Six legal balls complete innings", () => {
    const session = sixBalls(opened(), 1);

    assert.equal(innings(session).legalBalls, 6);
    assert.equal(session.state.status, "innings-break");
});

test("Seventh delivery rejected", () => {
    assert.throws(() =>
        ball(sixBalls(opened()))
    );
});

test("Early chase rejected", () => {
    assert.throws(() =>
        startSuperOverChase(opened())
    );
});

test("Chase target calculated correctly", () => {
    assert.equal(innings(chase()).target, 7);
});

test("Batting teams reversed for chase", () => {
    assert.equal(innings(chase()).battingTeamId, 1);
});

test("Second innings nominated bowler", () => {
    assert.equal(innings(chase()).bowlerId, "b4");
});

test("Chasing team wins", () => {
    let session = ball(chase(), 6, {
        boundary: 6,
        completedRuns: 0
    });

    session = ball(session, 1);

    assert.equal(session.state.status, "completed");
    assert.equal(session.state.result.winnerTeamId, 1);
});

test("Defending team wins", () => {
    const session = sixBalls(chase(), 0);

    assert.equal(session.state.status, "completed");
    assert.equal(session.state.result.winnerTeamId, 2);
});

test("Equal scores produce tied Super Over", () => {
    const session = sixBalls(chase(), 1);

    assert.equal(session.state.status, "tied");
    assert.equal(session.state.result.type, "tie");
});

test("Tied Super Over requires manual decision", () => {
    const session = sixBalls(chase(), 1);

    assert.equal(
        getSuperOverSummary(session)
            .requiresManualDecision,
        true
    );
});

test("Scoring after completion rejected", () => {
    assert.throws(() =>
        ball(sixBalls(chase()))
    );
});

test("Duplicate event ID rejected", () => {
    const session = ball(opened(), 1, {
        id: "delivery-1"
    });

    assert.throws(() =>
        ball(session, 1, {
            id: "delivery-1"
        })
    );
});

test("Undo restores previous score", () => {
    const session = undoSuperOverEvent(
        ball(opened(), 2)
    );

    assert.equal(innings(session).runs, 0);
    assert.equal(innings(session).legalBalls, 0);
});

test("Undo reopens completed innings", () => {
    const session = undoSuperOverEvent(
        sixBalls(opened())
    );

    assert.equal(session.state.status, "scoring");
    assert.equal(innings(session).legalBalls, 5);
});

test("Undo reopens tied Super Over", () => {
    const session = undoSuperOverEvent(
        sixBalls(chase(), 1)
    );

    assert.equal(session.state.status, "scoring");
    assert.equal(session.state.result, null);
});

test("Complete event replay matches score", () => {
    const session = sixBalls(chase(), 1);

    const replay = replayValidatedEvents(
        session.match,
        session.events
    );

    assert.equal(replay.success, true);
    assert.deepEqual(replay.state, session.state);
});

test("Original regular score unchanged", () => {
    const before = JSON.stringify(regularState);

    sixBalls(chase(), 1);

    assert.equal(
        JSON.stringify(regularState),
        before
    );
});

test("Original match unchanged", () => {
    const before = JSON.stringify(match);

    fresh();

    assert.equal(JSON.stringify(match), before);
});

test("Regular match still has ten overs", () => {
    const state = createInitialScore(match);

    assert.equal(
        getCurrentInnings(state).maxBalls,
        60
    );
});

test("Regular match still has ten wickets", () => {
    const state = createInitialScore(match);

    assert.equal(
        getCurrentInnings(state).maxWickets,
        10
    );
});

test("Regular match still has eleven batsmen", () => {
    const state = createInitialScore(match);

    assert.equal(
        Object.keys(
            getCurrentInnings(state).batting
        ).length,
        11
    );
});

test("Super Over statistics marked separate", () => {
    assert.equal(
        getSuperOverSummary(opened())
            .separateStatistics,
        true
    );
});

test("Super Over excluded from NRR", () => {
    assert.equal(
        getSuperOverSummary(opened()).includeInNRR,
        false
    );
});

test("Unavailable fielder excluded", () => {
    const session = createSuperOverSession({
        ...options,
        unavailablePlayerIds: ["a11"]
    });

    assert.equal(
        Object.keys(innings(session).fielding).length,
        10
    );
});

test("Unavailable wicketkeeper rejected", () => {
    assert.throws(() =>
        createSuperOverSession({
            ...options,
            unavailablePlayerIds: ["a5"]
        })
    );
});

console.log("\n====================================");
console.log("SUPER OVER ENGINE TEST RESULTS");
console.log("====================================");
console.log(`Total:  ${passed + failed}`);
console.log(`Passed: ${passed}`);
console.log(`Failed: ${failed}`);
console.log("====================================");

if (failed > 0) {
    process.exitCode = 1;
}
