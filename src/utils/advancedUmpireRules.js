
export const UMPIRE_SCHEMA_VERSION = 1;

export const UMPIRE_DECISION_TYPES = Object.freeze({
    SHORT_RUN: "short-run",
    DISALLOWED_RUNS: "disallowed-runs",
    DEAD_BALL: "dead-ball",
    OVERTHROW: "overthrow",
    STRIKE_CORRECTION: "strike-correction",
    REVERSE_DECISION: "reverse-decision"
});

export const UMPIRE_DECISION_OPTIONS = [
    {
        value: "short-run",
        label: "Short Run",
        description: "Deduct umpire-declared short runs."
    },
    {
        value: "disallowed-runs",
        label: "Disallowed Runs",
        description: "Remove runs disallowed by the umpire."
    },
    {
        value: "dead-ball",
        label: "Dead Ball",
        description: "Record the umpire's delivery ruling."
    },
    {
        value: "overthrow",
        label: "Overthrows",
        description: "Record additional overthrow runs."
    },
    {
        value: "strike-correction",
        label: "Change Strike",
        description: "Confirm the correct batting ends."
    },
    {
        value: "reverse-decision",
        label: "Reverse Decision",
        description: "Review an earlier umpire decision."
    }
];

function requireCondition(condition, message) {
    if (!condition) {
        throw new Error(message);
    }
}

function clone(value) {
    return JSON.parse(JSON.stringify(value));
}

function validateInteger(value, min, max, label) {
    requireCondition(
        Number.isSafeInteger(value) &&
        value >= min &&
        value <= max,
        `${label} must be an integer between ${min} and ${max}.`
    );

    return value;
}

function validateBoolean(value, label) {
    requireCondition(
        typeof value === "boolean",
        `${label} must be explicitly confirmed.`
    );

    return value;
}

function validateId(value, label) {
    requireCondition(
        typeof value === "string" &&
        value.trim().length > 0,
        `${label} is required.`
    );

    return value;
}

// ========================================
// COMMON DECISION VALIDATION
// ========================================

export function validateUmpireApproval(decision) {
    requireCondition(
        decision &&
        typeof decision === "object" &&
        !Array.isArray(decision),
        "Invalid umpire decision."
    );

    requireCondition(
        Object.values(UMPIRE_DECISION_TYPES)
            .includes(decision.type),
        "Unsupported umpire decision."
    );

    requireCondition(
        decision.umpireApproved === true,
        "Umpire approval is required."
    );

    requireCondition(
        typeof decision.reason === "string" &&
        decision.reason.trim().length >= 3 &&
        decision.reason.trim().length <= 500,
        "Enter a reason between 3 and 500 characters."
    );

    requireCondition(
        decision.notes === undefined ||
        (
            typeof decision.notes === "string" &&
            decision.notes.length <= 1000
        ),
        "Notes cannot exceed 1000 characters."
    );

    return {
        schemaVersion: UMPIRE_SCHEMA_VERSION,
        type: decision.type,
        reason: decision.reason.trim(),
        notes: decision.notes?.trim() ?? "",
        umpireApproved: true
    };
}

// ========================================
// DELIVERY REFERENCE
// ========================================

export function validateDeliveryReference(
    decision,
    delivery
) {
    requireCondition(
        delivery &&
        delivery.type === "delivery",
        "Select an existing delivery."
    );

    validateId(
        decision.deliveryId,
        "Delivery ID"
    );

    requireCondition(
        delivery.id === decision.deliveryId,
        "Decision references a different delivery."
    );

    return delivery;
}

// ========================================
// BATTING ENDS
// ========================================

export function validateBattingEnds({
    strikerId,
    nonStrikerId,
    activeBatterIds
}) {
    requireCondition(
        Array.isArray(activeBatterIds) &&
        activeBatterIds.length === 2 &&
        new Set(activeBatterIds).size === 2,
        "Two active batters are required."
    );

    validateId(strikerId, "Striker");
    validateId(nonStrikerId, "Non-striker");

    requireCondition(
        strikerId !== nonStrikerId,
        "Batters cannot occupy the same end."
    );

    requireCondition(
        activeBatterIds.includes(strikerId) &&
        activeBatterIds.includes(nonStrikerId),
        "Only the active batters may occupy these ends."
    );

    return {
        strikerId,
        nonStrikerId
    };
}

// ========================================
// SHORT RUN
// ========================================

export function prepareShortRun({
    decision,
    delivery,
    activeBatterIds
}) {
    const common = validateUmpireApproval(decision);

    validateDeliveryReference(decision, delivery);

    requireCondition(
        common.type === UMPIRE_DECISION_TYPES.SHORT_RUN,
        "Invalid short-run decision."
    );

    requireCondition(
        !["dead-ball", "before-delivery"].includes(
            delivery.deliveryType
        ),
        "Short runs cannot be applied to this event."
    );

    requireCondition(
        !delivery.wicket && !delivery.boundary,
        "Wicket and boundary combinations require separate review."
    );

    requireCondition(
        decision.deliberate === false,
        "Deliberate short running requires a disallowed-runs ruling."
    );

    const completedRuns = validateInteger(
        delivery.completedRuns ?? delivery.runs ?? 0,
        1,
        100,
        "Completed runs"
    );

    const originalRuns = validateInteger(
        delivery.runs ?? 0,
        completedRuns,
        100,
        "Original awarded runs"
    );

    const shortRuns = validateInteger(
        decision.shortRuns,
        1,
        completedRuns,
        "Short runs"
    );

    const ends = validateBattingEnds({
        strikerId: decision.strikerId,
        nonStrikerId: decision.nonStrikerId,
        activeBatterIds
    });

    return {
        ...common,
        deliveryId: delivery.id,
        originalRuns,
        completedRuns,
        shortRuns,
        awardedRuns: originalRuns - shortRuns,
        runDifference: -shortRuns,
        battingEnds: ends,
        preserveDeliveryType: true,
        preservePenaltyExtras: true,
        requiresReplay: true
    };
}

// ========================================
// DISALLOWED RUNS
// ========================================

export function prepareDisallowedRuns({
    decision,
    delivery,
    activeBatterIds
}) {
    const common = validateUmpireApproval(decision);

    validateDeliveryReference(decision, delivery);

    requireCondition(
        common.type ===
            UMPIRE_DECISION_TYPES.DISALLOWED_RUNS,
        "Invalid disallowed-runs decision."
    );

    requireCondition(
        !["dead-ball", "before-delivery"].includes(
            delivery.deliveryType
        ),
        "This event cannot contain disallowed runs."
    );

    requireCondition(
        !delivery.wicket,
        "Dismissal combinations require separate review."
    );

    const originalRuns = validateInteger(
        delivery.runs ?? 0,
        1,
        100,
        "Original runs"
    );

    const disallowedRuns = validateInteger(
        decision.disallowedRuns,
        1,
        originalRuns,
        "Disallowed runs"
    );

    requireCondition(
        !delivery.boundary ||
        disallowedRuns === originalRuns,
        "A partially disallowed boundary requires separate review."
    );

    const ends = validateBattingEnds({
        strikerId: decision.strikerId,
        nonStrikerId: decision.nonStrikerId,
        activeBatterIds
    });

    return {
        ...common,
        deliveryId: delivery.id,
        originalRuns,
        disallowedRuns,
        awardedRuns: originalRuns - disallowedRuns,
        runDifference: -disallowedRuns,
        battingEnds: ends,
        preservePenaltyExtras: true,
        requiresReplay: true
    };
}

// ========================================
// DEAD BALL
// ========================================

export function prepareDeadBall({
    decision,
    delivery
}) {
    const common = validateUmpireApproval(decision);

    validateDeliveryReference(decision, delivery);

    requireCondition(
        common.type === UMPIRE_DECISION_TYPES.DEAD_BALL,
        "Invalid dead-ball decision."
    );

    requireCondition(
        delivery.deliveryType !== "before-delivery",
        "Before-delivery events require separate review."
    );

    const validModes = [
        "cancel-delivery",
        "retain-umpire-awarded-score"
    ];

    requireCondition(
        validModes.includes(decision.mode),
        "Select the applicable dead-ball ruling."
    );

    const countsAsBall = validateBoolean(
        decision.countsAsBall,
        "Legal-ball ruling"
    );

    const retainWicket = validateBoolean(
        decision.retainWicket,
        "Dismissal ruling"
    );

    const retainedRuns = validateInteger(
        decision.retainedRuns,
        0,
        delivery.runs ?? 0,
        "Retained runs"
    );

    if (decision.mode === "cancel-delivery") {
        requireCondition(
            !countsAsBall &&
            !retainWicket &&
            retainedRuns === 0,
            "A fully cancelled delivery cannot retain ordinary runs, a wicket or a legal ball."
        );

        requireCondition(
            !["wide", "no-ball"].includes(
                delivery.deliveryType
            ),
            "Illegal-delivery penalties require a specific umpire ruling."
        );
    }

    requireCondition(
        !retainWicket || Boolean(delivery.wicket),
        "There is no dismissal to retain."
    );

    return {
        ...common,
        deliveryId: delivery.id,
        mode: decision.mode,
        countsAsBall,
        retainWicket,
        retainedRuns,
        requiresReplay: true,

        // Retained-score cases require further
        // engine validation in D2.
        requiresDetailedRuling:
            decision.mode !== "cancel-delivery"
    };
}

// ========================================
// OVERTHROWS
// ========================================

export function prepareOverthrow({
    decision,
    delivery,
    activeBatterIds
}) {
    const common = validateUmpireApproval(decision);

    validateDeliveryReference(decision, delivery);

    requireCondition(
        common.type === UMPIRE_DECISION_TYPES.OVERTHROW,
        "Invalid overthrow decision."
    );

    requireCondition(
        !["dead-ball", "before-delivery"].includes(
            delivery.deliveryType
        ),
        "Overthrows cannot be applied to this event."
    );

    requireCondition(
        !delivery.wicket && !delivery.boundary,
        "Dismissal or existing boundary requires separate review."
    );

    const completedRuns = validateInteger(
        decision.completedRuns,
        0,
        100,
        "Completed runs"
    );

    const boundaryAllowance = validateInteger(
        decision.boundaryAllowance,
        0,
        4,
        "Boundary allowance"
    );

    requireCondition(
        [0, 4].includes(boundaryAllowance),
        "An overthrow boundary allowance must be zero or four."
    );

    const crossedAtThrow = validateBoolean(
        decision.crossedAtThrow,
        "Crossing at the time of the throw"
    );

    const crossingRun =
        boundaryAllowance === 4 && crossedAtThrow
            ? 1
            : 0;

    const awardedRuns =
        completedRuns +
        crossingRun +
        boundaryAllowance;

    validateInteger(
        awardedRuns,
        1,
        100,
        "Total awarded runs"
    );

    const originalRuns = validateInteger(
        delivery.runs ?? 0,
        0,
        100,
        "Original runs"
    );

    requireCondition(
        awardedRuns > originalRuns,
        "Overthrow must increase the recorded runs."
    );

    const ends = validateBattingEnds({
        strikerId: decision.strikerId,
        nonStrikerId: decision.nonStrikerId,
        activeBatterIds
    });

    return {
        ...common,
        deliveryId: delivery.id,
        originalRuns,
        completedRuns,
        crossedAtThrow,
        crossingRun,
        boundaryAllowance,
        awardedRuns,
        runDifference: awardedRuns - originalRuns,
        battingEnds: ends,

        // An overthrow boundary must not
        // increment the batter's four count.
        ordinaryBoundary: false,

        preserveDeliveryType: true,
        preservePenaltyExtras: true,
        requiresReplay: true
    };
}

// ========================================
// STRIKE CORRECTION
// ========================================

export function prepareUmpireStrikeCorrection({
    decision,
    innings
}) {
    const common = validateUmpireApproval(decision);

    requireCondition(
        common.type ===
            UMPIRE_DECISION_TYPES.STRIKE_CORRECTION,
        "Invalid strike-correction decision."
    );

    requireCondition(
        ["scoring", "awaiting-bowler"].includes(
            innings?.status
        ),
        "Strike cannot be corrected in this situation."
    );

    const ends = validateBattingEnds({
        strikerId: decision.strikerId,
        nonStrikerId: decision.nonStrikerId,
        activeBatterIds: [
            innings.strikerId,
            innings.nonStrikerId
        ]
    });

    requireCondition(
        ends.strikerId !== innings.strikerId,
        "The batting ends are already correct."
    );

    return {
        ...common,
        originalEnds: {
            strikerId: innings.strikerId,
            nonStrikerId: innings.nonStrikerId
        },
        battingEnds: ends,
        runs: 0,
        legalBalls: 0,
        requiresReplay: true
    };
}

// ========================================
// REVERSE DECISION
// ========================================

export function prepareDecisionReversal({
    decision,
    decisions
}) {
    const common = validateUmpireApproval(decision);

    requireCondition(
        common.type ===
            UMPIRE_DECISION_TYPES.REVERSE_DECISION,
        "Invalid reversal decision."
    );

    requireCondition(
        Array.isArray(decisions),
        "Decision history is required."
    );

    validateId(
        decision.originalDecisionId,
        "Original decision ID"
    );

    const original = decisions.find(
        item => item.id === decision.originalDecisionId
    );

    requireCondition(
        original,
        "Original decision was not found."
    );

    requireCondition(
        original.type !==
            UMPIRE_DECISION_TYPES.REVERSE_DECISION,
        "Reversing a reversal requires a new reviewed decision."
    );

    requireCondition(
        original.reversed !== true &&
        !decisions.some(item =>
            item.type ===
                UMPIRE_DECISION_TYPES.REVERSE_DECISION &&
            item.originalDecisionId === original.id
        ),
        "This decision has already been reversed."
    );

    requireCondition(
        decision.confirmReversal === true,
        "Explicit reversal confirmation is required."
    );

    return {
        ...common,
        originalDecisionId: original.id,
        originalDecision: clone(original),
        requiresReplay: true,
        preserveOriginalDecision: true
    };
}

// ========================================
// MAIN DECISION ROUTER
// ========================================

export function prepareUmpireDecision(context) {
    const { decision } = context;

    validateUmpireApproval(decision);

    switch (decision.type) {
        case UMPIRE_DECISION_TYPES.SHORT_RUN:
            return prepareShortRun(context);

        case UMPIRE_DECISION_TYPES.DISALLOWED_RUNS:
            return prepareDisallowedRuns(context);

        case UMPIRE_DECISION_TYPES.DEAD_BALL:
            return prepareDeadBall(context);

        case UMPIRE_DECISION_TYPES.OVERTHROW:
            return prepareOverthrow(context);

        case UMPIRE_DECISION_TYPES.STRIKE_CORRECTION:
            return prepareUmpireStrikeCorrection(context);

        case UMPIRE_DECISION_TYPES.REVERSE_DECISION:
            return prepareDecisionReversal(context);

        default:
            throw new Error("Unsupported umpire decision.");
    }
}
