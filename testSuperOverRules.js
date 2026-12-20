
import assert from "node:assert/strict";

import {
    SUPER_OVER_RULES,
    validateSuperOverEligibility,
    getSuperOverBattingOrder,
    getSuperOverEligiblePlayers,
    validateSuperOverNomination,
    validateSuperOverNominations,
    createSuperOverRulesSnapshot,
    validateSuperOverTieDecision
} from "./src/utils/superOverRules.js";

function clone(value) {
    return JSON.parse(JSON.stringify(value));
}

const match = {
    id: "super-over-test",

    rulesSnapshot: {
        matchRules: {
            overs: 10,
            playingXI: 11,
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
        },

        pointsRules: {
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
                (_, i) => ({
                    id: `a${i + 1}`,
                    name: `A Player ${i + 1}`
                })
            )
        },

        teamB: {
            teamId: 2,
            teamName: "Team B",
            wicketkeeperId: "b3",

            players: Array.from(
                { length: 11 },
                (_, i) => ({
                    id: `b${i + 1}`,
                    name: `B Player ${i + 1}`
                })
            )
        }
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

const nomination = {
    match,
    teamId: 1,
    batterIds: ["a1", "a2", "a3"],
    bowlerId: "a4"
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

const tieDecision = {
    superOverState: {
        status: "tied",
        result: { type: "tie" }
    },
    action: "repeat",
    reason: "Both teams agreed to another Super Over.",
    approved: true
};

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

test("Valid tied match is eligible", () => {
    assert.equal(
        validateSuperOverEligibility(match, regularState),
        true
    );
});

test("Different match rejected", () => {
    assert.throws(() =>
        validateSuperOverEligibility(match, {
            ...regularState,
            matchId: "another-match"
        })
    );
});

test("Super Over disabled", () => {
    const modified = clone(match);
    modified.rulesSnapshot.pointsRules.tieResolution =
        "shared";

    assert.throws(() =>
        validateSuperOverEligibility(modified, regularState)
    );
});

test("Active match rejected", () => {
    assert.throws(() =>
        validateSuperOverEligibility(match, {
            ...regularState,
            status: "scoring"
        })
    );
});

test("Winning match rejected", () => {
    assert.throws(() =>
        validateSuperOverEligibility(match, {
            ...regularState,
            status: "completed",
            result: { type: "win" }
        })
    );
});

test("Incomplete innings rejected", () => {
    const state = clone(regularState);
    state.innings[1].status = "scoring";

    assert.throws(() =>
        validateSuperOverEligibility(match, state)
    );
});

test("Missing innings rejected", () => {
    assert.throws(() =>
        validateSuperOverEligibility(match, {
            ...regularState,
            innings: []
        })
    );
});

test("Unequal scores rejected", () => {
    const state = clone(regularState);
    state.innings[1].runs = 79;

    assert.throws(() =>
        validateSuperOverEligibility(match, state)
    );
});

test("Invalid innings teams rejected", () => {
    const state = clone(regularState);
    state.innings[1].battingTeamId = 1;

    assert.throws(() =>
        validateSuperOverEligibility(match, state)
    );
});

test("Chasing team bats first", () => {
    assert.deepEqual(
        getSuperOverBattingOrder(match, regularState),
        {
            battingFirstTeamId: 2,
            bowlingFirstTeamId: 1
        }
    );
});

test("Eleven eligible players returned", () => {
    assert.equal(
        getSuperOverEligiblePlayers(match, 1).length,
        11
    );
});

test("Unavailable player excluded", () => {
    const players = getSuperOverEligiblePlayers(
        match, 1, ["a1"]
    );

    assert.equal(players.length, 10);
    assert.equal(
        players.some(player => player.id === "a1"),
        false
    );
});

test("Unknown team rejected", () => {
    assert.throws(() =>
        getSuperOverEligiblePlayers(match, 99)
    );
});

test("Valid nomination accepted", () => {
    const result =
        validateSuperOverNomination(nomination);

    assert.equal(result.batterIds.length, 3);
    assert.equal(result.bowlerId, "a4");
});

test("Two batsmen rejected", () => {
    assert.throws(() =>
        validateSuperOverNomination({
            ...nomination,
            batterIds: ["a1", "a2"]
        })
    );
});

test("Four batsmen rejected", () => {
    assert.throws(() =>
        validateSuperOverNomination({
            ...nomination,
            batterIds: ["a1", "a2", "a3", "a4"]
        })
    );
});

test("Duplicate batsmen rejected", () => {
    assert.throws(() =>
        validateSuperOverNomination({
            ...nomination,
            batterIds: ["a1", "a1", "a2"]
        })
    );
});

test("Wrong-team batsman rejected", () => {
    assert.throws(() =>
        validateSuperOverNomination({
            ...nomination,
            batterIds: ["a1", "a2", "b1"]
        })
    );
});

test("Wrong-team bowler rejected", () => {
    assert.throws(() =>
        validateSuperOverNomination({
            ...nomination,
            bowlerId: "b1"
        })
    );
});

test("Missing bowler rejected", () => {
    assert.throws(() =>
        validateSuperOverNomination({
            ...nomination,
            bowlerId: null
        })
    );
});

test("Unavailable batsman rejected", () => {
    assert.throws(() =>
        validateSuperOverNomination({
            ...nomination,
            unavailablePlayerIds: ["a1"]
        })
    );
});

test("Unavailable bowler rejected", () => {
    assert.throws(() =>
        validateSuperOverNomination({
            ...nomination,
            unavailablePlayerIds: ["a4"]
        })
    );
});

test("All-rounder can bat and bowl", () => {
    const result =
        validateSuperOverNomination({
            ...nomination,
            bowlerId: "a1"
        });

    assert.equal(result.bowlerId, "a1");
});

test("Both team nominations accepted", () => {
    assert.equal(
        validateSuperOverNominations({
            match,
            nominations
        }).length,
        2
    );
});

test("Missing team nomination rejected", () => {
    assert.throws(() =>
        validateSuperOverNominations({
            match,
            nominations: [nominations[0]]
        })
    );
});

test("Duplicate team nomination rejected", () => {
    assert.throws(() =>
        validateSuperOverNominations({
            match,
            nominations: [
                nominations[0],
                nominations[0]
            ]
        })
    );
});

test("One over configured", () => {
    const rules = createSuperOverRulesSnapshot(match);
    assert.equal(rules.matchRules.overs, 1);
});

test("Six legal deliveries configured", () => {
    const rules = createSuperOverRulesSnapshot(match);
    assert.equal(rules.matchRules.ballsPerOver, 6);
});

test("One over per bowler configured", () => {
    const rules = createSuperOverRulesSnapshot(match);
    assert.equal(rules.matchRules.maxOversPerBowler, 1);
});

test("Two-wicket limit configured", () => {
    assert.equal(SUPER_OVER_RULES.maxWickets, 2);
});

test("Free hit configuration preserved", () => {
    const rules = createSuperOverRulesSnapshot(match);
    assert.equal(rules.extrasRules.freeHit, true);
});

test("Wide and no-ball require extra delivery", () => {
    const modified = clone(match);

    modified.rulesSnapshot.extrasRules.wideExtraBall =
        false;

    modified.rulesSnapshot.extrasRules.noBallExtraBall =
        false;

    const rules = createSuperOverRulesSnapshot(modified);

    assert.equal(rules.extrasRules.wideExtraBall, true);
    assert.equal(rules.extrasRules.noBallExtraBall, true);
});

test("Custom extra runs preserved", () => {
    const modified = clone(match);
    modified.rulesSnapshot.extrasRules.wideRuns = 2;

    assert.equal(
        createSuperOverRulesSnapshot(modified)
            .extrasRules.wideRuns,
        2
    );
});

test("Separate statistics configured", () => {
    assert.equal(
        SUPER_OVER_RULES.separateStatistics,
        true
    );
});

test("Excluded from NRR", () => {
    assert.equal(SUPER_OVER_RULES.includeInNRR, false);
});

test("Manual tie resolution configured", () => {
    assert.equal(SUPER_OVER_RULES.tieResolution, "manual");
});

test("Repeat Super Over decision accepted", () => {
    assert.equal(
        validateSuperOverTieDecision(tieDecision).action,
        "repeat"
    );
});

test("Declare tie decision accepted", () => {
    assert.equal(
        validateSuperOverTieDecision({
            ...tieDecision,
            action: "declare-tie"
        }).action,
        "declare-tie"
    );
});

test("Defer decision accepted", () => {
    assert.equal(
        validateSuperOverTieDecision({
            ...tieDecision,
            action: "defer"
        }).action,
        "defer"
    );
});

test("Arbitrary winner selection rejected", () => {
    assert.throws(() =>
        validateSuperOverTieDecision({
            ...tieDecision,
            action: "declare-winner"
        })
    );
});

test("Missing admin approval rejected", () => {
    assert.throws(() =>
        validateSuperOverTieDecision({
            ...tieDecision,
            approved: false
        })
    );
});

test("Missing decision reason rejected", () => {
    assert.throws(() =>
        validateSuperOverTieDecision({
            ...tieDecision,
            reason: ""
        })
    );
});

test("Non-tied Super Over decision rejected", () => {
    assert.throws(() =>
        validateSuperOverTieDecision({
            ...tieDecision,
            superOverState: {
                status: "completed",
                result: { type: "win" }
            }
        })
    );
});

test("Original match remains unchanged", () => {
    const original = clone(match);

    createSuperOverRulesSnapshot(match);
    validateSuperOverNomination(nomination);

    assert.deepEqual(match, original);
});

test("Original regular score remains unchanged", () => {
    const original = clone(regularState);

    validateSuperOverEligibility(match, regularState);
    getSuperOverBattingOrder(match, regularState);

    assert.deepEqual(regularState, original);
});

console.log("\n====================================");
console.log("SUPER OVER RULES TEST RESULTS");
console.log("====================================");
console.log(`Total:  ${passed + failed}`);
console.log(`Passed: ${passed}`);
console.log(`Failed: ${failed}`);
console.log("====================================");

if (failed > 0) {
    process.exitCode = 1;
}
