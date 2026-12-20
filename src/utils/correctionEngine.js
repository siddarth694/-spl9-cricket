
import {
    replayValidatedEvents,
    getDeliveryParticipants
} from "./scoringValidation.js";

import {
    getCurrentInnings,
    getInningsSummary
} from "./inningsEngine.js";

export const CORRECTION_SCHEMA_VERSION = 1;

export const EDITABLE_DELIVERY_FIELDS = [
    "deliveryType",
    "runs",
    "completedRuns",
    "boundary",
    "noBallRunsType",
    "wicket",
    "shot",
    "participants"
];

export const CORRECTION_REASONS = [
    "Incorrect Runs",
    "Incorrect Delivery Type",
    "Incorrect Boundary",
    "Incorrect Striker",
    "Incorrect Non-Striker",
    "Incorrect Bowler",
    "Incorrect Dismissal",
    "Incorrect Fielding Credit",
    "Incorrect Ground Placement",
    "Short Run",
    "Disallowed Run",
    "Umpire Decision",
    "Other"
];

function clone(value) {
    return JSON.parse(JSON.stringify(value));
}

function requireCondition(condition, message) {
    if (!condition) {
        throw new Error(message);
    }
}

function equal(a, b) {
    if (a === b) return true;

    if (
        !a || !b ||
        typeof a !== "object" ||
        typeof b !== "object"
    ) {
        return false;
    }

    if (Array.isArray(a) !== Array.isArray(b)) {
        return false;
    }

    const keys = Object.keys(a);

    return (
        keys.length === Object.keys(b).length &&
        keys.every(key =>
            Object.hasOwn(b, key) &&
            equal(a[key], b[key])
        )
    );
}

// ========================================
// VALIDATE CORRECTION REQUEST
// ========================================

export function validateCorrectionRequest({
    events,
    eventIndex,
    changes,
    reason
}) {
    requireCondition(
        Array.isArray(events),
        "Invalid match event history."
    );

    requireCondition(
        Number.isInteger(eventIndex) &&
        eventIndex >= 0 &&
        eventIndex < events.length,
        "Invalid historical delivery."
    );

    requireCondition(
        events[eventIndex].type === "delivery",
        "Select a delivery to correct."
    );

    requireCondition(
        changes &&
        typeof changes === "object" &&
        !Array.isArray(changes),
        "Invalid correction details."
    );

    requireCondition(
        Object.keys(changes).length > 0,
        "No correction changes supplied."
    );

    for (const key of Object.keys(changes)) {
        requireCondition(
            EDITABLE_DELIVERY_FIELDS.includes(key),
            `Field cannot be edited: ${key}`
        );

        requireCondition(
            changes[key] !== undefined,
            `Missing correction value: ${key}`
        );
    }

    requireCondition(
        typeof reason === "string" &&
        reason.trim().length >= 3 &&
        reason.trim().length <= 500,
        "Enter a correction reason of 3 to 500 characters."
    );

    return true;
}

// ========================================
// HISTORICAL DELIVERY LIST
// ========================================

export function getHistoricalDeliveries(events) {
    let inningsNumber = 1;
    let deliveryNumber = 0;

    const deliveries = [];

    events.forEach((event, eventIndex) => {
        if (event.type === "start-second-innings") {
            inningsNumber = 2;
            deliveryNumber = 0;
        }

        if (event.type !== "delivery") {
            return;
        }

        deliveryNumber++;

        deliveries.push({
            eventIndex,
            eventId: event.id ?? null,
            inningsNumber,
            deliveryNumber,
            deliveryType: event.deliveryType ?? "normal",
            runs: event.runs ?? 0,
            completedRuns:
                event.completedRuns ??
                (event.boundary ? 0 : event.runs ?? 0),
            boundary: event.boundary ?? null,
            participants: clone(event.participants ?? null),
            wicket: clone(event.wicket ?? null),
            recordedAt: event.recordedAt ?? null
        });
    });

    return deliveries;
}

// ========================================
// PREPARE REVISED DELIVERY
// ========================================

export function prepareCorrectedDelivery(
    original,
    changes
) {
    requireCondition(
        original?.type === "delivery",
        "Original event must be a delivery."
    );

    requireCondition(
        changes &&
        typeof changes === "object" &&
        !Array.isArray(changes),
        "Invalid delivery changes."
    );

    for (const key of Object.keys(changes)) {
        requireCondition(
            EDITABLE_DELIVERY_FIELDS.includes(key),
            `Field cannot be edited: ${key}`
        );

        requireCondition(
            changes[key] !== undefined,
            `Missing correction value: ${key}`
        );
    }

    const revised = {
        ...clone(original),
        ...clone(changes)
    };

    // Preserve original event identity.
    revised.type = original.type;
    revised.id = original.id ?? null;
    revised.recordedAt = original.recordedAt ?? null;

    if (Object.hasOwn(changes, "participants")) {
        requireCondition(
            revised.participants &&
            typeof revised.participants === "object",
            "Delivery participants are required."
        );

        for (const key of [
            "strikerId",
            "nonStrikerId",
            "bowlerId"
        ]) {
            requireCondition(
                typeof revised.participants[key] === "string" &&
                revised.participants[key].trim().length > 0,
                `Invalid participant: ${key}`
            );
        }

        requireCondition(
            revised.participants.strikerId !==
            revised.participants.nonStrikerId,
            "Select two different batsmen."
        );
    }

    return revised;
}

// ========================================
// IDENTIFY REPLAY CONFLICT
// ========================================

export function describeCorrectionConflict(replay) {
    if (replay.success) {
        return null;
    }

    const event = replay.failedEvent;
    const state = replay.partialState;
    const innings = getCurrentInnings(state);

    const expectedParticipants =
        getDeliveryParticipants(innings);

    const recordedParticipants =
        event?.participants ?? null;

    const participantDifferences = [];

    if (
        event?.type === "delivery" &&
        recordedParticipants
    ) {
        for (const key of Object.keys(expectedParticipants)) {
            if (
                recordedParticipants[key] !==
                expectedParticipants[key]
            ) {
                participantDifferences.push({
                    field: key,
                    recorded: recordedParticipants[key] ?? null,
                    expected: expectedParticipants[key] ?? null
                });
            }
        }
    }

    let category = "event-validation";

    if (["completed", "tied"].includes(state.status)) {
        category = "match-ended";
    } else if (
        state.status === "awaiting-batter" ||
        state.status === "awaiting-bowler" ||
        state.status === "awaiting-openers" ||
        state.status === "innings-break"
    ) {
        category = "pending-selection";
    } else if (participantDifferences.length > 0) {
        category = "participant-conflict";
    }

    return {
        category,
        eventIndex: replay.failedEventIndex,
        eventId: event?.id ?? null,
        eventType: event?.type ?? null,
        inningsNumber: innings.number,
        message: replay.message,
        requiredAction: state.status,
        recordedParticipants: clone(recordedParticipants),
        expectedParticipants,
        participantDifferences,
        score: getInningsSummary(innings),
        failedEvent: clone(event)
    };
}

// ========================================
// SCORE IMPACT COMPARISON
// ========================================

function compareInnings(before, after) {
    const original = before
        ? getInningsSummary(before)
        : null;

    const revised = after
        ? getInningsSummary(after)
        : null;

    return {
        inningsNumber:
            after?.number ?? before?.number,

        battingTeamName:
            after?.battingTeamName ??
            before?.battingTeamName,

        original,
        revised,

        difference: {
            runs:
                (after?.runs ?? 0) -
                (before?.runs ?? 0),

            wickets:
                (after?.wickets ?? 0) -
                (before?.wickets ?? 0),

            legalBalls:
                (after?.legalBalls ?? 0) -
                (before?.legalBalls ?? 0),

            extras:
                (revised?.extras ?? 0) -
                (original?.extras ?? 0),

            target:
                before?.target != null &&
                after?.target != null
                    ? after.target - before.target
                    : null
        }
    };
}

function comparePlayerStats(before = {}, after = {}) {
    const ids = new Set([
        ...Object.keys(before),
        ...Object.keys(after)
    ]);

    const changes = [];

    for (const playerId of ids) {
        const original = before[playerId] ?? null;
        const revised = after[playerId] ?? null;

        if (!equal(original, revised)) {
            changes.push({
                playerId,
                playerName:
                    revised?.name ?? original?.name,
                original: clone(original),
                revised: clone(revised)
            });
        }
    }

    return changes;
}

export function compareCorrectionImpact(
    originalState,
    revisedState
) {
    const innings = [];
    const playerChanges = [];

    const count = Math.max(
        originalState.innings.length,
        revisedState.innings.length
    );

    for (let index = 0; index < count; index++) {
        const before = originalState.innings[index];
        const after = revisedState.innings[index];

        innings.push(compareInnings(before, after));

        for (const discipline of [
            "batting",
            "bowling",
            "fielding"
        ]) {
            const changes = comparePlayerStats(
                before?.[discipline],
                after?.[discipline]
            );

            playerChanges.push(
                ...changes.map(change => ({
                    inningsNumber: index + 1,
                    discipline,
                    ...change
                }))
            );
        }
    }

    return {
        innings,
        playerChanges,

        originalStatus: originalState.status,
        revisedStatus: revisedState.status,

        originalResult: clone(originalState.result),
        revisedResult: clone(revisedState.result),

        resultChanged: !equal(
            originalState.result,
            revisedState.result
        )
    };
}

// ========================================
// PREVIEW HISTORICAL CORRECTION
// ========================================

export function previewHistoricalCorrection({
    match,
    events,
    eventIndex,
    changes,
    reason
}) {
    validateCorrectionRequest({
        events,
        eventIndex,
        changes,
        reason
    });

    const originalReplay = replayValidatedEvents(
        match,
        events
    );

    requireCondition(
        originalReplay.success,
        "Original event history is invalid."
    );

    const originalEvent = clone(
        originalReplay.events[eventIndex]
    );

    const revisedEvent = prepareCorrectedDelivery(
        originalEvent,
        changes
    );

    const changedFields =
        EDITABLE_DELIVERY_FIELDS.filter(
            key => !equal(
                originalEvent[key],
                revisedEvent[key]
            )
        );

    requireCondition(
        changedFields.length > 0,
        "The corrected delivery has no changes."
    );

    // Replay a separate copy.
    // Never modify the active scoring session.
    const revisedEvents = clone(
        originalReplay.events
    );

    revisedEvents[eventIndex] = revisedEvent;

    const replay = replayValidatedEvents(
        match,
        revisedEvents
    );

    const base = {
        schemaVersion: CORRECTION_SCHEMA_VERSION,
        matchId: match.id,
        eventIndex,
        eventId: originalEvent.id ?? null,
        reason: reason.trim(),
        changedFields,
        originalEvent,
        revisedEvent,
        originalEvents: clone(originalReplay.events)
    };

    if (!replay.success) {
        return {
            ...base,
            success: false,
            canApply: false,
            requiresReview: true,

            conflict: describeCorrectionConflict(replay),

            proposedEvents: revisedEvents,

            partialState: replay.partialState,

            validatedEvents: replay.validatedEvents,

            remainingEvents: revisedEvents.slice(
                replay.failedEventIndex
            ),

            impact: null
        };
    }

    return {
        ...base,

        success: true,
        canApply: true,
        requiresReview: false,

        conflict: null,

        state: replay.state,
        events: replay.events,

        impact: compareCorrectionImpact(
            originalReplay.state,
            replay.state
        )
    };
}

// ========================================
// CREATE CONFIRMED CORRECTION RESULT
// ========================================

export function confirmHistoricalCorrection({
    match,
    events,
    preview,
    confirmed = false,
    correctedBy = null
}) {
    requireCondition(
        confirmed === true,
        "Explicit correction confirmation is required."
    );

    requireCondition(
        preview?.success === true &&
        preview.canApply === true,
        "Resolve all correction conflicts first."
    );

    requireCondition(
        preview.matchId === match.id,
        "Correction belongs to another match."
    );

    const currentReplay = replayValidatedEvents(
        match,
        events
    );

    requireCondition(
        currentReplay.success,
        "Current event history is invalid."
    );

    requireCondition(
        equal(
            currentReplay.events,
            preview.originalEvents
        ),
        "Match history changed. Preview the correction again."
    );

    // Rebuild the preview rather than trusting
    // a potentially modified preview state.
    const changes = {};

    for (const key of preview.changedFields) {
        changes[key] = clone(
            preview.revisedEvent[key]
        );
    }

    const verified = previewHistoricalCorrection({
        match,
        events,
        eventIndex: preview.eventIndex,
        changes,
        reason: preview.reason
    });

    requireCondition(
        verified.success,
        "Correction is no longer valid."
    );

    requireCondition(
        equal(verified.events, preview.events) &&
        equal(verified.state, preview.state),
        "Correction preview changed. Review it again."
    );

    const audit = {
        id: crypto.randomUUID(),

        schemaVersion: CORRECTION_SCHEMA_VERSION,

        action: "historical-delivery-correction",

        matchId: match.id,
        eventId: verified.eventId,
        eventIndex: verified.eventIndex,

        reason: verified.reason,

        changedFields: clone(
            verified.changedFields
        ),

        original: clone(
            verified.originalEvent
        ),

        revised: clone(
            verified.events[verified.eventIndex]
        ),

        correctedBy,

        correctedAt: new Date().toISOString(),

        impact: clone(verified.impact)
    };

    return {
        success: true,
        state: clone(verified.state),
        events: clone(verified.events),
        correction: audit
    };
}
