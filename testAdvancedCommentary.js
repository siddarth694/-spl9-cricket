
import assert from "node:assert/strict";

import {
    generateDeliveryCommentary,
    getCommentaryBadge,
    getCommentaryCategory,
    matchesCommentaryFilter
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
    }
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

        wicket: null,
        shot: null,

        isFour: false,
        isSix: false,
        isDotBall: true,

        freeHitBefore: false,
        freeHitAfter: false,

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

// ============================================
// DISMISSALS
// ============================================

test("Caught behind", () => {
    const result = commentary({
        wicket: {
            type: "caught-behind",
            playerId: "a1",
            fielderId: "b2"
        }
    });

    assert.match(
        result.text,
        /caught behind by Kiran/
    );
});

test("Caught and bowled", () => {
    const result = commentary({
        wicket: {
            type: "caught-and-bowled",
            playerId: "a1"
        }
    });

    assert.match(
        result.text,
        /caught and bowled by Ravi/
    );
});

test("Stumped", () => {
    const result = commentary({
        wicket: {
            type: "stumped",
            playerId: "a1",
            fielderId: "b2"
        }
    });

    assert.match(
        result.text,
        /stumped by Kiran/
    );
});

test("Hit wicket", () => {
    assert.match(
        commentary({
            wicket: {
                type: "hit-wicket",
                playerId: "a1"
            }
        }).text,
        /out hit wicket/
    );
});

test("Obstructing the field", () => {
    assert.match(
        commentary({
            wicket: {
                type: "obstructing-field",
                playerId: "a1"
            }
        }).text,
        /obstructing the field/
    );
});

test("Hitting the ball twice", () => {
    assert.match(
        commentary({
            wicket: {
                type: "hit-ball-twice",
                playerId: "a1"
            }
        }).text,
        /hitting the ball twice/
    );
});

test("Direct-hit run-out", () => {
    const result = commentary({
        wicket: {
            type: "run-out",
            playerId: "a2",
            firstFielderId: "b2",
            directHit: true
        }
    });

    assert.match(result.text, /Prasad is run out/);
    assert.match(result.text, /Direct hit/);
    assert.match(result.text, /Kiran/);
});

test("Run-out with optional second fielder", () => {
    const result = commentary({
        wicket: {
            type: "run-out",
            playerId: "a1",
            firstFielderId: "b2",
            secondFielderId: null
        }
    });

    assert.match(result.text, /Kiran/);
    assert.doesNotMatch(result.text, /undefined|null/);
});

test("Run-out without identified fielder", () => {
    const result = commentary({
        wicket: {
            type: "run-out",
            playerId: "a1"
        }
    });

    assert.match(result.text, /Sandeep is run out/);
    assert.doesNotMatch(result.text, /Fielding credit/);
});

test("Caught without available fielder name", () => {
    const result = commentary({
        wicket: {
            type: "caught",
            playerId: "a1",
            fielderId: "unknown"
        }
    });

    assert.match(result.text, /Sandeep is caught/);
    assert.doesNotMatch(result.text, /undefined/);
});

// ============================================
// COMBINED SCORING EVENTS
// ============================================

test("Run-out after two completed runs", () => {
    const result = commentary({
        batterRuns: 2,
        totalRuns: 2,

        wicket: {
            type: "run-out",
            playerId: "a2",
            firstFielderId: "b2"
        }
    });

    assert.match(result.text, /Two runs/);
    assert.match(result.text, /Prasad is run out/);
    assert.equal(result.runs, 2);
    assert.equal(result.badge, "2+W");
});

test("Stumped off a wide", () => {
    const result = commentary({
        type: "wide",
        totalRuns: 1,
        totalExtras: 1,
        extras: { wides: 1 },

        wicket: {
            type: "stumped",
            playerId: "a1",
            fielderId: "b2"
        }
    });

    assert.match(result.text, /Wide ball/);
    assert.match(result.text, /stumped by Kiran/);
    assert.equal(result.category, "wicket");
});

test("Run-out off a no-ball", () => {
    const result = commentary({
        type: "no-ball",
        totalRuns: 1,
        totalExtras: 1,
        extras: { noBalls: 1 },

        freeHitAfter: true,

        wicket: {
            type: "run-out",
            playerId: "a2",
            firstFielderId: "b2"
        }
    });

    assert.match(result.text, /No-ball/);
    assert.match(result.text, /Prasad is run out/);
    assert.match(result.text, /Free hit next/);
});

test("No-ball with two byes", () => {
    const result = commentary({
        type: "no-ball",
        totalRuns: 3,
        totalExtras: 3,

        extras: {
            noBalls: 1,
            byes: 2
        },

        freeHitAfter: true
    });

    assert.match(result.text, /No-ball/);
    assert.match(result.text, /2 byes completed/);
    assert.equal(result.runs, 3);
});

test("No-ball with two leg byes", () => {
    const result = commentary({
        type: "no-ball",
        totalRuns: 3,
        totalExtras: 3,

        extras: {
            noBalls: 1,
            legByes: 2
        }
    });

    assert.match(result.text, /No-ball/);
    assert.match(result.text, /2 leg byes completed/);
});

test("No-ball with six", () => {
    const result = commentary({
        type: "no-ball",
        batterRuns: 6,
        totalRuns: 7,
        totalExtras: 1,

        extras: { noBalls: 1 },

        isSix: true,
        freeHitAfter: true
    });

    assert.match(result.text, /No-ball/);
    assert.match(result.text, /SIX!/);
    assert.equal(result.runs, 7);
    assert.equal(result.isBoundary, true);
});

test("Wide boundary", () => {
    const result = commentary({
        type: "wide",
        totalRuns: 5,
        totalExtras: 5,
        boundary: 4,

        extras: { wides: 5 }
    });

    assert.match(result.text, /Wide ball reaches the boundary.*5 extras in total/);
    assert.equal(result.badge, "5Wd");
    assert.doesNotMatch(result.text, /FOUR!/);
});

test("Four byes", () => {
    const result = commentary({
        type: "bye",
        totalRuns: 4,
        totalExtras: 4,
        boundary: 4,

        extras: { byes: 4 }
    });

    assert.match(result.text, /4 byes.*Ball reaches the boundary/);
    assert.doesNotMatch(result.text, /FOUR!/);
});

test("Four leg byes", () => {
    const result = commentary({
        type: "leg-bye",
        totalRuns: 4,
        totalExtras: 4,
        boundary: 4,

        extras: { legByes: 4 }
    });

    assert.match(result.text, /4 leg byes.*Ball reaches the boundary/);
    assert.doesNotMatch(result.text, /FOUR!/);
});

// ============================================
// FREE HIT AND DELIVERY STATUS
// ============================================

test("Free hit consumed by legal delivery", () => {
    const result = commentary({
        freeHitBefore: true,
        freeHitAfter: false
    });

    assert.match(result.text, /Free hit\./);
    assert.doesNotMatch(result.text, /Free hit next/);
});

test("Consecutive no-balls retain free hit", () => {
    const result = commentary({
        type: "no-ball",
        totalRuns: 1,
        totalExtras: 1,

        extras: { noBalls: 1 },

        freeHitBefore: true,
        freeHitAfter: true
    });

    assert.match(result.text, /Free hit\./);
    assert.match(result.text, /Free hit next/);
});

test("Run-out on free hit", () => {
    const result = commentary({
        freeHitBefore: true,

        wicket: {
            type: "run-out",
            playerId: "a1",
            firstFielderId: "b2"
        }
    });

    assert.match(result.text, /Free hit/);
    assert.match(result.text, /run out/);
});

test("Dead ball does not announce ordinary dot", () => {
    const result = commentary({
        type: "dead-ball"
    });

    assert.match(result.text, /Dead ball called/);
    assert.doesNotMatch(result.text, /Ravi to Sandeep/);
    assert.equal(result.badge, "DB");
});

test("Illegal delivery preserves legal ball count", () => {
    const result = commentary({
        type: "wide",
        totalRuns: 1,
        totalExtras: 1,
        extras: { wides: 1 },

        overs: "2.4",
        legalBalls: 16
    });

    assert.equal(result.overs, "2.4");
    assert.equal(result.legalBalls, 16);
});

// ============================================
// COMMENTARY SAFETY
// ============================================

test("No invented shot direction", () => {
    const result = commentary({
        batterRuns: 6,
        totalRuns: 6,
        isSix: true,
        shot: null
    });

    assert.doesNotMatch(result.text, /towards/);
});

test("No advanced shot metadata required", () => {
    const result = commentary({
        batterRuns: 1,
        totalRuns: 1,

        shot: {
            region: "Point"
        }
    });

    assert.match(result.text, /One run towards Point/);
});

test("Wicket category has priority over extras", () => {
    assert.equal(
        getCommentaryCategory(
            ball({
                type: "wide",
                totalExtras: 1,
                wicket: {
                    type: "stumped",
                    playerId: "a1"
                }
            })
        ),
        "wicket"
    );
});

test("No-ball wicket preserves combined badge", () => {
    assert.equal(
        getCommentaryBadge(
            ball({
                type: "no-ball",
                totalRuns: 1,
                totalExtras: 1,
                extras: { noBalls: 1 },
                wicket: {
                    type: "run-out",
                    playerId: "a2"
                }
            })
        ),
        "1Nb+W"
    );
});

test("Missing delivery rejected", () => {
    assert.throws(() =>
        generateDeliveryCommentary(null)
    );
});

test("Missing player names handled", () => {
    const result = commentary({
        strikerName: null,
        bowlerName: null
    });

    assert.match(result.text, /Bowler to Batter/);
    assert.doesNotMatch(result.text, /undefined|null/);
});

// ========================================
// COMBINED EXTRAS AND WICKETS
// ========================================

test("Wide stumping retains extras metadata", () => {
    const result = commentary({
        type: "wide",
        totalRuns: 1,
        totalExtras: 1,
        extras: { wides: 1 },
        wicket: {
            type: "stumped",
            playerId: "a1",
            fielderId: "b2"
        }
    });

    assert.equal(result.isWicket, true);
    assert.equal(result.totalExtras, 1);
    assert.equal(result.badge, "1Wd+W");
});

test("No-ball run-out with keeper collection", () => {
    const result = commentary({
        type: "no-ball",
        totalRuns: 1,
        totalExtras: 1,
        extras: { noBalls: 1 },
        freeHitAfter: true,
        shot: {
            region: "Wicketkeeper",
            collectedByKeeper: true
        },
        wicket: {
            type: "run-out",
            playerId: "a2",
            firstFielderId: "b2"
        }
    });

    assert.equal(result.isWicket, true);
    assert.equal(result.totalExtras, 1);
    assert.match(result.text, /Collected by the wicketkeeper/);
    assert.match(result.text, /Prasad is run out/);
    assert.match(result.text, /Free hit next/);
});

test("No-ball byes preserve combined extras total", () => {
    const result = commentary({
        type: "no-ball",
        totalRuns: 3,
        totalExtras: 3,
        extras: {
            noBalls: 1,
            byes: 2
        }
    });

    assert.equal(result.badge, "3Nb");
    assert.match(result.text, /1 penalty run/);
    assert.match(result.text, /2 byes completed/);
    assert.match(result.text, /3 extras in total/);
});

test("Caught behind avoids duplicate keeper wording", () => {
    const result = commentary({
        shot: {
            region: "Wicketkeeper",
            collectedByKeeper: true
        },
        wicket: {
            type: "caught-behind",
            playerId: "a1",
            fielderId: "b2"
        }
    });

    assert.match(result.text, /caught behind by Kiran/);
    assert.doesNotMatch(result.text, /Collected by the wicketkeeper/);
});



// ==========================================
// INDEPENDENT EXTRAS CLASSIFICATION
// ==========================================

test("Wide run-out preserves combined badge", () => {
    const result = commentary({
        type: "wide",
        totalRuns: 2,
        totalExtras: 2,
        completedRuns: 1,
        extras: { wides: 2 },
        wicket: {
            type: "run-out",
            playerId: "a2"
        }
    });

    assert.equal(result.badge, "2Wd+W");
    assert.equal(result.batterRuns, 0);
    assert.equal(result.completedRuns, 1);
});

test("Wide run-out matches extras and wickets", () => {
    const result = commentary({
        type: "wide",
        totalRuns: 1,
        totalExtras: 1,
        extras: { wides: 1 },
        wicket: {
            type: "run-out",
            playerId: "a2"
        }
    });

    assert.equal(matchesCommentaryFilter(result, "extras"), true);
    assert.equal(matchesCommentaryFilter(result, "wickets"), true);
    assert.equal(matchesCommentaryFilter(result, "wides"), true);
    assert.equal(matchesCommentaryFilter(result, "boundaries"), false);
});

test("No-ball run-out matches extras and wickets", () => {
    const result = commentary({
        type: "no-ball",
        totalRuns: 1,
        totalExtras: 1,
        extras: { noBalls: 1 },
        freeHitAfter: true,
        wicket: {
            type: "run-out",
            playerId: "a2"
        }
    });

    assert.equal(result.badge, "1Nb+W");
    assert.equal(matchesCommentaryFilter(result, "extras"), true);
    assert.equal(matchesCommentaryFilter(result, "wickets"), true);
    assert.equal(matchesCommentaryFilter(result, "no-balls"), true);
    assert.equal(matchesCommentaryFilter(result, "boundaries"), false);
});

test("Wide stumping matches both filters", () => {
    const result = commentary({
        type: "wide",
        totalRuns: 1,
        totalExtras: 1,
        extras: { wides: 1 },
        wicket: {
            type: "stumped",
            playerId: "a1",
            fielderId: "b2"
        }
    });

    assert.equal(result.badge, "1Wd+W");
    assert.equal(matchesCommentaryFilter(result, "extras"), true);
    assert.equal(matchesCommentaryFilter(result, "wickets"), true);
});

test("Wide boundary matches extras and boundaries", () => {
    const result = commentary({
        type: "wide",
        totalRuns: 5,
        totalExtras: 5,
        completedRuns: 0,
        boundary: 4,
        extras: { wides: 5 }
    });

    assert.equal(result.badge, "5Wd");
    assert.equal(result.boundaryRuns, 4);
    assert.equal(result.batterRuns, 0);
    assert.equal(matchesCommentaryFilter(result, "extras"), true);
    assert.equal(matchesCommentaryFilter(result, "boundaries"), true);
    assert.equal(matchesCommentaryFilter(result, "byes"), false);
});

test("Wide plus four physical runs is not a boundary", () => {
    const result = commentary({
        type: "wide",
        totalRuns: 5,
        totalExtras: 5,
        completedRuns: 4,
        boundary: null,
        extras: { wides: 5 }
    });

    assert.equal(result.badge, "5Wd");
    assert.equal(result.completedRuns, 4);
    assert.equal(result.boundaryRuns, 0);
    assert.equal(matchesCommentaryFilter(result, "extras"), true);
    assert.equal(matchesCommentaryFilter(result, "boundaries"), false);
});

test("Running four excluded from boundary filter", () => {
    const result = commentary({
        batterRuns: 4,
        totalRuns: 4,
        completedRuns: 4,
        boundary: null
    });

    assert.equal(result.badge, "4");
    assert.equal(matchesCommentaryFilter(result, "boundaries"), false);
});

test("Running six excluded from boundary filter", () => {
    const result = commentary({
        batterRuns: 6,
        totalRuns: 6,
        completedRuns: 6,
        boundary: null
    });

    assert.equal(result.badge, "6");
    assert.equal(matchesCommentaryFilter(result, "boundaries"), false);
});

test("Normal four matches boundary filter only", () => {
    const result = commentary({
        batterRuns: 4,
        totalRuns: 4,
        completedRuns: 0,
        boundary: 4,
        isFour: true
    });

    assert.equal(matchesCommentaryFilter(result, "boundaries"), true);
    assert.equal(matchesCommentaryFilter(result, "extras"), false);
    assert.equal(matchesCommentaryFilter(result, "wickets"), false);
});

test("No-ball bat boundary preserves batter credit", () => {
    const result = commentary({
        type: "no-ball",
        batterRuns: 4,
        totalRuns: 5,
        totalExtras: 1,
        boundary: 4,
        completedRuns: 0,
        isFour: true,
        extras: { noBalls: 1 }
    });

    assert.equal(result.batterRuns, 4);
    assert.equal(result.totalExtras, 1);
    assert.equal(matchesCommentaryFilter(result, "extras"), true);
    assert.equal(matchesCommentaryFilter(result, "boundaries"), true);
});

test("No-ball byes match both extras subfilters", () => {
    const result = commentary({
        type: "no-ball",
        totalRuns: 3,
        totalExtras: 3,
        completedRuns: 2,
        extras: {
            noBalls: 1,
            byes: 2
        }
    });

    assert.equal(matchesCommentaryFilter(result, "no-balls"), true);
    assert.equal(matchesCommentaryFilter(result, "byes"), true);
    assert.equal(matchesCommentaryFilter(result, "leg-byes"), false);
    assert.equal(matchesCommentaryFilter(result, "wides"), false);
});

test("No-ball leg byes match both extras subfilters", () => {
    const result = commentary({
        type: "no-ball",
        totalRuns: 3,
        totalExtras: 3,
        completedRuns: 2,
        extras: {
            noBalls: 1,
            legByes: 2
        }
    });

    assert.equal(matchesCommentaryFilter(result, "no-balls"), true);
    assert.equal(matchesCommentaryFilter(result, "leg-byes"), true);
    assert.equal(matchesCommentaryFilter(result, "byes"), false);
});

test("No-ball bye boundary has zero batter runs", () => {
    const result = commentary({
        type: "no-ball",
        totalRuns: 5,
        totalExtras: 5,
        completedRuns: 0,
        boundary: 4,
        extras: {
            noBalls: 1,
            byes: 4
        }
    });

    assert.equal(result.batterRuns, 0);
    assert.equal(result.boundaryRuns, 4);
    assert.equal(matchesCommentaryFilter(result, "extras"), true);
    assert.equal(matchesCommentaryFilter(result, "boundaries"), true);
    assert.equal(matchesCommentaryFilter(result, "byes"), true);
    assert.equal(matchesCommentaryFilter(result, "no-balls"), true);
});

test("No-ball leg bye boundary matches all applicable filters", () => {
    const result = commentary({
        type: "no-ball",
        totalRuns: 5,
        totalExtras: 5,
        boundary: 4,
        extras: {
            noBalls: 1,
            legByes: 4
        }
    });

    assert.equal(result.batterRuns, 0);
    assert.equal(matchesCommentaryFilter(result, "extras"), true);
    assert.equal(matchesCommentaryFilter(result, "boundaries"), true);
    assert.equal(matchesCommentaryFilter(result, "leg-byes"), true);
    assert.equal(matchesCommentaryFilter(result, "no-balls"), true);
});

test("Bye boundary matches extras and boundaries", () => {
    const result = commentary({
        type: "bye",
        totalRuns: 4,
        totalExtras: 4,
        boundary: 4,
        extras: { byes: 4 }
    });

    assert.equal(result.badge, "4B");
    assert.equal(matchesCommentaryFilter(result, "extras"), true);
    assert.equal(matchesCommentaryFilter(result, "boundaries"), true);
    assert.equal(matchesCommentaryFilter(result, "byes"), true);
});

test("Leg bye boundary matches extras and boundaries", () => {
    const result = commentary({
        type: "leg-bye",
        totalRuns: 4,
        totalExtras: 4,
        boundary: 4,
        extras: { legByes: 4 }
    });

    assert.equal(result.badge, "4Lb");
    assert.equal(matchesCommentaryFilter(result, "extras"), true);
    assert.equal(matchesCommentaryFilter(result, "boundaries"), true);
    assert.equal(matchesCommentaryFilter(result, "leg-byes"), true);
});

test("Retired out appears in wickets filter", () => {
    assert.equal(
        matchesCommentaryFilter(
            { category: "retired-out" },
            "wickets"
        ),
        true
    );
});

test("Timed out appears in wickets filter", () => {
    assert.equal(
        matchesCommentaryFilter(
            { category: "timed-out" },
            "wickets"
        ),
        true
    );
});

test("Retired hurt does not appear in wickets filter", () => {
    assert.equal(
        matchesCommentaryFilter(
            { category: "retired-hurt" },
            "wickets"
        ),
        false
    );
});

test("All filter does not duplicate combined delivery", () => {
    const result = commentary({
        type: "wide",
        totalRuns: 1,
        totalExtras: 1,
        extras: { wides: 1 },
        wicket: {
            type: "run-out",
            playerId: "a2"
        }
    });

    const feed = [result];

    assert.equal(
        feed.filter(item =>
            matchesCommentaryFilter(item, "all")
        ).length,
        1
    );
});


console.log("");
console.log("====================================");
console.log("ADVANCED COMMENTARY TEST RESULTS");
console.log("====================================");
console.log("Total: ", passed + failed);
console.log("Passed:", passed);
console.log("Failed:", failed);
console.log("====================================");

if (failed > 0) {
    process.exitCode = 1;
}
