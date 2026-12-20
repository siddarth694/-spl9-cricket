
import {
    SUPER_OVER_SCHEMA_VERSION,
    validateSuperOverEligibility,
    getSuperOverBattingOrder,
    validateSuperOverNominations,
    createSuperOverRulesSnapshot
} from "./superOverRules.js";

import {
    createInitialScore,
    getCurrentInnings,
    getInningsSummary
} from "./inningsEngine.js";

import {
    applyValidatedEvent,
    replayValidatedEvents
} from "./scoringValidation.js";

function clone(value) {
    return JSON.parse(JSON.stringify(value));
}

function requireCondition(condition, message) {
    if (!condition) {
        throw new Error(message);
    }
}

export function createSuperOverMatch({
    match,
    regularState,
    nominations,
    unavailablePlayerIds = []
}) {
    validateSuperOverEligibility(
        match,
        regularState
    );

    const validatedNominations =
        validateSuperOverNominations({
            match,
            nominations,
            unavailablePlayerIds
        });

    const battingOrder =
        getSuperOverBattingOrder(
            match,
            regularState
        );

    const superMatch = clone(match);

    superMatch.id = `${match.id}::super-over::1`;

    superMatch.rulesSnapshot =
        createSuperOverRulesSnapshot(match);

    superMatch.toss = {
        ...battingOrder
    };

    superMatch.superOver = {
        schemaVersion: SUPER_OVER_SCHEMA_VERSION,

        parentMatchId: match.id,

        round: 1,

        nominations: validatedNominations,

        unavailablePlayerIds: [
            ...unavailablePlayerIds
        ],

        separateStatistics: true,

        includeInNRR: false
    };

    for (const key of ["teamA", "teamB"]) {
        const team = superMatch.playingXI[key];

        team.players = team.players.filter(
            player =>
                !unavailablePlayerIds.includes(
                    player.id
                )
        );

        if (
            !team.players.some(
                player =>
                    player.id === team.wicketkeeperId
            )
        ) {
            throw new Error(
                "An eligible wicketkeeper is required."
            );
        }
    }

    superMatch.status = "live";
    superMatch.result = null;

    return superMatch;
}

export function createSuperOverSession(options) {
    const superMatch =
        createSuperOverMatch(options);

    return {
        schemaVersion: SUPER_OVER_SCHEMA_VERSION,

        parentMatchId: options.match.id,

        round: 1,

        match: superMatch,

        regularState: clone(options.regularState),

        state: createInitialScore(superMatch),

        events: []
    };
}

export function getSuperOverNomination(
    session,
    teamId
) {
    const nomination =
        session.match.superOver.nominations.find(
            item => item.teamId === teamId
        );

    requireCondition(
        nomination,
        "Super Over nomination not found."
    );

    return clone(nomination);
}

export function getSuperOverOpeningOptions(session) {
    const innings = getCurrentInnings(
        session.state
    );

    const batting = getSuperOverNomination(
        session,
        innings.battingTeamId
    );

    const bowling = getSuperOverNomination(
        session,
        innings.bowlingTeamId
    );

    return {
        battingTeamId: innings.battingTeamId,

        bowlingTeamId: innings.bowlingTeamId,

        batterIds: batting.batterIds,

        bowlerId: bowling.bowlerId
    };
}

export function applySuperOverEvent(
    session,
    event
) {
    requireCondition(
        session?.match?.superOver,
        "Invalid Super Over session."
    );

    requireCondition(
        session.state.matchId === session.match.id,
        "Super Over score belongs to another session."
    );

    requireCondition(
        event &&
        typeof event.type === "string",
        "Invalid Super Over event."
    );

    requireCondition(
        !["completed", "tied"].includes(
            session.state.status
        ),
        "Super Over scoring has ended."
    );

    requireCondition(
        event.type !== "select-bowler",
        "Only one nominated bowler is allowed."
    );

    if (event.id != null) {
        requireCondition(
            !session.events.some(
                item => item.id === event.id
            ),
            "Duplicate scoring event."
        );
    }

    const result = applyValidatedEvent(
        session.match,
        session.state,
        event
    );

    return {
        ...session,

        state: result.state,

        events: [
            ...session.events,
            result.event
        ]
    };
}

export function startSuperOverInnings(
    session,
    strikerId,
    nonStrikerId
) {
    requireCondition(
        session.state.status === "awaiting-openers",
        "Opening player selection is not available."
    );

    const options =
        getSuperOverOpeningOptions(session);

    return applySuperOverEvent(session, {
        type: "select-openers",

        strikerId,

        nonStrikerId,

        bowlerId: options.bowlerId
    });
}

export function startSuperOverChase(session) {
    requireCondition(
        session.state.status === "innings-break",
        "First Super Over innings is not completed."
    );

    return applySuperOverEvent(session, {
        type: "start-second-innings"
    });
}

export function undoSuperOverEvent(session) {
    requireCondition(
        session.events.length > 0,
        "No Super Over event to undo."
    );

    const events = session.events.slice(0, -1);

    const replay = replayValidatedEvents(
        session.match,
        events
    );

    requireCondition(
        replay.success,
        replay.message ??
            "Super Over replay failed."
    );

    return {
        ...session,

        state: replay.state,

        events: replay.events
    };
}

export function getSuperOverSummary(session) {
    const innings = getCurrentInnings(
        session.state
    );

    return {
        parentMatchId: session.parentMatchId,

        round: session.round,

        status: session.state.status,

        currentInnings:
            session.state.currentInnings + 1,

        battingTeamId: innings.battingTeamId,

        battingTeamName: innings.battingTeamName,

        bowlingTeamId: innings.bowlingTeamId,

        bowlingTeamName: innings.bowlingTeamName,

        score: getInningsSummary(innings),

        maxWickets: innings.maxWickets,

        maxBalls: innings.maxBalls,

        result: session.state.result
            ? clone(session.state.result)
            : null,

        requiresManualDecision:
            session.state.status === "tied",

        separateStatistics: true,

        includeInNRR: false
    };
}
