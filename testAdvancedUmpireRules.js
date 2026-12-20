
import assert from "node:assert/strict";

import {
    prepareUmpireDecision
} from "./src/utils/advancedUmpireRules.js";

let passed = 0;
let failed = 0;

function test(name, fn) {
    try {
        fn();
        passed++;
        console.log(`PASS: ${name}`);
    } catch (error) {
        failed++;
        console.error(`FAIL: ${name}`);
        console.error(error.message);
    }
}

const delivery = {
    id: "ball-1",
    type: "delivery",
    deliveryType: "normal",
    runs: 3,
    completedRuns: 3,
    boundary: null,
    wicket: null
};

const innings = {
    status: "scoring",
    strikerId: "a1",
    nonStrikerId: "a2",
    currentOver: Array.from(
        { length: 5 },
        () => ({ legalBall: true })
    )
};

const baseDecision = {
    reason: "Umpire confirmed the decision",
    umpireApproved: true
};

const shortRun = {
    ...baseDecision,
    type: "short-run",
    deliveryId: "ball-1",
    shortRuns: 1,
    deliberate: false,
    strikerId: "a2",
    nonStrikerId: "a1"
};

const disallowed = {
    ...shortRun,
    type: "disallowed-runs",
    disallowedRuns: 3
};

const deadBall = {
    ...baseDecision,
    type: "dead-ball",
    deliveryId: "ball-1",
    mode: "cancel-delivery",
    countsAsBall: false,
    retainWicket: false,
    retainedRuns: 0
};

const overthrow = {
    ...shortRun,
    type: "overthrow",
    completedRuns: 2,
    boundaryAllowance: 4,
    crossedAtThrow: false
};

const strike = {
    ...baseDecision,
    type: "strike-correction",
    strikerId: "a2",
    nonStrikerId: "a1"
};

const reversal = {
    ...baseDecision,
    type: "reverse-decision",
    originalDecisionId: "decision-1",
    confirmReversal: true
};

const decisions = [{
    id: "decision-1",
    type: "short-run",
    reversed: false
}];

function prepare(decision, overrides = {}) {
    return prepareUmpireDecision({
        decision,
        delivery,
        innings,
        activeBatterIds: ["a1", "a2"],
        decisions,
        ...overrides
    });
}

// ========================================
// COMMON VALIDATION
// ========================================

test("Umpire approval required", () => {
    assert.throws(() => prepare({
        ...shortRun,
        umpireApproved: false
    }));
});

test("Reason required", () => {
    assert.throws(() => prepare({
        ...shortRun,
        reason: ""
    }));
});

test("Unsupported decision rejected", () => {
    assert.throws(() => prepare({
        ...baseDecision,
        type: "unknown"
    }));
});

test("SPL rejects penalty-run decisions", () => {
    assert.throws(
        () => prepare({
            ...baseDecision,
            type: "penalty-runs",
            beneficiaryTeamId: 1,
            runs: 5
        }),
        /Unsupported umpire decision/
    );
});

test("SPL rejects over-miscount decisions", () => {
    assert.throws(
        () => prepare({
            ...baseDecision,
            type: "over-miscount",
            umpireCount: 6,
            overCalled: true
        }),
        /Unsupported umpire decision/
    );
});

test("Incorrect delivery reference rejected", () => {
    assert.throws(() => prepare({
        ...shortRun,
        deliveryId: "wrong"
    }));
});

// ========================================
// SHORT RUNS
// ========================================

test("Single short run", () => {
    const result = prepare(shortRun);

    assert.equal(result.awardedRuns, 2);
    assert.equal(result.completedRuns, 3);
});

test("Multiple short runs", () => {
    assert.equal(
        prepare({
            ...shortRun,
            shortRuns: 2
        }).awardedRuns,
        1
    );
});

test("All completed runs deducted", () => {
    assert.equal(
        prepare({
            ...shortRun,
            shortRuns: 3
        }).awardedRuns,
        0
    );
});

test("Excessive short-run deduction rejected", () => {
    assert.throws(() => prepare({
        ...shortRun,
        shortRuns: 4
    }));
});

test("Zero short runs rejected", () => {
    assert.throws(() => prepare({
        ...shortRun,
        shortRuns: 0
    }));
});

test("Fractional short runs rejected", () => {
    assert.throws(() => prepare({
        ...shortRun,
        shortRuns: 1.5
    }));
});

test("Deliberate short run requires separate ruling", () => {
    assert.throws(() => prepare({
        ...shortRun,
        deliberate: true
    }));
});

test("Short run preserves illegal-delivery penalty", () => {
    const result = prepare(shortRun, {
        delivery: {
            ...delivery,
            deliveryType: "no-ball"
        }
    });

    assert.equal(result.preservePenaltyExtras, true);
    assert.equal(result.awardedRuns, 2);
});

test("Batting ends independent of awarded runs", () => {
    assert.equal(
        prepare(shortRun).battingEnds.strikerId,
        "a2"
    );
});

test("Duplicate batting ends rejected", () => {
    assert.throws(() => prepare({
        ...shortRun,
        nonStrikerId: "a2"
    }));
});

test("Inactive batter rejected", () => {
    assert.throws(() => prepare({
        ...shortRun,
        strikerId: "a3"
    }));
});

test("Short-run wicket combination blocked", () => {
    assert.throws(() => prepare(shortRun, {
        delivery: {
            ...delivery,
            wicket: { type: "run-out" }
        }
    }));
});

// ========================================
// DISALLOWED RUNS
// ========================================

test("All ordinary runs disallowed", () => {
    assert.equal(
        prepare(disallowed).awardedRuns,
        0
    );
});

test("Partial run deduction", () => {
    assert.equal(
        prepare({
            ...disallowed,
            disallowedRuns: 1
        }).awardedRuns,
        2
    );
});

test("Excessive disallowed runs rejected", () => {
    assert.throws(() => prepare({
        ...disallowed,
        disallowedRuns: 4
    }));
});

test("Penalty extras preserved", () => {
    assert.equal(
        prepare(disallowed).preservePenaltyExtras,
        true
    );
});

// ========================================
// DEAD BALL
// ========================================

test("Fully cancelled delivery", () => {
    const result = prepare(deadBall);

    assert.equal(result.countsAsBall, false);
    assert.equal(result.retainedRuns, 0);
    assert.equal(result.retainWicket, false);
});

test("Cancelled delivery cannot count as legal ball", () => {
    assert.throws(() => prepare({
        ...deadBall,
        countsAsBall: true
    }));
});

test("Cancelled delivery cannot retain ordinary runs", () => {
    assert.throws(() => prepare({
        ...deadBall,
        retainedRuns: 1
    }));
});

test("Retained-score ruling flagged for detailed validation", () => {
    const result = prepare({
        ...deadBall,
        mode: "retain-umpire-awarded-score",
        countsAsBall: true,
        retainedRuns: 2
    });

    assert.equal(result.requiresDetailedRuling, true);
});

test("Nonexistent dismissal cannot be retained", () => {
    assert.throws(() => prepare({
        ...deadBall,
        mode: "retain-umpire-awarded-score",
        retainWicket: true
    }));
});

// ========================================
// OVERTHROWS
// ========================================

test("Two completed runs plus overthrow boundary", () => {
    assert.equal(
        prepare(overthrow).awardedRuns,
        6
    );
});

test("Crossing at throw adds run in boundary case", () => {
    assert.equal(
        prepare({
            ...overthrow,
            crossedAtThrow: true
        }).awardedRuns,
        7
    );
});

test("Overthrow boundary is not an ordinary four", () => {
    assert.equal(
        prepare(overthrow).ordinaryBoundary,
        false
    );
});

test("Invalid overthrow allowance rejected", () => {
    assert.throws(() => prepare({
        ...overthrow,
        boundaryAllowance: 6
    }));
});

test("Running overthrow without boundary", () => {
    assert.equal(
        prepare({
            ...overthrow,
            completedRuns: 5,
            boundaryAllowance: 0
        }).awardedRuns,
        5
    );
});

test("Overthrow cannot reduce original runs", () => {
    assert.throws(() => prepare({
        ...overthrow,
        completedRuns: 1,
        boundaryAllowance: 0
    }));
});

// ========================================
// STRIKE CORRECTION
// ========================================

test("Authorized strike correction", () => {
    assert.equal(
        prepare(strike).battingEnds.strikerId,
        "a2"
    );
});

test("Strike correction adds no runs or balls", () => {
    const result = prepare(strike);

    assert.equal(result.runs, 0);
    assert.equal(result.legalBalls, 0);
});

test("Unchanged batting ends rejected", () => {
    assert.throws(() => prepare({
        ...strike,
        strikerId: "a1",
        nonStrikerId: "a2"
    }));
});

test("Strike correction after completion rejected", () => {
    assert.throws(() => prepare(strike, {
        innings: {
            ...innings,
            status: "completed"
        }
    }));
});

// ========================================
// REVERSAL
// ========================================

test("Valid decision reversal", () => {
    assert.equal(
        prepare(reversal).originalDecisionId,
        "decision-1"
    );
});

test("Missing original decision rejected", () => {
    assert.throws(() => prepare({
        ...reversal,
        originalDecisionId: "unknown"
    }));
});

test("Reversal requires separate confirmation", () => {
    assert.throws(() => prepare({
        ...reversal,
        confirmReversal: false
    }));
});

test("Duplicate reversal rejected", () => {
    assert.throws(() => prepare(reversal, {
        decisions: [
            ...decisions,
            {
                id: "decision-2",
                type: "reverse-decision",
                originalDecisionId: "decision-1"
            }
        ]
    }));
});

test("Reversal preserves original decision", () => {
    assert.equal(
        prepare(reversal).preserveOriginalDecision,
        true
    );
});

test("Decision preparation does not mutate delivery", () => {
    const before = JSON.stringify(delivery);

    prepare(shortRun);
    prepare(overthrow);

    assert.equal(
        JSON.stringify(delivery),
        before
    );
});

test("Decision preparation does not mutate innings", () => {
    const before = JSON.stringify(innings);

    prepare(strike);

    assert.equal(
        JSON.stringify(innings),
        before
    );
});

console.log("");
console.log("====================================");
console.log("ADVANCED UMPIRE RULES TEST RESULTS");
console.log("====================================");
console.log(`Total:  ${passed + failed}`);
console.log(`Passed: ${passed}`);
console.log(`Failed: ${failed}`);
console.log("====================================");

if (failed > 0) {
    process.exitCode = 1;
}
