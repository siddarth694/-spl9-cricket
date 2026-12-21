import { automaticDls, dlsMinimumOvers } from "./automaticDls.js";
import {
    calculateDelivery,
    prepareRunOut,
    prepareStrikeChange,
    prepareShot
} from "./scoringEngine.js";

import {
    formatOvers,
    getRunRate,
    getRequiredRunRate,
    getStrikeRate,
    getEconomy
} from "./scoringRules.js";

import {
    validateRetirement,
    validateRetiredBatterReturn,
    validateTimedOut,
    getDismissalDescription
} from "./retirementRules.js";

import {
    validateRunDeduction,
    validateDeductionEnds
} from "./runDeductionEngine.js";

import {
    validateOverthrow
} from "./overthrowEngine.js";

import {
    validateDeadBallDecision
} from "./deadBallEngine.js";

export const INNINGS_SCHEMA_VERSION = 1;

function clone(value) {
    return JSON.parse(JSON.stringify(value));
}

function requireCondition(condition, message) {
    if (!condition) {
        throw new Error(message);
    }
}

// ========================================
// TEAM AND PLAYER MANAGEMENT
// ========================================

export function getMatchTeam(match, teamId) {
    const teams = [
        match.playingXI?.teamA,
        match.playingXI?.teamB
    ];

    const team = teams.find(
        item => item && item.teamId === teamId
    );

    if (!team) {
        throw new Error("Match team not found.");
    }

    return team;
}

function createBattingStats(player) {
    return {
        playerId: player.id,
        name: player.name,

        runs: 0,
        balls: 0,

        fours: 0,
        sixes: 0,
        dots: 0,

        status: "yet-to-bat",
        dismissal: null
    };
}

function createBowlingStats(player) {
    return {
        playerId: player.id,
        name: player.name,

        balls: 0,
        runs: 0,
        wickets: 0,

        maidens: 0,
        dots: 0,

        wides: 0,
        noBalls: 0
    };
}

function createFieldingStats(player) {
    return {
        playerId: player.id,
        name: player.name,

        catches: 0,
        stumpings: 0,

        runOuts: 0,
        directHitRunOuts: 0,
        assistedRunOuts: 0
    };
}

// ========================================
// CREATE INNINGS
// ========================================

export function createInnings(
    match,
    battingTeamId,
    bowlingTeamId,
    inningsNumber,
    target = null
) {
    const battingTeam = getMatchTeam(
        match,
        battingTeamId
    );

    const bowlingTeam = getMatchTeam(
        match,
        bowlingTeamId
    );

    const rules = match.rulesSnapshot.matchRules;

    // SUPER_OVER_ENGINE_B1

    const battingNomination =
        match.superOver?.nominations?.find(
            item => item.teamId === battingTeamId
        );

    const battingPlayers = match.superOver
        ? battingTeam.players.filter(player =>
            battingNomination?.batterIds.includes(player.id)
        )
        : battingTeam.players;

    if (match.superOver) {
        requireCondition(
            battingPlayers.length === 3,
            "Super Over requires three nominated batsmen."
        );
    }

    const batting = Object.fromEntries(
        battingPlayers.map(player => [
            player.id,
            createBattingStats(player)
        ])
    );

    const bowling = Object.fromEntries(
        bowlingTeam.players.map(player => [
            player.id,
            createBowlingStats(player)
        ])
    );

    const fielding = Object.fromEntries(
        bowlingTeam.players.map(player => [
            player.id,
            createFieldingStats(player)
        ])
    );

    return {
        number: inningsNumber,

        battingTeamId,
        bowlingTeamId,

        battingTeamName: battingTeam.teamName,
        bowlingTeamName: bowlingTeam.teamName,

        target,

        runs: 0,
        wickets: 0,
        legalBalls: 0,

        ballsPerOver: rules.ballsPerOver ?? 6,

        maxBalls:
            rules.overs * (rules.ballsPerOver ?? 6),

        maxWickets: match.superOver
            ? 2
            : battingTeam.players.length - 1,

        extras: {
            wides: 0,
            noBalls: 0,
            byes: 0,
            legByes: 0
        },

        batting,
        bowling,
        fielding,

        battingOrder: [],

        strikerId: null,
        nonStrikerId: null,

        bowlerId: null,
        previousBowlerId: null,

        wicketkeeperId:
            bowlingTeam.wicketkeeperId ?? null,

        freeHit: false,

        currentOver: [],
        completedOvers: [],

        currentOverBowlerRuns: 0,

        deliveries: [],
        fallOfWickets: [],
        umpireDecisions: [],

        pendingBatterEnd: null,
        pendingBatterReason: null,

        retirementHistory: [],

        status: "awaiting-openers",
        endReason: null
    };
}

// ========================================
// INITIAL MATCH STATE
// ========================================

export function createInitialScore(match) {
    requireCondition(
        match.rulesSnapshot,
        "Match rules are missing."
    );

    requireCondition(
        match.playingXI,
        "Playing XI is missing."
    );

    requireCondition(
        match.toss,
        "Toss details are missing."
    );

    const battingTeamId =
        match.toss.battingFirstTeamId;

    const bowlingTeamId =
        match.toss.bowlingFirstTeamId;

    requireCondition(
        battingTeamId !== bowlingTeamId,
        "Batting and bowling teams must be different."
    );

    return {
        schemaVersion: INNINGS_SCHEMA_VERSION,

        matchId: match.id,

        innings: [
            createInnings(
                match,
                battingTeamId,
                bowlingTeamId,
                1
            )
        ],

        currentInnings: 0,

        status: "awaiting-openers",

        result: null
    };
}

export function getCurrentInnings(state) {
    return state.innings[state.currentInnings];
}

// ========================================
// BATTER AND BOWLER VALIDATION
// ========================================

function validateNewBatter(innings, playerId) {
    const player = innings.batting[playerId];

    requireCondition(
        player,
        "Selected batsman is not in the Playing XI."
    );

    requireCondition(
        player.status === "yet-to-bat",
        "This batsman is not available to bat."
    );

    return player;
}

export function getEligibleBatters(innings) {
    return Object.values(innings.batting).filter(
        player => player.status === "yet-to-bat"
    );
}

export function getEligibleReturningBatters(innings) {
    if (
        innings.status !== "awaiting-batter" ||
        innings.pendingBatterReason !== "wicket"
    ) {
        return [];
    }

    return Object.values(innings.batting).filter(
        player => player.status === "retired-hurt"
    );
}

export function getEligibleBowlers(match, innings) {
    const rules = match.rulesSnapshot.matchRules;

    const maxBalls =
        rules.maxOversPerBowler * innings.ballsPerOver;

    const nomination =
        match.superOver?.nominations?.find(
            item => item.teamId === innings.bowlingTeamId
        );

    return Object.values(innings.bowling).filter(
        player =>
            (!match.superOver ||
                player.playerId === nomination?.bowlerId) &&
            player.playerId !== innings.previousBowlerId &&
            !(innings.unavailableBowlers ?? [])
                .includes(player.playerId) &&
            player.balls < maxBalls
    );
}

function validateBowler(match, innings, playerId) {
    const eligible = getEligibleBowlers(
        match,
        innings
    );

    requireCondition(
        eligible.some(
            player => player.playerId === playerId
        ),
        "Bowler is not eligible for this over."
    );
}

function activateBatter(innings, playerId) {
    const player = validateNewBatter(
        innings,
        playerId
    );

    player.status = "batting";

    if (!innings.battingOrder.includes(playerId)) {
        innings.battingOrder.push(playerId);
    }
}

function swapStrike(innings) {
    const previousStriker = innings.strikerId;

    innings.strikerId = innings.nonStrikerId;

    innings.nonStrikerId = previousStriker;
}

// ========================================
// SELECT OPENERS
// ========================================

function selectOpeners(match, innings, event) {
    requireCondition(
        innings.status === "awaiting-openers",
        "Opening batsmen are already selected."
    );

    const {
        strikerId,
        nonStrikerId,
        bowlerId
    } = event;

    requireCondition(
        strikerId !== nonStrikerId,
        "Select two different batsmen."
    );

    validateNewBatter(innings, strikerId);

    validateNewBatter(innings, nonStrikerId);

    validateBowler(match, innings, bowlerId);

    activateBatter(innings, strikerId);

    activateBatter(innings, nonStrikerId);

    innings.strikerId = strikerId;

    innings.nonStrikerId = nonStrikerId;

    innings.bowlerId = bowlerId;

    innings.status = "scoring";
}

// ========================================
// SELECT NEXT BATTER
// ========================================

function selectNextBatter(innings, event) {
    requireCondition(
        innings.status === "awaiting-batter",
        "A new batsman is not required."
    );

    const end = innings.pendingBatterEnd;

    requireCondition(
        ["striker", "non-striker"].includes(end),
        "Vacant batting end is invalid."
    );

    const key =
        end === "striker"
            ? "strikerId"
            : "nonStrikerId";

    requireCondition(
        innings[key] === null,
        "The batting end is already occupied."
    );

    activateBatter(
        innings,
        event.playerId
    );

    innings[key] = event.playerId;

    innings.pendingBatterEnd = null;
    innings.pendingBatterReason = null;

    innings.status = innings.bowlerId
        ? "scoring"
        : "awaiting-bowler";
}

// ========================================
// SELECT NEXT BOWLER
// ========================================

function selectNextBowler(match, innings, event) {
    requireCondition(
        innings.status === "awaiting-bowler",
        "A new bowler is not required."
    );

    validateBowler(
        match,
        innings,
        event.playerId
    );

    innings.bowlerId = event.playerId;

    innings.status = "scoring";
}

// ========================================
// DISMISSAL VALIDATION
// ========================================

function prepareWicket(innings, event) {
    if (!event.wicket) {
        return null;
    }

    const wicket = clone(event.wicket);

    const {
        strikerId,
        nonStrikerId,
        bowlerId
    } = innings;

    const eligibleFielderIds =
        Object.keys(innings.fielding);

    requireCondition(
        [strikerId, nonStrikerId].includes(
            wicket.playerId
        ),
        "Dismissed batsman must be currently batting."
    );

    if (wicket.type === "run-out") {
        return prepareRunOut({
            strikerId,
            nonStrikerId,

            dismissedPlayerId: wicket.playerId,

            firstFielderId:
                wicket.firstFielderId ?? null,

            secondFielderId:
                wicket.secondFielderId ?? null,

            eligibleFielderIds,

            survivingBatterEnd:
                wicket.survivingBatterEnd,

            directHit:
                wicket.directHit ?? false,

            beforeDelivery:
                event.deliveryType === "before-delivery"
        });
    }

    if (wicket.type !== "obstructing-field") {
        requireCondition(
            wicket.playerId === strikerId,
            "This dismissal must involve the striker."
        );
    }

    let fielderId = wicket.fielderId ?? null;

    if (wicket.type === "caught-and-bowled") {
        fielderId = bowlerId;
    }

    if (
        ["caught-behind", "stumped"].includes(
            wicket.type
        )
    ) {
        fielderId = innings.wicketkeeperId;

        requireCondition(
            fielderId,
            "Wicketkeeper is not selected."
        );
    }

    if (
        [
            "caught",
            "caught-behind",
            "caught-and-bowled",
            "stumped"
        ].includes(wicket.type)
    ) {
        requireCondition(
            eligibleFielderIds.includes(fielderId),
            "Select a valid fielder."
        );
    } else {
        fielderId = null;
    }

    if (wicket.type === "obstructing-field") {
        requireCondition(
            ["striker", "non-striker"].includes(
                wicket.survivingBatterEnd
            ),
            "Select the surviving batsman's end."
        );

        wicket.survivingBatterId =
            wicket.playerId === strikerId
                ? nonStrikerId
                : strikerId;
    }

    return {
        ...wicket,

        fielderId,

        fielderIds: fielderId
            ? [fielderId]
            : []
    };
}

// ========================================
// FIELDING STATISTICS
// ========================================

function updateFieldingStats(innings, wicket) {
    if (!wicket) return;

    if (
        [
            "caught",
            "caught-behind",
            "caught-and-bowled"
        ].includes(wicket.type)
    ) {
        innings.fielding[
            wicket.fielderId
        ].catches++;
    }

    if (wicket.type === "stumped") {
        innings.fielding[
            wicket.fielderId
        ].stumpings++;
    }

    if (wicket.type === "run-out") {
        for (const id of wicket.fielderIds) {
            const player = innings.fielding[id];

            player.runOuts++;

            if (wicket.directHit) {
                player.directHitRunOuts++;
            } else if (wicket.fielderIds.length > 1) {
                player.assistedRunOuts++;
            }
        }
    }
}

// ========================================
// APPLY WICKET
// ========================================

function applyWicket(
    innings,
    wicket,
    delivery,
    event
) {
    const batter =
        innings.batting[wicket.playerId];

    batter.status = "out";

    batter.dismissal = {
        ...wicket,

        bowlerId: delivery.bowlerWicket
            ? innings.bowlerId
            : null,

        deliveryId: event.id ?? null,

        score: innings.runs,

        legalBalls: innings.legalBalls
    };

    innings.wickets++;
    innings.pendingBatterReason = "wicket";

    innings.fallOfWickets.push({
        wicketNumber: innings.wickets,

        playerId: batter.playerId,

        playerName: batter.name,

        score: innings.runs,

        overs: formatOvers(
            innings.legalBalls,
            innings.ballsPerOver
        ),

        dismissal: wicket.type
    });

    updateFieldingStats(innings, wicket);

    if (
        ["run-out", "obstructing-field"]
            .includes(wicket.type)
    ) {
        const survivorId =
            wicket.survivingBatterId;

        const survivorEnd =
            wicket.survivingBatterEnd;

        innings.strikerId =
            survivorEnd === "striker"
                ? survivorId
                : null;

        innings.nonStrikerId =
            survivorEnd === "non-striker"
                ? survivorId
                : null;

        return;
    }

    // Incoming batter occupies striker's end.
    // End-of-over rotation is handled separately.

    innings.strikerId = null;
}

// ========================================
// COMPLETE OVER
// ========================================

function completeOver(innings) {
    const bowler =
        innings.bowling[innings.bowlerId];

    if (
        innings.currentOverBowlerRuns === 0 &&
        !innings.splitOver
    ) {
        bowler.maidens++;
    }

    innings.completedOvers.push({
        number:
            innings.legalBalls / innings.ballsPerOver,

        bowlerId: innings.bowlerId,

        bowlerName: bowler.name,

        runs: innings.currentOver.reduce(
            (total, ball) => total + ball.totalRuns,
            0
        ),

        bowlerRuns:
            innings.currentOverBowlerRuns,

        deliveries: innings.currentOver
    });

    innings.previousBowlerId =
        innings.bowlerId;

    innings.bowlerId = null;

    innings.currentOver = [];

    innings.currentOverBowlerRuns = 0;
    innings.splitOver = false;

    swapStrike(innings);
}

// ========================================
// MATCH RESULT
// ========================================

function finishInnings(state, innings, reason) {
    innings.status = "completed";

    innings.endReason = reason;

    innings.pendingBatterEnd = null;
    innings.pendingBatterReason = null;

    if (innings.number === 1) {
        state.status = "innings-break";

        return;
    }

    const first = state.innings[0];

    const par = innings.target - 1;
    if (innings.runs > par) {
        state.result = {
            type: "win",

            winnerTeamId: innings.battingTeamId,

            winnerTeamName: innings.battingTeamName,

            margin:
                innings.maxWickets - innings.wickets,

            marginType: "wickets"
        };

        state.status = "completed";

    } else if (innings.runs < par) {
        state.result = {
            type: "win",

            winnerTeamId: first.battingTeamId,

            winnerTeamName: first.battingTeamName,

            margin: par - innings.runs,

            marginType: "runs"
        };

        state.status = "completed";

    } else {
        state.result = {
            type: "tie",

            teamAId: first.battingTeamId,

            teamBId: innings.battingTeamId
        };

        state.status = "tied";
    }
    if (innings.dls) state.result.dls = { ...innings.dls };
}

function checkInningsEnd(state, innings) {
    if (
        innings.target !== null &&
        innings.runs >= innings.target
    ) {
        finishInnings(
            state,
            innings,
            "target-reached"
        );

        return true;
    }

    if (innings.wickets >= innings.maxWickets) {
        finishInnings(
            state,
            innings,
            "all-out"
        );

        return true;
    }

    if (innings.legalBalls >= innings.maxBalls) {
        finishInnings(
            state,
            innings,
            "overs-completed"
        );

        return true;
    }

    return false;
}

// ========================================
// UPDATE NEXT REQUIRED ACTION
// ========================================

function updateInningsStatus(state, innings) {
    if (checkInningsEnd(state, innings)) {
        return;
    }

    if (!innings.strikerId) {
        innings.pendingBatterEnd = "striker";

        innings.status = "awaiting-batter";

    } else if (!innings.nonStrikerId) {
        innings.pendingBatterEnd = "non-striker";

        innings.status = "awaiting-batter";

    } else if (!innings.bowlerId) {
        innings.pendingBatterEnd = null;

        innings.status = "awaiting-bowler";

    } else {
        innings.pendingBatterEnd = null;

        innings.status = "scoring";
    }

    if (innings.status === "awaiting-batter") {
        const eligibleNew = getEligibleBatters(innings);

        const eligibleReturning =
            getEligibleReturningBatters(innings);

        if (
            eligibleNew.length === 0 &&
            eligibleReturning.length === 0
        ) {
            finishInnings(
                state,
                innings,
                "no-eligible-batter"
            );

            return;
        }
    } else {
        innings.pendingBatterReason = null;
    }

    state.status = innings.status;
}

// ========================================
// RECORD DELIVERY
// ========================================

function recordDelivery(match, state, innings, event) {
    requireCondition(
        innings.status === "scoring",
        "Complete the pending selection first."
    );

    requireCondition(
        innings.strikerId &&
        innings.nonStrikerId &&
        innings.bowlerId,
        "Select batsmen and bowler."
    );

    const strikerId = innings.strikerId;

    const nonStrikerId = innings.nonStrikerId;

    const bowlerId = innings.bowlerId;

    const batter = innings.batting[strikerId];

    const bowler = innings.bowling[bowlerId];

    const wicket = prepareWicket(
        innings,
        event
    );

    const shot = event.shot
        ? prepareShot(event.shot)
        : null;

    const deduction = validateRunDeduction(event);

    const overthrow = validateOverthrow(event);

    if (overthrow) {
        requireCondition(
            event.participants?.strikerId === strikerId &&
            event.participants?.nonStrikerId === nonStrikerId &&
            event.participants?.bowlerId === bowlerId,
            "Overthrow participants do not match active players."
        );
    }

    const deadBallDecision =
        validateDeadBallDecision(event);

    if (deadBallDecision) {
        requireCondition(
            event.participants?.strikerId === strikerId &&
            event.participants?.nonStrikerId === nonStrikerId &&
            event.participants?.bowlerId === bowlerId,
            "Dead-ball participants do not match active players."
        );
    }

    const confirmedEnds =
        validateDeductionEnds(innings, deduction) ??
        overthrow?.battingEnds ??
        deadBallDecision?.battingEnds ??
        null;

    const delivery = calculateDelivery(
        {
            type: event.deliveryType ?? "normal",

            runs: event.runs ?? 0,

            completedRuns:
                event.completedRuns ??
                (event.boundary ? 0 : event.runs ?? 0),

            boundary: event.boundary ?? null,

            noBallRunsType:
                event.noBallRunsType ?? "bat",

            wicket,

            fielderIds: wicket?.fielderIds ?? [],

            directHit: wicket?.directHit ?? false,

            id: event.id,

            participants: event.participants,

            runDeduction: event.runDeduction,

            overthrow: event.overthrow,

            deadBallDecision: event.deadBallDecision,

            shot
        },

        match.rulesSnapshot.extrasRules,

        innings.freeHit
    );

    if (delivery.type === "before-delivery") {
        requireCondition(
            wicket?.type === "run-out",
            "A before-delivery event requires a run-out."
        );
    }

    if (
        delivery.type === "dead-ball" ||
        delivery.type === "before-delivery"
    ) {
        requireCondition(
            !shot,
            "Shot placement is not applicable."
        );
    }

    if (
        wicket &&
        innings.target !== null &&
        innings.runs + delivery.totalRuns >= innings.target
    ) {
        throw new Error(
            "The winning run ends the match. Review the dismissal and completed runs."
        );
    }

    // Validate match-ending overthrow boundaries.

    const isOverthrowBoundary =
        overthrow?.mode === "boundary";

    if (
        isOverthrowBoundary &&
        innings.target !== null &&
        innings.runs + delivery.totalRuns >= innings.target
    ) {
        const runsRequired =
            innings.target - innings.runs;

        // Mandatory wide/no-ball extras are awarded
        // before the boundary allowance.

        const mandatoryExtras =
            delivery.type === "wide"
                ? (match.rulesSnapshot.extrasRules?.wideRuns ?? 1)
                : delivery.type === "no-ball"
                    ? (match.rulesSnapshot.extrasRules?.noBallRuns ?? 1)
                    : 0;

        const completedBeforeThrow =
            mandatoryExtras + overthrow.completedRuns;

        requireCondition(
            completedBeforeThrow < runsRequired,
            "Target already reached before the overthrow. Record only the winning runs."
        );

        // Crossing at the throw is not necessarily
        // a physically completed run. The umpire
        // must confirm when the match actually ended.

        requireCondition(
            overthrow.boundaryReachedBeforeWinningRun === true,
            "Confirm that the overthrow boundary became valid before the winning run was completed."
        );
    }

    // For ordinary running, stop at the winning run.
    // Boundary allowances may exceed the target.

    if (
        innings.target !== null &&
        !delivery.boundary &&
        !isOverthrowBoundary &&
        innings.runs + delivery.totalRuns > innings.target
    ) {
        throw new Error(
            "Record only the runs completed before the match ended."
        );
    }

    // Update team totals.

    innings.runs += delivery.totalRuns;

    for (const key of Object.keys(innings.extras)) {
        innings.extras[key] += delivery.extras[key];
    }

    // Update batting statistics.

    batter.runs += delivery.batterRuns;

    if (delivery.ballFaced) {
        batter.balls++;
    }

    if (delivery.isFour) {
        batter.fours++;
    }

    if (delivery.isSix) {
        batter.sixes++;
    }

    if (
        delivery.legalBall &&
        delivery.batterRuns === 0
    ) {
        batter.dots++;
    }

    // Update bowling statistics.

    bowler.runs += delivery.bowlerRuns;

    bowler.wickets += delivery.bowlerWicket;

    bowler.wides += delivery.extras.wides;

    bowler.noBalls += delivery.extras.noBalls;

    if (delivery.legalBall) {
        innings.legalBalls++;

        bowler.balls++;

        if (delivery.totalRuns === 0) {
            bowler.dots++;
        }
    }

    innings.currentOverBowlerRuns +=
        delivery.bowlerRuns;

    innings.freeHit = delivery.freeHitAfter;

    // Update batting ends.

    if (wicket) {
        applyWicket(
            innings,
            wicket,
            delivery,
            event
        );

    } else if (confirmedEnds) {
        innings.strikerId = confirmedEnds.strikerId;
        innings.nonStrikerId = confirmedEnds.nonStrikerId;

        innings.umpireDecisions.push({
            ...(deduction ?? overthrow ?? deadBallDecision),

            ...(deadBallDecision ? {
                type: "dead-ball",
                reason: deadBallDecision.decision.reason,
                umpireApproved: true
            } : {}),

            deliveryId: event.id ?? null,
            score: innings.runs,
            legalBalls: innings.legalBalls,
            recordedAt: event.recordedAt ?? null
        });

    } else if (delivery.rotateStrike) {
        swapStrike(innings);
    }

    // Store the complete delivery record.

    const record = {
        ...delivery,

        id: event.id ?? null,

        sequence: innings.deliveries.length + 1,

        strikerId,
        nonStrikerId,
        bowlerId,

        strikerName: batter.name,

        nonStrikerName:
            innings.batting[nonStrikerId].name,

        bowlerName: bowler.name,

        score: innings.runs,

        wickets: innings.wickets,

        legalBalls: innings.legalBalls,

        overs: formatOvers(
            innings.legalBalls,
            innings.ballsPerOver
        ),

        recordedAt: event.recordedAt ?? null
    };

    innings.deliveries.push(record);

    if (delivery.type !== "dead-ball") {
        innings.currentOver.push(record);
    }

    // Handle end of over.

    if (
        delivery.legalBall &&
        innings.legalBalls % innings.ballsPerOver === 0
    ) {
        completeOver(innings);
    }

    updateInningsStatus(state, innings);
}

// ========================================
// MANUAL STRIKE CHANGE
// ========================================

function changeStrike(state, innings, event) {
    requireCondition(
        ["scoring", "awaiting-bowler"].includes(
            innings.status
        ),
        "Strike cannot be changed in this situation."
    );

    const decision = prepareStrikeChange({
        strikerId: innings.strikerId,

        nonStrikerId: innings.nonStrikerId,

        reason: event.reason,

        notes: event.notes ?? ""
    });

    innings.strikerId = decision.strikerId;

    innings.nonStrikerId = decision.nonStrikerId;

    innings.umpireDecisions.push({
        ...decision,

        id: event.id ?? null,

        recordedAt: event.recordedAt ?? null,

        score: innings.runs,

        legalBalls: innings.legalBalls
    });

    state.status = innings.status;
}

// ========================================
// START SECOND INNINGS
// ========================================

function startSecondInnings(match, state) {
    requireCondition(
        state.status === "innings-break",
        "First innings is not completed."
    );

    requireCondition(
        state.innings.length === 1,
        "Second innings is already created."
    );

    const first = state.innings[0];

    const second = createInnings(
        match,

        first.bowlingTeamId,

        first.battingTeamId,

        2,

        first.runs + 1
    );

    state.innings.push(second);

    state.currentInnings = 1;

    state.status = "awaiting-openers";
}


// ========================================
// RETIREMENT HISTORY
// ========================================

function recordRetirementHistory(innings, event, details) {
    innings.retirementHistory ??= [];

    innings.retirementHistory.push({
        ...details,

        eventId: event.id ?? null,

        eventType: event.type,

        recordedAt: event.recordedAt ?? null,

        score: innings.runs,

        wickets: innings.wickets,

        legalBalls: innings.legalBalls,

        overs: formatOvers(
            innings.legalBalls,
            innings.ballsPerOver
        )
    });
}

// ========================================
// NON-DELIVERY WICKET
// ========================================

function recordNonDeliveryWicket(
    innings,
    player,
    dismissalType,
    event,
    reason
) {
    player.status = "out";

    player.dismissal = {
        type: dismissalType,

        playerId: player.playerId,

        bowlerId: null,

        fielderIds: [],

        deliveryId: null,

        eventId: event.id ?? null,

        reason,

        score: innings.runs,

        legalBalls: innings.legalBalls
    };

    innings.wickets++;

    innings.pendingBatterReason = "wicket";

    innings.fallOfWickets.push({
        wicketNumber: innings.wickets,

        playerId: player.playerId,

        playerName: player.name,

        score: innings.runs,

        overs: formatOvers(
            innings.legalBalls,
            innings.ballsPerOver
        ),

        dismissal: dismissalType
    });
}

// ========================================
// RETIRED HURT / RETIRED OUT
// ========================================

function applyRetirement(state, innings, event) {
    const details = validateRetirement({
        innings,

        playerId: event.playerId,

        retirementType: event.retirementType,

        reason: event.reason
    });

    const player = innings.batting[details.playerId];

    if (details.retirementType === "retired-hurt") {
        player.status = "retired-hurt";

        player.dismissal = {
            type: "retired-hurt",

            playerId: player.playerId,

            bowlerId: null,

            deliveryId: null,

            eventId: event.id ?? null,

            reason: details.reason,

            score: innings.runs,

            legalBalls: innings.legalBalls
        };

        innings.pendingBatterReason = "retirement";

    } else {
        recordNonDeliveryWicket(
            innings,
            player,
            "retired-out",
            event,
            details.reason
        );
    }

    const vacantKey =
        details.vacantEnd === "striker"
            ? "strikerId"
            : "nonStrikerId";

    innings[vacantKey] = null;

    recordRetirementHistory(
        innings,
        event,
        details
    );

    updateInningsStatus(state, innings);
}

// ========================================
// RETURN RETIRED-HURT BATSMAN
// ========================================

function returnRetiredBatter(state, innings, event) {
    requireCondition(
        innings.pendingBatterReason === "wicket",
        "A retired-hurt batsman can return only after a wicket."
    );

    const details = validateRetiredBatterReturn({
        innings,

        playerId: event.playerId,

        reason: event.reason,

        umpireApproved: event.umpireApproved
    });

    const key =
        details.vacantEnd === "striker"
            ? "strikerId"
            : "nonStrikerId";

    requireCondition(
        innings[key] === null,
        "The batting end is already occupied."
    );

    const player = innings.batting[details.playerId];

    // Preserve all previous batting statistics.
    player.status = "batting";

    player.dismissal = null;

    innings[key] = player.playerId;

    if (!innings.battingOrder.includes(player.playerId)) {
        innings.battingOrder.push(player.playerId);
    }

    innings.pendingBatterEnd = null;

    innings.pendingBatterReason = null;

    recordRetirementHistory(
        innings,
        event,
        details
    );

    updateInningsStatus(state, innings);
}

// ========================================
// TIMED OUT
// ========================================

function applyTimedOut(state, innings, event) {
    const details = validateTimedOut({
        innings,

        playerId: event.playerId,

        reason: event.reason,

        umpireApproved: event.umpireApproved
    });

    const player = innings.batting[details.playerId];

    if (!innings.battingOrder.includes(player.playerId)) {
        innings.battingOrder.push(player.playerId);
    }

    recordNonDeliveryWicket(
        innings,
        player,
        "timed-out",
        event,
        details.reason
    );

    recordRetirementHistory(
        innings,
        event,
        details
    );

    updateInningsStatus(state, innings);
}

// ========================================
// MAIN EVENT PROCESSOR
// ========================================

// EXCEPTIONAL_SITUATIONS_77

const exceptionalTypes = [
    "suspend-match",
    "resume-match",
    "replace-bowler",
    "replace-wicketkeeper",
    "activate-powerplay",
    "end-innings",
    "end-match"
];

function applyExceptionalEvent(match, state, innings, event) {

    requireCondition(
        event.umpireApproved === true,
        "Authorized approval is required."
    );

    requireCondition(
        typeof event.reason === "string" &&
        event.reason.trim().length >= 3 &&
        event.reason.trim().length <= 500,
        "Enter a reason between 3 and 500 characters."
    );

    const rules = match.rulesSnapshot;
    const interruption = rules.interruptionRules ?? {};

    const before = state.status;

    if (event.type === "suspend-match") {

        requireCondition(
            [
                "scoring",
                "awaiting-openers",
                "awaiting-batter",
                "awaiting-bowler",
                "innings-break"
            ].includes(state.status),
            "Match cannot be suspended now."
        );

        state.suspension = {
            previousStatus: state.status,
            reason: event.reason,
            recordedAt: event.recordedAt ?? null
        };

        state.status = "suspended";

    } else if (event.type === "resume-match") {

        requireCondition(
            state.status === "suspended" &&
            state.suspension,
            "Match is not suspended."
        );

        requireCondition(
            interruption.allowResume !== false,
            "Resumption is disabled."
        );

        state.status = state.suspension.previousStatus;
        state.suspension = null;

    } else if (event.type === "end-match") {

        requireCondition(
            interruption.allowNoResult !== false,
            "No-result termination is disabled."
        );

        innings.status = "completed";
        innings.endReason = "authorized-termination";

        state.status = "completed";
        state.suspension = null;

        state.result = {
            type: "no-result",
            reason: event.reason
        };

    } else {

        requireCondition(
            state.status === "scoring",
            "Complete pending selections or resume the match."
        );

        requireCondition(
            !match.superOver,
            "This action requires regular innings."
        );

        switch (event.type) {

            case "replace-bowler": {

                const oldId = innings.bowlerId;
                const newId = event.playerId;

                requireCondition(
                    oldId && oldId !== newId,
                    "Select a different bowler."
                );

                const usedThisOver = new Set(
                    innings.currentOver.map(ball => ball.bowlerId)
                );

                requireCondition(
                    !usedThisOver.has(newId),
                    "Bowler already participated in this over."
                );

                const eligible = getEligibleBowlers(
                    match,
                    innings
                );

                requireCondition(
                    eligible.some(p => p.playerId === newId),
                    "Replacement bowler is not eligible."
                );

                const remaining =
                    innings.ballsPerOver -
                    innings.legalBalls % innings.ballsPerOver;

                const maxBalls =
                    rules.matchRules.maxOversPerBowler *
                    innings.ballsPerOver;

                requireCondition(
                    innings.bowling[newId].balls + remaining
                        <= maxBalls,
                    "Replacement would exceed bowling limit."
                );

                innings.unavailableBowlers = [
                    ...new Set([
                        ...(innings.unavailableBowlers ?? []),
                        oldId
                    ])
                ];

                innings.splitOver = true;
                innings.bowlerId = newId;

                break;
            }

            case "replace-wicketkeeper": {

                requireCondition(
                    Boolean(innings.fielding[event.playerId]),
                    "Select an eligible fielding player."
                );

                requireCondition(
                    event.playerId !== innings.wicketkeeperId,
                    "Player is already wicketkeeper."
                );

                innings.wicketkeeperId = event.playerId;

                break;
            }

            case "activate-powerplay": {

                const powerplay = rules.powerplayRules;

                requireCondition(
                    powerplay?.enabled,
                    "Powerplay is disabled."
                );

                requireCondition(
                    innings.legalBalls %
                        innings.ballsPerOver === 0 &&
                    innings.currentOver.length === 0,
                    "Activate powerplay before an over begins."
                );

                const phase = powerplay.phases.find(
                    p => p.id === event.phaseId
                );

                requireCondition(
                    phase && phase.type !== "mandatory",
                    "Select an optional powerplay."
                );

                const startOver =
                    innings.legalBalls /
                    innings.ballsPerOver + 1;

                const endOver =
                    startOver + phase.duration - 1;

                requireCondition(
                    endOver <= rules.matchRules.overs,
                    "Insufficient overs remaining."
                );

                const activated =
                    innings.activatedPowerplays ?? [];

                requireCondition(
                    !activated.some(p => p.id === phase.id),
                    "Powerplay already activated."
                );

                const occupied = [
                    ...powerplay.phases.filter(
                        p => p.type === "mandatory"
                    ),
                    ...activated
                ];

                requireCondition(
                    !occupied.some(p =>
                        startOver <= p.endOver &&
                        endOver >= p.startOver
                    ),
                    "Powerplay overlaps another phase."
                );

                innings.activatedPowerplays = [
                    ...activated,
                    {
                        ...phase,
                        startOver,
                        endOver
                    }
                ];

                break;
            }

            case "end-innings": {

                requireCondition(
                    innings.number === 1,
                    "Early chase termination requires a separate match decision."
                );

                requireCondition(
                    innings.legalBalls > 0,
                    "Record at least one legal delivery."
                );

                finishInnings(
                    state,
                    innings,
                    "authorized-termination"
                );

                break;
            }
        }
    }

    state.exceptionalHistory = [
        ...(state.exceptionalHistory ?? []),
        {
            ...event,
            inningsNumber: innings.number,
            legalBalls: innings.legalBalls,
            previousStatus: before,
            nextStatus: state.status
        }
    ];

    return state;
}

export function applyScoringEvent(
    match,
    previousState,
    event
) {
    requireCondition(
        previousState.matchId === match.id,
        "Score belongs to another match."
    );

    requireCondition(
        !["completed", "tied"].includes(
            previousState.status
        ),
        "Match scoring has ended."
    );

    const state = clone(previousState);

    const innings = getCurrentInnings(state);

    requireCondition(
        state.status !== "suspended" ||
        ["resume-match", "end-match"].includes(event.type),
        "Match is suspended."
    );

    if (exceptionalTypes.includes(event.type)) {
        return applyExceptionalEvent(
            match, state, innings, event
        );
    }

    switch (event.type) {
        case "set-dls-minimum": {
            requireCondition(!match.superOver && innings.number === 2 && !innings.dls && ["scoring", "awaiting-openers", "awaiting-batter", "awaiting-bowler"].includes(state.status) && event.umpireApproved === true, "Set minimum overs before applying a DLS revision.");
            requireCondition(Number.isSafeInteger(event.minimumOvers) && event.minimumOvers >= 1 && event.minimumOvers * innings.ballsPerOver <= innings.maxBalls, "Invalid minimum overs.");
            innings.dlsMinimumOvers = event.minimumOvers;
            break;
        }
        case "remove-dls": {
            requireCondition(!match.superOver && innings.number === 2 && innings.dls?.kind === "revised" && event.umpireApproved === true && ["scoring", "awaiting-openers", "awaiting-batter", "awaiting-bowler"].includes(state.status), "Only an active revised chase can return to normal scoring.");
            requireCondition(event.atBalls === innings.legalBalls && event.previousMaxBalls === innings.maxBalls && event.previousTarget === innings.target, "DLS decision changed; reopen the panel.");
            const original = innings.dls.originalMaxBalls ?? state.innings[0].maxBalls;
            requireCondition(Number.isSafeInteger(original) && original >= innings.legalBalls && original >= innings.maxBalls, "Original allocation unavailable.");
            innings.maxBalls = original;
            innings.target = state.innings[0].runs + 1;
            delete innings.dls;
            break;
        }
        case "verified-dls": {
            requireCondition(!match.superOver && innings.number === 2 &&
                ["scoring", "awaiting-openers", "awaiting-batter", "awaiting-bowler"].includes(state.status),
                "DLS revision requires an active regular chase.");
            requireCondition(event.umpireApproved === true && typeof event.source === "string" &&
                event.source.trim().length >= 3 && event.source.length <= 200,
                "Enter the verified calculator reference and confirm umpire approval.");
            requireCondition(event.atBalls === innings.legalBalls && event.atRuns === innings.runs &&
                event.atWickets === innings.wickets && event.previousMaxBalls === innings.maxBalls &&
                event.previousTarget === innings.target && event.firstRuns === state.innings[0].runs &&
                event.firstBalls === state.innings[0].legalBalls && event.firstWickets === state.innings[0].wickets,
                "DLS figures are stale after a scoring correction; remove and re-enter the revision.");
            const auto = event.automatic ? automaticDls(state.innings[0], innings, event.kind === "revised" ? event.allocatedBalls : innings.maxBalls) : null;
            if(auto) requireCondition(event.kind === "revised" ? event.target === auto.target : event.parScore === auto.par, "Automatic DLS figures mismatch.");
            const minBalls = dlsMinimumOvers(innings) * innings.ballsPerOver;
            if (event.kind === "abandoned") {
                requireCondition(innings.legalBalls >= minBalls && Number.isSafeInteger(event.parScore) && event.parScore >= 0,
                    "DLS termination requires the minimum overs and a verified par score.");
                innings.dls = {kind: "abandoned", parScore: event.parScore, ...(auto ? {resourceUnits:auto.resourceUnits} : {})};
                innings.target = event.parScore + 1;
                finishInnings(state, innings, "dls-termination");
                if (state.result.marginType === "wickets") {
                    state.result.marginType = "runs";
                    state.result.margin = innings.runs - event.parScore;
                }
            } else {
                requireCondition(event.kind === "revised" && Number.isSafeInteger(event.allocatedBalls) &&
                    event.allocatedBalls >= minBalls && event.allocatedBalls >= innings.legalBalls &&
                    event.allocatedBalls <= innings.maxBalls && Number.isSafeInteger(event.target) && event.target > 0,
                    "Invalid revised allocation or verified target.");
                const originalMaxBalls = innings.dls?.originalMaxBalls ?? innings.maxBalls;
                innings.maxBalls = event.allocatedBalls;
                innings.target = event.target;
                innings.dls = {kind: "revised", target: event.target, allocatedBalls: event.allocatedBalls, originalMaxBalls, ...(auto ? {resourceUnits:auto.resourceUnits} : {})};
                checkInningsEnd(state, innings);
            }
            break;
        }
        case "select-openers":
            selectOpeners(
                match,
                innings,
                event
            );

            state.status = innings.status;
            break;

        case "delivery":
            recordDelivery(
                match,
                state,
                innings,
                event
            );
            break;

        case "select-batter":
            selectNextBatter(
                innings,
                event
            );

            state.status = innings.status;
            break;

        case "select-bowler":
            selectNextBowler(
                match,
                innings,
                event
            );

            state.status = innings.status;
            break;

        case "strike-change":
            changeStrike(
                state,
                innings,
                event
            );
            break;

        case "retirement":
            applyRetirement(
                state,
                innings,
                event
            );
            break;

        case "return-retired-batter":
            returnRetiredBatter(
                state,
                innings,
                event
            );
            break;

        case "timed-out":
            applyTimedOut(
                state,
                innings,
                event
            );
            break;

        case "start-second-innings":
            startSecondInnings(
                match,
                state
            );
            break;

        default:
            throw new Error(
                `Unsupported scoring event: ${event.type}`
            );
    }

    return state;
}

// ========================================
// REPLAY SCORING HISTORY
// ========================================

export function replayScoringEvents(match, events) {
    let state = createInitialScore(match);

    for (let index = 0; index < events.length; index++) {
        try {
            state = applyScoringEvent(
                match,
                state,
                events[index]
            );
        } catch (error) {
            throw new Error(
                `Event ${index + 1}: ${error.message}`
            );
        }
    }

    return state;
}

// ========================================
// UNDO LAST EVENT
// ========================================

export function undoLastEvent(match, events) {
    requireCondition(
        events.length > 0,
        "There are no events to undo."
    );

    const remainingEvents = events.slice(0, -1);

    return {
        events: remainingEvents,

        state: replayScoringEvents(
            match,
            remainingEvents
        )
    };
}

// ========================================
// EDIT HISTORICAL EVENT
// ========================================

export function previewEventCorrection(
    match,
    events,
    eventIndex,
    replacementEvent,
    reason
) {
    requireCondition(
        Number.isInteger(eventIndex) &&
        eventIndex >= 0 &&
        eventIndex < events.length,
        "Invalid event selection."
    );

    requireCondition(
        typeof reason === "string" &&
        reason.trim().length >= 3,
        "A correction reason is required."
    );

    const original = clone(events[eventIndex]);

    const revisedEvents = clone(events);

    revisedEvents[eventIndex] = {
        ...clone(replacementEvent),

        id: original.id ?? null
    };

    const revisedState = replayScoringEvents(
        match,
        revisedEvents
    );

    return {
        events: revisedEvents,

        state: revisedState,

        correction: {
            eventIndex,

            original,

            revised: revisedEvents[eventIndex],

            reason: reason.trim()
        }
    };
}

// ========================================
// SCORECARD DISPLAY HELPERS
// ========================================

export function getInningsSummary(innings) {
    const ballsRemaining = Math.max(
        0,
        innings.maxBalls - innings.legalBalls
    );

    return {
        runs: innings.runs,

        wickets: innings.wickets,

        overs: formatOvers(
            innings.legalBalls,
            innings.ballsPerOver
        ),

        runRate: getRunRate(
            innings.runs,
            innings.legalBalls,
            innings.ballsPerOver
        ),

        ballsRemaining,

        target: innings.target,

        runsRequired:
            innings.target === null
                ? null
                : Math.max(
                    0,
                    innings.target - innings.runs
                ),

        requiredRunRate:
            innings.target === null
                ? null
                : getRequiredRunRate(
                    innings.target,
                    innings.runs,
                    ballsRemaining,
                    innings.ballsPerOver
                ),

        extras: Object.values(
            innings.extras
        ).reduce(
            (sum, value) => sum + value,
            0
        ),

        freeHit: innings.freeHit,

        status: innings.status
    };
}

export function getBattingScorecard(innings) {
    const remainingPlayers = Object.keys(
        innings.batting
    ).filter(
        id => !innings.battingOrder.includes(id)
    );

    return [
        ...innings.battingOrder,
        ...remainingPlayers
    ].map(id => {
        const player = innings.batting[id];

        return {
            ...player,

            dismissalDescription:
                player.status === "yet-to-bat"
                    ? "Yet to bat"
                    : getDismissalDescription({
                        type: player.dismissal?.type,

                        bowlerName:
                            innings.bowling[
                                player.dismissal?.bowlerId
                            ]?.name,

                        fielderName:
                            innings.fielding[
                                player.dismissal?.fielderId
                            ]?.name,

                        firstFielderName:
                            innings.fielding[
                                player.dismissal?.firstFielderId
                            ]?.name,

                        secondFielderName:
                            innings.fielding[
                                player.dismissal?.secondFielderId
                            ]?.name,

                        wicketkeeperName:
                            innings.fielding[
                                player.dismissal?.fielderId
                            ]?.name
                    }),

            isStriker:
                id === innings.strikerId,

            strikeRate: getStrikeRate(
                player.runs,
                player.balls
            )
        };
    });
}

export function getBowlingScorecard(innings) {
    return Object.values(innings.bowling)
        .filter(
            player =>
                player.balls > 0 ||
                player.runs > 0 ||
                player.wickets > 0 ||
                player.wides > 0 ||
                player.noBalls > 0
        )
        .map(player => ({
            ...player,

            overs: formatOvers(
                player.balls,
                innings.ballsPerOver
            ),

            economy: getEconomy(
                player.runs,
                player.balls,
                innings.ballsPerOver
            ),

            isCurrentBowler:
                player.playerId === innings.bowlerId
        }));
}

export function getFieldingScorecard(innings) {
    return Object.values(innings.fielding).map(
        player => ({ ...player })
    );
}