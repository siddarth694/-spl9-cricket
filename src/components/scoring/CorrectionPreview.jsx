
import { useMemo, useRef, useState } from "react";

import {
    ArrowLeft,
    ArrowRight,
    ShieldCheck,
    CheckCircle2,
    AlertTriangle,
    History,
    Users,
    Target,
    Trophy,
    ChevronDown,
    ChevronRight,
    X
} from "lucide-react";

import {
    confirmResolvedCorrection
} from "../../utils/correctionResolver";

import {
    compareCorrectionImpact
} from "../../utils/correctionEngine";

import {
    replayValidatedEvents
} from "../../utils/scoringValidation";

import {
    formatOvers
} from "../../utils/scoringRules";

import "../../styles/historicalCorrection.css";
import "../../styles/correctionPreview.css";

// ============================================
// DISPLAY HELPERS
// ============================================

function equal(a, b) {
    return JSON.stringify(a) === JSON.stringify(b);
}

function displayValue(value) {
    if (value === null || value === undefined) {
        return "—";
    }

    if (typeof value === "boolean") {
        return value ? "Yes" : "No";
    }

    if (typeof value === "object") {
        return JSON.stringify(value);
    }

    return String(value);
}

function humanize(value) {
    return String(value ?? "Unknown")
        .replaceAll("-", " ")
        .replace(/([a-z])([A-Z])/g, "$1 $2");
}

function signed(value) {
    if (value === null || value === undefined) {
        return "—";
    }

    return value > 0 ? `+${value}` : String(value);
}

function resultText(result) {
    if (!result) {
        return "No final result";
    }

    if (result.type === "win") {
        return `${result.winnerTeamName} won by ${
            result.margin
        } ${result.marginType}`;
    }

    if (result.type === "tie") {
        return "Match tied";
    }

    return humanize(result.type);
}

function getPlayerFields(discipline) {
    if (discipline === "batting") {
        return [
            ["runs", "Runs"],
            ["balls", "Balls faced"],
            ["fours", "Fours"],
            ["sixes", "Sixes"],
            ["dots", "Dot balls"],
            ["status", "Batting status"],
            ["dismissal", "Dismissal"]
        ];
    }

    if (discipline === "bowling") {
        return [
            ["balls", "Legal balls"],
            ["runs", "Runs conceded"],
            ["wickets", "Wickets"],
            ["maidens", "Maidens"],
            ["dots", "Dot balls"],
            ["wides", "Wides"],
            ["noBalls", "No-balls"]
        ];
    }

    return [
        ["catches", "Catches"],
        ["stumpings", "Stumpings"],
        ["runOuts", "Run-outs"],
        ["directHitRunOuts", "Direct run-outs"],
        ["assistedRunOuts", "Assisted run-outs"]
    ];
}

// ============================================
// REUSABLE COMPARISON ROW
// ============================================

function ComparisonRow({
    label,
    original,
    revised,
    formatter = displayValue
}) {
    const changed = !equal(original, revised);

    return (
        <div
            className={
                "cp-comparison-row " +
                (changed ? "changed" : "")
            }
        >
            <span>{label}</span>

            <strong>
                {formatter(original)}
            </strong>

            <ArrowRight size={13} />

            <strong className={
                changed ? "cp-highlight" : ""
            }>
                {formatter(revised)}
            </strong>
        </div>
    );
}

// ============================================
// INNINGS COMPARISON
// ============================================

function InningsComparison({ item }) {
    const original = item.original;
    const revised = item.revised;

    const changed = Object.values(
        item.difference
    ).some(value =>
        value !== null && value !== 0
    ) || !equal(original, revised);

    return (
        <div className="cp-card">

            <div className="cp-card-heading">
                <div>
                    <small>
                        INNINGS {item.inningsNumber}
                    </small>

                    <h3>{item.battingTeamName}</h3>
                </div>

                <span className={
                    changed
                        ? "cp-tag changed"
                        : "cp-tag"
                }>
                    {changed ? "Updated" : "Unchanged"}
                </span>
            </div>

            <div className="cp-score-grid">

                <div className="cp-score-box">

                    <small>ORIGINAL</small>

                    <strong>
                        {original
                            ? `${original.runs}/${original.wickets}`
                            : "—"}
                    </strong>

                    <span>
                        {original
                            ? `${original.overs} overs`
                            : "Not started"}
                    </span>

                </div>

                <ArrowRight size={19} />

                <div className="cp-score-box revised">

                    <small>CORRECTED</small>

                    <strong>
                        {revised
                            ? `${revised.runs}/${revised.wickets}`
                            : "—"}
                    </strong>

                    <span>
                        {revised
                            ? `${revised.overs} overs`
                            : "Not started"}
                    </span>

                </div>

            </div>

            <div className="cp-delta-grid">

                {[
                    ["Runs", item.difference.runs],
                    ["Wickets", item.difference.wickets],
                    ["Legal balls", item.difference.legalBalls],
                    ["Extras", item.difference.extras]
                ].map(([label, value]) => (
                    <div key={label}>

                        <small>{label}</small>

                        <strong className={
                            value !== 0
                                ? "cp-highlight"
                                : ""
                        }>
                            {signed(value)}
                        </strong>

                    </div>
                ))}

            </div>

            <div className="cp-comparison-table">

                <ComparisonRow
                    label="Run rate"
                    original={original?.runRate}
                    revised={revised?.runRate}
                />

                <ComparisonRow
                    label="Extras"
                    original={original?.extras}
                    revised={revised?.extras}
                />

                <ComparisonRow
                    label="Balls remaining"
                    original={original?.ballsRemaining}
                    revised={revised?.ballsRemaining}
                />

                {(original?.target != null ||
                    revised?.target != null) && (
                    <>

                        <ComparisonRow
                            label="Chase target"
                            original={original?.target}
                            revised={revised?.target}
                        />

                        <ComparisonRow
                            label="Runs required"
                            original={original?.runsRequired}
                            revised={revised?.runsRequired}
                        />

                        <ComparisonRow
                            label="Required rate"
                            original={original?.requiredRunRate}
                            revised={revised?.requiredRunRate}
                        />

                    </>
                )}

                <ComparisonRow
                    label="Free hit"
                    original={original?.freeHit}
                    revised={revised?.freeHit}
                />

                <ComparisonRow
                    label="Innings status"
                    original={original?.status}
                    revised={revised?.status}
                    formatter={value =>
                        value == null
                            ? "—"
                            : humanize(value)
                    }
                />

            </div>

        </div>
    );
}

// ============================================
// PLAYER STATISTICS COMPARISON
// ============================================

function PlayerComparison({
    change,
    ballsPerOver
}) {
    const [expanded, setExpanded] = useState(false);

    const original = change.original;
    const revised = change.revised;

    const fields = getPlayerFields(
        change.discipline
    );

    const knownKeys = new Set([
        "playerId",
        "name",
        ...fields.map(([key]) => key)
    ]);

    // Include additional changed statistics
    // instead of silently hiding them.

    const additionalFields = [
        ...new Set([
            ...Object.keys(original ?? {}),
            ...Object.keys(revised ?? {})
        ])
    ].filter(key =>
        !knownKeys.has(key) &&
        !equal(original?.[key], revised?.[key])
    ).map(key => [key, humanize(key)]);

    const allFields = [
        ...fields,
        ...additionalFields
    ];

    const changedFields = allFields.filter(
        ([key]) =>
            !equal(original?.[key], revised?.[key])
    );

    function headline(stats) {
        if (!stats) return "—";

        if (change.discipline === "batting") {
            return `${stats.runs ?? 0} (${
                stats.balls ?? 0
            })`;
        }

        if (change.discipline === "bowling") {
            return `${
                formatOvers(
                    stats.balls ?? 0,
                    ballsPerOver
                )
            }-${stats.maidens ?? 0}-${
                stats.runs ?? 0
            }-${stats.wickets ?? 0}`;
        }

        return `${
            stats.catches ?? 0
        }C · ${
            stats.stumpings ?? 0
        }St · ${
            stats.runOuts ?? 0
        }RO`;
    }

    return (
        <div className="cp-player-card">

            <button
                className="cp-player-heading"
                aria-expanded={expanded}
                onClick={() =>
                    setExpanded(old => !old)
                }
            >
                <div className="cp-avatar">
                    {change.playerName
                        ?.slice(0, 1)
                        .toUpperCase() ?? "P"}
                </div>

                <div className="cp-player-name">

                    <strong>
                        {change.playerName}
                    </strong>

                    <small>
                        Innings {change.inningsNumber}
                        {" · "}
                        {humanize(change.discipline)}
                    </small>

                </div>

                <div className="cp-player-count">
                    {changedFields.length}
                    {" changes"}
                </div>

                {expanded
                    ? <ChevronDown size={17} />
                    : <ChevronRight size={17} />}

            </button>

            <div className="cp-player-scores">

                <div>
                    <small>Original</small>
                    <strong>{headline(original)}</strong>
                </div>

                <ArrowRight size={16} />

                <div>
                    <small>Corrected</small>
                    <strong className="cp-highlight">
                        {headline(revised)}
                    </strong>
                </div>

            </div>

            {expanded && (
                <div className="cp-comparison-table">

                    {changedFields.map(([key, label]) => (
                        <ComparisonRow
                            key={key}
                            label={label}
                            original={original?.[key]}
                            revised={revised?.[key]}
                        />
                    ))}

                </div>
            )}

        </div>
    );
}

// ============================================
// EVENT CHANGE DETAILS
// ============================================

function EventDetails({
    original,
    revised,
    playerName
}) {
    const keys = [
        "type",
        "deliveryType",
        "runs",
        "completedRuns",
        "boundary",
        "noBallRunsType",
        "participants",
        "wicket",
        "shot",
        "strikerId",
        "nonStrikerId",
        "bowlerId",
        "playerId",
        "reason",
        "notes"
    ];

    function formatEventField(key, value) {
        if (value == null) return "—";

        if (key === "participants") {
            return [
                `Striker: ${playerName(value.strikerId)}`,
                `Non-striker: ${playerName(value.nonStrikerId)}`,
                `Bowler: ${playerName(value.bowlerId)}`
            ].join("\n");
        }

        if (key === "wicket") {
            const details = [
                humanize(value.type),
                playerName(value.playerId)
            ];

            if (value.fielderId) {
                details.push(
                    `Fielder: ${playerName(value.fielderId)}`
                );
            }

            if (value.firstFielderId) {
                details.push(
                    `First: ${playerName(value.firstFielderId)}`
                );
            }

            if (value.secondFielderId) {
                details.push(
                    `Second: ${playerName(value.secondFielderId)}`
                );
            }

            if (value.survivingBatterEnd) {
                details.push(
                    `Survivor: ${value.survivingBatterEnd} end`
                );
            }

            if (value.directHit !== undefined) {
                details.push(
                    `Direct hit: ${value.directHit ? "Yes" : "No"}`
                );
            }

            return details.join("\n");
        }

        if (key === "shot") {
            return [
                value.region,
                `${value.battingHand}-handed`,
                value.collectedByKeeper
                    ? "Collected by keeper"
                    : null,
                `Placement: ${value.x}, ${value.y}`
            ].filter(Boolean).join("\n");
        }

        if ([
            "strikerId",
            "nonStrikerId",
            "bowlerId",
            "playerId"
        ].includes(key)) {
            return playerName(value);
        }

        return displayValue(value);
    }

    const changedKeys = keys.filter(key =>
        !equal(original?.[key], revised?.[key])
    );

    return (
        <div className="cp-event-details">

            {changedKeys.map(key => (
                <div
                    className="cp-event-field"
                    key={key}
                >
                    <small>{humanize(key)}</small>

                    <div className="cp-event-values">

                        <div>
                            <small>Original</small>
                            <span>
                                {formatEventField(
                                    key,
                                    original?.[key]
                                )}
                            </span>
                        </div>

                        <div>
                            <small>Corrected</small>
                            <span className="cp-highlight">
                                {formatEventField(
                                    key,
                                    revised?.[key]
                                )}
                            </span>
                        </div>

                    </div>
                </div>
            ))}

            {!changedKeys.length && (
                <p className="hc-help">
                    No displayable field changes.
                </p>
            )}

            <details className="cp-raw-details">

                <summary>
                    View complete event records
                </summary>

                <small>Original event</small>

                <pre>
                    {JSON.stringify(original, null, 2)}
                </pre>

                <small>Revised event</small>

                <pre>
                    {JSON.stringify(revised, null, 2)}
                </pre>

            </details>

        </div>
    );
}

// ============================================
// MAIN CORRECTION PREVIEW
// ============================================

export default function CorrectionPreview({
    match,
    session,
    resolution,
    correctedBy = null,
    onApply,
    onBack,
    onCancel
}) {
    const [tab, setTab] = useState("scores");

    const [playerFilter, setPlayerFilter] =
        useState("all");

    const [approvedReview, setApprovedReview] =
        useState(null);

    const [applying, setApplying] =
        useState(false);

    const [error, setError] = useState("");

    const applyingRef = useRef(false);

    const ballsPerOver =
        match.rulesSnapshot?.matchRules
            ?.ballsPerOver ?? 6;

    const allPlayers = [
        ...match.playingXI.teamA.players,
        ...match.playingXI.teamB.players
    ];

    function playerName(id) {
        if (!id) return "Not selected";

        return allPlayers.find(player =>
            (player.playerId ?? player.id) === id
        )?.name ?? id;
    }

    // Recalculate the visible comparison.
    // Do not rely only on stored impact values.

    const review = useMemo(() => {
        try {
            if (
                !resolution?.success ||
                !resolution?.canApply
            ) {
                throw new Error(
                    "Resolve all conflicts before reviewing."
                );
            }

            if (resolution.matchId !== match.id) {
                throw new Error(
                    "Correction belongs to another match."
                );
            }

            const original = replayValidatedEvents(
                match,
                session.events
            );

            if (!original.success) {
                throw new Error(
                    "Current match history is invalid."
                );
            }

            if (!equal(
                original.events,
                resolution.originalEvents
            )) {
                throw new Error(
                    "Match history changed. Restart the correction."
                );
            }

            const revised = replayValidatedEvents(
                match,
                resolution.events
            );

            if (!revised.success) {
                throw new Error(
                    "Revised match history is invalid."
                );
            }

            if (
                !equal(revised.state, resolution.state) ||
                !equal(revised.events, resolution.events)
            ) {
                throw new Error(
                    "Correction preview changed. Review again."
                );
            }

            return {
                valid: true,

                impact: compareCorrectionImpact(
                    original.state,
                    revised.state
                )
            };

        } catch (error) {
            return {
                valid: false,
                message: error.message
            };
        }

    }, [match, session.events, resolution]);

    const approved =
        approvedReview === review;

    const impact = review.impact;

    const playerChanges =
        impact?.playerChanges ?? [];

    const visiblePlayers =
        playerFilter === "all"
            ? playerChanges
            : playerChanges.filter(change =>
                change.discipline === playerFilter
            );

    const removedEvents =
        resolution?.resolutions?.reduce(
            (total, item) =>
                total + (item.removedEvents?.length ?? 0),
            0
        ) ?? 0;

    const reopened =
        ["completed", "tied"].includes(
            impact?.originalStatus
        ) &&
        !["completed", "tied"].includes(
            impact?.revisedStatus
        );

    async function applyCorrection() {
        if (applyingRef.current) return;

        try {
            if (!review.valid || !approved) {
                throw new Error(
                    "Review and approve all changes first."
                );
            }

            if (typeof onApply !== "function") {
                throw new Error(
                    "Correction integration is not available."
                );
            }

            applyingRef.current = true;
            setApplying(true);
            setError("");

            // The resolver independently rebuilds
            // the entire correction before accepting it.

            const result = confirmResolvedCorrection({
                match,
                events: session.events,
                session: resolution,
                confirmed: true,
                correctedBy
            });

            if (!result.success) {
                throw new Error(
                    "Correction could not be confirmed."
                );
            }

            // The parent component will commit
            // the verified state and audit record.

            await onApply(result);

        } catch (error) {
            setError(error.message);
            setApprovedReview(null);

        } finally {
            applyingRef.current = false;
            setApplying(false);
        }
    }

    function cancelCorrection() {
        if (applyingRef.current) return;

        const confirmed = window.confirm(
            "Discard this correction? " +
            "The active match will remain unchanged."
        );

        if (confirmed) {
            onCancel?.();
        }
    }

    // ========================================
    // INVALID OR STALE REVIEW
    // ========================================

    if (!review.valid) {
        return (
            <section className="hc-screen">

                <div className="hc-heading">
                    <button
                        className="hc-icon"
                        onClick={onBack}
                        aria-label="Back"
                    >
                        <ArrowLeft size={20} />
                    </button>

                    <div>
                        <h2>Correction blocked</h2>
                        <p>Review cannot continue</p>
                    </div>
                </div>

                <div className="cp-blocked">

                    <AlertTriangle size={48} />

                    <h3>Invalid correction preview</h3>

                    <p>{review.message}</p>

                </div>

                <button
                    className="hc-primary"
                    onClick={onBack}
                >
                    Return to correction
                </button>

                <button
                    className="v3-secondary"
                    onClick={cancelCorrection}
                >
                    Cancel correction
                </button>

            </section>
        );
    }

    // ========================================
    // VALID REVIEW
    // ========================================

    return (
        <section className="hc-screen cp-screen">

            <div className="hc-heading">

                <button
                    className="hc-icon"
                    disabled={applying}
                    onClick={onBack}
                    aria-label="Back"
                >
                    <ArrowLeft size={20} />
                </button>

                <div>
                    <h2>Review Correction</h2>
                    <p>Final verification before applying</p>
                </div>

                <ShieldCheck
                    className="cp-shield"
                    size={25}
                />

            </div>

            <div className="cp-verified">

                <CheckCircle2 size={19} />

                <div>
                    <strong>Historical replay successful</strong>

                    <small>
                        Active match has not been changed
                    </small>
                </div>

            </div>

            <div className="cp-tabs">

                {[
                    ["scores", "Scores", Target],
                    ["players", "Players", Users],
                    ["history", "History", History]
                ].map(([value, label, Icon]) => (
                    <button
                        key={value}
                        disabled={applying}
                        className={
                            tab === value ? "active" : ""
                        }
                        onClick={() => setTab(value)}
                    >
                        <Icon size={16} />
                        {label}
                    </button>
                ))}

            </div>

            <div className="hc-scroll cp-scroll">

                {/* SCORE COMPARISON */}

                {tab === "scores" && (
                    <>

                        {impact.innings.map(item => (
                            <InningsComparison
                                key={item.inningsNumber}
                                item={item}
                            />
                        ))}

                        <div className="cp-card">

                            <div className="cp-card-heading">

                                <div>
                                    <small>MATCH IMPACT</small>
                                    <h3>Result comparison</h3>
                                </div>

                                <Trophy size={22} />

                            </div>

                            <div className="cp-result">

                                <small>ORIGINAL RESULT</small>

                                <strong>
                                    {resultText(
                                        impact.originalResult
                                    )}
                                </strong>

                            </div>

                            <div className="cp-result revised">

                                <small>CORRECTED RESULT</small>

                                <strong>
                                    {resultText(
                                        impact.revisedResult
                                    )}
                                </strong>

                            </div>

                            <ComparisonRow
                                label="Match status"
                                original={impact.originalStatus}
                                revised={impact.revisedStatus}
                                formatter={humanize}
                            />

                            {impact.resultChanged && (
                                <div className="cp-warning">
                                    <AlertTriangle size={18} />

                                    <span>
                                        The match result will change.
                                    </span>
                                </div>
                            )}

                            {reopened && (
                                <div className="cp-warning">
                                    <AlertTriangle size={18} />

                                    <span>
                                        The completed match will
                                        reopen and may require
                                        additional scoring.
                                    </span>
                                </div>
                            )}

                            {!impact.resultChanged &&
                                !reopened && (
                                <p className="hc-help">
                                    Match result remains unchanged.
                                </p>
                            )}

                        </div>

                        <div className="cp-card">

                            <h3>Correction summary</h3>

                            <div className="cp-summary-row">
                                <span>Player stat changes</span>
                                <strong>
                                    {playerChanges.length}
                                </strong>
                            </div>

                            <div className="cp-summary-row">
                                <span>Resolution actions</span>
                                <strong>
                                    {resolution.resolutions.length}
                                </strong>
                            </div>

                            <div className="cp-summary-row">
                                <span>Original events</span>
                                <strong>
                                    {resolution.originalEvents.length}
                                </strong>
                            </div>

                            <div className="cp-summary-row">
                                <span>Corrected events</span>
                                <strong>
                                    {resolution.events.length}
                                </strong>
                            </div>

                            <div className="cp-summary-row">
                                <span>Removed events</span>
                                <strong>
                                    {removedEvents}
                                </strong>
                            </div>

                        </div>

                    </>
                )}

                {/* PLAYER COMPARISON */}

                {tab === "players" && (
                    <>

                        <div className="cp-card">

                            <h3>Affected player statistics</h3>

                            <p className="hc-help">
                                Select a player to inspect
                                every changed statistic.
                            </p>

                            <div className="cp-filters">

                                {[
                                    ["all", "All"],
                                    ["batting", "Batting"],
                                    ["bowling", "Bowling"],
                                    ["fielding", "Fielding"]
                                ].map(([value, label]) => (

                                    <button
                                        key={value}
                                        className={
                                            playerFilter === value
                                                ? "active"
                                                : ""
                                        }
                                        onClick={() =>
                                            setPlayerFilter(value)
                                        }
                                    >
                                        {label}
                                    </button>

                                ))}

                            </div>

                        </div>

                        {visiblePlayers.map(change => (
                            <PlayerComparison
                                key={[
                                    change.inningsNumber,
                                    change.discipline,
                                    change.playerId
                                ].join("-")}
                                change={change}
                                ballsPerOver={ballsPerOver}
                            />
                        ))}

                        {!visiblePlayers.length && (
                            <div className="cp-empty">
                                <CheckCircle2 size={30} />

                                <strong>
                                    No affected statistics
                                </strong>

                                <p>
                                    No player changes in
                                    this category.
                                </p>
                            </div>
                        )}

                    </>
                )}

                {/* CORRECTION HISTORY */}

                {tab === "history" && (
                    <>

                        <div className="cp-card">

                            <div className="cp-card-heading">

                                <div>
                                    <small>INITIAL CORRECTION</small>

                                    <h3>
                                        Event {
                                            resolution
                                                .initialCorrection
                                                .eventIndex + 1
                                        }
                                    </h3>
                                </div>

                                <History size={21} />

                            </div>

                            <p className="cp-reason">
                                {
                                    resolution
                                        .initialCorrection
                                        .reason
                                }
                            </p>

                            <EventDetails
                                original={
                                    resolution
                                        .initialCorrection
                                        .original
                                }
                                revised={
                                    resolution
                                        .initialCorrection
                                        .revised
                                }
                                playerName={playerName}
                            />

                        </div>

                        {resolution.resolutions.map(
                            (item, index) => (

                            <div
                                className="cp-card"
                                key={item.id}
                            >

                                <div className="cp-card-heading">

                                    <div>
                                        <small>
                                            RESOLUTION {index + 1}
                                        </small>

                                        <h3>
                                            {humanize(item.action)}
                                        </h3>
                                    </div>

                                    <CheckCircle2
                                        size={21}
                                        className="cp-highlight"
                                    />

                                </div>

                                <p className="cp-reason">
                                    {item.reason}
                                </p>

                                <ComparisonRow
                                    label="Event position"
                                    original={item.eventIndex + 1}
                                    revised={item.eventIndex + 1}
                                />

                                <EventDetails
                                    original={item.original}
                                    revised={item.revised}
                                    playerName={playerName}
                                />

                                {!!item.removedEvents?.length && (
                                    <details className="cp-raw-details">

                                        <summary>
                                            View {
                                                item.removedEvents.length
                                            } removed events
                                        </summary>

                                        <pre>
                                            {JSON.stringify(
                                                item.removedEvents,
                                                null,
                                                2
                                            )}
                                        </pre>

                                    </details>
                                )}

                            </div>

                        ))}

                        {!resolution.resolutions.length && (
                            <div className="cp-empty">

                                <CheckCircle2 size={30} />

                                <strong>
                                    No additional conflicts
                                </strong>

                                <p>
                                    Initial correction replayed
                                    without conflicts.
                                </p>

                            </div>
                        )}

                    </>
                )}

            </div>

            {/* FINAL APPROVAL */}

            <div className="cp-footer">

                {error && (
                    <div
                        className="cp-warning"
                        role="alert"
                    >
                        <AlertTriangle size={18} />
                        <span>{error}</span>
                    </div>
                )}

                <label className="cp-approval">

                    <input
                        type="checkbox"
                        disabled={applying}
                        checked={approved}
                        onChange={event =>
                            setApprovedReview(
                                event.target.checked
                                    ? review
                                    : null
                            )
                        }
                    />

                    <span>
                        I have reviewed the score,
                        player statistics, match result
                        and correction history.
                    </span>

                </label>

                <button
                    className="hc-primary"
                    disabled={!approved || applying}
                    onClick={applyCorrection}
                >
                    <ShieldCheck size={19} />

                    {applying
                        ? "Verifying correction..."
                        : "Apply Correction"}
                </button>

                <button
                    className="cp-cancel"
                    disabled={applying}
                    onClick={cancelCorrection}
                >
                    <X size={15} />
                    Cancel correction
                </button>

            </div>

        </section>
    );
}
