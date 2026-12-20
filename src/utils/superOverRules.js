
export const SUPER_OVER_SCHEMA_VERSION = 1;

export const SUPER_OVER_RULES = Object.freeze({
    overs: 1,
    ballsPerOver: 6,
    maxLegalBalls: 6,
    maxWickets: 2,
    requiredBatters: 3,
    requiredBowlers: 1,
    battingFirst: "chasing",
    tieResolution: "manual",
    separateStatistics: true,
    includeInNRR: false
});

export const SUPER_OVER_TIE_OPTIONS = Object.freeze([
    "repeat",
    "declare-tie",
    "defer"
]);

function requireCondition(condition, message) {
    if (!condition) {
        throw new Error(message);
    }
}

function clone(value) {
    return JSON.parse(JSON.stringify(value));
}

function getTeams(match) {
    const teams = [
        match?.playingXI?.teamA,
        match?.playingXI?.teamB
    ];

    requireCondition(
        teams.every(team =>
            team &&
            team.teamId != null &&
            Array.isArray(team.players)
        ),
        "Valid Playing XI details are required."
    );

    requireCondition(
        teams[0].teamId !== teams[1].teamId,
        "Super Over requires two different teams."
    );

    return teams;
}

export function validateSuperOverEligibility(
    match,
    regularState
) {
    requireCondition(
        regularState?.matchId === match?.id,
        "Score belongs to another match."
    );

    requireCondition(
        match.rulesSnapshot?.pointsRules?.tieResolution
            === "super-over",
        "Super Over is not enabled for this match."
    );

    requireCondition(
        regularState.status === "tied" &&
        regularState.result?.type === "tie",
        "The regular match must end in a tie."
    );

    requireCondition(
        Array.isArray(regularState.innings) &&
        regularState.innings.length === 2,
        "Two completed regular innings are required."
    );

    const [first, second] = regularState.innings;

    requireCondition(
        first.status === "completed" &&
        second.status === "completed",
        "Both regular innings must be completed."
    );

    requireCondition(
        Number.isSafeInteger(first.runs) &&
        first.runs >= 0 &&
        first.runs === second.runs,
        "Regular innings scores must be equal."
    );

    const teams = getTeams(match);

    requireCondition(
        first.battingTeamId ===
            match.toss?.battingFirstTeamId &&
        second.battingTeamId ===
            match.toss?.bowlingFirstTeamId &&
        first.bowlingTeamId === second.battingTeamId &&
        second.bowlingTeamId === first.battingTeamId &&
        teams.some(team =>
            team.teamId === first.battingTeamId
        ) &&
        teams.some(team =>
            team.teamId === second.battingTeamId
        ),
        "Regular innings team details are inconsistent."
    );

    return true;
}

export function getSuperOverBattingOrder(
    match,
    regularState
) {
    validateSuperOverEligibility(
        match,
        regularState
    );

    return {
        battingFirstTeamId:
            regularState.innings[1].battingTeamId,

        bowlingFirstTeamId:
            regularState.innings[0].battingTeamId
    };
}

export function getSuperOverEligiblePlayers(
    match,
    teamId,
    unavailablePlayerIds = []
) {
    const team = getTeams(match).find(
        item => item.teamId === teamId
    );

    requireCondition(
        team,
        "Super Over team not found."
    );

    requireCondition(
        Array.isArray(unavailablePlayerIds),
        "Invalid unavailable player list."
    );

    return clone(
        team.players.filter(player =>
            !unavailablePlayerIds.includes(player.id)
        )
    );
}

export function validateSuperOverNomination({
    match,
    teamId,
    batterIds,
    bowlerId,
    unavailablePlayerIds = []
}) {
    const eligiblePlayers =
        getSuperOverEligiblePlayers(
            match,
            teamId,
            unavailablePlayerIds
        );

    const eligibleIds = new Set(
        eligiblePlayers.map(player => player.id)
    );

    requireCondition(
        Array.isArray(batterIds) &&
        batterIds.length ===
            SUPER_OVER_RULES.requiredBatters,
        "Select exactly three batsmen."
    );

    requireCondition(
        new Set(batterIds).size === batterIds.length,
        "Select three different batsmen."
    );

    requireCondition(
        batterIds.every(id => eligibleIds.has(id)),
        "One or more batsmen are not eligible."
    );

    requireCondition(
        eligibleIds.has(bowlerId),
        "Select an eligible bowler."
    );

    return {
        teamId,
        batterIds: [...batterIds],
        bowlerId
    };
}

export function validateSuperOverNominations({
    match,
    nominations,
    unavailablePlayerIds = []
}) {
    const teams = getTeams(match);

    requireCondition(
        Array.isArray(nominations) &&
        nominations.length === 2,
        "Both teams must submit nominations."
    );

    requireCondition(
        new Set(
            nominations.map(item => item.teamId)
        ).size === 2,
        "Duplicate team nominations are not allowed."
    );

    return teams.map(team => {
        const nomination = nominations.find(
            item => item.teamId === team.teamId
        );

        requireCondition(
            nomination,
            "Team nomination is missing."
        );

        return validateSuperOverNomination({
            match,
            teamId: team.teamId,
            batterIds: nomination.batterIds,
            bowlerId: nomination.bowlerId,
            unavailablePlayerIds
        });
    });
}

export function createSuperOverRulesSnapshot(match) {
    requireCondition(
        match?.rulesSnapshot?.matchRules &&
        match?.rulesSnapshot?.extrasRules,
        "Match rules are missing."
    );

    const snapshot = clone(match.rulesSnapshot);

    snapshot.matchRules = {
        ...snapshot.matchRules,
        overs: 1,
        ballsPerOver: 6,
        maxOversPerBowler: 1,
        inningsPerTeam: 1
    };

    snapshot.extrasRules = {
        ...snapshot.extrasRules,
        wideExtraBall: true,
        noBallExtraBall: true
    };

    snapshot.superOverRules = {
        ...SUPER_OVER_RULES,
        schemaVersion: SUPER_OVER_SCHEMA_VERSION
    };

    return snapshot;
}

export function validateSuperOverTieDecision({
    superOverState,
    action,
    reason,
    approved = false
}) {
    requireCondition(
        superOverState?.status === "tied" &&
        superOverState.result?.type === "tie",
        "The Super Over must be tied."
    );

    requireCondition(
        SUPER_OVER_TIE_OPTIONS.includes(action),
        "Invalid Super Over tie decision."
    );

    requireCondition(
        approved === true,
        "Admin confirmation is required."
    );

    requireCondition(
        typeof reason === "string" &&
        reason.trim().length >= 3 &&
        reason.trim().length <= 500,
        "Enter a reason between 3 and 500 characters."
    );

    return {
        type: "super-over-tie-decision",
        action,
        reason: reason.trim(),
        approved: true
    };
}
