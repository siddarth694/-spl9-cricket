
import {
    replayValidatedEvents
} from "./scoringValidation.js";

import {
    describeCorrectionConflict,
    compareCorrectionImpact,
    prepareCorrectedDelivery,
    previewHistoricalCorrection
} from "./correctionEngine.js";

export const RESOLUTION_SCHEMA_VERSION = 1;

export const RESOLUTION_ACTIONS = {
    CONFIRM_PARTICIPANTS: "confirm-participants",
    INSERT_STRIKE_CHANGE: "insert-strike-change",
    EDIT_DELIVERY: "edit-delivery",
    EDIT_SELECTION: "edit-selection",
    INSERT_SELECTION: "insert-selection",
    REMOVE_EVENT: "remove-event",
    REMOVE_INVALID_TAIL: "remove-invalid-tail"
};

const SELECTION_TYPES = [
    "select-openers",
    "select-batter",
    "select-bowler"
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

function validateReason(reason) {
    requireCondition(
        typeof reason === "string" &&
        reason.trim().length >= 3 &&
        reason.trim().length <= 500,
        "Enter a reason of 3 to 500 characters."
    );

    return reason.trim();
}

// ========================================
// REPLAY RESOLUTION SESSION
// ========================================

function evaluateSession(match, session) {
    const replay = replayValidatedEvents(
        match,
        session.proposedEvents
    );

    if (!replay.success) {
        return {
            ...session,

            success: false,
            canApply: false,
            requiresReview: true,

            conflict: describeCorrectionConflict(replay),

            partialState: replay.partialState,

            state: null,
            events: null,
            impact: null
        };
    }

    const original = replayValidatedEvents(
        match,
        session.originalEvents
    );

    requireCondition(
        original.success,
        "Original match history is invalid."
    );

    return {
        ...session,

        success: true,
        canApply: true,
        requiresReview: false,

        conflict: null,
        partialState: null,

        state: replay.state,
        events: replay.events,

        impact: compareCorrectionImpact(
            original.state,
            replay.state
        )
    };
}

// ========================================
// CREATE RESOLUTION SESSION
// ========================================

export function createResolutionSession({
    match,
    preview
}) {
    requireCondition(
        preview?.matchId === match.id,
        "Correction belongs to another match."
    );

    const changes = {};

    for (const field of preview.changedFields) {
        changes[field] = clone(
            preview.revisedEvent[field]
        );
    }

    // Rebuild the original correction preview.
    const verified = previewHistoricalCorrection({
        match,
        events: preview.originalEvents,
        eventIndex: preview.eventIndex,
        changes,
        reason: preview.reason
    });

    const proposedEvents = verified.success
        ? verified.events
        : verified.proposedEvents;

    const session = {
        schemaVersion: RESOLUTION_SCHEMA_VERSION,

        matchId: match.id,

        originalEvents: clone(
            verified.originalEvents
        ),

        proposedEvents: clone(proposedEvents),

        initialCorrection: {
            eventIndex: verified.eventIndex,
            eventId: verified.eventId,
            original: clone(verified.originalEvent),
            revised: clone(verified.revisedEvent),
            changes,
            reason: verified.reason
        },

        resolutions: [],

        revision: 0
    };

    return evaluateSession(match, session);
}

// ========================================
// AVAILABLE RESOLUTION OPTIONS
// ========================================

export function getResolutionOptions(session) {
    if (!session.conflict) {
        return [];
    }

    const conflict = session.conflict;

    const options = [];

    if (conflict.category === "match-ended") {
        return [
            RESOLUTION_ACTIONS.REMOVE_INVALID_TAIL
        ];
    }

    if (conflict.eventType === "delivery") {
        options.push(
            RESOLUTION_ACTIONS.EDIT_DELIVERY
        );
    }

    if (
        conflict.category === "participant-conflict"
    ) {
        options.push(
            RESOLUTION_ACTIONS.CONFIRM_PARTICIPANTS
        );

        const recorded =
            conflict.recordedParticipants;

        const expected =
            conflict.expectedParticipants;

        const canSwap =
            recorded?.strikerId ===
                expected?.nonStrikerId &&
            recorded?.nonStrikerId ===
                expected?.strikerId &&
            recorded?.bowlerId ===
                expected?.bowlerId;

        if (canSwap) {
            options.push(
                RESOLUTION_ACTIONS.INSERT_STRIKE_CHANGE
            );
        }
    }

    if (
        [
            "awaiting-batter",
            "awaiting-bowler",
            "awaiting-openers"
        ].includes(conflict.requiredAction)
    ) {
        options.push(
            RESOLUTION_ACTIONS.INSERT_SELECTION
        );
    }

    if (SELECTION_TYPES.includes(conflict.eventType)) {
        options.push(
            RESOLUTION_ACTIONS.EDIT_SELECTION,
            RESOLUTION_ACTIONS.REMOVE_EVENT
        );
    }

    return [...new Set(options)];
}

// ========================================
// CREATE SELECTION EVENT
// ========================================

function prepareSelection(selection) {
    requireCondition(
        selection &&
        SELECTION_TYPES.includes(selection.type),
        "Invalid selection event."
    );

    if (selection.type === "select-openers") {
        for (const key of [
            "strikerId",
            "nonStrikerId",
            "bowlerId"
        ]) {
            requireCondition(
                typeof selection[key] === "string" &&
                selection[key].trim().length > 0,
                `Missing selection: ${key}`
            );
        }

        requireCondition(
            selection.strikerId !==
                selection.nonStrikerId,
            "Select two different batsmen."
        );

        return {
            type: selection.type,
            strikerId: selection.strikerId,
            nonStrikerId: selection.nonStrikerId,
            bowlerId: selection.bowlerId
        };
    }

    requireCondition(
        typeof selection.playerId === "string" &&
        selection.playerId.trim().length > 0,
        "Select a valid player."
    );

    return {
        type: selection.type,
        playerId: selection.playerId
    };
}

// ========================================
// EVENT IDENTITY
// ========================================

function preserveIdentity(original, revised) {
    return {
        ...revised,
        id: original.id ?? null,
        recordedAt: original.recordedAt ?? null
    };
}

function makeInsertedEvent(event, metadata) {
    return {
        ...event,
        id: metadata.id,
        recordedAt: metadata.recordedAt
    };
}

// ========================================
// EXECUTE ONE RESOLUTION
// ========================================

function executeResolution({
    match,
    session,
    action,
    metadata
}) {
    requireCondition(
        session.matchId === match.id,
        "Resolution belongs to another match."
    );

    requireCondition(
        action.confirmed === true,
        "Explicit resolution confirmation is required."
    );

    const reason = validateReason(action.reason);

    const events = clone(
        session.proposedEvents
    );

    const index =
        action.eventIndex ??
        session.conflict?.eventIndex;

    requireCondition(
        Number.isInteger(index) &&
        index >= 0 &&
        index < events.length,
        "Invalid resolution event."
    );

    const original = clone(events[index]);

    let revised = null;
    let removedEvents = [];
    let operation = "replace";

    switch (action.type) {

        // --------------------------------
        // CONFIRM ACTUAL PARTICIPANTS
        // --------------------------------

        case RESOLUTION_ACTIONS.CONFIRM_PARTICIPANTS: {
            requireCondition(
                session.conflict?.category ===
                    "participant-conflict" &&
                index === session.conflict.eventIndex,
                "No participant conflict at this event."
            );

            requireCondition(
                original.type === "delivery",
                "Select a delivery."
            );

            revised = prepareCorrectedDelivery(
                original,
                {
                    participants: clone(
                        session.conflict.expectedParticipants
                    )
                }
            );

            events[index] = revised;

            break;
        }

        // --------------------------------
        // INSERT AUTHORIZED STRIKE CHANGE
        // --------------------------------

        case RESOLUTION_ACTIONS.INSERT_STRIKE_CHANGE: {
            requireCondition(
                index === session.conflict?.eventIndex &&
                getResolutionOptions(session).includes(
                    RESOLUTION_ACTIONS.INSERT_STRIKE_CHANGE
                ),
                "Strike correction is not available."
            );

            revised = makeInsertedEvent(
                {
                    type: "strike-change",
                    reason: "Umpire Decision",
                    notes: reason
                },
                metadata
            );

            events.splice(index, 0, revised);

            operation = "insert";

            break;
        }

        // --------------------------------
        // EDIT DELIVERY
        // --------------------------------

        case RESOLUTION_ACTIONS.EDIT_DELIVERY: {
            requireCondition(
                original.type === "delivery",
                "Select a delivery to edit."
            );

            revised = prepareCorrectedDelivery(
                original,
                action.changes
            );

            requireCondition(
                !equal(original, revised),
                "No delivery changes supplied."
            );

            events[index] = revised;

            break;
        }

        // --------------------------------
        // EDIT EXISTING SELECTION
        // --------------------------------

        case RESOLUTION_ACTIONS.EDIT_SELECTION: {
            requireCondition(
                SELECTION_TYPES.includes(original.type),
                "Select a player selection event."
            );

            const selection = prepareSelection(
                action.selection
            );

            requireCondition(
                selection.type === original.type,
                "Selection event type cannot change."
            );

            revised = preserveIdentity(
                original,
                selection
            );

            requireCondition(
                !equal(original, revised),
                "No selection changes supplied."
            );

            events[index] = revised;

            break;
        }

        // --------------------------------
        // INSERT MISSING SELECTION
        // --------------------------------

        case RESOLUTION_ACTIONS.INSERT_SELECTION: {
            requireCondition(
                index === session.conflict?.eventIndex,
                "Insert selection at the conflict."
            );

            const requiredTypes = {
                "awaiting-openers": "select-openers",
                "awaiting-batter": "select-batter",
                "awaiting-bowler": "select-bowler"
            };

            const selection = prepareSelection(
                action.selection
            );

            requireCondition(
                selection.type ===
                    requiredTypes[
                        session.conflict.requiredAction
                    ],
                "Selection does not match the required action."
            );

            revised = makeInsertedEvent(
                selection,
                metadata
            );

            events.splice(index, 0, revised);

            operation = "insert";

            break;
        }

        // --------------------------------
        // REMOVE INVALID SELECTION
        // --------------------------------

        case RESOLUTION_ACTIONS.REMOVE_EVENT: {
            requireCondition(
                index === session.conflict?.eventIndex,
                "Remove only the conflicting selection."
            );

            requireCondition(
                SELECTION_TYPES.includes(original.type),
                "Only invalid selection events can be removed."
            );

            removedEvents = events.splice(index, 1);

            operation = "remove";

            break;
        }

        // --------------------------------
        // REMOVE EVENTS AFTER MATCH ENDED
        // --------------------------------

        case RESOLUTION_ACTIONS.REMOVE_INVALID_TAIL: {
            requireCondition(
                session.conflict?.category === "match-ended" &&
                index === session.conflict.eventIndex,
                "Match-ending conflict is required."
            );

            requireCondition(
                action.confirmRemoval === true,
                "Confirm removal of all subsequent events."
            );

            removedEvents = events.splice(index);

            operation = "remove-tail";

            break;
        }

        default:
            throw new Error(
                "Unsupported resolution action."
            );
    }

    const audit = {
        id: metadata.id,

        action: action.type,
        operation,

        eventIndex: index,

        reason,

        original:
            operation === "insert"
                ? null
                : original,

        revised: clone(revised),

        removedEvents: clone(removedEvents),

        resolvedAt: metadata.recordedAt,

        request: clone({
            ...action,
            eventIndex: index
        })
    };

    return evaluateSession(match, {
        ...session,

        proposedEvents: events,

        resolutions: [
            ...session.resolutions,
            audit
        ],

        revision: session.revision + 1
    });
}

// ========================================
// PUBLIC RESOLUTION ACTION
// ========================================

export function resolveCorrectionConflict({
    match,
    session,
    action
}) {
    requireCondition(
        session?.matchId === match.id,
        "Invalid resolution session."
    );

    requireCondition(
        action &&
        typeof action === "object",
        "Invalid resolution action."
    );

    return executeResolution({
        match,
        session,
        action,

        metadata: {
            id: crypto.randomUUID(),
            recordedAt: new Date().toISOString()
        }
    });
}

// ========================================
// REBUILD SESSION FOR VERIFICATION
// ========================================

function rebuildSession(match, session) {
    const preview = previewHistoricalCorrection({
        match,

        events: session.originalEvents,

        eventIndex:
            session.initialCorrection.eventIndex,

        changes:
            session.initialCorrection.changes,

        reason:
            session.initialCorrection.reason
    });

    let rebuilt = createResolutionSession({
        match,
        preview
    });

    for (const resolution of session.resolutions) {
        rebuilt = executeResolution({
            match,

            session: rebuilt,

            action: resolution.request,

            metadata: {
                id: resolution.id,
                recordedAt: resolution.resolvedAt
            }
        });
    }

    return rebuilt;
}

// ========================================
// UNDO LAST RESOLUTION
// ========================================

export function undoLastResolution({
    match,
    session
}) {
    requireCondition(
        session.matchId === match.id,
        "Resolution belongs to another match."
    );

    requireCondition(
        session.resolutions.length > 0,
        "No resolution available to undo."
    );

    return rebuildSession(match, {
        ...session,

        resolutions: session.resolutions.slice(
            0,
            -1
        )
    });
}

// ========================================
// FINAL CONFIRMATION
// ========================================

export function confirmResolvedCorrection({
    match,
    events,
    session,
    confirmed = false,
    correctedBy = null
}) {
    requireCondition(
        confirmed === true,
        "Final correction confirmation is required."
    );

    requireCondition(
        session.matchId === match.id,
        "Correction belongs to another match."
    );

    requireCondition(
        session.success === true &&
        session.canApply === true,
        "Resolve all conflicts before confirming."
    );

    const current = replayValidatedEvents(
        match,
        events
    );

    requireCondition(
        current.success,
        "Current match history is invalid."
    );

    requireCondition(
        equal(
            current.events,
            session.originalEvents
        ),
        "Match history changed. Restart the correction."
    );

    // Independently rebuild all resolution actions.
    const verified = rebuildSession(
        match,
        session
    );

    requireCondition(
        verified.success,
        "Correction still contains unresolved conflicts."
    );

    requireCondition(
        equal(verified.events, session.events) &&
        equal(verified.state, session.state) &&
        equal(
            verified.proposedEvents,
            session.proposedEvents
        ) &&
        equal(
            verified.resolutions,
            session.resolutions
        ) &&
        equal(
            verified.initialCorrection,
            session.initialCorrection
        ),
        "Resolution preview changed. Review again."
    );

    const correction = {
        id: crypto.randomUUID(),

        schemaVersion: RESOLUTION_SCHEMA_VERSION,

        action: "resolved-historical-correction",

        matchId: match.id,

        correctedBy,

        correctedAt: new Date().toISOString(),

        initialCorrection: clone(
            verified.initialCorrection
        ),

        resolutions: clone(
            verified.resolutions
        ),

        originalEvents: clone(
            verified.originalEvents
        ),

        revisedEvents: clone(
            verified.events
        ),

        impact: clone(verified.impact)
    };

    return {
        success: true,

        state: clone(verified.state),

        events: clone(verified.events),

        correction
    };
}
