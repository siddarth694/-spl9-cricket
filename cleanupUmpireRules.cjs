
const fs = require("fs");

const rulesPath = "src/utils/advancedUmpireRules.js";
const testsPath = "testAdvancedUmpireRules.js";

const files = new Map();

for (const path of [rulesPath, testsPath]) {
    const original = fs.readFileSync(path, "utf8");

    files.set(path, {
        original,
        updated: original.replace(/\r\n/g, "\n")
    });
}

function replace(path, before, after = "") {
    const file = files.get(path);

    const count =
        file.updated.split(before).length - 1;

    if (count !== 1) {
        throw new Error(
            `${path}: Expected one anchor, found ${count}`
        );
    }

    file.updated = file.updated.replace(
        before,
        after
    );
}

function removeSection(path, startTitle, endTitle) {
    const separator =
        "// ========================================\n";

    const start =
        separator +
        `// ${startTitle}\n` +
        separator;

    const end =
        separator +
        `// ${endTitle}\n` +
        separator;

    const source = files.get(path).updated;

    const startIndex = source.indexOf(start);
    const endIndex = source.indexOf(
        end,
        startIndex + start.length
    );

    if (
        startIndex === -1 ||
        endIndex === -1 ||
        endIndex <= startIndex
    ) {
        throw new Error(
            `Cannot locate section: ${startTitle}`
        );
    }

    replace(
        path,
        source.slice(startIndex, endIndex)
    );

    console.log("PASS: Removed section -", startTitle);
}

// ========================================
// REMOVE DECISION TYPES
// ========================================

replace(
    rulesPath,
    '    PENALTY_RUNS: "penalty-runs",\n'
);

replace(
    rulesPath,
    '    OVER_MISCOUNT: "over-miscount",\n'
);

// ========================================
// REMOVE DECISION OPTIONS
// ========================================

replace(
    rulesPath,
    `    {
        value: "penalty-runs",
        label: "Penalty Runs",
        description: "Award penalty runs to a team."
    },
`
);

replace(
    rulesPath,
    `    {
        value: "over-miscount",
        label: "Over Miscount",
        description: "Record an umpire-confirmed ball count."
    },
`
);

// ========================================
// REMOVE UNUSED FUNCTIONS
// ========================================

removeSection(
    rulesPath,
    "PENALTY RUNS",
    "STRIKE CORRECTION"
);

removeSection(
    rulesPath,
    "OVER MISCOUNT",
    "REVERSE DECISION"
);

// ========================================
// REMOVE ROUTER CASES
// ========================================

replace(
    rulesPath,
    `        case UMPIRE_DECISION_TYPES.PENALTY_RUNS:
            return preparePenaltyRuns(context);

`
);

replace(
    rulesPath,
    `        case UMPIRE_DECISION_TYPES.OVER_MISCOUNT:
            return prepareOverMiscount(context);

`
);

console.log("PASS: Removed unused decision types");

// ========================================
// REMOVE OBSOLETE TEST FIXTURES
// ========================================

replace(
    testsPath,
    `const penalty = {
    ...baseDecision,
    type: "penalty-runs",
    beneficiaryTeamId: 1,
    runs: 5
};

`
);

replace(
    testsPath,
    `const miscount = {
    ...baseDecision,
    type: "over-miscount",
    umpireCount: 6,
    overCalled: true
};

`
);

replace(
    testsPath,
    "        teamIds: [1, 2],\n"
);

replace(
    testsPath,
    "        inningsNumber: 1,\n"
);

replace(
    testsPath,
    "    prepare(miscount);\n"
);

// ========================================
// REMOVE OBSOLETE TESTS
// ========================================

removeSection(
    testsPath,
    "PENALTY RUNS",
    "STRIKE CORRECTION"
);

removeSection(
    testsPath,
    "OVER MISCOUNT",
    "REVERSAL"
);

// ========================================
// ADD SPL-SPECIFIC REJECTION TESTS
// ========================================

replace(
    testsPath,
    'test("Incorrect delivery reference rejected",',
    `test("SPL rejects penalty-run decisions", () => {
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

test("Incorrect delivery reference rejected",`
);

// ========================================
// VERIFY CLEANUP
// ========================================

const rules = files.get(rulesPath).updated;

const forbidden = [
    "PENALTY_RUNS",
    "OVER_MISCOUNT",
    "preparePenaltyRuns",
    "prepareOverMiscount",
    '"penalty-runs"',
    '"over-miscount"'
];

for (const value of forbidden) {
    if (rules.includes(value)) {
        throw new Error(
            `Unused reference remains: ${value}`
        );
    }
}

const required = [
    "prepareShortRun",
    "prepareDisallowedRuns",
    "prepareDeadBall",
    "prepareOverthrow",
    "prepareUmpireStrikeCorrection",
    "prepareDecisionReversal",
    "validateBattingEnds",
    "preservePenaltyExtras"
];

for (const value of required) {
    if (!rules.includes(value)) {
        throw new Error(
            `Required functionality missing: ${value}`
        );
    }
}

const tests = files.get(testsPath).updated;

const testCount =
    (tests.match(/^test\("/gm) || []).length;

if (testCount !== 44) {
    throw new Error(
        `Expected 44 tests, found ${testCount}`
    );
}

console.log("PASS: Required functions preserved");
console.log("PASS: Test count verified -", testCount);

// ========================================
// CREATE BACKUPS
// ========================================

const suffix = ".pre-d2f1.bak";

for (const [path] of files) {
    if (fs.existsSync(path + suffix)) {
        throw new Error(
            "Backup already exists: " + path
        );
    }
}

for (const [path, file] of files) {
    fs.writeFileSync(
        path + suffix,
        file.original
    );
}

// ========================================
// INSTALL CLEANED FILES
// ========================================

try {
    for (const [path, file] of files) {
        fs.writeFileSync(path, file.updated);
    }
} catch (error) {
    for (const [path, file] of files) {
        fs.writeFileSync(path, file.original);
    }

    throw error;
}

console.log("\n====================================");
console.log("D2F.1 CLEANUP COMPLETED");
console.log("Penalty runs: Removed");
console.log("Over miscount: Removed");
console.log("Strike management: Preserved");
console.log("Wide and no-ball extras: Preserved");
console.log("Expected umpire tests: 44");
console.log("Original files backed up");
console.log("====================================");
