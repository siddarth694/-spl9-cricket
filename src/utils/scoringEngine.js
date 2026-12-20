import {
    DELIVERY_TYPES,
    validateRuns,
    validateDismissal,
    validateFielders,
    isBowlerWicket
} from "./scoringRules.js";

import { validateRunDeduction } from "./runDeductionEngine.js";

import {
    validateOverthrow
} from "./overthrowEngine.js";

import {
    validateDeadBallDecision
} from "./deadBallEngine.js";

export function calculateDelivery(
    delivery,
    rules = {},
    freeHit = false
) {
    const {
        type = DELIVERY_TYPES.NORMAL,
        runs = 0,
        completedRuns = runs,
        boundary = null,
        noBallRunsType = "bat",
        wicket = null,
        directHit = false,
        fielderIds = [],
        shot = null
    } = delivery;

    validateRuns(runs);
    validateRuns(completedRuns);

    const runDeduction = validateRunDeduction({
        ...delivery,
        type: "delivery",
        deliveryType: type,
        runs,
        completedRuns
    });

    const overthrow = validateOverthrow({
        ...delivery,
        type: "delivery",
        deliveryType: type,
        runs,
        completedRuns
    });

    const deadBallDecision =
        validateDeadBallDecision({
            ...delivery,
            type: "delivery",
            deliveryType: type,
            runs,
            completedRuns
        });

    if (completedRuns > runs && !runDeduction) {
        throw new Error(
            "Completed runs exceed awarded runs without a valid umpire decision."
        );
    }

    if (!Object.values(DELIVERY_TYPES).includes(type)) {
        throw new Error("Invalid delivery type.");
    }

    const widePenalty = rules.wideRuns ?? 1;
    const noBallPenalty = rules.noBallRuns ?? 1;

    let batterRuns = 0;
    let bowlerRuns = 0;
    let legalBall = true;
    let ballFaced = true;
    let nextFreeHit = freeHit;

    const extras = {
        wides: 0,
        noBalls: 0,
        byes: 0,
        legByes: 0
    };

    if (
        boundary !== null &&
        ![4, 6].includes(boundary)
    ) {
        throw new Error("Invalid boundary value.");
    }

    if (
        boundary !== null &&
        runs !== boundary
    ) {
        throw new Error(
            "Boundary runs must match the selected boundary."
        );
    }

    if (boundary !== null && completedRuns !== 0) {
        throw new Error(
            "Use zero completed runs for an ordinary boundary."
        );
    }

    switch (type) {
        case DELIVERY_TYPES.NORMAL:
            batterRuns = runs;
            bowlerRuns = runs;
            break;

        case DELIVERY_TYPES.WIDE:
            if (boundary === 6) {
                throw new Error(
                    "A wide cannot be recorded as a six."
                );
            }

            extras.wides = widePenalty + runs;
            bowlerRuns = extras.wides;
            legalBall = !(rules.wideExtraBall ?? true);
            ballFaced = false;
            break;

        case DELIVERY_TYPES.NO_BALL:
            extras.noBalls = noBallPenalty;
            bowlerRuns = noBallPenalty;
            legalBall = !(rules.noBallExtraBall ?? true);

            if (noBallRunsType === "bat") {
                batterRuns = runs;
                bowlerRuns += runs;
            } else if (noBallRunsType === "bye") {
                if (rules.byes === false) {
                    throw new Error("Byes are disabled.");
                }

                if (boundary === 6) {
                    throw new Error("Byes cannot be a six.");
                }

                extras.byes = runs;
            } else if (noBallRunsType === "leg-bye") {
                if (rules.legByes === false) {
                    throw new Error("Leg byes are disabled.");
                }

                if (boundary === 6) {
                    throw new Error("Leg byes cannot be a six.");
                }

                extras.legByes = runs;
            } else {
                throw new Error(
                    "Invalid no-ball runs attribution."
                );
            }

            break;

        case DELIVERY_TYPES.BYE:
            if (rules.byes === false) {
                throw new Error("Byes are disabled.");
            }

            if (boundary === 6) {
                throw new Error("Byes cannot be a six.");
            }

            extras.byes = runs;
            break;

        case DELIVERY_TYPES.LEG_BYE:
            if (rules.legByes === false) {
                throw new Error("Leg byes are disabled.");
            }

            if (boundary === 6) {
                throw new Error("Leg byes cannot be a six.");
            }

            extras.legByes = runs;
            break;

        case DELIVERY_TYPES.DEAD_BALL:
        case DELIVERY_TYPES.BEFORE_DELIVERY:
            if (runs !== 0 || completedRuns !== 0) {
                throw new Error(
                    "This event cannot include ordinary delivery runs."
                );
            }

            legalBall = false;
            ballFaced = false;
            break;

        default:
            throw new Error("Unsupported delivery.");
    }

    if (deadBallDecision) {
        if (
            legalBall !== deadBallDecision.countsAsBall
        ) {
            throw new Error(
                "Dead-ball ruling conflicts with configured ball-count rules."
            );
        }
    }

    if (legalBall) {
        nextFreeHit = false;
    }

    if (
        type === DELIVERY_TYPES.NO_BALL &&
        (rules.freeHit ?? true)
    ) {
        nextFreeHit = true;
    }

    let wicketCount = 0;
    let bowlerWicket = 0;

    if (wicket) {
        validateDismissal({
            wicketType: wicket.type,
            deliveryType: type,
            freeHit
        });

        if (!wicket.playerId) {
            throw new Error(
                "Select the dismissed batsman."
            );
        }

        if (
            !["run-out", "obstructing-field", "hit-ball-twice"]
                .includes(wicket.type) &&
            runs !== 0
        ) {
            throw new Error(
                "Ordinary runs cannot accompany this dismissal."
            );
        }

        wicketCount = 1;
        bowlerWicket = isBowlerWicket(wicket.type) ? 1 : 0;
    }

    const totalExtras = Object.values(extras)
        .reduce((sum, value) => sum + value, 0);

    return {
        type,

        totalRuns: batterRuns + totalExtras,

        batterRuns,
        bowlerRuns,
        totalExtras,
        extras,

        legalBall,
        ballFaced,

        completedRuns,

        rotateStrike: deadBallDecision
            ? deadBallDecision.battingEnds.strikerId !==
                delivery.participants.strikerId
            : (overthrow?.runningCredit ??
                completedRuns) % 2 !== 0,

        ...(deadBallDecision ? {
            deadBallDecision,
            battingEnds: deadBallDecision.battingEnds
        } : {}),

        ...(overthrow ? {
            overthrow,
            battingEnds: overthrow.battingEnds
        } : {}),

        ...(runDeduction ? {
            runDeduction,
            battingEnds: runDeduction.battingEnds
        } : {}),

        freeHitBefore: freeHit,
        freeHitAfter: nextFreeHit,

        wicketCount,
        bowlerWicket,

        wicket,
        directHit,
        fielderIds,

        boundary,
        shot,

        isFour: batterRuns === 4 && boundary === 4,
        isSix: batterRuns === 6 && boundary === 6,

        isDotBall:
            legalBall &&
            batterRuns + totalExtras === 0
    };
}

export function prepareRunOut({
    strikerId,
    nonStrikerId,
    dismissedPlayerId,
    firstFielderId = null,
    secondFielderId = null,
    eligibleFielderIds = [],
    survivingBatterEnd,
    directHit = false,
    beforeDelivery = false
}) {
    if (
        !strikerId ||
        !nonStrikerId ||
        strikerId === nonStrikerId
    ) {
        throw new Error("Invalid active batsmen.");
    }

    if (
        ![strikerId, nonStrikerId]
            .includes(dismissedPlayerId)
    ) {
        throw new Error(
            "Select the striker or non-striker."
        );
    }

    if (
        beforeDelivery &&
        dismissedPlayerId !== nonStrikerId
    ) {
        throw new Error(
            "Before-delivery run-out must involve the non-striker."
        );
    }

    if (
        !["striker", "non-striker"]
            .includes(survivingBatterEnd)
    ) {
        throw new Error(
            "Select the surviving batsman's end."
        );
    }

    if (secondFielderId && !firstFielderId) {
        throw new Error("Select the first fielder.");
    }

    const fielderIds = validateFielders(
        [firstFielderId, secondFielderId],
        eligibleFielderIds
    );

    if (directHit && fielderIds.length !== 1) {
        throw new Error(
            "Direct hit requires one identified fielder."
        );
    }

    const survivingBatterId =
        dismissedPlayerId === strikerId
            ? nonStrikerId
            : strikerId;

    return {
        type: "run-out",

        playerId: dismissedPlayerId,

        survivingBatterId,
        survivingBatterEnd,

        vacantEnd:
            survivingBatterEnd === "striker"
                ? "non-striker"
                : "striker",

        fielderIds,
        firstFielderId,
        secondFielderId,

        directHit,
        beforeDelivery
    };
}

export function prepareStrikeChange({
    strikerId,
    nonStrikerId,
    reason,
    notes = ""
}) {
    if (
        !strikerId ||
        !nonStrikerId ||
        strikerId === nonStrikerId
    ) {
        throw new Error("Invalid active batsmen.");
    }

    if (
        typeof reason !== "string" ||
        !reason.trim()
    ) {
        throw new Error(
            "Reason for changing strike is required."
        );
    }

    if (
        reason === "Other" &&
        !notes.trim()
    ) {
        throw new Error(
            "Explain why the strike is being changed."
        );
    }

    return {
        type: "strike-change",

        previousStrikerId: strikerId,
        previousNonStrikerId: nonStrikerId,

        strikerId: nonStrikerId,
        nonStrikerId: strikerId,

        reason: reason.trim(),
        notes: notes.trim(),

        runsAdded: 0,
        legalBallsAdded: 0
    };
}

export function prepareShot({
    x,
    y,
    region,
    shotType = null,
    trajectory = null,
    battingHand = "right",
    collectedByKeeper = false
}) {
    if (
        !Number.isFinite(x) ||
        !Number.isFinite(y) ||
        x < -1.5 ||
        x > 1.5 ||
        y < -1.5 ||
        y > 1.5
    ) {
        throw new Error("Invalid shot coordinates.");
    }

    if (
        !["right", "left"].includes(battingHand)
    ) {
        throw new Error("Invalid batting hand.");
    }

    return {
        x,
        y,

        region: collectedByKeeper
            ? "Wicketkeeper"
            : region,

        shotType,
        trajectory,
        battingHand,
        collectedByKeeper
    };
}