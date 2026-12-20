import {
    createMatchRulesSnapshot
} from "./tournamentRules";

export function createSetupDraft(tournament) {

    return {
        matchRules: {
            ...tournament.matchRules
        },

        extrasRules: {
            ...tournament.extrasRules
        },

        powerplayRules: JSON.parse(
            JSON.stringify(tournament.powerplayRules)
        ),

        teamA: {
            playerIds: [],
            captainId: "",
            wicketkeeperId: ""
        },

        teamB: {
            playerIds: [],
            captainId: "",
            wicketkeeperId: ""
        },

        toss: {
            winnerTeamId: "",
            decision: ""
        }
    };
}

export function validatePlayingXI(
    selection,
    squad,
    requiredPlayers,
    teamName
) {

    if (!Array.isArray(selection.playerIds)) {
        throw new Error("Invalid player selection.");
    }

    const uniqueIds = new Set(selection.playerIds);

    if (uniqueIds.size !== selection.playerIds.length) {
        throw new Error(
            `${teamName}: Duplicate players selected.`
        );
    }

    if (selection.playerIds.length !== requiredPlayers) {
        throw new Error(
            `${teamName}: Select exactly ${requiredPlayers} players.`
        );
    }

    const availableIds = new Set(
        squad.map(player => player.id)
    );

    for (const id of selection.playerIds) {

        if (!availableIds.has(id)) {
            throw new Error(
                `${teamName}: A selected player is not in the squad.`
            );
        }
    }

    if (!uniqueIds.has(selection.captainId)) {
        throw new Error(
            `${teamName}: Select a captain from the playing squad.`
        );
    }

    if (!uniqueIds.has(selection.wicketkeeperId)) {
        throw new Error(
            `${teamName}: Select a wicketkeeper from the playing squad.`
        );
    }

    return true;
}

export function createPlayingXISnapshot(
    team,
    squad,
    selection
) {

    return {
        teamId: team.id,

        teamName: team.name,

        captainId: selection.captainId,

        wicketkeeperId: selection.wicketkeeperId,

        players: selection.playerIds.map(id => {

            const player = squad.find(
                item => item.id === id
            );

            return {
                id: player.id,
                name: player.name,
                role: player.role || "",
                isCaptain: id === selection.captainId,
                isWicketkeeper:
                    id === selection.wicketkeeperId
            };
        })
    };
}

export function validateToss(match, toss) {

    const winnerTeamId = Number(toss.winnerTeamId);

    if (
        ![match.teamAId, match.teamBId]
            .includes(winnerTeamId)
    ) {
        throw new Error("Select the toss winner.");
    }

    if (!["bat", "bowl"].includes(toss.decision)) {
        throw new Error("Select batting or bowling.");
    }

    const otherTeamId =
        winnerTeamId === match.teamAId
            ? match.teamBId
            : match.teamAId;

    return {
        winnerTeamId,

        decision: toss.decision,

        battingFirstTeamId:
            toss.decision === "bat"
                ? winnerTeamId
                : otherTeamId,

        bowlingFirstTeamId:
            toss.decision === "bowl"
                ? winnerTeamId
                : otherTeamId
    };
}

export function buildMatchSetup({
    match,
    tournament,
    tournamentVersion,
    draft,
    teamA,
    teamB,
    squadA,
    squadB
}) {

    if (!match || match.status !== "scheduled") {
        throw new Error(
            "Only scheduled matches can be started."
        );
    }

    if (!teamA || !teamB) {
        throw new Error("Match teams are unavailable.");
    }

    const overrides = {};

    if (tournament.matchRules.allowMatchOverrides) {

        overrides.matchRules = draft.matchRules;
        overrides.extrasRules = draft.extrasRules;
        overrides.powerplayRules = draft.powerplayRules;
    }

    const rulesSnapshot = createMatchRulesSnapshot(
        tournament,
        overrides,
        tournamentVersion
    );

    const requiredPlayers =
        rulesSnapshot.matchRules.playingXI;

    validatePlayingXI(
        draft.teamA,
        squadA,
        requiredPlayers,
        teamA.name
    );

    validatePlayingXI(
        draft.teamB,
        squadB,
        requiredPlayers,
        teamB.name
    );

    const allSelected = [
        ...draft.teamA.playerIds,
        ...draft.teamB.playerIds
    ];

    if (
        new Set(allSelected).size !==
        allSelected.length
    ) {
        throw new Error(
            "A player cannot represent both teams."
        );
    }

    const toss = validateToss(
        match,
        draft.toss
    );

    return {
        rulesSnapshot,

        playingXI: {

            teamA: createPlayingXISnapshot(
                teamA,
                squadA,
                draft.teamA
            ),

            teamB: createPlayingXISnapshot(
                teamB,
                squadB,
                draft.teamB
            )
        },

        toss
    };
}