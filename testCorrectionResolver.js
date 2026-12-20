
import assert from "node:assert/strict";

import {
    createInitialScore
} from "./src/utils/inningsEngine.js";

import {
    applyValidatedEvent
} from "./src/utils/scoringValidation.js";

import {
    previewHistoricalCorrection
} from "./src/utils/correctionEngine.js";

import {
    createResolutionSession,
    getResolutionOptions,
    resolveCorrectionConflict,
    undoLastResolution,
    confirmResolvedCorrection
} from "./src/utils/correctionResolver.js";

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

function makeTeam(prefix, teamId) {
    return {
        teamId,
        teamName: "Team " + prefix.toUpperCase(),
        wicketkeeperId: prefix + "3",

        players: Array.from(
            { length: 11 },
            (_, i) => ({
                id: prefix + (i + 1),
                name: prefix.toUpperCase() + (i + 1)
            })
        )
    };
}

function makeSession(overs = 2) {
    const match = {
        id: "resolver-test",

        playingXI: {
            teamA: makeTeam("a", 1),
            teamB: makeTeam("b", 2)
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

function ball(runs = 0, changes = {}) {
    return {
        type: "delivery",
        deliveryType: "normal",
        runs,
        completedRuns: runs,
        boundary: null,
        noBallRunsType: "bat",
        ...changes
    };
}

function start(s, changes, eventIndex = 1) {
    const preview = previewHistoricalCorrection({
        match: s.match,
        events: s.events,
        eventIndex,
        changes,
        reason: "Historical correction"
    });

    return createResolutionSession({
        match: s.match,
        preview
    });
}

function resolve(s, session, type, details = {}) {
    return resolveCorrectionConflict({
        match: s.match,
        session,

        action: {
            type,
            reason: "Umpire confirmed resolution",
            confirmed: true,
            ...details
        }
    });
}

function confirm(s, session, confirmed = true) {
    return confirmResolvedCorrection({
        match: s.match,
        events: s.events,
        session,
        confirmed,
        correctedBy: "test-admin"
    });
}

function strikeConflict() {
    const s = makeSession();

    s.record(ball(1));
    s.record(ball(2));

    const session = start(s, {
        runs: 0,
        completedRuns: 0
    });

    return { s, session };
}

// ========================================
// SESSION CREATION
// ========================================

test("Creates unresolved correction session", () => {
    const { session } = strikeConflict();

    assert.equal(session.success, false);
    assert.equal(session.canApply, false);
    assert.equal(session.revision, 0);
});

test("Creates valid session without conflicts", () => {
    const s = makeSession();

    s.record(ball());

    const session = start(s, {
        runs: 2,
        completedRuns: 2
    });

    assert.equal(session.success, true);
    assert.equal(session.state.innings[0].runs, 2);
});

test("Participant conflict offers valid options", () => {
    const { session } = strikeConflict();

    const options = getResolutionOptions(session);

    assert.ok(options.includes("confirm-participants"));
    assert.ok(options.includes("insert-strike-change"));
    assert.ok(options.includes("edit-delivery"));
});

test("Valid session has no conflict options", () => {
    const s = makeSession();

    s.record(ball());

    const session = start(s, {
        runs: 2,
        completedRuns: 2
    });

    assert.deepEqual(
        getResolutionOptions(session),
        []
    );
});

// ========================================
// PARTICIPANT RESOLUTION
// ========================================

test("Confirm expected striker resolves conflict", () => {
    const { s, session } = strikeConflict();

    const result = resolve(
        s,
        session,
        "confirm-participants"
    );

    assert.equal(result.success, true);
    assert.equal(result.events[2].participants.strikerId, "a1");
    assert.equal(result.state.innings[0].batting.a1.runs, 2);
    assert.equal(result.state.innings[0].batting.a2.runs, 0);
});

test("Authorized strike correction preserves striker", () => {
    const { s, session } = strikeConflict();

    const result = resolve(
        s,
        session,
        "insert-strike-change"
    );

    assert.equal(result.success, true);
    assert.equal(result.events[2].type, "strike-change");
    assert.equal(result.events[3].participants.strikerId, "a2");
    assert.equal(result.state.innings[0].batting.a2.runs, 2);
});

test("Multiple participant conflicts resolved sequentially", () => {
    const s = makeSession();

    s.record(ball(1));
    s.record(ball(2));
    s.record(ball(2));

    let session = start(s, {
        runs: 0,
        completedRuns: 0
    });

    session = resolve(
        s,
        session,
        "confirm-participants"
    );

    assert.equal(session.success, false);
    assert.equal(session.conflict.eventIndex, 3);

    session = resolve(
        s,
        session,
        "confirm-participants"
    );

    assert.equal(session.success, true);
    assert.equal(session.resolutions.length, 2);
    assert.equal(session.state.innings[0].batting.a1.runs, 4);
});

test("Participant confirmation requires explicit approval", () => {
    const { s, session } = strikeConflict();

    assert.throws(() =>
        resolve(s, session, "confirm-participants", {
            confirmed: false
        })
    );
});

test("Resolution requires a reason", () => {
    const { s, session } = strikeConflict();

    assert.throws(() =>
        resolve(s, session, "confirm-participants", {
            reason: ""
        })
    );
});

// ========================================
// PLAYER SELECTION CORRECTIONS
// ========================================

test("Historical opening bowler can be corrected", () => {
    const s = makeSession();

    s.record(ball());

    let session = start(s, {
        participants: {
            strikerId: "a1",
            nonStrikerId: "a2",
            bowlerId: "b2"
        }
    });

    assert.equal(session.success, false);

    session = resolve(s, session, "edit-selection", {
        eventIndex: 0,

        selection: {
            type: "select-openers",
            strikerId: "a1",
            nonStrikerId: "a2",
            bowlerId: "b2"
        }
    });

    assert.equal(session.success, true);
    assert.equal(session.state.innings[0].bowling.b2.balls, 1);
    assert.equal(session.state.innings[0].bowling.b1.balls, 0);
});

test("Historical opening batsmen can be corrected", () => {
    const s = makeSession();

    s.record(ball(2));

    let session = start(s, {
        participants: {
            strikerId: "a3",
            nonStrikerId: "a2",
            bowlerId: "b1"
        }
    });

    session = resolve(s, session, "edit-selection", {
        eventIndex: 0,

        selection: {
            type: "select-openers",
            strikerId: "a3",
            nonStrikerId: "a2",
            bowlerId: "b1"
        }
    });

    assert.equal(session.success, true);
    assert.equal(session.state.innings[0].batting.a3.runs, 2);
});

test("Missing incoming batter can be inserted", () => {
    const s = makeSession();

    s.record(ball());
    s.record(ball(2));

    let session = start(s, {
        wicket: {
            type: "bowled",
            playerId: "a1"
        }
    });

    assert.equal(
        session.conflict.requiredAction,
        "awaiting-batter"
    );

    session = resolve(s, session, "insert-selection", {
        selection: {
            type: "select-batter",
            playerId: "a3"
        }
    });

    assert.equal(session.success, false);

    session = resolve(
        s,
        session,
        "confirm-participants"
    );

    assert.equal(session.success, true);
    assert.equal(session.state.innings[0].wickets, 1);
    assert.equal(session.state.innings[0].batting.a3.runs, 2);
});

test("Invalid incoming batter selection can be removed", () => {
    const s = makeSession();

    s.record(ball(0, {
        wicket: {
            type: "bowled",
            playerId: "a1"
        }
    }));

    s.record({
        type: "select-batter",
        playerId: "a3"
    });

    let session = start(s, {
        wicket: null
    });

    session = resolve(
        s,
        session,
        "remove-event"
    );

    assert.equal(session.success, true);
    assert.equal(session.state.innings[0].wickets, 0);
    assert.equal(session.events.length, 2);
    assert.equal(
        session.resolutions[0].removedEvents[0].playerId,
        "a3"
    );
});

test("Ineligible incoming batter remains invalid", () => {
    const s = makeSession();

    s.record(ball());
    s.record(ball());

    let session = start(s, {
        wicket: {
            type: "bowled",
            playerId: "a1"
        }
    });

    session = resolve(s, session, "insert-selection", {
        selection: {
            type: "select-batter",
            playerId: "a2"
        }
    });

    assert.equal(session.success, false);
    assert.equal(session.canApply, false);
});

test("Wrong selection type is rejected", () => {
    const s = makeSession();

    s.record(ball());
    s.record(ball());

    const session = start(s, {
        wicket: {
            type: "bowled",
            playerId: "a1"
        }
    });

    assert.throws(() =>
        resolve(s, session, "insert-selection", {
            selection: {
                type: "select-bowler",
                playerId: "b2"
            }
        })
    );
});

test("Selection event type cannot be replaced", () => {
    const { s, session } = strikeConflict();

    assert.throws(() =>
        resolve(s, session, "edit-selection", {
            eventIndex: 0,

            selection: {
                type: "select-batter",
                playerId: "a3"
            }
        })
    );
});

// ========================================
// DELIVERY AND FREE-HIT CORRECTIONS
// ========================================

test("Invalid free-hit wicket can be corrected", () => {
    const s = makeSession();

    s.record(ball());

    s.record(ball(0, {
        wicket: {
            type: "bowled",
            playerId: "a1"
        }
    }));

    let session = start(s, {
        deliveryType: "no-ball"
    });

    assert.equal(session.success, false);

    session = resolve(s, session, "edit-delivery", {
        changes: {
            wicket: null
        }
    });

    assert.equal(session.success, true);
    assert.equal(session.state.innings[0].wickets, 0);
    assert.equal(session.state.innings[0].extras.noBalls, 1);
});

test("Invalid delivery edit cannot be confirmed", () => {
    const { s, session } = strikeConflict();

    const result = resolve(
        s,
        session,
        "edit-delivery",
        {
            changes: {
                runs: -1,
                completedRuns: -1
            }
        }
    );

    assert.equal(result.success, false);
    assert.equal(result.canApply, false);
});

test("Delivery identity cannot be changed", () => {
    const { s, session } = strikeConflict();

    assert.throws(() =>
        resolve(s, session, "edit-delivery", {
            changes: {
                id: "new-id"
            }
        })
    );
});

test("Ordinary delivery cannot be silently removed", () => {
    const { s, session } = strikeConflict();

    assert.throws(() =>
        resolve(s, session, "remove-event")
    );
});

// ========================================
// OVER COMPLETION
// ========================================

test("Invalid bowler selection can be removed", () => {
    const s = makeSession();

    for (let i = 0; i < 6; i++) {
        s.record(ball());
    }

    s.record({
        type: "select-bowler",
        playerId: "b2"
    });

    let session = start(s, {
        deliveryType: "wide"
    });

    assert.equal(
        session.conflict.eventType,
        "select-bowler"
    );

    session = resolve(
        s,
        session,
        "remove-event"
    );

    assert.equal(session.success, true);
    assert.equal(session.state.innings[0].legalBalls, 5);
    assert.equal(session.state.innings[0].bowlerId, "b1");
});

test("Missing bowler selection can be inserted", () => {
    const s = makeSession();

    s.record(ball(0, {
        deliveryType: "wide"
    }));

    for (let i = 0; i < 6; i++) {
        s.record(ball());
    }

    let session = start(s, {
        deliveryType: "normal"
    });

    assert.equal(
        session.conflict.requiredAction,
        "awaiting-bowler"
    );

    session = resolve(s, session, "insert-selection", {
        selection: {
            type: "select-bowler",
            playerId: "b2"
        }
    });

    assert.equal(session.success, false);

    session = resolve(
        s,
        session,
        "confirm-participants"
    );

    assert.equal(session.success, true);
    assert.equal(session.state.innings[0].legalBalls, 7);
    assert.equal(session.state.innings[0].bowling.b2.balls, 1);
});

// ========================================
// MATCH COMPLETION
// ========================================

function earlierFinish() {
    const s = makeSession(1);

    s.record(ball(2));

    for (let i = 0; i < 5; i++) {
        s.record(ball());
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

    s.record(ball(1));
    s.record(ball(2));

    const session = start(s, {
        runs: 0,
        completedRuns: 0
    });

    return { s, session };
}

test("Earlier winning run detects invalid tail", () => {
    const { session } = earlierFinish();

    assert.equal(session.conflict.category, "match-ended");

    assert.ok(
        getResolutionOptions(session).includes(
            "remove-invalid-tail"
        )
    );
});

test("Invalid tail requires separate removal approval", () => {
    const { s, session } = earlierFinish();

    assert.throws(() =>
        resolve(s, session, "remove-invalid-tail")
    );
});

test("Approved invalid tail removal preserves audit", () => {
    const { s, session } = earlierFinish();

    const result = resolve(
        s,
        session,
        "remove-invalid-tail",
        {
            confirmRemoval: true
        }
    );

    assert.equal(result.success, true);
    assert.equal(result.state.status, "completed");
    assert.equal(result.state.innings[1].runs, 1);
    assert.equal(result.resolutions[0].removedEvents.length, 1);
});

test("Tail removal unavailable for ordinary conflict", () => {
    const { s, session } = strikeConflict();

    assert.throws(() =>
        resolve(s, session, "remove-invalid-tail", {
            confirmRemoval: true
        })
    );
});

// ========================================
// UNDO AND SAFETY
// ========================================

test("Resolution does not mutate original session", () => {
    const { s, session } = strikeConflict();

    const original = JSON.stringify(session);

    resolve(s, session, "confirm-participants");

    assert.equal(JSON.stringify(session), original);
});

test("Resolution does not mutate active match events", () => {
    const { s, session } = strikeConflict();

    const original = JSON.stringify(s.events);

    resolve(s, session, "confirm-participants");

    assert.equal(JSON.stringify(s.events), original);
});

test("Undo restores previous conflict", () => {
    const { s, session } = strikeConflict();

    const resolved = resolve(
        s,
        session,
        "confirm-participants"
    );

    const undone = undoLastResolution({
        match: s.match,
        session: resolved
    });

    assert.equal(undone.success, false);
    assert.equal(undone.revision, 0);
    assert.equal(undone.resolutions.length, 0);
    assert.equal(
        undone.conflict.category,
        "participant-conflict"
    );
});

test("Undo inserted event restores original event order", () => {
    const { s, session } = strikeConflict();

    const resolved = resolve(
        s,
        session,
        "insert-strike-change"
    );

    const undone = undoLastResolution({
        match: s.match,
        session: resolved
    });

    assert.deepEqual(
        undone.proposedEvents,
        session.proposedEvents
    );
});

test("Undo without resolutions rejected", () => {
    const { s, session } = strikeConflict();

    assert.throws(() =>
        undoLastResolution({
            match: s.match,
            session
        })
    );
});

// ========================================
// FINAL CONFIRMATION
// ========================================

test("Unresolved correction cannot be applied", () => {
    const { s, session } = strikeConflict();

    assert.throws(() => confirm(s, session));
});

test("Final explicit confirmation is required", () => {
    const { s, session } = strikeConflict();

    const resolved = resolve(
        s,
        session,
        "confirm-participants"
    );

    assert.throws(() =>
        confirm(s, resolved, false)
    );
});

test("Resolved correction produces valid final state", () => {
    const { s, session } = strikeConflict();

    const resolved = resolve(
        s,
        session,
        "confirm-participants"
    );

    const result = confirm(s, resolved);

    assert.equal(result.success, true);
    assert.equal(result.state.innings[0].runs, 2);
    assert.equal(result.correction.correctedBy, "test-admin");
});

test("Inserted strike correction survives final replay", () => {
    const { s, session } = strikeConflict();

    const resolved = resolve(
        s,
        session,
        "insert-strike-change"
    );

    const result = confirm(s, resolved);

    assert.equal(result.success, true);
    assert.equal(result.events[2].type, "strike-change");
    assert.equal(result.state.innings[0].batting.a2.runs, 2);
});

test("Final audit preserves original and revised histories", () => {
    const { s, session } = strikeConflict();

    const resolved = resolve(
        s,
        session,
        "confirm-participants"
    );

    const result = confirm(s, resolved);

    assert.deepEqual(
        result.correction.originalEvents,
        s.events
    );

    assert.deepEqual(
        result.correction.revisedEvents,
        result.events
    );

    assert.equal(result.correction.resolutions.length, 1);
});

test("Stale resolution session is rejected", () => {
    const { s, session } = strikeConflict();

    const resolved = resolve(
        s,
        session,
        "confirm-participants"
    );

    s.record(ball());

    assert.throws(() =>
        confirm(s, resolved)
    );
});

test("Tampered resolved score is rejected", () => {
    const { s, session } = strikeConflict();

    const resolved = resolve(
        s,
        session,
        "confirm-participants"
    );

    resolved.state.innings[0].runs = 999;

    assert.throws(() =>
        confirm(s, resolved)
    );
});

test("Tampered audit record is rejected", () => {
    const { s, session } = strikeConflict();

    const resolved = resolve(
        s,
        session,
        "confirm-participants"
    );

    resolved.resolutions[0].original.runs = 999;

    assert.throws(() =>
        confirm(s, resolved)
    );
});

test("Confirmed tail removal retains deleted events", () => {
    const { s, session } = earlierFinish();

    const resolved = resolve(
        s,
        session,
        "remove-invalid-tail",
        {
            confirmRemoval: true
        }
    );

    const result = confirm(s, resolved);

    assert.equal(result.success, true);

    assert.equal(
        result.correction.resolutions[0].removedEvents.length,
        1
    );

    assert.equal(
        result.correction.originalEvents.length,
        result.events.length + 1
    );
});

console.log("");
console.log("====================================");
console.log("CORRECTION RESOLVER TEST RESULTS");
console.log("====================================");
console.log("Total: ", passed + failed);
console.log("Passed:", passed);
console.log("Failed:", failed);
console.log("====================================");

if (failed > 0) {
    process.exitCode = 1;
}
