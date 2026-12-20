
import {
    prepareDeadBall as prepareUmpireDeadBall,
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

export function prepareDeadBallDecision({
    delivery,
    decision
}) {
    requireCondition(
        delivery?.type === "delivery" &&
        typeof delivery.id === "string" &&
        delivery.id.length > 0,
        "A recorded delivery is required."
    );

    requireCondition(
        !delivery.deadBallDecision &&
        !delivery.runDeduction &&
        !delivery.overthrow,
        "Combined umpire decisions require separate review."
    );

    const originalType =
        delivery.deliveryType ?? "normal";

    requireCondition(
        [
            "normal",
            "wide",
            "no-ball",
            "bye",
            "leg-bye"
        ].includes(originalType),
        "Unsupported original delivery type."
    );

    const prepared = prepareUmpireDeadBall({
        delivery,
        decision
    });

    const participants = delivery.participants;

    requireCondition(
        participants?.strikerId &&
        participants?.nonStrikerId &&
        participants?.bowlerId,
        "Original delivery participants are required."
    );

    const cancelled =
        prepared.mode === "cancel-delivery";

    const illegalDelivery =
        ["wide", "no-ball"].includes(originalType);

    requireCondition(
        !illegalDelivery || !prepared.countsAsBall,
        "Illegal delivery cannot count as a legal ball."
    );

    // Complex dismissal combinations are deferred.
    requireCondition(
        !prepared.retainWicket,
        "Retained wickets require detailed dismissal review."
    );

    requireCondition(
        cancelled || !delivery.wicket,
        "Dismissal combinations require separate review."
    );

    requireCondition(
        cancelled || !delivery.boundary,
        "Retained boundaries require separate review."
    );

    requireCondition(
        cancelled ||
        prepared.countsAsBall ||
        illegalDelivery ||
        prepared.retainedRuns === 0,
        "Retained runs on an uncounted legal delivery require detailed review."
    );

    const battingEnds = validateBattingEnds({
        strikerId: decision.strikerId,
        nonStrikerId: decision.nonStrikerId,
        activeBatterIds: [
            participants.strikerId,
            participants.nonStrikerId
        ]
    });

    if (cancelled) {
        requireCondition(
            battingEnds.strikerId ===
                participants.strikerId &&
            battingEnds.nonStrikerId ===
                participants.nonStrikerId,
            "Cancelled delivery must restore original batting ends."
        );
    }

    const revisedType =
        cancelled ||
        (!illegalDelivery && !prepared.countsAsBall)
            ? "dead-ball"
            : originalType;

    const revised = {
        ...clone(delivery),

        deliveryType: revisedType,

        runs: prepared.retainedRuns,

        completedRuns: prepared.retainedRuns,

        boundary: null,

        wicket: null,

        shot: null,

        deadBallDecision: {
            schemaVersion: 1,

            originalDelivery: clone(delivery),

            decision: clone(decision),

            battingEnds,

            originalType,

            revisedType,

            retainedRuns: prepared.retainedRuns,

            countsAsBall: prepared.countsAsBall,

            retainWicket: false,

            preserveIllegalPenalty:
                illegalDelivery && !cancelled
        }
    };

    return revised;
}

export function validateDeadBallDecision(event) {
    const ruling = event.deadBallDecision;

    if (ruling == null) {
        return null;
    }

    requireCondition(
        typeof ruling === "object" &&
        !Array.isArray(ruling),
        "Invalid dead-ball decision."
    );

    const expected = prepareDeadBallDecision({
        delivery: ruling.originalDelivery,
        decision: ruling.decision
    });

    requireCondition(
        event.id === expected.id &&
        event.type === "delivery",
        "Dead-ball delivery identity mismatch."
    );

    for (const key of [
        "deliveryType",
        "runs",
        "completedRuns",
        "boundary",
        "wicket",
        "shot",
        "noBallRunsType",
        "participants",
        "deadBallDecision"
    ]) {
        requireCondition(
            JSON.stringify(event[key]) ===
                JSON.stringify(expected[key]),
            `Dead-ball ruling mismatch: ${key}`
        );
    }

    requireCondition(
        !event.runDeduction && !event.overthrow,
        "Combined umpire decisions are unsupported."
    );

    return clone(expected.deadBallDecision);
}
