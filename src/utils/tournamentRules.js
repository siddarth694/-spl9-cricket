import { SEASON_NUMBER, SEASON_ID, seasonId } from "./season.js";
export const TOURNAMENT_ID = SEASON_ID;

export const SCHEMA_VERSION = 1;

export const TOURNAMENT_FORMATS = [
    { value: "custom", label: "Custom Fixtures" },
    { value: "round-robin", label: "Round Robin" },
    { value: "knockout", label: "Knockout" },
    { value: "groups", label: "Groups and Playoffs" }
];

export const PLAYOFF_FORMATS = [
    { value: "final", label: "Direct Final" },
    { value: "semifinals", label: "Semifinals and Final" },
    { value: "custom", label: "Custom Playoffs" },
    { value: "none", label: "No Playoffs" }
];

export const TIE_RULES = [
    { value: "super-over", label: "Super Over" },
    { value: "shared", label: "Shared Points" },
    { value: "manual", label: "Administrator Decision" }
];

export const POWERPLAY_TYPES = [
    { value: "mandatory", label: "Mandatory Powerplay" },
    { value: "batting", label: "Batting-selected Powerplay" },
    { value: "bowling", label: "Bowling-selected Powerplay" }
];

export const DEFAULT_TOURNAMENT = {
    id: TOURNAMENT_ID,

    name: "Suraiahpalli Premier League",
    shortName: "SPL",
    season: SEASON_NUMBER,

    format: "custom",
    playoffFormat: "final",

    matchRules: {
        overs: 10,
        playingXI: 11,
        maxOversPerBowler: 2,
        ballsPerOver: 6,
        inningsPerTeam: 1,
        allowMatchOverrides: true
    },

    pointsRules: {
        win: 2,
        loss: 0,
        tie: 1,
        noResult: 1,
        tieResolution: "super-over",
        enableNRR: true
    },

    extrasRules: {
        wideRuns: 1,
        noBallRuns: 1,
        wideExtraBall: true,
        noBallExtraBall: true,
        freeHit: true,
        byes: true,
        legByes: true
    },

    powerplayRules: {
        enabled: true,

        normalMaxFieldersOutside: 5,

        phases: [
            {
                id: "pp1",
                name: "Powerplay 1",
                type: "mandatory",
                startOver: 1,
                endOver: 3,
                duration: 3,
                maxFieldersOutside: 2
            }
        ]
    },

    interruptionRules: {
        allowResume: true,
        allowRestart: true,
        allowReschedule: true,
        allowNoResult: true
    },

    features: {
        liveScores: true,
        playerStats: true,
        achievements: true,
        upcomingMilestones: true,
        celebrations: true,
        smartNRR: true,
        playerOfMatch: true
    }
};

function clone(value) {
    return JSON.parse(JSON.stringify(value));
}

export function createDefaultTournament(number = SEASON_NUMBER) {
    return {...clone(DEFAULT_TOURNAMENT), id: seasonId(number), season: number};
}

export function normalizeTournament(input = {}) {

    const defaults = createDefaultTournament(input.season ?? SEASON_NUMBER);

    return {
        ...defaults,
        ...input,

        id: defaults.id,

        matchRules: {
            ...defaults.matchRules,
            ...input.matchRules
        },

        pointsRules: {
            ...defaults.pointsRules,
            ...input.pointsRules
        },

        extrasRules: {
            ...defaults.extrasRules,
            ...input.extrasRules
        },

        powerplayRules: {
            ...defaults.powerplayRules,
            ...input.powerplayRules,

            phases: clone(
                input.powerplayRules?.phases ??
                defaults.powerplayRules.phases
            )
        },

        interruptionRules: {
            ...defaults.interruptionRules,
            ...input.interruptionRules
        },

        features: {
            ...defaults.features,
            ...input.features
        }
    };
}

function validateInteger(value, min, max, label) {

    if (
        !Number.isSafeInteger(value) ||
        value < min ||
        value > max
    ) {
        throw new Error(
            `${label} must be between ${min} and ${max}.`
        );
    }
}

function validateBoolean(value, label) {

    if (typeof value !== "boolean") {
        throw new Error(
            `${label} must be true or false.`
        );
    }
}

function validateOption(value, options, label) {

    if (!options.some(option => option.value === value)) {
        throw new Error(`Invalid ${label}.`);
    }
}

function validateName(value, max, label) {

    if (
        typeof value !== "string" ||
        !value.trim() ||
        value.trim().length > max
    ) {
        throw new Error(
            `${label} must contain 1–${max} characters.`
        );
    }
}

// POWERPLAY VALIDATION

export function validatePowerplayRules(
    powerplay,
    match
) {

    if (
        !powerplay ||
        typeof powerplay !== "object"
    ) {
        throw new Error(
            "Powerplay settings are missing."
        );
    }

    validateBoolean(
        powerplay.enabled,
        "Powerplay enabled"
    );

    if (!Array.isArray(powerplay.phases)) {
        throw new Error(
            "Invalid Powerplay phases."
        );
    }

    if (!powerplay.enabled) {
        return true;
    }

    const maxFielders = Math.max(
        0,
        match.playingXI - 2
    );

    validateInteger(
        powerplay.normalMaxFieldersOutside,
        0,
        maxFielders,
        "Normal fielding restriction"
    );

    if (powerplay.phases.length === 0) {
        throw new Error(
            "Add at least one Powerplay phase."
        );
    }

    if (powerplay.phases.length > match.overs) {
        throw new Error(
            "Too many Powerplay phases."
        );
    }

    const usedIds = new Set();

    const phases = [];

    for (const phase of powerplay.phases) {

        validateName(
            phase.id,
            100,
            "Powerplay ID"
        );

        if (usedIds.has(phase.id)) {
            throw new Error(
                "Duplicate Powerplay ID."
            );
        }

        usedIds.add(phase.id);

        validateName(
            phase.name,
            50,
            "Powerplay name"
        );

        validateOption(
            phase.type,
            POWERPLAY_TYPES,
            "Powerplay type"
        );

        validateInteger(
            phase.startOver,
            1,
            match.overs,
            `${phase.name} start over`
        );

        validateInteger(
            phase.endOver,
            phase.startOver,
            match.overs,
            `${phase.name} end over`
        );

        validateInteger(
            phase.maxFieldersOutside,
            0,
            powerplay.normalMaxFieldersOutside,
            `${phase.name} maximum fielders outside`
        );

        const windowSize =
            phase.endOver - phase.startOver + 1;

        if (phase.type !== "mandatory") {

            validateInteger(
                phase.duration,
                1,
                windowSize,
                `${phase.name} duration`
            );
        }

        phases.push({
            ...phase,

            duration:
                phase.type === "mandatory"
                    ? windowSize
                    : phase.duration
        });
    }

    // Keep all configured Powerplay windows separate.
    // This prevents conflicting fielding restrictions.

    const sorted = [...phases].sort(
        (a, b) => a.startOver - b.startOver
    );

    for (let i = 1; i < sorted.length; i++) {

        const previous = sorted[i - 1];
        const current = sorted[i];

        if (
            current.startOver <= previous.endOver
        ) {
            throw new Error(
                `${previous.name} and ${current.name} have overlapping over ranges.`
            );
        }
    }

    const totalPowerplayOvers = phases.reduce(
        (total, phase) =>
            total + phase.duration,
        0
    );

    if (totalPowerplayOvers > match.overs) {
        throw new Error(
            "Total Powerplay overs cannot exceed match overs."
        );
    }

    return true;
}

// COMPLETE TOURNAMENT VALIDATION

export function validateTournament(data) {

    if (!data || typeof data !== "object") {
        throw new Error(
            "Invalid tournament settings."
        );
    }

    if (data.id !== seasonId(data.season)) {
        throw new Error(
            "Invalid tournament ID."
        );
    }

    validateName(
        data.name,
        100,
        "Tournament name"
    );

    validateName(
        data.shortName,
        15,
        "Short name"
    );

    if (!Number.isSafeInteger(data.season) || data.season < 1) {
        throw new Error(
            "Invalid season number."
        );
    }

    validateOption(
        data.format,
        TOURNAMENT_FORMATS,
        "tournament format"
    );

    validateOption(
        data.playoffFormat,
        PLAYOFF_FORMATS,
        "playoff format"
    );

    const match = data.matchRules;
    const points = data.pointsRules;
    const extras = data.extrasRules;
    const powerplay = data.powerplayRules;
    const interruption = data.interruptionRules;
    const features = data.features;

    if (
        !match ||
        !points ||
        !extras ||
        !powerplay ||
        !interruption ||
        !features
    ) {
        throw new Error(
            "Tournament rule sections are missing."
        );
    }

    validateInteger(
        match.overs,
        1,
        50,
        "Match overs"
    );

    validateInteger(
        match.playingXI,
        2,
        11,
        "Playing squad size"
    );

    validateInteger(
        match.maxOversPerBowler,
        1,
        match.overs,
        "Maximum overs per bowler"
    );

    if (match.ballsPerOver !== 6) {
        throw new Error(
            "Only six-ball overs are currently supported."
        );
    }

    if (match.inningsPerTeam !== 1) {
        throw new Error(
            "Only single-innings cricket is currently supported."
        );
    }

    const possibleBowlers =
        match.playingXI - 1;

    if (
        possibleBowlers *
        match.maxOversPerBowler <
        match.overs
    ) {
        throw new Error(
            "The bowling limit is too low to complete the innings."
        );
    }

    validateBoolean(
        match.allowMatchOverrides,
        "Match overrides"
    );

    for (const key of [
        "win",
        "loss",
        "tie",
        "noResult"
    ]) {
        validateInteger(
            points[key],
            0,
            100,
            `${key} points`
        );
    }

    if (
        points.win < points.loss ||
        points.win < points.tie ||
        points.win < points.noResult
    ) {
        throw new Error(
            "Win points cannot be lower than other result points."
        );
    }

    validateOption(
        points.tieResolution,
        TIE_RULES,
        "tie resolution"
    );

    validateBoolean(
        points.enableNRR,
        "Net Run Rate"
    );

    validateInteger(
        extras.wideRuns,
        1,
        10,
        "Wide penalty runs"
    );

    validateInteger(
        extras.noBallRuns,
        1,
        10,
        "No-ball penalty runs"
    );

    for (const key of [
        "wideExtraBall",
        "noBallExtraBall",
        "freeHit",
        "byes",
        "legByes"
    ]) {
        validateBoolean(
            extras[key],
            key
        );
    }

    // Validate Powerplay configuration.

    validatePowerplayRules(
        powerplay,
        match
    );

    for (
        const key of Object.keys(
            DEFAULT_TOURNAMENT.interruptionRules
        )
    ) {
        validateBoolean(
            interruption[key],
            key
        );
    }

    if (
        !interruption.allowResume &&
        !interruption.allowRestart &&
        !interruption.allowReschedule &&
        !interruption.allowNoResult
    ) {
        throw new Error(
            "Enable at least one interrupted-match resolution."
        );
    }

    for (
        const key of Object.keys(
            DEFAULT_TOURNAMENT.features
        )
    ) {
        validateBoolean(
            features[key],
            key
        );
    }

    if (
        features.smartNRR &&
        !points.enableNRR
    ) {
        throw new Error(
            "Smart NRR requires Net Run Rate to be enabled."
        );
    }

    return true;
}

// CREATE MATCH RULES SNAPSHOT

export function createMatchRulesSnapshot(
    tournament,
    overrides = {},
    settingsVersion = null
) {

    validateTournament(tournament);

    if (
        Object.keys(overrides).length > 0 &&
        !tournament.matchRules.allowMatchOverrides
    ) {
        throw new Error(
            "Match-level overrides are disabled."
        );
    }

    const allowedSections = [
        "matchRules",
        "pointsRules",
        "extrasRules",
        "powerplayRules",
        "interruptionRules"
    ];

    for (const section of Object.keys(overrides)) {

        if (!allowedSections.includes(section)) {
            throw new Error(
                `Unsupported override section: ${section}`
            );
        }

        if (
            !overrides[section] ||
            typeof overrides[section] !== "object" ||
            Array.isArray(overrides[section])
        ) {
            throw new Error(
                `Invalid override section: ${section}`
            );
        }

        for (
            const key of Object.keys(
                overrides[section]
            )
        ) {

            if (
                !Object.hasOwn(
                    tournament[section],
                    key
                )
            ) {
                throw new Error(
                    `Unsupported rule override: ${key}`
                );
            }
        }
    }

    const resolved = normalizeTournament({

        ...tournament,

        matchRules: {
            ...tournament.matchRules,
            ...overrides.matchRules
        },

        pointsRules: {
            ...tournament.pointsRules,
            ...overrides.pointsRules
        },

        extrasRules: {
            ...tournament.extrasRules,
            ...overrides.extrasRules
        },

        powerplayRules: {
            ...tournament.powerplayRules,
            ...overrides.powerplayRules
        },

        interruptionRules: {
            ...tournament.interruptionRules,
            ...overrides.interruptionRules
        }
    });

    validateTournament(resolved);

    const powerplayRules = clone(
        resolved.powerplayRules
    );

    if (powerplayRules.enabled) {

        powerplayRules.phases =
            powerplayRules.phases.map(phase => ({
                ...phase,

                duration:
                    phase.type === "mandatory"
                        ? phase.endOver -
                          phase.startOver + 1
                        : phase.duration
            }));
    }

    return clone({

        tournamentId: tournament.id,
        season: tournament.season,

        settingsVersion,

        schemaVersion: SCHEMA_VERSION,

        matchRules: resolved.matchRules,

        pointsRules: resolved.pointsRules,

        extrasRules: resolved.extrasRules,

        powerplayRules,

        interruptionRules:
            resolved.interruptionRules,

        capturedAt:
            new Date().toISOString()
    });
}

// POWERPLAY SUMMARY

export function getTotalPowerplayOvers(
    powerplayRules
) {

    if (!powerplayRules?.enabled) {
        return 0;
    }

    return powerplayRules.phases.reduce(
        (total, phase) => {

            const duration =
                phase.type === "mandatory"
                    ? Number(phase.endOver) -
                      Number(phase.startOver) + 1
                    : Number(phase.duration);

            return total + (
                Number.isFinite(duration)
                    ? Math.max(0, duration)
                    : 0
            );
        },
        0
    );
}