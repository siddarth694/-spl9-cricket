import {extendedAchievements} from "./achievementTotals.js";
import { deliveryMilestones, chaseUpdate } from "./commentaryMilestones.js";

import {
    createInitialScore,
    getCurrentInnings
} from "./inningsEngine.js";

import {
    applyValidatedEvent
} from "./scoringValidation.js";

import {
    generateDeliveryCommentary,
    getCommentaryBadge,
    getDeliveryClassification,
    matchesCommentaryFilter
} from "./commentaryEngine.js";

import {
    formatOvers
} from "./scoringRules.js";

// ============================================
// BASIC HELPERS
// ============================================

function plural(count, word) {
    return `${count} ${word}${count === 1 ? "" : "s"}`;
}

function getBatterName(innings, playerId) {
    return innings.batting[playerId]?.name ?? "Batter";
}

function getBowlerName(innings, playerId) {
    return innings.bowling[playerId]?.name ?? "Bowler";
}

function createAnnouncement({
    event,
    eventIndex,
    innings,
    category,
    title,
    text,
    badge,
    details = null
}) {
    return {
        id: `${event.id ?? eventIndex}-${category}-${title}-${text}`,

        eventIndex,

        kind: "announcement",

        inningsNumber: innings.number,

        category,
        title,
        text,
        badge,

        score: innings.runs,
        wickets: innings.wickets,

        legalBalls: innings.legalBalls,

        overs: formatOvers(
            innings.legalBalls,
            innings.ballsPerOver
        ),

        recordedAt: event.recordedAt ?? null,

        details
    };
}

// ============================================
// OVER SUMMARY
// ============================================

export function generateOverSummary(over, innings) {

    const deliveries = over.deliveries ?? [];

    const wickets = deliveries.reduce(
        (total, delivery) =>
            total + (delivery.wicketCount ?? 0),
        0
    );

    const extras = deliveries.reduce(
        (total, delivery) =>
            total + (delivery.totalExtras ?? 0),
        0
    );

    const boundaries = deliveries.filter(
        delivery =>
            getDeliveryClassification(delivery).isBoundary
    ).length;

    const maiden = over.bowlerRuns === 0;

    const parts = [
        `End of over ${over.number}.`,

        `${plural(over.runs, "run")} and ` +
        `${plural(wickets, "wicket")} from the over.`
    ];

    if (maiden) {
        parts.push(
            `Maiden over for ${over.bowlerName}.`
        );
    }

    parts.push(
        `${innings.battingTeamName} ` +
        `${innings.runs}/${innings.wickets}.`
    );

    return {
        title: `End of over ${over.number}`,

        text: parts.join(" "),

        details: {
            overNumber: over.number,

            bowlerId: over.bowlerId,
            bowlerName: over.bowlerName,

            runs: over.runs,
            wickets,
            extras,
            boundaries,
            maiden,

            balls: deliveries.map(delivery => ({
                id: delivery.id,
                badge: getCommentaryBadge(delivery),
                runs: delivery.totalRuns,
                legalBall: delivery.legalBall,
                wicket: Boolean(delivery.wicket),
                ...getDeliveryClassification(delivery)
            }))
        }
    };
}

// ============================================
// INNINGS COMPLETION
// ============================================

export function generateInningsEnd(innings) {

    const overs = formatOvers(
        innings.legalBalls,
        innings.ballsPerOver
    );

    const parts = [
        `${innings.battingTeamName} finish on ` +
        `${innings.runs}/${innings.wickets} ` +
        `after ${overs} overs.`
    ];

    switch (innings.endReason) {

        case "all-out":
            parts.push("All out.");
            break;

        case "overs-completed":
            parts.push("Allocated overs completed.");
            break;

        case "target-reached":
            parts.push("Target successfully chased.");
            break;

        case "no-eligible-batter":
            parts.push("No eligible batter remaining.");
            break;
    }

    if (innings.number === 1) {
        parts.push(
            `${innings.bowlingTeamName} need ` +
            `${innings.runs + 1} runs to win.`
        );
    }

    return parts.join(" ");
}

// ============================================
// MATCH RESULT
// ============================================

export function generateResultCommentary(state) {

    const result = state.result;

    if (!result) return "";

    if (result.type === "tie") {
        return "Scores are level. The match is tied.";
    }

    if (result.type === "win") {

        const unit = result.marginType === "wickets"
            ? "wicket"
            : "run";

        return (
            `${result.winnerTeamName} won by ` +
            `${plural(result.margin, unit)}.`
        );
    }

    return "Match completed.";
}

// ============================================
// PLAYER AND MATCH ANNOUNCEMENTS
// ============================================

export function generateEventAnnouncement(
    event,
    innings
) {

    const batter = getBatterName(
        innings,
        event.playerId
    );

    switch (event.type) {
        case "set-dls-minimum":
            return {category:"decision", title:"DLS minimum overs", badge:"DLS", text:`Umpire set minimum overs to ${event.minimumOvers}.`};
        case "remove-dls":
            return {category:"decision", title:"DLS cancelled", badge:"DLS", text:"Umpire cancelled the DLS revision. Original target and allocation restored."};
        case "verified-dls":
            return {category:"decision", title:"DLS decision", badge:"DLS", text:event.kind === "revised" ? `Revised target: ${event.target} from ${event.allocatedBalls} legal balls.` : `Match stopped. Verified DLS par score: ${event.parScore}.`};

        case "select-openers":

            return {
                category: "openers",
                title: "Innings underway",
                badge: "START",

                text:
                    `${getBatterName(
                        innings,
                        event.strikerId
                    )} and ` +
                    `${getBatterName(
                        innings,
                        event.nonStrikerId
                    )} open the batting. ` +
                    `${getBowlerName(
                        innings,
                        event.bowlerId
                    )} opens the bowling.`
            };

        case "select-batter":

            return {
                category: "new-batter",
                title: "New batsman",
                badge: "BAT",
                text: `${batter} comes in to bat.`
            };

        case "select-bowler":

            return {
                category: "new-bowler",
                title: "Bowling change",
                badge: "BOWL",

                text:
                    `${getBowlerName(
                        innings,
                        event.playerId
                    )} comes into the attack.`
            };

        case "retirement":

            if (event.retirementType === "retired-hurt") {

                return {
                    category: "retired-hurt",
                    title: "Retired hurt",
                    badge: "RH",

                    text:
                        `${batter} retires hurt. ` +
                        "No wicket added."
                };
            }

            return {
                category: "retired-out",
                title: "Retired out",
                badge: "W",

                text:
                    `${batter} retires out. ` +
                    "A wicket is added. " +
                    "No bowler credit."
            };

        case "return-retired-batter":

            return {
                category: "batter-return",
                title: "Batsman returns",
                badge: "RET",

                text:
                    `${batter} returns to bat ` +
                    "with umpire approval."
            };

        case "timed-out":

            return {
                category: "timed-out",
                title: "Timed out",
                badge: "W",

                text:
                    `${batter} is timed out. ` +
                    "No delivery or bowler wicket added."
            };

        case "strike-change":

            return {
                category: "umpire-decision",
                title: "Strike correction",
                badge: "UMP",

                text:
                    "Batting ends corrected. " +
                    `${getBatterName(
                        innings,
                        innings.strikerId
                    )} is now on strike.`
            };

        case "start-second-innings":

            return {
                category: "chase-start",
                title: "Second innings",
                badge: "START",

                text:
                    `${innings.battingTeamName} need ` +
                    `${innings.target} runs to win ` +
                    `from ${innings.maxBalls} legal balls.`
            };

        default:
            return null;
    }
}

// ============================================
// COMPLETE CHRONOLOGICAL COMMENTARY
// ============================================

export function buildMatchCommentary(
    match,
    events = [],
    options = {}
) {

    const {
        newestFirst = true,
        limit = null,
        inningsNumber = null,
        category = "all"
    } = options;

    let state = createInitialScore(match);

    const commentary = [];

    for (
        let eventIndex = 0;
        eventIndex < events.length;
        eventIndex++
    ) {

        const event = events[eventIndex];

        const previousState = state;

        const previousInnings =
            getCurrentInnings(previousState);

        try {

            const result = applyValidatedEvent(
                match,
                state,
                event
            );

            state = result.state;

        } catch (error) {

            return {
                success: false,

                failedEventIndex: eventIndex,

                message: error.message,

                state,

                commentary
            };
        }

        const innings = getCurrentInnings(state);

        const addAnnouncement = announcement => {

            commentary.push(
                createAnnouncement({
                    ...announcement,
                    event,
                    eventIndex,
                    innings
                })
            );
        };

        // ------------------------------------
        // DELIVERY COMMENTARY
        // ------------------------------------

        if (event.type === "delivery") {

            const delivery =
                innings.deliveries.at(-1);

            if (delivery) {

                commentary.push({
                    ...generateDeliveryCommentary(
                        delivery,
                        innings
                    ),

                    id:
                        `${innings.number}-` +
                        `${delivery.id ?? delivery.sequence}`,

                    kind: "delivery",
                    achievements: [...deliveryMilestones(previousInnings, innings), ...safeExtended(previousState,state,events.slice(0,eventIndex+1).find(e=>e.achievementBaseline)?.achievementBaseline)],

                    eventIndex
                });
            }


            // End-of-over announcement.

            if (
                innings.completedOvers.length >
                previousInnings.completedOvers.length
            ) {

                const over =
                    innings.completedOvers.at(-1);

                addAnnouncement({
                    ...generateOverSummary(
                        over,
                        innings
                    ),

                    category: "over-summary",
                    badge: "OVER"
                });
                const chase = chaseUpdate(innings);
                if (chase) addAnnouncement(chase);
            }

        } else {

            // --------------------------------
            // NON-DELIVERY EVENTS
            // --------------------------------

            const announcement =
                generateEventAnnouncement(
                    event,
                    innings
                );

            if (announcement) {
                addAnnouncement(announcement);
            }
        }

        // ------------------------------------
        // INNINGS COMPLETION
        // ------------------------------------

        if (
            previousInnings.status !== "completed" &&
            innings.status === "completed"
        ) {

            addAnnouncement({
                category: "innings-end",

                title: innings.number === 1
                    ? "Innings break"
                    : "Innings completed",

                badge: "END",

                text: generateInningsEnd(innings)
            });
        }

        // ------------------------------------
        // MATCH RESULT
        // ------------------------------------

        if (
            !["completed", "tied"].includes(
                previousState.status
            ) &&
            ["completed", "tied"].includes(
                state.status
            )
        ) {

            addAnnouncement({
                category: "match-result",

                title: state.status === "tied"
                    ? "Match tied"
                    : "Match completed",

                badge: "RESULT",

                text: generateResultCommentary(state)
            });
        }
    }

    // ========================================
    // FILTER COMMENTARY
    // ========================================

    let filtered = commentary;

    if (inningsNumber !== null) {

        filtered = filtered.filter(
            item =>
                item.inningsNumber === inningsNumber
        );
    }

    if (category !== "all") {

        filtered = filtered.filter(
            item => matchesCommentaryFilter(item, category)
        );
    }

    if (newestFirst) {
        filtered = [...filtered].reverse();
    }

    if (Number.isInteger(limit) && limit >= 0) {
        filtered = filtered.slice(0, limit);
    }

    return {
        success: true,
        state,
        commentary: filtered
    };
}

function safeExtended(a,b,c){try{return extendedAchievements(a,b,c);}catch{return [];}}
