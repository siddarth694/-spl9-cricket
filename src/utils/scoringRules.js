export const SCORING_SCHEMA_VERSION = 1;

export const QUICK_RUNS = [0, 1, 2, 3, 4, 6];

export const DELIVERY_TYPES = {
    NORMAL: "normal",
    WIDE: "wide",
    NO_BALL: "no-ball",
    BYE: "bye",
    LEG_BYE: "leg-bye",
    DEAD_BALL: "dead-ball",
    BEFORE_DELIVERY: "before-delivery"
};

export const WICKET_TYPES = [
    { value: "bowled", label: "Bowled" },
    { value: "caught", label: "Caught" },
    { value: "caught-behind", label: "Caught Behind" },
    { value: "caught-and-bowled", label: "Caught & Bowled" },
    { value: "lbw", label: "LBW" },
    { value: "run-out", label: "Run Out" },
    { value: "stumped", label: "Stumped" },
    { value: "hit-wicket", label: "Hit Wicket" },
    { value: "obstructing-field", label: "Obstructing the Field" },
    { value: "hit-ball-twice", label: "Hit the Ball Twice" }
];

export const BOWLER_WICKET_TYPES = [
    "bowled",
    "caught",
    "caught-behind",
    "caught-and-bowled",
    "lbw",
    "stumped",
    "hit-wicket"
];

export const FREE_HIT_WICKET_TYPES = [
    "run-out",
    "obstructing-field",
    "hit-ball-twice"
];

export const WIDE_WICKET_TYPES = [
    "run-out",
    "stumped",
    "hit-wicket",
    "obstructing-field"
];

export const SHOT_TYPES = [
    "Drive",
    "Straight Drive",
    "Cover Drive",
    "Pull",
    "Hook",
    "Cut",
    "Sweep",
    "Reverse Sweep",
    "Flick",
    "Lofted Shot",
    "Defensive Shot",
    "Edge",
    "Push",
    "Missed",
    "Left Alone",
    "Other"
];

export const SHOT_REGIONS = [
    "Straight",
    "Long Off",
    "Mid Off",
    "Extra Cover",
    "Cover",
    "Point",
    "Backward Point",
    "Third Man",
    "Fine Leg",
    "Square Leg",
    "Backward Square Leg",
    "Mid Wicket",
    "Mid On",
    "Long On",
    "Wicketkeeper"
];

export const STRIKE_CHANGE_REASONS = [
    "Umpire Decision",
    "Short Run",
    "Disallowed Run",
    "Incorrect Striker Recorded",
    "Previous Delivery Correction",
    "Other"
];

export function formatOvers(balls, ballsPerOver = 6) {
    return `${Math.floor(balls / ballsPerOver)}.${balls % ballsPerOver}`;
}

export function getRunRate(runs, balls, ballsPerOver = 6) {
    if (!balls) return 0;

    return Number(
        ((runs * ballsPerOver) / balls).toFixed(2)
    );
}

export function getRequiredRunRate(
    target,
    runs,
    ballsRemaining,
    ballsPerOver = 6
) {
    const required = Math.max(0, target - runs);

    if (required === 0) return 0;
    if (ballsRemaining <= 0) return null;

    return Number(
        ((required * ballsPerOver) / ballsRemaining).toFixed(2)
    );
}

export function getStrikeRate(runs, balls) {
    if (!balls) return 0;

    return Number(((runs / balls) * 100).toFixed(2));
}

export function getEconomy(runs, balls, ballsPerOver = 6) {
    return getRunRate(runs, balls, ballsPerOver);
}

export function isBowlerWicket(type) {
    return BOWLER_WICKET_TYPES.includes(type);
}

export function validateRuns(runs) {
    if (!Number.isSafeInteger(runs) || runs < 0) {
        throw new Error("Runs must be a non-negative integer.");
    }

    return runs;
}

export function validateDismissal({
    wicketType,
    deliveryType,
    freeHit = false
}) {
    if (!WICKET_TYPES.some(item => item.value === wicketType)) {
        throw new Error("Invalid dismissal type.");
    }

    if (deliveryType === DELIVERY_TYPES.DEAD_BALL) {
        throw new Error(
            "Use an authorized umpire decision for exceptional dead-ball dismissals."
        );
    }

    if (
        deliveryType === DELIVERY_TYPES.BEFORE_DELIVERY &&
        wicketType !== "run-out"
    ) {
        throw new Error(
            "Only non-striker run-out is supported before delivery."
        );
    }

    if (
        (freeHit || deliveryType === DELIVERY_TYPES.NO_BALL) &&
        !FREE_HIT_WICKET_TYPES.includes(wicketType)
    ) {
        throw new Error(
            "This dismissal is not permitted on a no-ball or free hit."
        );
    }

    if (
        deliveryType === DELIVERY_TYPES.WIDE &&
        !WIDE_WICKET_TYPES.includes(wicketType)
    ) {
        throw new Error(
            "This dismissal is not permitted on a wide."
        );
    }

    return true;
}

export function validateFielders(
    fielderIds,
    eligibleFielderIds
) {
    if (!Array.isArray(fielderIds)) {
        throw new Error("Invalid fielder selection.");
    }

    const selected = fielderIds.filter(Boolean);

    if (new Set(selected).size !== selected.length) {
        throw new Error(
            "The same fielder cannot be selected twice."
        );
    }

    for (const id of selected) {
        if (!eligibleFielderIds.includes(id)) {
            throw new Error("Selected fielder is not eligible.");
        }
    }

    return selected;
}