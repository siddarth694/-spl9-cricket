const fs = require("fs");
const { spawnSync } = require("child_process");

const suites = [
    "testScoring.js",
    "testInnings.js",
    "testValidation.js",
    "testRunDeductions.js",
    "testOverthrowEngine.js",
    "testOverthrowIntegration.js",
    "testDeadBallEngine.js",
    "testDeadBallIntegration.js",
    "testAdvancedUmpireRules.js",
    "testCombinedUmpireDecisions.js",
    "testCorrectionEngine.js",
    "testCorrectionResolver.js",
    "testRetirement.js",
    "testRetirementValidation.js",
    "testRetirementIntegration.js",
    "testCommentary.js",
    "testAdvancedCommentary.js",
    "testMatchCommentary.js",
    "testSuperOverRules.js",
    "testSuperOverEngine.js"
];

const results = [];
const logs = [];
const startedAt = Date.now();

function log(message) {
    console.log(message);
    logs.push(message);
}

function runSuite(file, index) {
    log("\n" + "=".repeat(65));
    log(`SUITE ${index + 1}/${suites.length}: ${file}`);
    log("=".repeat(65));

    if (!fs.existsSync(file)) {
        log("FAIL: Test file not found.");

        results.push({
            file,
            passed: false,
            duration: 0
        });

        return;
    }

    const start = Date.now();

    const execution = spawnSync(
        process.execPath,
        [file],
        {
            encoding: "utf8",
            maxBuffer: 20 * 1024 * 1024,
            timeout: 120000
        }
    );

    const duration = Date.now() - start;

    if (execution.stdout) {
        log(execution.stdout);
    }

    if (execution.stderr) {
        log(execution.stderr);
    }

    if (execution.error) {
        log(execution.error.message);
    }

    const passed =
        execution.status === 0 &&
        !execution.error;

    results.push({
        file,
        passed,
        duration
    });

    log(
        `${passed ? "PASS" : "FAIL"}: ` +
        `${file} (${duration} ms)`
    );
}

log("=".repeat(65));
log("SPL CRICKET - PHASE 7.9");
log("COMPLETE AUTOMATED REGRESSION TESTING");
log("=".repeat(65));

log(`Started: ${new Date().toLocaleString()}`);
log(`Node version: ${process.version}`);
log(`Total test suites: ${suites.length}`);

suites.forEach(runSuite);

// Production build

log("\n" + "=".repeat(65));
log("PRODUCTION BUILD VERIFICATION");
log("=".repeat(65));

const buildStart = Date.now();

const build = spawnSync(
    "npm run build",
    {
        shell: true,
        encoding: "utf8",
        maxBuffer: 20 * 1024 * 1024,
        timeout: 180000
    }
);

if (build.stdout) {
    log(build.stdout);
}

if (build.stderr) {
    log(build.stderr);
}

if (build.error) {
    log(build.error.message);
}

const buildPassed =
    build.status === 0 &&
    !build.error;

const buildDuration = Date.now() - buildStart;

log(
    `Production build: ${
        buildPassed ? "PASS" : "FAIL"
    }`
);

// Final summary

const passedSuites = results.filter(
    result => result.passed
).length;

const failedSuites = results.filter(
    result => !result.passed
).length;

log("\n" + "=".repeat(65));
log("FINAL REGRESSION REPORT");
log("=".repeat(65));

results.forEach((result, index) => {
    log(
        `${String(index + 1).padStart(2, "0")}. ` +
        `${result.passed ? "PASS" : "FAIL"} | ` +
        `${result.file} | ${result.duration} ms`
    );
});

log("-".repeat(65));

log(`Total suites     : ${suites.length}`);
log(`Passed suites    : ${passedSuites}`);
log(`Failed suites    : ${failedSuites}`);

log(
    `Suite success    : ${
        (passedSuites / suites.length * 100).toFixed(2)
    }%`
);

log(
    `Production build : ${
        buildPassed ? "PASS" : "FAIL"
    }`
);

log(`Build duration   : ${buildDuration} ms`);

log(
    `Total duration   : ${
        ((Date.now() - startedAt) / 1000).toFixed(2)
    } seconds`
);

const success =
    failedSuites === 0 &&
    buildPassed;

log("-".repeat(65));

log(
    success
        ? "EXISTING AUTOMATED REGRESSION SUITES PASSED"
        : "REGRESSION FAILED - INVESTIGATION REQUIRED"
);

log("=".repeat(65));

const reportPath = "phase7-regression-report.txt";

fs.writeFileSync(
    reportPath,
    logs.join("\n"),
    "utf8"
);

console.log(`\nReport saved: ${reportPath}`);

process.exitCode = success ? 0 : 1;