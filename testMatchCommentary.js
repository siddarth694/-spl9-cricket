

import assert from "node:assert/strict";

import {
    buildMatchCommentary,
    generateOverSummary,
    generateResultCommentary
} from "./src/utils/matchCommentary.js";

let passed = 0;
let failed = 0;

function test(name, callback) {
    try {
        callback();
        passed++;
        console.log("PASS:", name);
    } catch (error) {
        failed++;
        console.error("FAIL:", name);
        console.error(error.message);
    }
}

function players(prefix) {

    return Array.from(
        { length: 11 },
        (_, index) => ({
            id: `${prefix}${index + 1}`,
            name: `${prefix.toUpperCase()} Player ${index + 1}`
        })
    );
}

const match = {
    id: "commentary-test",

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
            players: players("a"),
            wicketkeeperId: "a3"
        },

        teamB: {
            teamId: 2,
            teamName: "Team B",
            players: players("b"),
            wicketkeeperId: "b3"
        }
    },

    toss: {
        battingFirstTeamId: 1,
        bowlingFirstTeamId: 2
    }
};

const openers = {
    type: "select-openers",
    strikerId: "a1",
    nonStrikerId: "a2",
    bowlerId: "b1"
};

function ball(runs = 0, overrides = {}) {

    return {
        type: "delivery",
        deliveryType: "normal",
        runs,
        completedRuns: runs,
        boundary: null,
        ...overrides
    };
}

function build(events, options = {}) {

    const result = buildMatchCommentary(
        match,
        events,
        options
    );

    assert.equal(
        result.success,
        true,
        result.message
    );

    return result;
}

function find(result, category) {

    return result.commentary.find(
        item => item.category === category
    );
}

const sixDots = Array.from(
    { length: 6 },
    () => ball()
);

// ============================================
// BASIC MATCH EVENTS
// ============================================

test("Empty match commentary", () => {

    assert.equal(
        build([]).commentary.length,
        0
    );
});

test("Opening batsmen announcement", () => {

    const result = build([openers]);

    assert.match(
        find(result, "openers").text,
        /A Player 1 and A Player 2/
    );
});

test("Opening bowler announcement", () => {

    assert.match(
        find(build([openers]), "openers").text,
        /B Player 1 opens the bowling/
    );
});

test("Actual delivery commentary", () => {

    const result = build([
        openers,
        ball(2)
    ]);

    assert.match(
        result.commentary[0].text,
        /Two runs/
    );

    assert.equal(
        result.commentary[0].score,
        2
    );
});

test("Actual wide commentary", () => {

    const result = build([
        openers,
        ball(0, {
            deliveryType: "wide"
        })
    ]);

    assert.equal(
        result.commentary[0].badge,
        "1Wd"
    );

    assert.equal(
        result.commentary[0].legalBalls,
        0
    );
});

test("Actual boundary commentary", () => {

    const result = build([
        openers,
        ball(4, {
            completedRuns: 0,
            boundary: 4
        })
    ]);

    assert.match(
        result.commentary[0].text,
        /FOUR!/
    );
});

// ============================================
// OVER SUMMARIES
// ============================================

test("Completed over announcement", () => {

    const result = build([
        openers,
        ...sixDots
    ]);

    assert.equal(
        find(result, "over-summary").title,
        "End of over 1"
    );
});

test("Maiden over announcement", () => {

    const result = build([
        openers,
        ...sixDots
    ]);

    assert.match(
        find(result, "over-summary").text,
        /Maiden over/
    );
});

test("Over contains six legal balls", () => {

    const result = build([
        openers,
        ...sixDots
    ]);

    assert.equal(
        find(result, "over-summary")
            .details.balls.length,
        6
    );
});

test("Over with wide contains seven deliveries", () => {

    const result = build([
        openers,

        ball(0, {
            deliveryType: "wide"
        }),

        ...sixDots
    ]);

    const summary = find(
        result,
        "over-summary"
    );

    assert.equal(
        summary.details.balls.length,
        7
    );

    assert.equal(
        summary.details.runs,
        1
    );

    assert.equal(
        summary.details.extras,
        1
    );
});

test("Byes do not prevent bowler maiden", () => {

    const result = build([
        openers,

        ball(2, {
            deliveryType: "bye"
        }),

        ...sixDots.slice(0, 5)
    ]);

    const summary = find(
        result,
        "over-summary"
    );

    assert.equal(
        summary.details.maiden,
        true
    );

    assert.equal(
        summary.details.runs,
        2
    );
});

test("Incomplete over has no summary", () => {

    const result = build([
        openers,
        ...sixDots.slice(0, 5)
    ]);

    assert.equal(
        find(result, "over-summary"),
        undefined
    );
});

test("New bowler announcement", () => {

    const result = build([
        openers,
        ...sixDots,

        {
            type: "select-bowler",
            playerId: "b2"
        }
    ]);

    assert.match(
        find(result, "new-bowler").text,
        /B Player 2/
    );
});

// ============================================
// WICKETS AND PLAYER CHANGES
// ============================================

const wicketBall = ball(0, {
    wicket: {
        type: "bowled",
        playerId: "a1"
    }
});

test("Actual wicket commentary", () => {

    const result = build([
        openers,
        wicketBall
    ]);

    assert.match(
        find(result, "wicket").text,
        /A Player 1 is bowled/
    );
});

test("Incoming batter announcement", () => {

    const result = build([
        openers,
        wicketBall,

        {
            type: "select-batter",
            playerId: "a3"
        }
    ]);

    assert.match(
        find(result, "new-batter").text,
        /A Player 3 comes in to bat/
    );
});

test("Retired hurt announcement", () => {

    const result = build([
        openers,

        {
            type: "retirement",
            playerId: "a1",
            retirementType: "retired-hurt",
            reason: "Injury"
        }
    ]);

    const item = find(
        result,
        "retired-hurt"
    );

    assert.match(item.text, /No wicket added/);
    assert.equal(item.wickets, 0);
});

test("Retired out announcement", () => {

    const result = build([
        openers,

        {
            type: "retirement",
            playerId: "a1",
            retirementType: "retired-out",
            reason: "Voluntary retirement"
        }
    ]);

    assert.equal(
        find(result, "retired-out").wickets,
        1
    );
});

test("Timed-out announcement", () => {

    const result = build([
        openers,
        wicketBall,

        {
            type: "timed-out",
            playerId: "a3",
            reason: "Umpire decision",
            umpireApproved: true
        }
    ]);

    assert.equal(
        find(result, "timed-out").wickets,
        2
    );
});

test("Retired-hurt return announcement", () => {

    const result = build([
        openers,

        {
            type: "retirement",
            playerId: "a1",
            retirementType: "retired-hurt",
            reason: "Injury"
        },

        {
            type: "select-batter",
            playerId: "a3"
        },

        ball(0, {
            wicket: {
                type: "bowled",
                playerId: "a3"
            }
        }),

        {
            type: "return-retired-batter",
            playerId: "a1",
            reason: "Fit to continue",
            umpireApproved: true
        }
    ]);

    assert.match(
        find(result, "batter-return").text,
        /A Player 1 returns to bat/
    );
});

test("Strike correction announcement", () => {

    const result = build([
        openers,

        {
            type: "strike-change",
            reason: "Umpire Decision"
        }
    ]);

    assert.match(
        find(result, "umpire-decision").text,
        /A Player 2 is now on strike/
    );
});

// ============================================
// INNINGS AND MATCH COMPLETION
// ============================================

const firstInnings = [
    openers,
    ball(1),
    ...sixDots.slice(0, 5),

    {
        type: "select-bowler",
        playerId: "b2"
    },

    ...sixDots
];

const secondInnings = [
    ...firstInnings,

    {
        type: "start-second-innings"
    },

    {
        type: "select-openers",
        strikerId: "b1",
        nonStrikerId: "b2",
        bowlerId: "a1"
    }
];

test("First innings completion", () => {

    const result = build(firstInnings);

    assert.equal(
        result.state.status,
        "innings-break"
    );

    assert.match(
        find(result, "innings-end").text,
        /Team B need 2 runs to win/
    );
});

test("Second innings announcement", () => {

    const result = build(secondInnings);

    assert.match(
        find(result, "chase-start").text,
        /Team B need 2 runs to win/
    );
});

test("Successful chase announcement", () => {

    const result = build([
        ...secondInnings,
        ball(2)
    ]);

    assert.match(
        find(result, "match-result").text,
        /Team B won by 10 wickets/
    );
});

test("Defending team victory", () => {

    const result = build([
        ...secondInnings,
        ...sixDots,

        {
            type: "select-bowler",
            playerId: "a2"
        },

        ...sixDots
    ]);

    assert.match(
        find(result, "match-result").text,
        /Team A won by 1 run/
    );
});

test("Tied match announcement", () => {

    const result = build([
        ...secondInnings,
        ball(1),
        ...sixDots.slice(0, 5),

        {
            type: "select-bowler",
            playerId: "a2"
        },

        ...sixDots
    ]);

    assert.equal(
        result.state.status,
        "tied"
    );

    assert.match(
        find(result, "match-result").text,
        /match is tied/
    );
});

// ============================================
// UNDO AND CORRECTION
// ============================================

test("Undo removes completed over summary", () => {

    const result = build([
        openers,
        ...sixDots.slice(0, 5)
    ]);

    assert.equal(
        find(result, "over-summary"),
        undefined
    );
});

test("Correction regenerates over runs", () => {

    const result = build([
        openers,
        ball(2),
        ...sixDots.slice(0, 5)
    ]);

    assert.equal(
        find(result, "over-summary").details.runs,
        2
    );
});

test("Newest commentary first", () => {

    const result = build([
        openers,
        ball(1)
    ]);

    assert.equal(
        result.commentary[0].kind,
        "delivery"
    );
});

test("Oldest commentary first", () => {

    const result = build(
        [openers, ball(1)],
        { newestFirst: false }
    );

    assert.equal(
        result.commentary[0].category,
        "openers"
    );
});

test("Innings filter", () => {

    const result = build(
        secondInnings,
        { inningsNumber: 2 }
    );

    assert.ok(
        result.commentary.every(
            item => item.inningsNumber === 2
        )
    );
});

test("Category filter", () => {

    const result = build(
        [openers, ...sixDots],
        { category: "over-summary" }
    );

    assert.equal(
        result.commentary.length,
        1
    );
});

test("Commentary limit", () => {

    const result = build(
        [openers, ...sixDots],
        { limit: 2 }
    );

    assert.equal(
        result.commentary.length,
        2
    );
});

test("Invalid event returns review information", () => {

    const result = buildMatchCommentary(
        match,
        [ball(1)]
    );

    assert.equal(result.success, false);
    assert.equal(result.failedEventIndex, 0);
});

test("Original events are not modified", () => {

    const events = [
        openers,
        ball(2)
    ];

    const snapshot = JSON.stringify(events);

    build(events);

    assert.equal(
        JSON.stringify(events),
        snapshot
    );
});

// ========================================
// ACTUAL MATCH REPLAY REGRESSION
// ========================================

const regressionKeeper = {
    x: 0,
    y: 0.36,
    region: "Wicketkeeper",
    battingHand: "right",
    collectedByKeeper: true
};

test("Actual wide plus one keeper commentary", () => {
    const result = build([
        openers,
        ball(1, {
            deliveryType: "wide",
            shot: regressionKeeper
        })
    ]);

    const item = result.commentary[0];

    assert.equal(item.badge, "2Wd");
    assert.equal(item.score, 2);
    assert.equal(item.legalBalls, 0);
    assert.match(item.text, /Batters complete 1 run/);
    assert.match(item.text, /Collected by the wicketkeeper/);
});

test("Actual no-ball keeper commentary", () => {
    const result = build([
        openers,
        ball(0, {
            deliveryType: "no-ball",
            shot: regressionKeeper
        })
    ]);

    const item = result.commentary[0];

    assert.equal(item.badge, "1Nb");
    assert.equal(item.legalBalls, 0);
    assert.match(item.text, /Collected by the wicketkeeper/);
    assert.match(item.text, /Free hit next/);
});

test("Undo removes keeper delivery commentary", () => {
    const events = [
        openers,
        ball(1, {
            deliveryType: "wide",
            shot: regressionKeeper
        })
    ];

    const before = build(events);
    const after = build(events.slice(0, -1));

    assert.equal(
        before.commentary.filter(
            item => item.kind === "delivery"
        ).length,
        1
    );

    assert.equal(
        after.commentary.filter(
            item => item.kind === "delivery"
        ).length,
        0
    );
});

test("Revised wide regenerates score and commentary", () => {
    const events = [
        openers,
        ball(1, {
            deliveryType: "wide",
            shot: regressionKeeper
        })
    ];

    const before = build(events);

    const revised = [
        events[0],
        {
            ...events[1],
            runs: 2,
            completedRuns: 2
        }
    ];

    const after = build(revised);

    assert.equal(before.commentary[0].score, 2);
    assert.equal(after.commentary[0].score, 3);
    assert.equal(after.commentary[0].badge, "3Wd");

    assert.match(
        after.commentary[0].text,
        /Batters complete 2 runs/
    );

    assert.equal(events[1].runs, 1);
});

test("Actual running four versus boundary four", () => {
    const running = build([
        openers,
        ball(4)
    ]).commentary[0];

    const boundary = build([
        openers,
        ball(4, {
            completedRuns: 0,
            boundary: 4
        })
    ]).commentary[0];

    assert.equal(running.score, 4);
    assert.equal(boundary.score, 4);

    assert.equal(running.isBoundary, false);
    assert.equal(boundary.isBoundary, true);
});

test("Actual wide boundary exposes both classifications", () => {
    const item = build([
        openers,
        ball(4, {
            deliveryType: "wide",
            completedRuns: 0,
            boundary: 4
        })
    ]).commentary[0];

    assert.equal(item.isBoundary, true);
    assert.equal(item.totalExtras, 5);
    assert.equal(item.badge, "5Wd");
});

console.log("");
console.log("====================================");
console.log("MATCH COMMENTARY TEST RESULTS");
console.log("====================================");
console.log("Total: ", passed + failed);
console.log("Passed:", passed);
console.log("Failed:", failed);
console.log("====================================");

if (failed > 0) {
    process.exitCode = 1;
}
