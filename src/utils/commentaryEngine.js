
export const COMMENTARY_VERSION = 4;

const RUN_WORDS = {
    0: "No run",
    1: "One run",
    2: "Two runs",
    3: "Three runs",
    4: "Four runs",
    5: "Five runs",
    6: "Six runs"
};

// ============================================
// BASIC HELPERS
// ============================================

function runText(runs) {
    return RUN_WORDS[runs] ?? `${runs} runs`;
}

function plural(count, word) {
    return `${count} ${word}${count === 1 ? "" : "s"}`;
}

function getDirection(delivery) {

    const shot = delivery.shot;

    if (
        !shot?.region ||
        shot.collectedByKeeper ||
        shot.region === "Wicketkeeper"
    ) {
        return "";
    }

    return ` towards ${shot.region}`;
}

// ============================================
// DELIVERY BADGE
// ============================================

export function getCommentaryBadge(delivery) {

    if (delivery.type === "dead-ball") {
        return "DB";
    }

    let badge;

    switch (delivery.type) {

        case "wide":
            badge = `${delivery.extras?.wides ??
                delivery.totalRuns ?? 1}Wd`;
            break;

        case "no-ball":
            badge = `${delivery.totalRuns ?? 1}Nb`;
            break;

        case "bye":
            badge = `${delivery.extras?.byes ??
                delivery.totalRuns ?? 0}B`;
            break;

        case "leg-bye":
            badge = `${delivery.extras?.legByes ??
                delivery.totalRuns ?? 0}Lb`;
            break;

        default:
            badge = String(delivery.batterRuns ?? 0);
    }

    if (delivery.wicket || delivery.wicketCount) {
        return badge === "0"
            ? "W"
            : `${badge}+W`;
    }

    return badge;
}

export function getDeliveryClassification(delivery) {

    const extras = {
        wides: delivery.extras?.wides ?? 0,
        noBalls: delivery.extras?.noBalls ?? 0,
        byes: delivery.extras?.byes ?? 0,
        legByes: delivery.extras?.legByes ?? 0
    };

    const totalExtras = delivery.totalExtras ??
        Object.values(extras).reduce(
            (sum, value) => sum + value, 0
        );

    return {
        extras,
        totalExtras,

        batterRuns: delivery.batterRuns ?? 0,

        completedRuns: delivery.completedRuns ?? 0,

        boundaryRuns: delivery.boundary ??
            (delivery.isSix ? 6 : delivery.isFour ? 4 : 0),

        isExtra: totalExtras > 0,

        isWicket: Boolean(
            delivery.wicket || delivery.wicketCount
        ),

        isBoundary: Boolean(
            delivery.isFour ||
            delivery.isSix ||
            delivery.boundary === 4 ||
            delivery.boundary === 6
        )
    };
}

export function matchesCommentaryFilter(item, filter) {

    switch (filter) {

        case "milestone":
            return item.category === "milestone" || Boolean(item.achievements?.length);

        case "all":
            return true;

        case "wicket":
        case "wickets":
            return Boolean(item.isWicket) ||
                ["wicket", "retired-out", "timed-out"]
                    .includes(item.category);

        case "boundary":
        case "boundaries":
            return item.isBoundary === true;

        case "extra":
        case "extras":
            return (item.totalExtras ?? 0) > 0;

        case "wides":
            return (item.extras?.wides ?? 0) > 0;

        case "no-balls":
            return (item.extras?.noBalls ?? 0) > 0;

        case "byes":
            return (item.extras?.byes ?? 0) > 0;

        case "leg-byes":
            return (item.extras?.legByes ?? 0) > 0;

        case "overs":
            return item.category === "over-summary";

        default:
            return item.category === filter;
    }
}

// ============================================
// COMMENTARY CATEGORY
// ============================================

export function getCommentaryCategory(delivery) {

    if (delivery.wicket) return "wicket";

    if (delivery.type === "dead-ball") {
        return "decision";
    }

    if ((delivery.totalExtras ?? 0) > 0) {
        return "extra";
    }

    if (delivery.isSix) return "six";

    if (delivery.isFour) return "four";

    if (delivery.isDotBall) return "dot";

    return "runs";
}

// ============================================
// BATTING COMMENTARY
// ============================================

export function getBattingCommentary(delivery) {

    const runs = delivery.batterRuns ?? 0;

    const batter = delivery.strikerName ?? "Batter";

    const direction = getDirection(delivery);

    if (delivery.isSix) {
        return `SIX! ${batter} scores six${direction}.`;
    }

    if (delivery.isFour) {
        return `FOUR! ${batter} finds the boundary${direction}.`;
    }

    if (runs === 0) {



        return `No run${direction}.`;
    }

    return `${runText(runs)}${direction}.`;
}

// ============================================
// EXTRAS COMMENTARY
// ============================================


export function getExtrasCommentary(delivery) {

    const extras = delivery.extras ?? {};

    const wides = extras.wides ?? 0;
    const noBalls = extras.noBalls ?? 0;
    const byes = extras.byes ?? 0;
    const legByes = extras.legByes ?? 0;

    const totalExtras =
        wides + noBalls + byes + legByes;

    const batterRuns = delivery.batterRuns ?? 0;

    const completedRuns = delivery.completedRuns;

    const boundary = delivery.boundary === 4;

    const parts = [];

    // WIDE DELIVERY

    if (wides > 0) {

        if (boundary) {

            parts.push(
                "Wide ball reaches the boundary." +
                ` ${wides - 4} wide penalty + 4 boundary runs.`
            );

            parts.push(
                `${wides} extras in total.`
            );

        } else if (
            Number.isInteger(completedRuns) &&
            completedRuns > 0
        ) {

            parts.push("Wide ball.");

            parts.push(
                `Batters complete ${plural(
                    completedRuns,
                    "run"
                )}.`
            );

            parts.push(
                `${wides} extras in total.`
            );

        } else {

            parts.push(
                `Wide ball. ${plural(
                    wides,
                    "extra run"
                )}.`
            );
        }
    }

    // NO-BALL DELIVERY

    if (noBalls > 0) {

        parts.push("No-ball.");

        parts.push(
            `${plural(noBalls, "penalty run")}.`
        );
    }

    // BYES

    if (byes > 0) {

        if (boundary && batterRuns === 0) {

            parts.push(
                `${plural(byes, "bye")}. Ball reaches the boundary.`
            );

        } else {

            parts.push(
                `${plural(byes, "bye")} completed.`
            );
        }
    }

    // LEG BYES

    if (legByes > 0) {

        if (boundary && batterRuns === 0) {

            parts.push(
                `${plural(legByes, "leg bye")}. Ball reaches the boundary.`
            );

        } else {

            parts.push(
                `${plural(legByes, "leg bye")} completed.`
            );
        }
    }

    // COMBINED NO-BALL EXTRAS

    if (noBalls > 0 && (byes > 0 || legByes > 0)) {

        parts.push(
            `${totalExtras} extras in total.`
        );
    }

    return parts.join(" ");
}

// ============================================
// DISMISSAL COMMENTARY
// ============================================

export function getWicketCommentary(
    delivery,
    innings = {}
) {

    const wicket = delivery.wicket;

    if (!wicket) return "";

    const batter =
        innings.batting?.[wicket.playerId]?.name ??
        (
            wicket.playerId === delivery.nonStrikerId
                ? delivery.nonStrikerName
                : delivery.strikerName
        ) ??
        "Batter";

    const bowler =
        delivery.bowlerName ?? "Bowler";

    const fielder =
        innings.fielding?.[wicket.fielderId]?.name;

    const firstFielder =
        innings.fielding?.[wicket.firstFielderId]?.name;

    const secondFielder =
        innings.fielding?.[wicket.secondFielderId]?.name;

    switch (wicket.type) {

        case "bowled":
            return `WICKET! ${batter} is bowled by ${bowler}.`;

        case "caught":
            return fielder
                ? `WICKET! ${batter} is caught by ${fielder}.`
                : `WICKET! ${batter} is caught.`;

        case "caught-behind":
            return fielder
                ? `WICKET! ${batter} is caught behind by ${fielder}.`
                : `WICKET! ${batter} is caught behind.`;

        case "caught-and-bowled":
            return `WICKET! ${batter} is caught and bowled by ${bowler}.`;

        case "lbw":
            return `WICKET! ${batter} is out LBW.`;

        case "run-out": {

            const fielders = [
                firstFielder,
                secondFielder
            ].filter(Boolean);

            const credit = fielders.length
                ? ` Fielding credit: ${fielders.join(" and ")}.`
                : "";

            const timing = wicket.beforeDelivery
                ? " before delivery"
                : "";

            const directHit = wicket.directHit
                ? " Direct hit."
                : "";

            return (
                `WICKET! ${batter} is run out${timing}.` +
                directHit +
                credit
            );
        }

        case "stumped":
            return fielder
                ? `WICKET! ${batter} is stumped by ${fielder}.`
                : `WICKET! ${batter} is stumped.`;

        case "hit-wicket":
            return `WICKET! ${batter} is out hit wicket.`;

        case "obstructing-field":
            return `WICKET! ${batter} is out obstructing the field.`;

        case "hit-ball-twice":
            return `WICKET! ${batter} is out for hitting the ball twice.`;

        default:
            return `WICKET! ${batter} is out.`;
    }
}

// ============================================
// GENERATE DELIVERY COMMENTARY
// ============================================

export function generateDeliveryCommentary(
    delivery,
    innings = {}
) {

    if (!delivery || typeof delivery !== "object") {
        throw new Error("Delivery record is required.");
    }

    const parts = [];

    const bowler =
        delivery.bowlerName ?? "Bowler";

    const batter =
        delivery.strikerName ?? "Batter";

    if (delivery.type === "dead-ball") {

        parts.push(
            "Dead ball called. No runs or legal delivery recorded."
        );

    } else {

        if (delivery.type !== "before-delivery") {
            parts.push(`${bowler} to ${batter}.`);
        }

        if (
            delivery.freeHitBefore &&
            delivery.type !== "before-delivery"
        ) {
            parts.push("Free hit.");
        }

        const extras = getExtrasCommentary(delivery);

        if (extras) {
            parts.push(extras);
        }

        const batterRuns = delivery.batterRuns ?? 0;

        if (batterRuns > 0) {

            parts.push(
                getBattingCommentary(delivery)
            );

        } else if (
            !delivery.wicket &&
            (delivery.totalExtras ?? 0) === 0 &&
            delivery.type === "normal"
        ) {

            parts.push(
                getBattingCommentary(delivery)
            );
        }

        if (
            delivery.type === "no-ball" &&
            (delivery.batterRuns ?? 0) > 0
        ) {
            parts.push(
                `${delivery.totalRuns} runs in total.`
            );
        }

        if (
            delivery.shot?.collectedByKeeper &&
            !delivery.boundary &&
            !delivery.isFour &&
            !delivery.isSix &&
            delivery.type !== "before-delivery" &&
            !["caught-behind", "stumped"].includes(
                delivery.wicket?.type
            )
        ) {
            parts.push(
                "Collected by the wicketkeeper."
            );
        }

        if (delivery.wicket) {

            parts.push(
                getWicketCommentary(
                    delivery,
                    innings
                )
            );
        }

        if (
            delivery.freeHitAfter &&
            delivery.type !== "before-delivery"
        ) {

            parts.push("Free hit next.");
        }
    }

    return {
        id: delivery.id ??
            `innings-${innings.number ?? 1}-ball-${delivery.sequence ?? 0}`,

        version: COMMENTARY_VERSION,

        sequence: delivery.sequence ?? 0,

        inningsNumber: innings.number ?? 1,

        overs: delivery.overs ?? "0.0",

        legalBalls: delivery.legalBalls ?? 0,

        badge: getCommentaryBadge(delivery),

        category: getCommentaryCategory(delivery),

        text: parts.join(" "),

        runs: delivery.totalRuns ?? 0,

        ...getDeliveryClassification(delivery),

        deliveryType: delivery.type,

        collectedByKeeper: Boolean(
            delivery.shot?.collectedByKeeper
        ),

        completedRuns: delivery.completedRuns ?? 0,

        score: delivery.score ?? 0,

        wickets: delivery.wickets ?? 0,

        isWicket: Boolean(delivery.wicket),

        isBoundary: Boolean(
            delivery.isFour ||
            delivery.isSix ||
            delivery.boundary === 4 ||
            delivery.boundary === 6
        ),

        recordedAt: delivery.recordedAt ?? null
    };
}

// ============================================
// INNINGS COMMENTARY
// ============================================

export function getInningsCommentary(
    innings,
    options = {}
) {

    const {
        newestFirst = true,
        category = "all",
        limit = null
    } = options;

    let commentary = (innings.deliveries ?? [])
        .map(delivery =>
            generateDeliveryCommentary(
                delivery,
                innings
            )
        );

    if (category !== "all") {

        commentary = commentary.filter(
            item => matchesCommentaryFilter(item, category)
        );
    }

    if (newestFirst) {
        commentary.reverse();
    }

    if (Number.isInteger(limit) && limit >= 0) {
        commentary = commentary.slice(0, limit);
    }

    return commentary;
}

// ============================================
// COMPLETE MATCH COMMENTARY
// ============================================

export function getMatchCommentary(
    state,
    options = {}
) {

    const {
        newestFirst = true,
        category = "all",
        limit = null
    } = options;

    let commentary = (state.innings ?? [])
        .flatMap(innings =>
            getInningsCommentary(innings, {
                newestFirst: false,
                category
            })
        );

    if (newestFirst) {
        commentary.reverse();
    }

    if (Number.isInteger(limit) && limit >= 0) {
        commentary = commentary.slice(0, limit);
    }

    return commentary;
}
