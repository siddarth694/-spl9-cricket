import {
    prepareShortRun,
    prepareDisallowedRuns,
    validateBattingEnds
} from "./advancedUmpireRules.js";

function requireCondition(condition, message) {
    if (!condition) {
        throw new Error(message);
    }
}

function clone(value) {
    return JSON.parse(JSON.stringify(value));
}

export function validateRunDeduction(event) {
    const ruling = event.runDeduction;

    if (ruling === undefined || ruling === null) {
        return null;
    }

    requireCondition(
        ruling && typeof ruling === "object" &&
        !Array.isArray(ruling),
        "Invalid run deduction."
    );

    const { originalDelivery, decision } = ruling;

    requireCondition(
        originalDelivery &&
        originalDelivery.type === "delivery" &&
        !originalDelivery.runDeduction,
        "A valid original delivery is required."
    );

    requireCondition(
        originalDelivery.id === event.id &&
        typeof event.id === "string" &&
        event.id.length > 0,
        "Run deduction delivery reference mismatch."
    );

    requireCondition(
        decision &&
        ["short-run", "disallowed-runs"].includes(
            decision.type
        ),
        "Unsupported run deduction."
    );

    requireCondition(
        !originalDelivery.wicket &&
        !originalDelivery.boundary &&
        !event.wicket &&
        !event.boundary,
        "Wicket and boundary deductions require separate review."
    );

    const originalRuns = originalDelivery.runs ?? 0;

    const physicalRuns =
        originalDelivery.completedRuns ?? originalRuns;

    requireCondition(
        Number.isSafeInteger(originalRuns) &&
        originalRuns >= 1 &&
        originalRuns <= 100 &&
        physicalRuns === originalRuns,
        "Original running runs are invalid."
    );

    requireCondition(
        (event.deliveryType ?? "normal") ===
        (originalDelivery.deliveryType ?? "normal"),
        "A run deduction cannot change delivery type."
    );

    requireCondition(
        (event.noBallRunsType ?? "bat") ===
        (originalDelivery.noBallRunsType ?? "bat"),
        "A run deduction cannot change run attribution."
    );

    const participants = event.participants;

    requireCondition(
        participants &&
        originalDelivery.participants &&
        ["strikerId", "nonStrikerId", "bowlerId"].every(
            key =>
                participants[key] &&
                participants[key] ===
                originalDelivery.participants[key]
        ),
        "Original delivery participants must be preserved."
    );

    const context = {
        decision,
        delivery: originalDelivery,
        activeBatterIds: [
            participants.strikerId,
            participants.nonStrikerId
        ]
    };

    const prepared =
        decision.type === "short-run"
            ? prepareShortRun(context)
            : prepareDisallowedRuns(context);

    requireCondition(
        event.runs === prepared.awardedRuns,
        "Awarded runs do not match the umpire ruling."
    );

    requireCondition(
        event.completedRuns === physicalRuns,
        "Physical running runs must be preserved."
    );

    return {
        ...prepared,
        completedRuns: physicalRuns
    };
}

export function validateDeductionEnds(innings, ruling) {
    if (!ruling) return null;

    return validateBattingEnds({
        ...ruling.battingEnds,
        activeBatterIds: [
            innings.strikerId,
            innings.nonStrikerId
        ]
    });
}

export function prepareRunDeduction({
    delivery,
    decision
}) {
    requireCondition(
        delivery &&
        delivery.type === "delivery" &&
        !delivery.runDeduction,
        "Delivery already corrected or unavailable."
    );

    requireCondition(
        delivery.participants,
        "Recorded delivery participants are required."
    );

    requireCondition(
        decision &&
        ["short-run", "disallowed-runs"].includes(
            decision.type
        ),
        "Invalid run deduction decision."
    );

    const context = {
        decision,
        delivery,
        activeBatterIds: [
            delivery.participants.strikerId,
            delivery.participants.nonStrikerId
        ]
    };

    const prepared =
        decision.type === "short-run"
            ? prepareShortRun(context)
            : prepareDisallowedRuns(context);

    const revised = {
        ...clone(delivery),

        runs: prepared.awardedRuns,

        completedRuns:
            delivery.completedRuns ?? delivery.runs,

        runDeduction: {
            originalDelivery: clone(delivery),
            decision: clone(decision)
        }
    };

    validateRunDeduction(revised);

    return revised;
}
