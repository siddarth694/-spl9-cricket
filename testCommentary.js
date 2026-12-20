
import assert from "node:assert/strict";

import {
    getCommentaryBadge,
    getCommentaryCategory,
    generateDeliveryCommentary,
    getInningsCommentary,
    getMatchCommentary
} from "./src/utils/commentaryEngine.js";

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

const innings = {
    number: 1,

    batting: {
        a1: { name: "Sandeep" },
        a2: { name: "Prasad" }
    },

    fielding: {
        b1: { name: "Ravi" },
        b2: { name: "Kiran" },
        b3: { name: "Mahesh" }
    },

    deliveries: []
};

function ball(overrides = {}) {

    return {
        id: "d1",
        sequence: 1,

        type: "normal",

        strikerId: "a1",
        nonStrikerId: "a2",
        bowlerId: "b1",

        strikerName: "Sandeep",
        nonStrikerName: "Prasad",
        bowlerName: "Ravi",

        batterRuns: 0,
        totalRuns: 0,
        totalExtras: 0,

        extras: {
            wides: 0,
            noBalls: 0,
            byes: 0,
            legByes: 0
        },

        isFour: false,
        isSix: false,
        isDotBall: true,

        freeHitBefore: false,
        freeHitAfter: false,

        wicket: null,
        shot: null,

        score: 0,
        wickets: 0,
        overs: "0.1",
        legalBalls: 1,

        ...overrides
    };
}

function commentary(overrides = {}) {

    return generateDeliveryCommentary(
        ball(overrides),
        innings
    );
}

test("Normal dot ball", () => {

    assert.equal(
        commentary().text,
        "Ravi to Sandeep. No run."
    );
});

test("Keeper-collected dot ball", () => {

    assert.match(
        commentary({
            shot: {
                collectedByKeeper: true,
                region: "Wicketkeeper"
            }
        }).text,
        /Collected by the wicketkeeper/
    );
});

test("Single with region", () => {

    assert.match(
        commentary({
            batterRuns: 1,
            totalRuns: 1,
            isDotBall: false,
            shot: { region: "Cover" }
        }).text,
        /One run towards Cover/
    );
});

test("Two runs without region", () => {

    assert.equal(
        commentary({
            batterRuns: 2,
            totalRuns: 2,
            isDotBall: false
        }).text,
        "Ravi to Sandeep. Two runs."
    );
});

test("Three runs", () => {

    assert.match(
        commentary({
            batterRuns: 3,
            totalRuns: 3
        }).text,
        /Three runs/
    );
});

test("Four boundary", () => {

    const result = commentary({
        batterRuns: 4,
        totalRuns: 4,
        isFour: true,
        isDotBall: false
    });

    assert.equal(result.category, "four");
    assert.match(result.text, /FOUR!/);
});

test("Six boundary", () => {

    const result = commentary({
        batterRuns: 6,
        totalRuns: 6,
        isSix: true,
        isDotBall: false
    });

    assert.equal(result.category, "six");
    assert.match(result.text, /SIX!/);
});

test("Four completed runs not a boundary", () => {

    const result = commentary({
        batterRuns: 4,
        totalRuns: 4,
        isFour: false,
        isDotBall: false
    });

    assert.doesNotMatch(result.text, /FOUR!/);
    assert.equal(result.category, "runs");
});

test("Five completed runs", () => {

    assert.match(
        commentary({
            batterRuns: 5,
            totalRuns: 5
        }).text,
        /Five runs/
    );
});

test("Wide ball", () => {

    const result = commentary({
        type: "wide",
        totalRuns: 1,
        totalExtras: 1,
        extras: { wides: 1 }
    });

    assert.equal(result.badge, "1Wd");
    assert.match(result.text, /Wide ball/);
});

test("Wide with additional runs", () => {

    assert.match(
        commentary({
            type: "wide",
            totalRuns: 3,
            totalExtras: 3,
            completedRuns: 2,
            extras: { wides: 3 }
        }).text,
        /Batters complete 2 runs.*3 extras in total/
    );
});

test("No-ball with free hit", () => {

    const result = commentary({
        type: "no-ball",
        totalRuns: 1,
        totalExtras: 1,
        extras: { noBalls: 1 },
        freeHitAfter: true
    });

    assert.equal(result.badge, "1Nb");
    assert.match(result.text, /No-ball/);
    assert.match(result.text, /Free hit next/);
});

test("No-ball with boundary", () => {

    const result = commentary({
        type: "no-ball",
        batterRuns: 4,
        totalRuns: 5,
        totalExtras: 1,
        extras: { noBalls: 1 },
        isFour: true,
        freeHitAfter: true
    });

    assert.match(result.text, /No-ball/);
    assert.match(result.text, /FOUR!/);
});

test("Byes", () => {

    const result = commentary({
        type: "bye",
        totalRuns: 2,
        totalExtras: 2,
        extras: { byes: 2 }
    });

    assert.equal(result.badge, "2B");
    assert.match(result.text, /2 byes completed/);
});

test("Leg byes", () => {

    const result = commentary({
        type: "leg-bye",
        totalRuns: 1,
        totalExtras: 1,
        extras: { legByes: 1 }
    });

    assert.equal(result.badge, "1Lb");
    assert.match(result.text, /1 leg bye completed/);
});

test("Free hit delivery", () => {

    assert.match(
        commentary({
            freeHitBefore: true
        }).text,
        /Free hit\./
    );
});

test("Free hit continues after wide", () => {

    const result = commentary({
        type: "wide",
        totalRuns: 1,
        totalExtras: 1,
        extras: { wides: 1 },
        freeHitBefore: true,
        freeHitAfter: true
    });

    assert.match(result.text, /Free hit\./);
    assert.match(result.text, /Free hit next/);
});

test("Bowled dismissal", () => {

    const result = commentary({
        wicket: {
            type: "bowled",
            playerId: "a1"
        }
    });

    assert.equal(result.badge, "W");
    assert.match(result.text, /Sandeep is bowled by Ravi/);
});

test("Caught dismissal", () => {

    assert.match(
        commentary({
            wicket: {
                type: "caught",
                playerId: "a1",
                fielderId: "b2"
            }
        }).text,
        /caught by Kiran/
    );
});

test("LBW dismissal", () => {

    assert.match(
        commentary({
            wicket: {
                type: "lbw",
                playerId: "a1"
            }
        }).text,
        /out LBW/
    );
});

test("Non-striker run-out", () => {

    assert.match(
        commentary({
            wicket: {
                type: "run-out",
                playerId: "a2",
                firstFielderId: "b2"
            }
        }).text,
        /Prasad is run out/
    );
});

test("Two-fielder run-out", () => {

    assert.match(
        commentary({
            wicket: {
                type: "run-out",
                playerId: "a1",
                firstFielderId: "b2",
                secondFielderId: "b3"
            }
        }).text,
        /Kiran and Mahesh/
    );
});

test("Before-delivery run-out", () => {

    const result = commentary({
        type: "before-delivery",
        wicket: {
            type: "run-out",
            playerId: "a2",
            beforeDelivery: true
        }
    });

    assert.match(
        result.text,
        /Prasad is run out before delivery/
    );

    assert.doesNotMatch(
        result.text,
        /Ravi to Sandeep/
    );
});

test("Dead ball", () => {

    const result = commentary({
        type: "dead-ball"
    });

    assert.equal(result.badge, "DB");
    assert.equal(result.category, "decision");
});

test("Score and overs preserved", () => {

    const result = commentary({
        score: 42,
        wickets: 2,
        overs: "4.3"
    });

    assert.equal(result.score, 42);
    assert.equal(result.wickets, 2);
    assert.equal(result.overs, "4.3");
});

const sampleInnings = {
    ...innings,

    deliveries: [
        ball({ id: "d1", sequence: 1 }),

        ball({
            id: "d2",
            sequence: 2,
            batterRuns: 4,
            totalRuns: 4,
            isFour: true,
            isDotBall: false
        })
    ]
};

test("Newest delivery first", () => {

    assert.equal(
        getInningsCommentary(sampleInnings)[0].id,
        "d2"
    );
});

test("Oldest delivery first", () => {

    assert.equal(
        getInningsCommentary(sampleInnings, {
            newestFirst: false
        })[0].id,
        "d1"
    );
});

test("Commentary category filter", () => {

    assert.equal(
        getInningsCommentary(sampleInnings, {
            category: "four"
        }).length,
        1
    );
});

test("Commentary limit", () => {

    assert.equal(
        getInningsCommentary(sampleInnings, {
            limit: 1
        }).length,
        1
    );
});

test("Both innings commentary", () => {

    assert.equal(
        getMatchCommentary({
            innings: [
                sampleInnings,
                {
                    ...sampleInnings,
                    number: 2
                }
            ]
        }).length,
        4
    );
});

test("Undo removes commentary", () => {

    const updated = {
        ...sampleInnings,
        deliveries: sampleInnings.deliveries.slice(0, -1)
    };

    assert.equal(
        getInningsCommentary(updated).length,
        1
    );
});

test("Correction regenerates commentary", () => {

    const updated = {
        ...sampleInnings,

        deliveries: [
            ball({
                batterRuns: 2,
                totalRuns: 2,
                isDotBall: false
            })
        ]
    };

    assert.match(
        getInningsCommentary(updated)[0].text,
        /Two runs/
    );
});

test("Original delivery remains unchanged", () => {

    const original = ball();

    const snapshot = JSON.stringify(original);

    generateDeliveryCommentary(
        original,
        innings
    );

    assert.equal(
        JSON.stringify(original),
        snapshot
    );
});

test("Empty innings commentary", () => {

    assert.deepEqual(
        getInningsCommentary(innings),
        []
    );
});

// ========================================
// UPDATED COMMENTARY REGRESSION
// ========================================

test("Wide plus one collected by keeper", () => {
    const result = commentary({
        type: "wide",
        totalRuns: 2,
        totalExtras: 2,
        completedRuns: 1,
        extras: { wides: 2 },
        shot: {
            region: "Wicketkeeper",
            collectedByKeeper: true
        }
    });

    assert.equal(result.badge, "2Wd");
    assert.equal(result.totalExtras, 2);
    assert.equal(result.completedRuns, 1);
    assert.equal(result.collectedByKeeper, true);

    assert.match(result.text, /Batters complete 1 run/);
    assert.match(result.text, /2 extras in total/);
    assert.match(result.text, /Collected by the wicketkeeper/);
    assert.doesNotMatch(result.text, /2 wides added/);
});

test("No-ball collected by keeper", () => {
    const result = commentary({
        type: "no-ball",
        totalRuns: 1,
        totalExtras: 1,
        extras: { noBalls: 1 },
        freeHitAfter: true,
        shot: {
            region: "Wicketkeeper",
            collectedByKeeper: true
        }
    });

    assert.equal(result.badge, "1Nb");
    assert.match(result.text, /1 penalty run/);
    assert.match(result.text, /Collected by the wicketkeeper/);
    assert.match(result.text, /Free hit next/);
});

test("Running four is not a boundary", () => {
    const result = commentary({
        batterRuns: 4,
        totalRuns: 4,
        completedRuns: 4,
        isFour: false,
        isDotBall: false
    });

    assert.equal(result.isBoundary, false);
    assert.equal(result.category, "runs");
});

test("Running six is not a boundary", () => {
    const result = commentary({
        batterRuns: 6,
        totalRuns: 6,
        completedRuns: 6,
        isSix: false,
        isDotBall: false
    });

    assert.equal(result.isBoundary, false);
    assert.equal(result.category, "runs");
});

test("Wide boundary is a boundary and an extra", () => {
    const result = commentary({
        type: "wide",
        totalRuns: 5,
        totalExtras: 5,
        boundary: 4,
        completedRuns: 0,
        extras: { wides: 5 }
    });

    assert.equal(result.badge, "5Wd");
    assert.equal(result.isBoundary, true);
    assert.equal(result.totalExtras, 5);
});

test("Wide plus four running is not a boundary", () => {
    const result = commentary({
        type: "wide",
        totalRuns: 5,
        totalExtras: 5,
        completedRuns: 4,
        extras: { wides: 5 }
    });

    assert.equal(result.badge, "5Wd");
    assert.equal(result.isBoundary, false);
    assert.match(result.text, /Batters complete 4 runs/);
    assert.doesNotMatch(result.text, /reaches the boundary/);
});

test("Keeper dot commentary appears only once", () => {
    const result = commentary({
        shot: {
            region: "Wicketkeeper",
            collectedByKeeper: true
        }
    });

    assert.equal(
        result.text.split("Collected by the wicketkeeper").length - 1,
        1
    );
});

console.log("");
console.log("====================================");
console.log("COMMENTARY ENGINE TEST RESULTS");
console.log("====================================");
console.log("Total: ", passed + failed);
console.log("Passed:", passed);
console.log("Failed:", failed);
console.log("====================================");

if (failed > 0) {
    process.exitCode = 1;
}
