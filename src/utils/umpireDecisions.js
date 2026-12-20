import {
    replayValidatedEvents,
    applyValidatedEvent
} from "./scoringValidation.js";

import {
    getCurrentInnings
} from "./inningsEngine.js";

export const RUN_CORRECTION_REASONS = [
    "Short Run",
    "Disallowed Run"
];

function clone(value) {
    return JSON.parse(JSON.stringify(value));
}

function requireCondition(condition, message) {
    if (!condition) {
        throw new Error(message);
    }
}

export function getCorrectableDelivery(events) {
    const index = events.findLastIndex(
        event => event.type === "delivery"
    );

    if (index === -1) {
        return null;
    }

    const event = events[index];

    const laterEvents = events.slice(index + 1);

    const supported =
        !event.wicket &&
        !event.boundary &&
        ![
            "dead-ball",
            "before-delivery"
        ].includes(event.deliveryType) &&
        laterEvents.every(item =>
            [
                "strike-change",
                "select-bowler"
            ].includes(item.type)
        );

    return {
        index,
        event: clone(event),
        availableRuns: event.runs ?? 0,
        supported
    };
}

export function correctLastDelivery({
    match,
    events,
    runsToDeduct,
    reason,
    desiredStrikerId,
    notes = ""
}) {
    requireCondition(
        RUN_CORRECTION_REASONS.includes(reason),
        "Invalid correction reason."
    );

    requireCondition(
        Number.isSafeInteger(runsToDeduct) &&
        runsToDeduct > 0,
        "Enter valid runs to deduct."
    );

    const selected = getCorrectableDelivery(events);

    requireCondition(
        selected,
        "No delivery available to correct."
    );

    requireCondition(
        selected.supported,
        "This delivery requires detailed correction."
    );

    requireCondition(
        runsToDeduct <= selected.availableRuns,
        "Deduction exceeds recorded running runs."
    );

    const { index, event: original } = selected;

    const correctedRuns =
        selected.availableRuns - runsToDeduct;

    const correctedAt = new Date().toISOString();

    const auditEntry = {
        id: crypto.randomUUID(),
        reason,
        notes: notes.trim(),
        previousRuns: selected.availableRuns,
        correctedRuns,
        runsDeducted: runsToDeduct,
        previousCompletedRuns:
            original.completedRuns ?? original.runs,
        desiredStrikerId: desiredStrikerId ?? null,
        correctedAt
    };

    const revised = {
        ...original,

        runs: correctedRuns,
        completedRuns: correctedRuns,
        boundary: null,

        correctionHistory: [
            ...(original.correctionHistory ?? []),
            auditEntry
        ]
    };

    const revisedEvents = [
        ...events.slice(0, index),
        revised,
        ...events.slice(index + 1)
    ];

    const replay = replayValidatedEvents(
        match,
        revisedEvents
    );

    requireCondition(
        replay.success,
        `Correction failed: ${replay.message ?? ""}`
    );

    let nextState = replay.state;
    let nextEvents = replay.events;

    const innings = getCurrentInnings(nextState);

    if (desiredStrikerId) {
        requireCondition(
            [
                innings.strikerId,
                innings.nonStrikerId
            ].includes(desiredStrikerId),
            "Selected striker is not currently batting."
        );

        if (
            innings.strikerId !== desiredStrikerId
        ) {
            const result = applyValidatedEvent(
                match,
                nextState,
                {
                    type: "strike-change",
                    reason: "Umpire Decision",
                    notes:
                        `${reason}: actual batting ends confirmed.`,
                    id: crypto.randomUUID(),
                    recordedAt: correctedAt
                }
            );

            nextState = result.state;

            nextEvents = [
                ...nextEvents,
                result.event
            ];
        }
    }

    return {
        state: nextState,
        events: nextEvents,
        correction: auditEntry
    };
}