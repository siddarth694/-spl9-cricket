import {
    validateRetirement,
    validateRetiredBatterReturn,
    validateTimedOut
} from "./retirementRules.js";

import {
    applyScoringEvent,
    createInitialScore,
    getCurrentInnings
} from "./inningsEngine.js";

import {
    DELIVERY_TYPES,
    WICKET_TYPES,
    SHOT_REGIONS,
    STRIKE_CHANGE_REASONS
} from "./scoringRules.js";

function requireCondition(condition, message) {
    if (!condition) {
        throw new Error(message);
    }
}

function clone(value) {
    return JSON.parse(JSON.stringify(value));
}

// ========================================
// VALIDATE DELIVERY RUNS
// ========================================

import {
    validateRunDeduction
} from "./runDeductionEngine.js";

import {
    validateOverthrow
} from "./overthrowEngine.js";

import {
    validateDeadBallDecision
} from "./deadBallEngine.js";

export function validateDeliveryRuns(event) {
    validateDeadBallDecision(event);
    const type = event.deliveryType ?? "normal";

    const runs = event.runs ?? 0;

    const boundary = event.boundary ?? null;

    const completedRuns =
        event.completedRuns ??
        (boundary ? 0 : runs);

    requireCondition(
        Object.values(DELIVERY_TYPES).includes(type),
        "Invalid delivery type."
    );

    requireCondition(
        Number.isSafeInteger(runs) &&
        runs >= 0 &&
        runs <= 100,
        "Enter valid runs between 0 and 100."
    );

    requireCondition(
        Number.isSafeInteger(completedRuns) &&
        completedRuns >= 0,
        "Completed runs must be a positive integer or zero."
    );

    const runDeduction = validateRunDeduction(event);

    const overthrow = validateOverthrow(event);

    requireCondition(
        completedRuns <= runs || Boolean(runDeduction),
        "Completed runs cannot exceed awarded runs."
    );

    if (boundary !== null) {
        requireCondition(
            [4, 6].includes(boundary),
            "Invalid boundary."
        );

        requireCondition(
            runs === boundary,
            "Boundary runs do not match."
        );

        requireCondition(
            completedRuns === 0,
            "Ordinary boundaries cannot include completed runs."
        );
    } else {
        requireCondition(
            completedRuns === runs ||
            Boolean(runDeduction) ||
            Boolean(overthrow),
            "Different completed and awarded runs require an umpire decision."
        );
    }

    if (boundary === 6) {
        requireCondition(
            type === "normal" ||
            (
                type === "no-ball" &&
                (event.noBallRunsType ?? "bat") === "bat"
            ),
            "Only runs scored from the bat can be recorded as a six."
        );
    }

    if (
        ["dead-ball", "before-delivery"].includes(type)
    ) {
        requireCondition(
            runs === 0 &&
            completedRuns === 0 &&
            boundary === null,
            "This event cannot contain ordinary runs."
        );
    }

    return true;
}

// ========================================
// VALIDATE SHOT PLACEMENT
// ========================================

export function validateShotPlacement(event) {
    if (!event.shot) {
        return true;
    }

    const shot = event.shot;

    const type = event.deliveryType ?? "normal";

    requireCondition(
        Number.isFinite(shot.x) &&
        Number.isFinite(shot.y),
        "Invalid shot coordinates."
    );

    requireCondition(
        Math.hypot(shot.x, shot.y) <= 1.001,
        "Select a position inside the cricket ground."
    );

    requireCondition(
        ["right", "left"].includes(
            shot.battingHand ?? "right"
        ),
        "Invalid batting hand."
    );

    if (shot.collectedByKeeper) {
        requireCondition(
            [
                "normal",
                "wide",
                "no-ball",
                "bye",
                "leg-bye"
            ].includes(type) &&
            !event.boundary &&
            shot.region === "Wicketkeeper" &&
            (
                !event.wicket ||
                [
                    "caught-behind",
                    "stumped",
                    "run-out"
                ].includes(event.wicket.type)
            ),
            "Keeper collection is not available for this delivery."
        );
    } else {
        requireCondition(
            SHOT_REGIONS.includes(shot.region) &&
            shot.region !== "Wicketkeeper",
            "Invalid shot region."
        );
    }

    requireCondition(
        !["dead-ball", "before-delivery"].includes(type),
        "Shot placement is not available for this event."
    );

    return true;
}

// ========================================
// VALIDATE DISMISSAL DETAILS
// ========================================

export function validateWicketDetails(innings, event) {
    if (!event.wicket) {
        return true;
    }

    const wicket = event.wicket;

    requireCondition(
        WICKET_TYPES.some(
            item => item.value === wicket.type
        ),
        "Invalid dismissal type."
    );

    requireCondition(
        [
            innings.strikerId,
            innings.nonStrikerId
        ].includes(wicket.playerId),
        "Select an active batsman."
    );

    if (wicket.type === "run-out") {
        requireCondition(
            [
                "striker",
                "non-striker"
            ].includes(wicket.survivingBatterEnd),
            "Select the surviving batsman's end."
        );

        if (wicket.firstFielderId) {
            requireCondition(
                Object.hasOwn(
                    innings.fielding,
                    wicket.firstFielderId
                ),
                "Invalid first fielder."
            );
        }

        if (wicket.secondFielderId) {
            requireCondition(
                wicket.firstFielderId,
                "Select the first fielder before the second."
            );

            requireCondition(
                Object.hasOwn(
                    innings.fielding,
                    wicket.secondFielderId
                ),
                "Invalid second fielder."
            );

            requireCondition(
                wicket.firstFielderId !==
                wicket.secondFielderId,
                "Select two different fielders."
            );
        }

        if (wicket.directHit) {
            requireCondition(
                wicket.firstFielderId &&
                !wicket.secondFielderId,
                "A direct-hit entry requires one fielder."
            );
        }

        if (
            event.deliveryType === "before-delivery"
        ) {
            requireCondition(
                wicket.playerId === innings.nonStrikerId,
                "Only the non-striker can be recorded as run out before delivery."
            );

            requireCondition(
                wicket.survivingBatterEnd === "striker",
                "The striker remains at the striker's end."
            );
        }
    }

    if (wicket.type === "caught") {
        requireCondition(
            wicket.fielderId &&
            Object.hasOwn(
                innings.fielding,
                wicket.fielderId
            ),
            "Select the fielder who took the catch."
        );
    }

    if (
        ["stumped", "caught-behind"].includes(
            wicket.type
        )
    ) {
        requireCondition(
            innings.wicketkeeperId &&
            Object.hasOwn(
                innings.fielding,
                innings.wicketkeeperId
            ),
            "A valid wicketkeeper is required."
        );
    }

    return true;
}

// ========================================
// VALIDATE MANUAL STRIKE CHANGE
// ========================================

export function validateStrikeChange(event) {
    requireCondition(
        STRIKE_CHANGE_REASONS.includes(event.reason),
        "Select a valid reason for changing strike."
    );

    const notes = event.notes ?? "";

    requireCondition(
        typeof notes === "string" &&
        notes.length <= 500,
        "Notes must not exceed 500 characters."
    );

    if (event.reason === "Other") {
        requireCondition(
            notes.trim().length >= 3,
            "Explain why the batsmen changed ends."
        );
    }

    return true;
}

// ========================================
// CAPTURE ACTUAL DELIVERY PARTICIPANTS
// ========================================

export function getDeliveryParticipants(innings) {
    return {
        strikerId: innings.strikerId,

        nonStrikerId: innings.nonStrikerId,

        bowlerId: innings.bowlerId
    };
}

function validateParticipants(innings, event) {
    if (!event.participants) {
        return;
    }

    const actual = getDeliveryParticipants(innings);

    for (const key of Object.keys(actual)) {
        requireCondition(
            event.participants[key] === actual[key],
            `Delivery participant changed: ${key}. Review this delivery before continuing.`
        );
    }
}

// ========================================
// VALIDATE COMPLETE EVENT
// ========================================

export function validateRetirementEvent(
    innings,
    event
) {

    requireCondition(
        typeof event.playerId === "string" &&
        event.playerId.trim().length > 0,
        "Select a valid batsman."
    );

    switch (event.type) {

        case "retirement":

            return validateRetirement({
                innings,
                playerId: event.playerId,
                retirementType: event.retirementType,
                reason: event.reason
            });

        case "return-retired-batter":

            requireCondition(
                innings.pendingBatterReason === "wicket",
                "A retired-hurt batsman can return only after a wicket."
            );

            return validateRetiredBatterReturn({
                innings,
                playerId: event.playerId,
                reason: event.reason,
                umpireApproved: event.umpireApproved
            });

        case "timed-out":

            return validateTimedOut({
                innings,
                playerId: event.playerId,
                reason: event.reason,
                umpireApproved: event.umpireApproved
            });

        default:

            throw new Error(
                "Invalid retirement event."
            );
    }
}

export function validateScoringEvent(state, event) {
    requireCondition(
        event &&
        typeof event === "object" &&
        typeof event.type === "string",
        "Invalid scoring event."
    );

    const innings = getCurrentInnings(state);

    if (event.type === "delivery") {
        requireCondition(
            innings.status === "scoring",
            "Complete the pending player selection."
        );

        validateParticipants(innings, event);

        validateDeliveryRuns(event);

        validateShotPlacement(event);

        validateWicketDetails(innings, event);
    }

    if (event.type === "strike-change") {
        validateStrikeChange(event);
    }

    if (
        [
            "retirement",
            "return-retired-batter",
            "timed-out"
        ].includes(event.type)
    ) {
        validateRetirementEvent(
            innings,
            event
        );
    }

    return true;
}

// ========================================
// SAFE EVENT PROCESSOR
// ========================================

export function applyValidatedEvent(
    match,
    state,
    event
) {
    validateScoringEvent(state, event);

    const preparedEvent = clone(event);

    if (preparedEvent.type === "delivery") {
        preparedEvent.participants =
            getDeliveryParticipants(
                getCurrentInnings(state)
            );
    }

    const nextState = applyScoringEvent(
        match,
        state,
        preparedEvent
    );

    return {
        event: preparedEvent,
        state: nextState
    };
}

// ========================================
// SAFE HISTORY REPLAY
// ========================================

export function replayValidatedEvents(match, events) {
    let state = createInitialScore(match);

    const preparedEvents = [];

    for (let index = 0; index < events.length; index++) {
        try {
            const result = applyValidatedEvent(
                match,
                state,
                events[index]
            );

            state = result.state;

            preparedEvents.push(result.event);

        } catch (error) {
            return {
                success: false,

                failedEventIndex: index,

                failedEvent: clone(events[index]),

                message: error.message,

                partialState: state,

                validatedEvents: preparedEvents
            };
        }
    }

    return {
        success: true,

        state,

        events: preparedEvents
    };
}

// ========================================
// SAFE HISTORICAL CORRECTION PREVIEW
// ========================================

export function previewValidatedCorrection({
    match,
    events,
    eventIndex,
    replacementEvent,
    reason
}) {
    requireCondition(
        Number.isInteger(eventIndex) &&
        eventIndex >= 0 &&
        eventIndex < events.length,
        "Invalid historical event."
    );

    requireCondition(
        typeof reason === "string" &&
        reason.trim().length >= 3 &&
        reason.trim().length <= 500,
        "Enter a valid correction reason."
    );

    const original = clone(events[eventIndex]);

    requireCondition(
        original.type === replacementEvent.type,
        "Changing the event type requires a separate correction workflow."
    );

    const revisedEvents = clone(events);

    const revisedEvent = {
        ...clone(replacementEvent),

        id: original.id ?? null,

        recordedAt: original.recordedAt ?? null
    };

    if (original.participants) {
        revisedEvent.participants =
            clone(original.participants);
    }

    revisedEvents[eventIndex] = revisedEvent;

    const replay = replayValidatedEvents(
        match,
        revisedEvents
    );

    if (!replay.success) {
        return {
            success: false,

            requiresReview: true,

            failedEventIndex:
                replay.failedEventIndex,

            failedEvent:
                replay.failedEvent,

            message: replay.message,

            partialState: replay.partialState,

            revisedEvents
        };
    }

    return {
        success: true,

        requiresReview: false,

        state: replay.state,

        events: replay.events,

        audit: {
            action: "edit-event",

            eventIndex,

            original,

            revised: replay.events[eventIndex],

            reason: reason.trim()
        }
    };
}