import { SEASON_NUMBER, SEASON_ID, seasonId } from "./season.js";
export const MATCH_SCHEMA_VERSION = 1;

export const MATCH_TOURNAMENT_ID = SEASON_ID;

export const MATCH_STAGES = [
    { value: "league", label: "League Match" },
    { value: "semifinal", label: "Semifinal" },
    { value: "final", label: "Final" },
    { value: "friendly", label: "Friendly Match" },
    { value: "custom", label: "Custom Match" }
];

export const MATCH_STATUSES = {
    scheduled: "Scheduled",
    postponed: "Postponed",
    cancelled: "Cancelled",
    live: "Live",
    completed: "Completed",
    interrupted: "Interrupted",
    abandoned: "Abandoned",
    noResult: "No Result"
};

export function getStageLabel(stage) {

    return MATCH_STAGES.find(
        item => item.value === stage
    )?.label || stage;
}

export function getStatusLabel(status) {

    return MATCH_STATUSES[status] || status;
}

export function getNextMatchNumber(matches) {

    return Math.max(
        0,
        ...matches.map(
            match => Number(match.matchNumber) || 0
        )
    ) + 1;
}

// All SPL match scheduling uses Indian Standard Time.

export function toScheduledISO(localDateTime) {

    if (
        typeof localDateTime !== "string" ||
        !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(localDateTime)
    ) {
        throw new Error("Select a valid match date and time.");
    }

    const date = new Date(
        `${localDateTime}:00+05:30`
    );

    if (
        Number.isNaN(date.getTime()) ||
        toLocalDateTime(date.toISOString()) !== localDateTime
    ) {
        throw new Error("Invalid match date and time.");
    }

    return date.toISOString();
}

export function toLocalDateTime(isoDate) {

    const date = new Date(isoDate);

    if (Number.isNaN(date.getTime())) {
        return "";
    }

    return new Date(
        date.getTime() + 330 * 60 * 1000
    ).toISOString().slice(0, 16);
}

export function formatMatchDate(isoDate) {

    const date = new Date(isoDate);

    if (Number.isNaN(date.getTime())) {
        return "Date unavailable";
    }

    return new Intl.DateTimeFormat("en-IN", {
        timeZone: "Asia/Kolkata",
        weekday: "short",
        day: "numeric",
        month: "short",
        year: "numeric"
    }).format(date);
}

export function formatMatchTime(isoDate) {

    const date = new Date(isoDate);

    if (Number.isNaN(date.getTime())) {
        return "Time unavailable";
    }

    return new Intl.DateTimeFormat("en-IN", {
        timeZone: "Asia/Kolkata",
        hour: "numeric",
        minute: "2-digit",
        hour12: true
    }).format(date) + " IST";
}

export function validateDuration(value = 180) {
    const minutes = Number(value);
    if (!Number.isInteger(minutes) || minutes < 15 || minutes > 720) throw new Error("Match duration must be 15–720 minutes.");
    return minutes;
}

export function createMatchDraft(matches = []) {

    return {
        matchNumber: getNextMatchNumber(matches),
        title: "",
        teamAId: "",
        teamBId: "",
        stage: "league",
        dateTime: toLocalDateTime(
            new Date(Date.now() + 60 * 60 * 1000).toISOString()
        ),
        venue: "",
        durationMinutes: 180,
        notes: ""
    };
}

export function validateReason(reason) {

    const value = String(reason || "").trim();

    if (value.length < 3 || value.length > 300) {
        throw new Error(
            "Reason must contain 3–300 characters."
        );
    }

    return value;
}

export function validateMatchDraft(draft, teams) {

    if (
        !Number.isSafeInteger(Number(draft.matchNumber)) ||
        Number(draft.matchNumber) < 1
    ) {
        throw new Error("Enter a valid match number.");
    }

    if (
        draft.teamAId === "" ||
        draft.teamBId === ""
    ) {
        throw new Error("Select both teams.");
    }

    const teamAId = Number(draft.teamAId);
    const teamBId = Number(draft.teamBId);

    if (teamAId === teamBId) {
        throw new Error(
            "A team cannot play against itself."
        );
    }

    if (
        !teams.some(team => team.id === teamAId) ||
        !teams.some(team => team.id === teamBId)
    ) {
        throw new Error("One or both teams are invalid.");
    }

    if (
        !MATCH_STAGES.some(
            stage => stage.value === draft.stage
        )
    ) {
        throw new Error("Select a valid match stage.");
    }

    const venue = String(draft.venue || "").trim();

    if (!venue || venue.length > 150) {
        throw new Error(
            "Venue must contain 1–150 characters."
        );
    }

    const title = String(draft.title || "").trim();

    if (title.length > 100) {
        throw new Error(
            "Match title cannot exceed 100 characters."
        );
    }

    const notes = String(draft.notes || "").trim();

    if (notes.length > 500) {
        throw new Error(
            "Notes cannot exceed 500 characters."
        );
    }

    return {
        matchNumber: Number(draft.matchNumber),
        title,
        teamAId,
        teamBId,
        stage: draft.stage,
        scheduledAt: toScheduledISO(draft.dateTime),
        durationMinutes: validateDuration(draft.durationMinutes),
        venue,
        notes
    };
}

export function validateScheduleConflict(
    candidate,
    matches,
    excludedId = null
) {

    const others = matches.filter(
        match => match.id !== excludedId
    );

    if (
        others.some(
            match =>
                match.matchNumber === candidate.matchNumber
        )
    ) {
        throw new Error(
            `Match number ${candidate.matchNumber} already exists.`
        );
    }

    const activeMatches = others.filter(
        match =>
            match.status !== "cancelled" &&
            match.status !== "postponed"
    );

    const conflict = activeMatches.find(match => {

        const start = Date.parse(candidate.scheduledAt);
        const otherStart = Date.parse(match.scheduledAt);
        const end = start + validateDuration(candidate.durationMinutes) * 60000;
        const otherEnd = otherStart + validateDuration(match.durationMinutes) * 60000;
        if (!(start < otherEnd && otherStart < end)) {
            return false;
        }

        const sameTeam = [
            match.teamAId,
            match.teamBId
        ].some(id =>
            id === candidate.teamAId ||
            id === candidate.teamBId
        );

        const sameVenue =
            match.venue.trim().toLowerCase() ===
            candidate.venue.trim().toLowerCase();

        return sameTeam || sameVenue;
    });

    if (conflict) {
        throw new Error(
            `Schedule conflicts with Match ${conflict.matchNumber}.`
        );
    }
}

export function createMatchRecord(
    id,
    prepared,
    source = "manual",
    season = SEASON_NUMBER
) {

    return {
        ...prepared,
        id,
        tournamentId: seasonId(season),
        season,
        schemaVersion: MATCH_SCHEMA_VERSION,

        source,
        status: "scheduled",
        version: 1,

        rulesSnapshot: null,
        playingXI: null,
        toss: null,
        result: null,

        interruption: null,

        history: []
    };
}

export function sortMatches(matches) {

    return [...matches].sort((a, b) => {

        const difference =
            new Date(a.scheduledAt).getTime() -
            new Date(b.scheduledAt).getTime();

        return difference ||
            a.matchNumber - b.matchNumber;
    });
}

// Circle method round-robin fixture generation.
// Supports odd and even team counts.

export function generateRoundRobin(
    teams,
    options,
    existingMatches = [],
    season = SEASON_NUMBER
) {

    if (teams.length < 2 || teams.length > 20) {
        throw new Error(
            "Round-robin requires 2–20 teams."
        );
    }

    const durationMinutes = validateDuration(options.durationMinutes ?? options.gapMinutes);
    const legs = Number(options.legs);
    const gapMinutes = Number(options.gapMinutes);
    const matchesPerDay = Number(options.matchesPerDay);

    if (![1, 2].includes(legs)) {
        throw new Error(
            "Select single or double round-robin."
        );
    }

    if (
        !Number.isSafeInteger(gapMinutes) ||
        gapMinutes < 15 ||
        gapMinutes > 720
    ) {
        throw new Error(
            "Match interval must be 15–720 minutes."
        );
    }

    if (
        !Number.isSafeInteger(matchesPerDay) ||
        matchesPerDay < 1 ||
        matchesPerDay > 20
    ) {
        throw new Error(
            "Matches per day must be 1–20."
        );
    }

    const venue = String(options.venue || "").trim();

    if (!venue || venue.length > 150) {
        throw new Error("Enter a valid venue.");
    }

    const startISO = toScheduledISO(
        options.dateTime
    );

    const start = new Date(startISO);

    const firstTime =
        Number(options.dateTime.slice(11, 13)) * 60 +
        Number(options.dateTime.slice(14, 16));

    if (
        firstTime +
        (matchesPerDay - 1) * gapMinutes >= 1440
    ) {
        throw new Error(
            "Daily match slots extend beyond midnight."
        );
    }

    const rotation = teams.map(team => team.id);

    if (rotation.length % 2 !== 0) {
        rotation.push(null);
    }

    const pairs = [];

    for (
        let round = 0;
        round < rotation.length - 1;
        round++
    ) {

        for (
            let i = 0;
            i < rotation.length / 2;
            i++
        ) {

            const a = rotation[i];

            const b =
                rotation[rotation.length - 1 - i];

            if (a !== null && b !== null) {

                pairs.push({
                    teamAId: a,
                    teamBId: b,
                    round: round + 1
                });
            }
        }

        rotation.splice(
            1,
            0,
            rotation.pop()
        );
    }

    const fixtures = [];

    let matchNumber =
        getNextMatchNumber(existingMatches);

    for (let leg = 1; leg <= legs; leg++) {

        for (const pair of pairs) {

            const index = fixtures.length;

            const day = Math.floor(
                index / matchesPerDay
            );

            const slot = index % matchesPerDay;

            const scheduledAt = new Date(
                start.getTime() +
                day * 86400000 +
                slot * gapMinutes * 60000
            ).toISOString();

            const teamAId =
                leg === 1
                    ? pair.teamAId
                    : pair.teamBId;

            const teamBId =
                leg === 1
                    ? pair.teamBId
                    : pair.teamAId;

            const sortedIds = [
                teamAId,
                teamBId
            ].sort((a, b) => a - b);

            const id =
                `${seasonId(season)}_rr_${sortedIds.join("_")}_${leg}`;

            const prepared = {
                matchNumber: matchNumber++,
                title: "",
                teamAId,
                teamBId,
                stage: "league",
                scheduledAt,
                durationMinutes,
                venue,
                notes: `Round ${pair.round}, Leg ${leg}`
            };

            validateScheduleConflict(
                prepared,
                [...existingMatches, ...fixtures]
            );

            fixtures.push(
                createMatchRecord(
                    id,
                    prepared,
                    "round-robin",
                    season
                )
            );
        }
    }

    return fixtures;
}