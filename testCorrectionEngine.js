
import assert from "node:assert/strict";

import {
    createInitialScore
} from "./src/utils/inningsEngine.js";

import {
    applyValidatedEvent
} from "./src/utils/scoringValidation.js";

import {
    getHistoricalDeliveries,
    previewHistoricalCorrection,
    confirmHistoricalCorrection
} from "./src/utils/correctionEngine.js";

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

function makeTeam(prefix, teamId, teamName) {
    return {
        teamId,
        teamName,
        wicketkeeperId: prefix + "3",

        players: Array.from(
            { length: 11 },
            (_, index) => ({
                id: prefix + (index + 1),
                name: prefix.toUpperCase() + (index + 1)
            })
        )
    };
}

function makeMatch(overs = 2) {
    return {
        id: "correction-test",

        playingXI: {
            teamA: makeTeam("a", 1, "Team A"),
            teamB: makeTeam("b", 2, "Team B")
        },

        toss: {
            battingFirstTeamId: 1,
            bowlingFirstTeamId: 2
        },

        rulesSnapshot: {
            matchRules: {
                overs,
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
        }
    };
}

function delivery(runs = 0, overrides = {}) {
    return {
        type: "delivery",
        deliveryType: "normal",
        runs,
        completedRuns: runs,
        boundary: null,
        noBallRunsType: "bat",
        ...overrides
    };
}

function makeSession(overs = 2) {
    const match = makeMatch(overs);

    let state = createInitialScore(match);

    const events = [];

    function record(event) {
        const result = applyValidatedEvent(
            match,
            state,
            {
                ...event,
                id: "event-" + events.length,
                recordedAt: "2026-12-15T00:00:00.000Z"
            }
        );

        events.push(result.event);
        state = result.state;

        return state;
    }

    record({
        type: "select-openers",
        strikerId: "a1",
        nonStrikerId: "a2",
        bowlerId: "b1"
    });

    return {
        match,
        events,
        record,
        get state() {
            return state;
        }
    };
}

function preview(session, changes, eventIndex = 1) {
    return previewHistoricalCorrection({
        match: session.match,
        events: session.events,
        eventIndex,
        changes,
        reason: "Umpire confirmed correction"
    });
}

function confirm(session, result, confirmed = true) {
    return confirmHistoricalCorrection({
        match: session.match,
        events: session.events,
        preview: result,
        confirmed,
        correctedBy: "test-admin"
    });
}

// ========================================
// HISTORICAL DELIVERY MANAGEMENT
// ========================================

test("Historical list excludes non-delivery events", () => {
    const s = makeSession();

    s.record(delivery());
    s.record(delivery(2));

    const history = getHistoricalDeliveries(s.events);

    assert.equal(history.length, 2);
    assert.equal(history[0].eventIndex, 1);
    assert.equal(history[1].deliveryNumber, 2);
});

test("Historical list preserves participants", () => {
    const s = makeSession();

    s.record(delivery());

    const history = getHistoricalDeliveries(s.events);

    assert.equal(history[0].participants.strikerId, "a1");
    assert.equal(history[0].participants.bowlerId, "b1");
});

test("Non-delivery selection rejected", () => {
    const s = makeSession();

    assert.throws(() =>
        preview(s, { runs: 2 }, 0)
    );
});

test("Invalid event index rejected", () => {
    const s = makeSession();

    assert.throws(() =>
        preview(s, { runs: 2 }, 99)
    );
});

test("Empty correction rejected", () => {
    const s = makeSession();

    s.record(delivery());

    assert.throws(() => preview(s, {}));
});

test("Unchanged delivery rejected", () => {
    const s = makeSession();

    s.record(delivery());

    assert.throws(() =>
        preview(s, { runs: 0 })
    );
});

test("Event identity cannot be edited", () => {
    const s = makeSession();

    s.record(delivery());

    assert.throws(() =>
        preview(s, { id: "changed" })
    );
});

test("Correction reason required", () => {
    const s = makeSession();

    s.record(delivery());

    assert.throws(() =>
        previewHistoricalCorrection({
            match: s.match,
            events: s.events,
            eventIndex: 1,
            changes: { runs: 2 },
            reason: ""
        })
    );
});

// ========================================
// RUNS AND EXTRAS
// ========================================

test("Dot ball corrected to two runs", () => {
    const s = makeSession();

    s.record(delivery());

    const result = preview(s, {
        runs: 2,
        completedRuns: 2
    });

    assert.equal(result.success, true);
    assert.equal(result.state.innings[0].runs, 2);
});

test("Running four corrected to boundary four", () => {
    const s = makeSession();

    s.record(delivery(4));

    const result = preview(s, {
        boundary: 4,
        completedRuns: 0
    });

    assert.equal(result.success, true);
    assert.equal(result.state.innings[0].batting.a1.fours, 1);
    assert.equal(result.state.innings[0].runs, 4);
});

test("Normal delivery corrected to wide", () => {
    const s = makeSession();

    s.record(delivery());

    const result = preview(s, {
        deliveryType: "wide"
    });

    assert.equal(result.success, true);
    assert.equal(result.state.innings[0].runs, 1);
    assert.equal(result.state.innings[0].legalBalls, 0);
    assert.equal(result.state.innings[0].extras.wides, 1);
});

test("Normal delivery corrected to no-ball", () => {
    const s = makeSession();

    s.record(delivery());

    const result = preview(s, {
        deliveryType: "no-ball"
    });

    assert.equal(result.success, true);
    assert.equal(result.state.innings[0].freeHit, true);
    assert.equal(result.state.innings[0].extras.noBalls, 1);
});

test("Bat runs corrected to byes", () => {
    const s = makeSession();

    s.record(delivery(2));

    const result = preview(s, {
        deliveryType: "bye"
    });

    const innings = result.state.innings[0];

    assert.equal(result.success, true);
    assert.equal(innings.runs, 2);
    assert.equal(innings.batting.a1.runs, 0);
    assert.equal(innings.bowling.b1.runs, 0);
    assert.equal(innings.extras.byes, 2);
});

test("No-ball bat runs corrected to leg byes", () => {
    const s = makeSession();

    s.record(delivery(2, {
        deliveryType: "no-ball"
    }));

    const result = preview(s, {
        noBallRunsType: "leg-bye"
    });

    assert.equal(result.success, true);
    assert.equal(result.state.innings[0].runs, 3);
    assert.equal(result.state.innings[0].extras.legByes, 2);
    assert.equal(result.state.innings[0].batting.a1.runs, 0);
});

test("Negative corrected runs rejected", () => {
    const s = makeSession();

    s.record(delivery());

    const result = preview(s, {
        runs: -1,
        completedRuns: -1
    });

    assert.equal(result.success, false);
    assert.equal(result.canApply, false);
});

// ========================================
// DISMISSAL CORRECTIONS
// ========================================

test("Dot ball corrected to bowled wicket", () => {
    const s = makeSession();

    s.record(delivery());

    const result = preview(s, {
        wicket: {
            type: "bowled",
            playerId: "a1"
        }
    });

    assert.equal(result.success, true);
    assert.equal(result.state.innings[0].wickets, 1);
    assert.equal(result.state.status, "awaiting-batter");
});

test("Bowled wicket corrected to dot ball", () => {
    const s = makeSession();

    s.record(delivery(0, {
        wicket: {
            type: "bowled",
            playerId: "a1"
        }
    }));

    const result = preview(s, {
        wicket: null
    });

    assert.equal(result.success, true);
    assert.equal(result.state.innings[0].wickets, 0);
    assert.equal(result.state.status, "scoring");
});

test("Corrected catch transfers fielding credit", () => {
    const s = makeSession();

    s.record(delivery(0, {
        wicket: {
            type: "caught",
            playerId: "a1",
            fielderId: "b2"
        }
    }));

    const result = preview(s, {
        wicket: {
            type: "caught",
            playerId: "a1",
            fielderId: "b4"
        }
    });

    assert.equal(result.success, true);
    assert.equal(result.state.innings[0].fielding.b2.catches, 0);
    assert.equal(result.state.innings[0].fielding.b4.catches, 1);
});

test("Invalid corrected fielder rejected", () => {
    const s = makeSession();

    s.record(delivery());

    const result = preview(s, {
        wicket: {
            type: "caught",
            playerId: "a1",
            fielderId: "a2"
        }
    });

    assert.equal(result.success, false);
});

test("Illegal no-ball dismissal rejected", () => {
    const s = makeSession();

    s.record(delivery(0, {
        wicket: {
            type: "bowled",
            playerId: "a1"
        }
    }));

    const result = preview(s, {
        deliveryType: "no-ball"
    });

    assert.equal(result.success, false);
});

// ========================================
// CONFLICT DETECTION
// ========================================

test("Strike change creates subsequent conflict", () => {
    const s = makeSession();

    s.record(delivery(1));
    s.record(delivery(2));

    const result = preview(s, {
        runs: 0,
        completedRuns: 0
    });

    assert.equal(result.success, false);
    assert.equal(result.requiresReview, true);
    assert.equal(result.conflict.category, "participant-conflict");
    assert.equal(result.conflict.eventIndex, 2);
    assert.equal(result.conflict.expectedParticipants.strikerId, "a1");
    assert.equal(result.conflict.recordedParticipants.strikerId, "a2");
});

test("Incorrect bowler cannot bypass selection", () => {
    const s = makeSession();

    s.record(delivery());

    const result = preview(s, {
        participants: {
            strikerId: "a1",
            nonStrikerId: "a2",
            bowlerId: "b2"
        }
    });

    assert.equal(result.success, false);
    assert.equal(result.conflict.category, "participant-conflict");
});

test("Removed wicket invalidates incoming batter", () => {
    const s = makeSession();

    s.record(delivery(0, {
        wicket: {
            type: "bowled",
            playerId: "a1"
        }
    }));

    s.record({
        type: "select-batter",
        playerId: "a3"
    });

    const result = preview(s, {
        wicket: null
    });

    assert.equal(result.success, false);
    assert.equal(result.conflict.eventIndex, 2);
});

test("New wicket requires incoming batter selection", () => {
    const s = makeSession();

    s.record(delivery());
    s.record(delivery());

    const result = preview(s, {
        wicket: {
            type: "bowled",
            playerId: "a1"
        }
    });

    assert.equal(result.success, false);
    assert.equal(result.conflict.requiredAction, "awaiting-batter");
});

test("No-ball correction invalidates later free-hit wicket", () => {
    const s = makeSession();

    s.record(delivery());

    s.record(delivery(0, {
        wicket: {
            type: "bowled",
            playerId: "a1"
        }
    }));

    const result = preview(s, {
        deliveryType: "no-ball"
    });

    assert.equal(result.success, false);
    assert.equal(result.conflict.eventIndex, 2);
});

test("Legal ball correction changes over completion", () => {
    const s = makeSession();

    for (let i = 0; i < 6; i++) {
        s.record(delivery());
    }

    s.record({
        type: "select-bowler",
        playerId: "b2"
    });

    const result = preview(s, {
        deliveryType: "wide"
    });

    assert.equal(result.success, false);
    assert.equal(result.conflict.eventType, "select-bowler");
});

// ========================================
// CROSS-INNINGS CORRECTIONS
// ========================================

function startChase(s) {
    for (let i = 0; i < 6; i++) {
        s.record(delivery());
    }

    s.record({
        type: "start-second-innings"
    });

    s.record({
        type: "select-openers",
        strikerId: "b1",
        nonStrikerId: "b2",
        bowlerId: "a1"
    });
}

test("First innings correction recalculates chase target", () => {
    const s = makeSession(1);

    startChase(s);

    const result = preview(s, {
        runs: 2,
        completedRuns: 2
    });

    assert.equal(result.success, true);
    assert.equal(result.state.innings[1].target, 3);
    assert.equal(result.impact.innings[1].difference.target, 2);
});

test("Completed match can reopen after valid correction", () => {
    const s = makeSession(1);

    startChase(s);

    s.record(delivery(1));

    assert.equal(s.state.status, "completed");

    const result = preview(s, {
        runs: 2,
        completedRuns: 2
    });

    assert.equal(result.success, true);
    assert.equal(result.state.status, "scoring");
    assert.equal(result.state.result, null);
    assert.equal(result.impact.resultChanged, true);
});

test("Earlier winning run creates later event conflict", () => {
    const s = makeSession(1);

    s.record(delivery(2));

    for (let i = 0; i < 5; i++) {
        s.record(delivery());
    }

    s.record({
        type: "start-second-innings"
    });

    s.record({
        type: "select-openers",
        strikerId: "b1",
        nonStrikerId: "b2",
        bowlerId: "a1"
    });

    s.record(delivery(1));
    s.record(delivery(2));

    const result = preview(s, {
        runs: 0,
        completedRuns: 0
    });

    assert.equal(result.success, false);
    assert.equal(result.conflict.category, "match-ended");
});

// ========================================
// SAFETY AND CONFIRMATION
// ========================================

test("Preview does not mutate original history", () => {
    const s = makeSession();

    s.record(delivery());

    const original = JSON.stringify(s.events);

    preview(s, {
        runs: 2,
        completedRuns: 2
    });

    assert.equal(JSON.stringify(s.events), original);
});

test("Preview does not mutate original state", () => {
    const s = makeSession();

    s.record(delivery());

    const original = JSON.stringify(s.state);

    preview(s, {
        runs: 2,
        completedRuns: 2
    });

    assert.equal(JSON.stringify(s.state), original);
});

test("Explicit confirmation required", () => {
    const s = makeSession();

    s.record(delivery());

    const result = preview(s, {
        runs: 2,
        completedRuns: 2
    });

    assert.throws(() => confirm(s, result, false));
});

test("Conflicting correction cannot be confirmed", () => {
    const s = makeSession();

    s.record(delivery(1));
    s.record(delivery());

    const result = preview(s, {
        runs: 0,
        completedRuns: 0
    });

    assert.throws(() => confirm(s, result));
});

test("Stale correction preview rejected", () => {
    const s = makeSession();

    s.record(delivery());

    const result = preview(s, {
        runs: 2,
        completedRuns: 2
    });

    s.record(delivery());

    assert.throws(() => confirm(s, result));
});

test("Confirmed correction preserves event identity", () => {
    const s = makeSession();

    s.record(delivery());

    const result = confirm(s, preview(s, {
        runs: 2,
        completedRuns: 2
    }));

    assert.equal(result.events[1].id, s.events[1].id);
    assert.equal(result.events[1].recordedAt, s.events[1].recordedAt);
});

test("Confirmed correction creates audit record", () => {
    const s = makeSession();

    s.record(delivery());

    const result = confirm(s, preview(s, {
        runs: 2,
        completedRuns: 2
    }));

    assert.equal(result.correction.original.runs, 0);
    assert.equal(result.correction.revised.runs, 2);
    assert.equal(result.correction.correctedBy, "test-admin");
    assert.ok(result.correction.correctedAt);
});

test("Impact identifies affected player statistics", () => {
    const s = makeSession();

    s.record(delivery());

    const result = preview(s, {
        runs: 2,
        completedRuns: 2
    });

    assert.equal(result.impact.innings[0].difference.runs, 2);

    assert.ok(
        result.impact.playerChanges.some(
            item =>
                item.playerId === "a1" &&
                item.discipline === "batting"
        )
    );

    assert.ok(
        result.impact.playerChanges.some(
            item =>
                item.playerId === "b1" &&
                item.discipline === "bowling"
        )
    );
});

test("Tampered preview state rejected", () => {
    const s = makeSession();

    s.record(delivery());

    const result = preview(s, {
        runs: 2,
        completedRuns: 2
    });

    result.state.innings[0].runs = 999;

    assert.throws(() => confirm(s, result));
});

console.log("");
console.log("====================================");
console.log("CORRECTION ENGINE TEST RESULTS");
console.log("====================================");
console.log("Total: ", passed + failed);
console.log("Passed:", passed);
console.log("Failed:", failed);
console.log("====================================");

if (failed > 0) {
    process.exitCode = 1;
}
