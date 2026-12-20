
const ALLOWED_TYPES = [
    "normal",
    "wide",
    "no-ball",
    "bye",
    "leg-bye"
];

function requireCondition(condition, message) {
    if (!condition) {
        throw new Error(message);
    }
}

export function validateOverthrow(event) {
    const ruling = event.overthrow;

    if (ruling == null) {
        return null;
    }

    requireCondition(
        typeof ruling === "object" &&
        !Array.isArray(ruling),
        "Invalid overthrow decision."
    );

    requireCondition(
        ruling.umpireApproved === true,
        "Umpire approval is required."
    );

    requireCondition(
        !event.runDeduction &&
        !event.deadBallDecision &&
        !event.boundary &&
        !event.wicket,
        "Combined umpire decisions require separate review."
    );

    const deliveryType =
        event.deliveryType ?? "normal";

    requireCondition(
        ALLOWED_TYPES.includes(deliveryType),
        "Overthrow is not valid for this delivery."
    );

    const {
        mode,
        completedRuns,
        crossedAtThrow,
        boundaryAllowance,
        battingEnds,
        reason,
        boundaryReachedBeforeWinningRun
    } = ruling;

    requireCondition(
        boundaryReachedBeforeWinningRun === undefined ||
        typeof boundaryReachedBeforeWinningRun === "boolean",
        "Invalid winning boundary confirmation."
    );

    requireCondition(
        ["running", "boundary"].includes(mode),
        "Select a valid overthrow type."
    );

    requireCondition(
        Number.isSafeInteger(completedRuns) &&
        completedRuns >= 0 &&
        completedRuns <= 100,
        "Invalid completed runs."
    );

    requireCondition(
        typeof crossedAtThrow === "boolean",
        "Confirm whether the batsmen crossed."
    );

    requireCondition(
        typeof reason === "string" &&
        reason.trim().length >= 3 &&
        reason.trim().length <= 500,
        "Enter the umpire's reason."
    );

    if (mode === "boundary") {
        requireCondition(
            boundaryAllowance === 4,
            "Overthrow boundary allowance must be four."
        );
    } else {
        requireCondition(
            boundaryAllowance === 0 &&
            crossedAtThrow === false &&
            completedRuns > 0,
            "Invalid running overthrow."
        );
    }

    const runningCredit =
        completedRuns + (crossedAtThrow ? 1 : 0);

    const awardedRuns =
        runningCredit + boundaryAllowance;

    requireCondition(
        awardedRuns <= 100 &&
        event.runs === awardedRuns,
        "Awarded runs do not match the overthrow."
    );

    requireCondition(
        event.completedRuns === completedRuns,
        "Completed runs do not match the ruling."
    );

    const participants = event.participants;

    requireCondition(
        participants?.strikerId &&
        participants?.nonStrikerId &&
        participants.strikerId !==
            participants.nonStrikerId,
        "Delivery participants are required."
    );

    const expectedStriker =
        runningCredit % 2 === 0
            ? participants.strikerId
            : participants.nonStrikerId;

    const expectedNonStriker =
        runningCredit % 2 === 0
            ? participants.nonStrikerId
            : participants.strikerId;

    requireCondition(
        battingEnds?.strikerId === expectedStriker &&
        battingEnds?.nonStrikerId === expectedNonStriker,
        "Batting ends do not match the awarded running runs."
    );

    return {
        type: "overthrow",
        mode,
        completedRuns,
        crossedAtThrow,
        runningCredit,
        boundaryAllowance,
        awardedRuns,

        ...(boundaryReachedBeforeWinningRun !== undefined
            ? { boundaryReachedBeforeWinningRun }
            : {}),

        battingEnds: {
            strikerId: expectedStriker,
            nonStrikerId: expectedNonStriker
        },
        reason: reason.trim(),
        umpireApproved: true
    };
}

export function prepareOverthrow({
    delivery,
    mode,
    completedRuns,
    crossedAtThrow = false,
    reason,
    umpireApproved = false,
    boundaryReachedBeforeWinningRun
}) {
    requireCondition(
        delivery?.type === "delivery",
        "A valid delivery is required."
    );

    requireCondition(
        !delivery.overthrow &&
        !delivery.runDeduction &&
        !delivery.deadBallDecision &&
        !delivery.wicket &&
        !delivery.boundary,
        "This delivery requires separate review."
    );

    const participants = delivery.participants;

    requireCondition(
        participants?.strikerId &&
        participants?.nonStrikerId,
        "Delivery participants are required."
    );

    const boundaryAllowance =
        mode === "boundary" ? 4 : 0;

    const runningCredit =
        completedRuns + (crossedAtThrow ? 1 : 0);

    const rotate = runningCredit % 2 !== 0;

    const revised = {
        ...JSON.parse(JSON.stringify(delivery)),

        runs: runningCredit + boundaryAllowance,

        completedRuns,

        boundary: null,

        overthrow: {
            mode,
            completedRuns,
            crossedAtThrow,
            boundaryAllowance,

            battingEnds: {
                strikerId: rotate
                    ? participants.nonStrikerId
                    : participants.strikerId,

                nonStrikerId: rotate
                    ? participants.strikerId
                    : participants.nonStrikerId
            },

            reason,
            umpireApproved,

            ...(boundaryReachedBeforeWinningRun !== undefined
                ? { boundaryReachedBeforeWinningRun }
                : {})
        }
    };

    validateOverthrow(revised);

    return revised;
}
