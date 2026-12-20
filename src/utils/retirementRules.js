export const RETIREMENT_TYPES = Object.freeze({
    RETIRED_HURT: "retired-hurt",
    RETIRED_OUT: "retired-out",
    TIMED_OUT: "timed-out"
});

export const RETIREMENT_OPTIONS = [
    {
        value: "retired-hurt",
        label: "Retired Hurt",
        countsAsWicket: false,
        canReturn: true,
        bowlerCredit: false
    },
    {
        value: "retired-out",
        label: "Retired Out",
        countsAsWicket: true,
        canReturn: false,
        bowlerCredit: false
    },
    {
        value: "timed-out",
        label: "Timed Out",
        countsAsWicket: true,
        canReturn: false,
        bowlerCredit: false
    }
];

function requireCondition(condition, message) {
    if (!condition) {
        throw new Error(message);
    }
}

function validateReason(reason) {

    requireCondition(
        typeof reason === "string",
        "Reason is required."
    );

    const value = reason.trim();

    requireCondition(
        value.length >= 3,
        "Enter a valid reason."
    );

    requireCondition(
        value.length <= 500,
        "Reason cannot exceed 500 characters."
    );

    return value;
}

export function getRetirementRule(type) {

    const rule = RETIREMENT_OPTIONS.find(
        item => item.value === type
    );

    requireCondition(
        Boolean(rule),
        "Invalid retirement or dismissal type."
    );

    return { ...rule };
}

export function getActiveBatters(innings) {

    if (!innings?.batting) {
        return [];
    }

    return [
        innings.batting[innings.strikerId],
        innings.batting[innings.nonStrikerId]
    ].filter(player =>
        player && player.status === "batting"
    );
}

export function getRetiredHurtBatters(innings) {

    return Object.values(
        innings?.batting ?? {}
    ).filter(player =>
        player.status === "retired-hurt"
    );
}

export function getAvailableIncomingBatters(innings) {

    return Object.values(
        innings?.batting ?? {}
    ).filter(player =>
        player.status === "yet-to-bat" ||
        player.status === "retired-hurt"
    );
}

// ==========================================
// VALIDATE RETIREMENT
// ==========================================

export function validateRetirement({
    innings,
    playerId,
    retirementType,
    reason
}) {

    requireCondition(
        Boolean(innings),
        "Innings not found."
    );

    requireCondition(
        innings.status === "scoring" ||
        innings.status === "awaiting-bowler",
        "Retirement is not allowed at this stage."
    );

    requireCondition(
        Boolean(playerId),
        "Select a batsman."
    );

    requireCondition(
        retirementType === RETIREMENT_TYPES.RETIRED_HURT ||
        retirementType === RETIREMENT_TYPES.RETIRED_OUT,
        "Invalid retirement type."
    );

    const player = innings.batting[playerId];

    requireCondition(
        Boolean(player),
        "Batsman not found."
    );

    requireCondition(
        player.status === "batting",
        "Only an active batsman can retire."
    );

    requireCondition(
        playerId === innings.strikerId ||
        playerId === innings.nonStrikerId,
        "Selected batsman is not currently batting."
    );

    const validReason = validateReason(reason);

    const rule = getRetirementRule(
        retirementType
    );

    const vacantEnd =
        playerId === innings.strikerId
            ? "striker"
            : "non-striker";

    return {
        playerId,
        playerName: player.name,
        retirementType,
        reason: validReason,
        vacantEnd,
        countsAsWicket: rule.countsAsWicket,
        canReturn: rule.canReturn,
        bowlerCredit: false,
        legalBalls: 0,
        ballsFaced: 0,
        runs: 0
    };
}

// ==========================================
// PREPARE RETIREMENT EVENT
// ==========================================

export function prepareRetirement({
    innings,
    playerId,
    retirementType,
    reason
}) {

    const result = validateRetirement({
        innings,
        playerId,
        retirementType,
        reason
    });

    return {
        type: "retirement",
        ...result
    };
}

// ==========================================
// VALIDATE RETURNING BATSMAN
// ==========================================

export function validateRetiredBatterReturn({
    innings,
    playerId,
    reason,
    umpireApproved = false
}) {

    requireCondition(
        Boolean(innings),
        "Innings not found."
    );

    requireCondition(
        innings.status === "awaiting-batter",
        "A batting position must be available."
    );

    const player = innings.batting[playerId];

    requireCondition(
        Boolean(player),
        "Batsman not found."
    );

    requireCondition(
        player.status === "retired-hurt",
        "Only a retired-hurt batsman can return."
    );

    requireCondition(
        umpireApproved === true,
        "Umpire confirmation is required."
    );

    requireCondition(
        playerId !== innings.strikerId &&
        playerId !== innings.nonStrikerId,
        "Batsman is already batting."
    );

    requireCondition(
        ["striker", "non-striker"].includes(
            innings.pendingBatterEnd
        ),
        "No valid vacant batting end."
    );

    return {
        playerId,
        playerName: player.name,
        reason: validateReason(reason),
        vacantEnd: innings.pendingBatterEnd,
        umpireApproved: true
    };
}

export function prepareRetiredBatterReturn({
    innings,
    playerId,
    reason,
    umpireApproved = false
}) {

    const result = validateRetiredBatterReturn({
        innings,
        playerId,
        reason,
        umpireApproved
    });

    return {
        type: "return-retired-batter",
        ...result
    };
}

// ==========================================
// TIMED OUT DISMISSAL
// ==========================================

export function validateTimedOut({
    innings,
    playerId,
    reason,
    umpireApproved = false
}) {

    requireCondition(
        Boolean(innings),
        "Innings not found."
    );

    requireCondition(
        innings.status === "awaiting-batter",
        "Timed out requires an incoming batsman."
    );

    const player = innings.batting[playerId];

    requireCondition(
        Boolean(player),
        "Batsman not found."
    );

    requireCondition(
        player.status === "yet-to-bat",
        "Select an eligible incoming batsman."
    );

    requireCondition(
        umpireApproved === true,
        "Umpire confirmation is required."
    );

    requireCondition(
        ["striker", "non-striker"].includes(
            innings.pendingBatterEnd
        ),
        "No valid vacant batting end."
    );

    return {
        playerId,
        playerName: player.name,
        dismissalType: "timed-out",
        reason: validateReason(reason),
        vacantEnd: innings.pendingBatterEnd,
        countsAsWicket: true,
        bowlerCredit: false,
        umpireApproved: true,
        legalBalls: 0,
        ballsFaced: 0,
        runs: 0
    };
}

export function prepareTimedOut({
    innings,
    playerId,
    reason,
    umpireApproved = false
}) {

    const result = validateTimedOut({
        innings,
        playerId,
        reason,
        umpireApproved
    });

    return {
        type: "timed-out",
        ...result
    };
}

// ==========================================
// DISMISSAL DESCRIPTIONS
// ==========================================

export function getDismissalDescription({
    type,
    bowlerName,
    fielderName,
    firstFielderName,
    secondFielderName,
    wicketkeeperName
} = {}) {

    const bowler = bowlerName || "Unknown";
    const fielder = fielderName || "Unknown";
    const keeper = wicketkeeperName || fielder;

    switch (type) {

        case "bowled":
            return `b ${bowler}`;

        case "caught":
            return `c ${fielder} b ${bowler}`;

        case "caught-behind":
            return `c †${keeper} b ${bowler}`;

        case "caught-and-bowled":
            return `c & b ${bowler}`;

        case "lbw":
            return `lbw b ${bowler}`;

        case "stumped":
            return `st †${keeper} b ${bowler}`;

        case "hit-wicket":
            return `hit wicket b ${bowler}`;

        case "run-out": {

            const fielders = [
                firstFielderName,
                secondFielderName
            ].filter(Boolean);

            return fielders.length
                ? `run out (${fielders.join(" / ")})`
                : "run out";
        }

        case "obstructing-field":
            return "obstructing the field";

        case "hit-ball-twice":
            return "hit the ball twice";

        case "retired-hurt":
            return "retired hurt";

        case "retired-out":
            return "retired out";

        case "timed-out":
            return "timed out";

        default:
            return "not out";
    }
}