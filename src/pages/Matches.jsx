import {useSeason} from "../context/SeasonContext.jsx";
import {rememberMatchPreview} from "../utils/liveMatchPreview.js";
import {prefetchRelay} from "../utils/relayPrefetch.js";
import {USING_EMULATORS} from "../firebaseBase.js";
import {SEASON_ID} from "../utils/season.js";
import {useTabSwipe} from '../utils/tabSwipe.js';
import TeamShield from "../components/TeamShield.jsx";
import {dlsResultText} from "../utils/dlsDisplay.js";
import {
    useEffect,
    useMemo,
    useState
} from "react";

import { Link, useNavigate } from "react-router-dom";

import {
    CalendarDays,
    CalendarClock,
    Clock,
    MapPin,
    Plus,
    Shuffle,
    Trophy,
    Shield,
    Search,
    Pencil,
    History,
    X,
    Ban,
    Radio,
    WifiOff,
    LoaderCircle,
    AlertTriangle,
    CheckCircle2,
    Eye,
    ArrowLeft,
    ArrowRight,
    Play,
    Users,
    Coins,
    LockKeyhole,
    Settings2
} from "lucide-react";

import {
    motion,
    useReducedMotion
} from "motion/react";

import { useAuth } from "../context/AuthContext";
import { useMatches } from "../context/MatchContext";
import { useTheme } from "../context/ThemeContext";

import {
    MATCH_STAGES,
    getStageLabel,
    getStatusLabel,
    formatMatchDate,
    formatMatchTime,
    toLocalDateTime,
    createMatchDraft
} from "../utils/matchUtils";

import {useMatchCardPayload} from "../utils/useMatchCardPayload.js";
import {matchCardScore} from "../utils/matchCardScore.js";
import "../styles/matches.css";
import "../styles/simpleMatches.css";

// ==========================================
// MATCH STATUS OPTIONS
// ==========================================

const STATUS_OPTIONS = [
    { value: "scheduled", label: "Scheduled" },
    { value: "live", label: "Live" },
    { value: "postponed", label: "Postponed" },
    { value: "completed", label: "Completed" },
    { value: "cancelled", label: "Cancelled" },
    { value: "interrupted", label: "Interrupted" },
    { value: "abandoned", label: "Abandoned" },
    { value: "noResult", label: "No Result" }
];

// ==========================================
// FORM FIELD
// ==========================================

function Field({
    label,
    value,
    onChange,
    type = "text",
    options,
    disabled = false,
    required = false,
    placeholder = "",
    min,
    max,
    maxLength
}) {

    return (

        <label className="match-field">

            <span>

                {label}

                {required && " *"}

            </span>

            {options ? (

                <select
                    value={value}
                    disabled={disabled}
                    required={required}
                    onChange={event =>
                        onChange(event.target.value)
                    }
                >

                    {options.map(option => (

                        <option
                            key={option.value}
                            value={option.value}
                        >

                            {option.label}

                        </option>

                    ))}

                </select>

            ) : (

                <input
                    type={type}
                    value={value}
                    disabled={disabled}
                    required={required}
                    placeholder={placeholder}
                    min={min}
                    max={max}
                    maxLength={maxLength}
                    onChange={event =>
                        onChange(event.target.value)
                    }
                />

            )}

        </label>
    );
}

// ==========================================
// MODAL
// ==========================================

function Modal({
    title,
    children,
    onClose,
    busy = false
}) {

    useEffect(() => {

        const previousOverflow =
            document.body.style.overflow;

        document.body.style.overflow = "hidden";

        function handleEscape(event) {

            if (event.key === "Escape" && !busy) {

                onClose();
            }
        }

        window.addEventListener(
            "keydown",
            handleEscape
        );

        return () => {

            document.body.style.overflow =
                previousOverflow;

            window.removeEventListener(
                "keydown",
                handleEscape
            );
        };

    }, [busy, onClose]);

    return (

        <div
            className="match-modal-backdrop"
            onClick={event => {

                if (
                    event.target === event.currentTarget &&
                    !busy
                ) {
                    onClose();
                }
            }}
        >

            <section
                className="match-modal"
                role="dialog"
                aria-modal="true"
                aria-label={title}
            >

                <div className="match-modal-header">

                    <h2>{title}</h2>

                    <button
                        type="button"
                        className="match-icon-button"
                        aria-label="Close dialog"
                        disabled={busy}
                        onClick={onClose}
                    >

                        <X size={22} />

                    </button>

                </div>

                <div className="match-modal-content">

                    {children}

                </div>

            </section>

        </div>
    );
}

// ==========================================
// TEAM DISPLAY
// ==========================================

function TeamDisplay({ team, fallback }) {

    return (

        <div className="match-team">

            <TeamShield team={{...team,name:team?.name||fallback}} size={38}/>
            <strong>

                {team?.name || fallback}

            </strong>

        </div>
    );
}

// ==========================================
// MATCH STATUS
// ==========================================

function MatchStatus({ status }) {

    return (

        <span
            className={`match-status ${status}`}
            style={
                status === "live"
                    ? {
                        color: "var(--spl-success)",
                        background: "rgba(22,163,74,0.12)",
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "6px"
                    }
                    : undefined
            }
        >

            {status === "live" && (

                <Radio size={14} />

            )}

            {getStatusLabel(status)}

        </span>
    );
}

// ==========================================
// LIVE MATCH SETUP SUMMARY
// ==========================================

function MatchSetupSummary({
    match,
    teamA,
    teamB
}) {

    if (
        !match.rulesSnapshot ||
        !match.playingXI ||
        !match.toss
    ) {
        return null;
    }

    const rules = match.rulesSnapshot.matchRules;

    const powerplay =
        match.rulesSnapshot.powerplayRules;

    function getTeamName(teamId) {

        if (teamId === match.teamAId) {

            return (
                match.playingXI.teamA.teamName ||
                teamA?.name ||
                "Team A"
            );
        }

        return (
            match.playingXI.teamB.teamName ||
            teamB?.name ||
            "Team B"
        );
    }

    return (

        <div
            className="rounded-xl p-3 flex flex-col gap-3"
            style={{
                background: "var(--spl-surface-secondary)",
                border: "1px solid var(--spl-border)"
            }}
        >

            <div
                className="flex items-center gap-2 text-sm font-bold"
                style={{
                    color: "var(--spl-success)"
                }}
            >

                <CheckCircle2 size={18} />

                Match Setup Completed

            </div>

            <div className="grid grid-cols-2 gap-2">

                <div
                    className="rounded-lg p-3"
                    style={{
                        background: "var(--spl-surface)"
                    }}
                >

                    <p className="match-muted text-xs">

                        Overs

                    </p>

                    <strong className="text-lg">

                        {rules.overs}

                    </strong>

                </div>

                <div
                    className="rounded-lg p-3"
                    style={{
                        background: "var(--spl-surface)"
                    }}
                >

                    <p className="match-muted text-xs">

                        Bowling Limit

                    </p>

                    <strong className="text-lg">

                        {rules.maxOversPerBowler}

                    </strong>

                </div>

                <div
                    className="rounded-lg p-3"
                    style={{
                        background: "var(--spl-surface)"
                    }}
                >

                    <p className="match-muted text-xs">

                        Players per Team

                    </p>

                    <strong className="text-lg">

                        {rules.playingXI}

                    </strong>

                </div>

                <div
                    className="rounded-lg p-3"
                    style={{
                        background: "var(--spl-surface)"
                    }}
                >

                    <p className="match-muted text-xs">

                        Powerplay

                    </p>

                    <strong
                        className="text-sm"
                        style={{
                            color: powerplay?.enabled
                                ? "var(--spl-success)"
                                : "var(--spl-text-muted)"
                        }}
                    >

                        {powerplay?.enabled
                            ? "Enabled"
                            : "Disabled"}

                    </strong>

                </div>

            </div>

            <div
                className="flex items-start gap-2 text-sm"
                style={{
                    color: "var(--spl-text-secondary)"
                }}
            >

                <Coins
                    size={19}
                    className="shrink-0"
                    style={{
                        color: "var(--spl-primary)"
                    }}
                />

                <span>

                    <strong>

                        {getTeamName(
                            match.toss.winnerTeamId
                        )}

                    </strong>

                    {" won the toss and elected to "}

                    <strong>

                        {match.toss.decision}

                    </strong>.

                </span>

            </div>

            <div className="text-sm">

                Batting first:{" "}

                <strong>

                    {getTeamName(
                        match.toss.battingFirstTeamId
                    )}

                </strong>

            </div>

            <div
                className="flex items-center gap-2 text-xs"
                style={{
                    color: "var(--spl-text-muted)"
                }}
            >

                <LockKeyhole size={15} />

                Match configuration locked

            </div>

        </div>
    );
}

// ==========================================
// MATCH CARD
// ==========================================


function MatchCard({
    match,
    teams,
    canEdit,
    canScore = canEdit,
    onAction
}) {
    const navigate = useNavigate();
    const [opened, setOpened] = useState(false);

    const teamA = teams.find(t => String(t.id) === String(match.teamAId));
    const teamB = teams.find(t => String(t.id) === String(match.teamBId));

    const nameA = match.playingXI?.teamA?.teamName ||
        teamA?.name || "Team A";

    const nameB = match.playingXI?.teamB?.teamName ||
        teamB?.name || "Team B";

    const scheduled = match.status === "scheduled";
    const postponed = match.status === "postponed";

    const hasSetup = Boolean(
        match.rulesSnapshot &&
        match.playingXI &&
        match.toss
    );

    // SCORING_CONFIRMATION_710B1

    const needsScoringConfirmation =
        canScore &&
        hasSetup &&
        ["live", "interrupted"].includes(match.status);

    const scoringLabel =
        match.status === "interrupted"
            ? "Resume Match"
            : !match.scoringStatus ||
              match.scoringStatus === "not-initialized"
                ? "Start Scoring"
                : "Continue Scoring";

    const battingFirstName =
        String(match.toss?.battingFirstTeamId) ===
        String(match.teamAId)
            ? nameA
            : String(match.toss?.battingFirstTeamId) ===
              String(match.teamBId)
                ? nameB
                : "";

    function openScoring() {
        setOpened(false);

        navigate(
            "/matches/" + match.id + "/scoring"
        );
    }

    function warmPublicMatch() {
        if(match.archiveScores)return;
        if (canScore || document.hidden || navigator.onLine === false) return;
        if (SEASON_ID === import.meta.env.VITE_SPL_RELAY_SEASON) prefetchRelay({
            location: {hash: `#/matches/${encodeURIComponent(match.id)}/live`},
            configured: import.meta.env.VITE_SPL_RELAY_URL,
            configuredSeason: SEASON_ID,
            allowedIds: import.meta.env.VITE_SPL_RELAY_MATCH_IDS,
            emulator: USING_EMULATORS
        });
    }
    function openMatch() {
        if (!canScore || !["scheduled", "live", "interrupted"].includes(match.status)) {
            rememberMatchPreview(match);
            warmPublicMatch();
            navigate(`/matches/${encodeURIComponent(match.id)}/live`);
            return;
        }
        if (needsScoringConfirmation) {
            setOpened(true);
            return;
        }

        if (hasSetup) {
            openScoring();
        } else {
            setOpened(true);
        }
    }

    const payload = useMatchCardPayload(match);
    const {scoreFor,situation:liveSituation}=matchCardScore(match,payload);
    const tossName = String(match.toss?.winnerTeamId) === String(match.teamAId) ? nameA : String(match.toss?.winnerTeamId) === String(match.teamBId) ? nameB : null;
    const tossText = tossName && ['bat','bowl'].includes(match.toss?.decision) ? `${tossName} elected to ${match.toss.decision}` : null;
    const result = match.result;
    const active = ['live','interrupted'].includes(match.status);
    const situation = dlsResultText(result) ?? (result?.winnerTeamName ? `${result.winnerTeamName} won${result.margin != null && result.marginType ? ` by ${result.margin} ${result.marginType}` : ''}` : result?.type === 'tie' ? 'Match tied' : liveSituation);
    function teamRow(team, name, id) {
        const score = scoreFor(id);
        return <div className="sm-team-row"><TeamShield team={{...team,name}} size={28}/><strong className="sm-team-name">{name}</strong>{score && <span className="sm-inline-score">{score.runs}/{score.wickets} <small>({score.overs})</small></span>}</div>;
    }

    function action(type, label) {
        return (
            <button
                type="button"
                className="match-button secondary"
                onClick={() => {
                    setOpened(false);
                    onAction(type, match);
                }}
            >
                {label}
            </button>
        );
    }

    return (
        <>
            <button
                type="button"
                className="sm-match-card"
                onClick={openMatch}
                aria-label={"Open " + nameA + " versus " + nameB}
            >
                <div className="sm-card-top">
                    <span>
                        Match {match.matchNumber}
                        {" · "}
                        {getStageLabel(match.stage)}
                    </span>

                    <MatchStatus status={match.status} />
                </div>

                {match.title && (
                    <span className="sm-match-title">
                        {match.title}
                    </span>
                )}

                <div className="sm-card-body">
                    <div className="sm-teams">
                        {teamRow(teamA, nameA, match.teamAId)}
                        {teamRow(teamB, nameB, match.teamBId)}
                    </div>

                    <ArrowRight size={18} />
                </div>

                <div className="sm-match-meta">
                    <span>
                        {formatMatchDate(match.scheduledAt)}
                        {" · "}
                        {match.archiveScores ? "Time not available" : formatMatchTime(match.scheduledAt)}
                    </span>

                    {match.venue && (
                        <span>{match.venue}</span>
                    )}
                </div>

                {match.replacementOf && <span className="sm-result">Replacement fixture</span>}
                {match.result?.administrativeOutcome && <span className="sm-result">{match.result.administrativeOutcome} · {match.result.teamAPoints}–{match.result.teamBPoints} points</span>}
                {situation && <span className="sm-result">{situation}</span>}
                {tossText && <span className="sm-match-meta">{tossText}</span>}
                {scheduled && !tossText && <span className="sm-match-meta">Not started</span>}
                {active && !payload && <span className="sm-match-meta">Waiting for live score…</span>}
            </button>

            {opened && (
                <Modal
                    title={
                        needsScoringConfirmation
                            ? scoringLabel + "?"
                            : scheduled && canScore
                                ? "Start Match?"
                                : "Match Details"
                    }
                    onClose={() => setOpened(false)}
                >
                    <div className="sm-modal-content">
                        <h3>{nameA} vs {nameB}</h3>

                        <p className="match-muted">
                            {formatMatchDate(match.scheduledAt)}
                            {" · "}
                            {match.archiveScores ? "Time not available" : formatMatchTime(match.scheduledAt)}
                        </p>

                        <p>{match.venue}</p>
                        <Link className="match-button secondary" to={`/matches/${encodeURIComponent(match.id)}/live`}>View public match</Link>

                        {match.notes && <p>{match.notes}</p>}

                        {needsScoringConfirmation && (
                            <>
                                <div className="sm-rule-summary">
                                    {match.rulesSnapshot?.matchRules?.overs}
                                    {" overs"}

                                    {battingFirstName && (
                                        <>
                                            {" · "}
                                            {battingFirstName}
                                            {" batting first"}
                                        </>
                                    )}
                                </div>

                                <div className="sm-management">

                                    <button
                                        type="button"
                                        className="match-button secondary"
                                        onClick={() => setOpened(false)}
                                    >
                                        Cancel
                                    </button>

                                    <button
                                        type="button"
                                        className="match-button primary"
                                        onClick={openScoring}
                                    >
                                        <Play size={17} />
                                        {scoringLabel}
                                    </button>

                                </div>
                            </>
                        )}

                        {scheduled && canScore && (
                            <Link
                                className="match-button primary"
                                to={
                                    "/matches/" +
                                    match.id +
                                    "/setup"
                                }
                            >
                                <Play size={18} />
                                Start Match
                            </Link>
                        )}

                        <div
                            className="sm-management"
                            hidden={needsScoringConfirmation}
                            style={
                                needsScoringConfirmation
                                    ? { display: "none" }
                                    : undefined
                            }
                        >
                            {canEdit && scheduled &&
                                action("edit", "Edit")}

                            {canEdit &&
                                (scheduled || postponed) &&
                                action("reschedule", "Reschedule")}

                            {canEdit && scheduled &&
                                action("postpone", "Postpone")}

                            {canEdit &&
                                (scheduled || postponed) &&
                                action("cancel", "Cancel match")}

                            {canEdit && (scheduled || postponed) && action("administrative", "Administrative result")}
                            {canEdit && match.status === "noResult" && match.result?.administrativeOutcome === "abandoned" && action("replacement", "Schedule replacement")}
                            {action("history", "History")}
                        </div>
                    </div>
                </Modal>
            )}
        </>
    );
}


// ==========================================
// PLAYING XI DETAILS
// ==========================================

function PlayingTeamDetails({ selection }) {

    if (!selection) return null;

    return (

        <div
            className="rounded-xl p-4"
            style={{
                background: "var(--spl-surface-secondary)",
                border: "1px solid var(--spl-border)"
            }}
        >

            <div className="flex items-center gap-2 mb-4">

                <Shield
                    size={21}
                    style={{
                        color: "var(--spl-primary)"
                    }}
                />

                <h3 className="font-bold">

                    {selection.teamName}

                </h3>

                <span className="match-muted text-xs">

                    ({selection.players.length})

                </span>

            </div>

            <div className="flex flex-col">

                {selection.players.map(
                    (player, index) => (

                        <div
                            key={player.id}
                            className="flex items-center gap-3 py-3"
                            style={{
                                borderBottom:
                                    "1px solid var(--spl-border)"
                            }}
                        >

                            <span className="match-muted text-xs w-5">

                                {index + 1}

                            </span>

                            <div
                                className="w-9 h-9 rounded-full flex items-center justify-center shrink-0 font-bold"
                                style={{
                                    background:
                                        "var(--spl-primary-soft)",
                                    color:
                                        "var(--spl-primary)"
                                }}
                            >

                                {player.name
                                    .trim()
                                    .charAt(0)
                                    .toUpperCase()}

                            </div>

                            <div className="flex-1 min-w-0">

                                <p className="font-semibold text-sm break-words">

                                    {player.name}

                                </p>

                                <p className="match-muted text-xs">

                                    {player.role}

                                </p>

                            </div>

                            {player.isCaptain && (

                                <span
                                    className="text-xs font-bold rounded px-2 py-1"
                                    style={{
                                        background:
                                            "var(--spl-primary-soft)",
                                        color:
                                            "var(--spl-primary)"
                                    }}
                                >

                                    C

                                </span>

                            )}

                            {player.isWicketkeeper && (

                                <span
                                    className="text-xs font-bold rounded px-2 py-1"
                                    style={{
                                        background:
                                            "var(--spl-primary-soft)",
                                        color:
                                            "var(--spl-primary)"
                                    }}
                                >

                                    WK

                                </span>

                            )}

                        </div>
                    )
                )}

            </div>

        </div>
    );
}

// ==========================================
// MATCH DETAILS MODAL CONTENT
// ==========================================

function MatchDetails({ match }) {

    const snapshot = match.rulesSnapshot;

    if (!snapshot) {

        return (

            <p className="match-muted">

                Match setup is not completed yet.

            </p>
        );
    }

    const rules = snapshot.matchRules;

    const extras = snapshot.extrasRules;

    const powerplay = snapshot.powerplayRules;

    const playingXI = match.playingXI;

    const toss = match.toss;

    function getTeamName(teamId) {

        return teamId === match.teamAId

            ? playingXI.teamA.teamName

            : playingXI.teamB.teamName;
    }

    const ruleItems = [

        ["Total overs", rules.overs],

        ["Maximum overs per bowler",
            rules.maxOversPerBowler],

        ["Players per team", rules.playingXI],

        ["Balls per over", rules.ballsPerOver],

        ["Wide penalty", extras.wideRuns],

        ["No-ball penalty", extras.noBallRuns],

        ["Extra ball for wide",
            extras.wideExtraBall ? "Yes" : "No"],

        ["Extra ball for no-ball",
            extras.noBallExtraBall ? "Yes" : "No"],

        ["Free hit",
            extras.freeHit ? "Enabled" : "Disabled"],

        ["Byes",
            extras.byes ? "Enabled" : "Disabled"],

        ["Leg byes",
            extras.legByes ? "Enabled" : "Disabled"]
    ];

    return (

        <div className="flex flex-col gap-4">

            <div
                className="rounded-xl p-4"
                style={{
                    background:
                        "var(--spl-surface-secondary)",
                    border:
                        "1px solid var(--spl-border)"
                }}
            >

                <div className="flex items-center gap-2 mb-3">

                    <Coins
                        size={21}
                        style={{
                            color: "var(--spl-primary)"
                        }}
                    />

                    <h3 className="font-bold">

                        Toss Result

                    </h3>

                </div>

                <p className="text-sm">

                    <strong>

                        {getTeamName(
                            toss.winnerTeamId
                        )}

                    </strong>

                    {" won the toss and elected to "}

                    <strong>{toss.decision}</strong>.

                </p>

                <p className="text-sm mt-3">

                    Batting first:{" "}

                    <strong>

                        {getTeamName(
                            toss.battingFirstTeamId
                        )}

                    </strong>

                </p>

                <p className="text-sm mt-2">

                    Bowling first:{" "}

                    <strong>

                        {getTeamName(
                            toss.bowlingFirstTeamId
                        )}

                    </strong>

                </p>

            </div>

            {/* MATCH RULES */}

            <div
                className="rounded-xl p-4"
                style={{
                    background:
                        "var(--spl-surface-secondary)",
                    border:
                        "1px solid var(--spl-border)"
                }}
            >

                <div className="flex items-center gap-2 mb-3">

                    <Settings2
                        size={21}
                        style={{
                            color: "var(--spl-primary)"
                        }}
                    />

                    <h3 className="font-bold">

                        Match Rules

                    </h3>

                </div>

                {ruleItems.map(([label, value]) => (

                    <div
                        key={label}
                        className="flex items-center justify-between gap-3 py-3 text-sm"
                        style={{
                            borderBottom:
                                "1px solid var(--spl-border)"
                        }}
                    >

                        <span className="match-muted">

                            {label}

                        </span>

                        <strong className="text-right">

                            {value}

                        </strong>

                    </div>

                ))}

            </div>

            {/* POWERPLAY */}

            <div
                className="rounded-xl p-4"
                style={{
                    background:
                        "var(--spl-surface-secondary)",
                    border:
                        "1px solid var(--spl-border)"
                }}
            >

                <h3 className="font-bold mb-3">

                    Powerplay

                </h3>

                {powerplay.enabled ? (

                    <div className="flex flex-col gap-3">

                        <p className="text-sm">

                            Normal fielders outside circle:{" "}

                            <strong>

                                {powerplay.normalMaxFieldersOutside}

                            </strong>

                        </p>

                        {powerplay.phases.map(phase => (

                            <div
                                key={phase.id}
                                className="rounded-lg p-3"
                                style={{
                                    background:
                                        "var(--spl-surface)",
                                    border:
                                        "1px solid var(--spl-border)"
                                }}
                            >

                                <strong className="text-sm">

                                    {phase.name}

                                </strong>

                                <p className="text-xs match-muted mt-2">

                                    Type: {phase.type}

                                </p>

                                <p className="text-sm mt-2">

                                    Overs {phase.startOver}
                                    {" – "}
                                    {phase.endOver}

                                </p>

                                {phase.type !== "mandatory" && (

                                    <p className="text-sm mt-1">

                                        Duration: {phase.duration} overs

                                    </p>

                                )}

                                <p className="text-sm mt-1">

                                    Maximum outside circle:{" "}

                                    {phase.maxFieldersOutside}

                                </p>

                            </div>

                        ))}

                    </div>

                ) : (

                    <p className="match-muted text-sm">

                        Powerplay is disabled for this match.

                    </p>

                )}

            </div>

            {/* BOTH PLAYING SQUADS */}

            <PlayingTeamDetails
                selection={playingXI.teamA}
            />

            <PlayingTeamDetails
                selection={playingXI.teamB}
            />

            <div
                className="flex items-center gap-2 text-sm"
                style={{
                    color: "var(--spl-warning)"
                }}
            >

                <LockKeyhole size={18} />

                These match settings are locked.

            </div>

        </div>
    );
}

// ==========================================
// MATCH HISTORY
// ==========================================

function MatchHistory({ match }) {

    const history = [...(match.history || [])]
        .reverse();

    if (!history.length) {

        return (

            <div className="matches-empty">

                <History size={35} />

                <h3>No match changes</h3>

                <p>

                    Match history will appear here.

                </p>

            </div>
        );
    }

    return (

        <div className="match-history-list">

            {history.map(entry => (

                <div
                    key={entry.id}
                    className="match-history-entry"
                >

                    <div className="flex items-center gap-2">

                        <History size={18} />

                        <strong className="capitalize">

                            {entry.action}

                        </strong>

                    </div>

                    <p className="match-muted text-xs mt-2">

                        {formatMatchDate(entry.date)}
                        {" • "}
                        {formatMatchTime(entry.date)}

                    </p>

                    <p className="text-sm mt-3">

                        {entry.reason}

                    </p>

                    <div className="match-history-dates">

                        {entry.previous && (

                            <div>

                                <strong>Previous</strong>

                                <p>

                                    {getStatusLabel(
                                        entry.previous.status
                                    )}

                                </p>

                                {entry.previous.scheduledAt && (

                                    <p>

                                        {formatMatchDate(
                                            entry.previous.scheduledAt
                                        )}

                                        {" • "}

                                        {formatMatchTime(
                                            entry.previous.scheduledAt
                                        )}

                                    </p>

                                )}

                                <p>

                                    {entry.previous.venue}

                                </p>

                            </div>

                        )}

                        {entry.next && (

                            <div>

                                <strong>Updated</strong>

                                <p>

                                    {getStatusLabel(
                                        entry.next.status
                                    )}

                                </p>

                                {entry.next.scheduledAt && (

                                    <p>

                                        {formatMatchDate(
                                            entry.next.scheduledAt
                                        )}

                                        {" • "}

                                        {formatMatchTime(
                                            entry.next.scheduledAt
                                        )}

                                    </p>

                                )}

                                <p>

                                    {entry.next.venue}

                                </p>

                            </div>

                        )}

                    </div>

                </div>

            ))}

        </div>
    );
}

// ==========================================
// MAIN MATCHES PAGE
// ==========================================

export default function Matches() {
 const {archive}=useSeason();

    const {

        matches,

        teams,

        loading,

        saving,

        isLive,

        syncError,

        isAdmin,

        tournamentReady,

        createMatch,

        editMatch,

        postponeMatch,

        rescheduleMatch,

        cancelMatch,
        finalizeAdministrativeMatch,
        createReplacementMatch,

        previewRoundRobin,

        createRoundRobin

    } = useMatches();

    const { animationsEnabled } = useTheme();

    const prefersReducedMotion = useReducedMotion();

    const shouldAnimate =
        animationsEnabled && !prefersReducedMotion;

    // ==========================================
    // FILTERS
    // ==========================================

    const [search, setSearch] = useState("");

    const [statusFilter, setStatusFilter] =
        useState("all");

    const [teamFilter, setTeamFilter] =
        useState("all");

    const [stageFilter, setStageFilter] =
        useState("all");

    // ==========================================
    // MODAL STATE
    // ==========================================

    const [modal, setModal] = useState(null);
    const swipe=useTabSwipe(["all","scheduled","live","completed"],statusFilter,setStatusFilter,!modal&&!archive);

    const [draft, setDraft] = useState(
        () => createMatchDraft([])
    );

    const [reason, setReason] = useState("");
    const [administrative, setAdministrative] = useState({outcome:"walkover",winnerTeamId:"",teamAPoints:"2",teamBPoints:"0",nrrPolicy:"exclude"});

    const [error, setError] = useState("");

    const [message, setMessage] = useState("");

    const [busy, setBusy] = useState(false);

    const [preview, setPreview] = useState([]);

    const [generator, setGenerator] = useState({

        legs: "1",

        dateTime:
            createMatchDraft([]).dateTime,

        venue: "",

        gapMinutes: "180",
        durationMinutes: "180",

        matchesPerDay: "2"
    });

    // ==========================================
    // ADMIN PERMISSIONS
    // ==========================================

    const { canScore: scoringPermission, authLoading: scoringAuthLoading } = useAuth();
    const canScore = !scoringAuthLoading && scoringPermission && isLive && !syncError && !loading && !saving && tournamentReady;
    const canEdit =

        isAdmin &&

        isLive &&

        !syncError &&

        !loading &&

        !saving &&

        tournamentReady;

    // ==========================================
    // TEAM OPTIONS
    // ==========================================

    const teamOptions = [

        {
            value: "",
            label: "Select team"
        },

        ...teams.map(team => ({

            value: String(team.id),

            label: team.name

        }))
    ];

    // ==========================================
    // MATCH FILTERING
    // ==========================================

    const filteredMatches = useMemo(() => {
 if(archive)return matches;

        const query =
            search.trim().toLowerCase();

        return matches.filter(match => {

            const teamA = teams.find(
                team => team.id === match.teamAId
            );

            const teamB = teams.find(
                team => team.id === match.teamBId
            );

            const searchableText = [

                match.matchNumber,

                match.title,

                match.venue,

                teamA?.name,

                teamB?.name,

                match.playingXI?.teamA?.teamName,

                match.playingXI?.teamB?.teamName

            ]
                .filter(Boolean)
                .join(" ")
                .toLowerCase();

            const matchesSearch =

                !query ||

                searchableText.includes(query);

            const matchesStatus =

                statusFilter === "all" ||

                match.status === statusFilter;

            const matchesTeam =

                teamFilter === "all" ||

                String(match.teamAId) === teamFilter ||

                String(match.teamBId) === teamFilter;

            const matchesStage =

                stageFilter === "all" ||

                match.stage === stageFilter;

            return (

                matchesSearch &&

                matchesStatus &&

                matchesTeam &&

                matchesStage
            );
        });

    }, [

        matches,

        teams,

        search,

        statusFilter,

        teamFilter,

        stageFilter, archive
    ]);

    // ==========================================
    // STATISTICS
    // ==========================================

    const stats = [

        {
            label: "Total Matches",
            value: matches.length,
            icon: Trophy,
            color: "var(--spl-primary)"
        },

        {
            label: "Scheduled",
            value: matches.filter(
                match => match.status === "scheduled"
            ).length,
            icon: CalendarDays,
            color: "var(--spl-info)"
        },

        {
            label: "Live",
            value: matches.filter(
                match => match.status === "live"
            ).length,
            icon: Radio,
            color: "var(--spl-success)"
        },

        {
            label: "Postponed",
            value: matches.filter(
                match => match.status === "postponed"
            ).length,
            icon: CalendarClock,
            color: "var(--spl-warning)"
        },

        {
            label: "Completed",
            value: matches.filter(
                match => match.status === "completed"
            ).length,
            icon: CheckCircle2,
            color: "var(--spl-success)"
        },

        {
            label: "Cancelled",
            value: matches.filter(
                match => match.status === "cancelled"
            ).length,
            icon: Ban,
            color: "var(--spl-danger)"
        }
    ];

    // ==========================================
    // OPEN MODAL
    // ==========================================

    function openModal(type, match = null) {

        setError("");

        setMessage("");

        setReason("");
        setAdministrative({outcome:"walkover",winnerTeamId:String(match?.teamAId ?? ""),teamAPoints:"2",teamBPoints:"0",nrrPolicy:"exclude"});

        setPreview([]);

        if (match) {

            setDraft({

                matchNumber: type === "replacement" ? Math.max(0, ...matches.map(m => Number(m.matchNumber) || 0)) + 1 : match.matchNumber,

                title: match.title || "",

                teamAId: String(match.teamAId),

                teamBId: String(match.teamBId),

                stage: match.stage,

                dateTime: toLocalDateTime(
                    match.scheduledAt
                ),

                venue: match.venue,
                durationMinutes: match.durationMinutes ?? 90,

                notes: match.notes || ""
            });

        } else {

            setDraft(
                createMatchDraft(matches)
            );
        }

        setModal({
            type,
            match
        });
    }

    function closeModal() {

        if (busy) return;

        setModal(null);

        setError("");

        setReason("");
        setAdministrative({outcome:"walkover",winnerTeamId:String(match?.teamAId ?? ""),teamAPoints:"2",teamBPoints:"0",nrrPolicy:"exclude"});

        setPreview([]);
    }

    // ==========================================
    // UPDATE FORM
    // ==========================================

    function updateDraft(key, value) {

        setError("");

        setDraft(previous => ({

            ...previous,

            [key]: value
        }));
    }

    function updateGenerator(key, value) {

        setError("");

        setPreview([]);

        setGenerator(previous => ({

            ...previous,

            [key]: value
        }));
    }

    // ==========================================
    // GENERATE PREVIEW
    // ==========================================

    function handlePreview() {

        setError("");

        try {

            const result = previewRoundRobin({

                ...generator,

                legs: Number(generator.legs),

                gapMinutes:
                    Number(generator.gapMinutes),

                matchesPerDay:
                    Number(generator.matchesPerDay)
            });

            setPreview(result);

        } catch (exception) {

            setPreview([]);

            setError(exception.message);
        }
    }

    // ==========================================
    // FORM SUBMISSION
    // ==========================================

    async function handleSubmit(event) {

        event.preventDefault();

        if (!modal || busy || !canEdit) return;

        setError("");

        setMessage("");

        setBusy(true);

        try {

            const match = modal.match;

            switch (modal.type) {

                case "create":

                    await createMatch(draft);

                    setMessage(
                        "Match scheduled successfully."
                    );

                    break;

                case "edit":

                    await editMatch(

                        match.id,

                        match.version,

                        draft,

                        reason
                    );

                    setMessage(
                        "Match updated successfully."
                    );

                    break;

                case "postpone":

                    await postponeMatch(

                        match.id,

                        match.version,

                        reason
                    );

                    setMessage(
                        "Match postponed successfully."
                    );

                    break;

                case "reschedule":

                    await rescheduleMatch(

                        match.id,

                        match.version,

                        draft,

                        reason
                    );

                    setMessage(
                        "Match rescheduled successfully."
                    );

                    break;

                case "replacement":
                    await createReplacementMatch(match.id, match.version, draft);
                    setMessage("Replacement scheduled.");
                    break;

                case "administrative":
                    await finalizeAdministrativeMatch(match.id, match.version, administrative, reason);
                    setMessage("Administrative result saved.");
                    break;

                case "cancel":

                    await cancelMatch(

                        match.id,

                        match.version,

                        reason
                    );

                    setMessage(
                        "Match cancelled successfully."
                    );

                    break;

                case "generate": {

                    if (!preview.length) {

                        throw new Error(
                            "Generate a schedule preview first."
                        );
                    }

                    const count =
                        await createRoundRobin({

                            ...generator,

                            legs: Number(
                                generator.legs
                            ),

                            gapMinutes: Number(
                                generator.gapMinutes
                            ),

                            matchesPerDay: Number(
                                generator.matchesPerDay
                            )
                        });

                    setMessage(
                        `${count} matches scheduled successfully.`
                    );

                    break;
                }

                default:

                    throw new Error(
                        "Unknown match action."
                    );
            }

            setModal(null);

            setPreview([]);

            setReason("");

        } catch (exception) {

            setError(
                exception.message ||
                "Unable to complete match action."
            );

        } finally {

            setBusy(false);
        }
    }

    // ==========================================
    // MODAL TITLES
    // ==========================================

    const modalTitles = {

        create: "Schedule Match",

        edit: "Edit Match",

        postpone: "Postpone Match",

        reschedule: "Reschedule Match",

        cancel: "Cancel Match",
        administrative: "Confirm Administrative Result",
        replacement: "Schedule Replacement Match",

        generate: "Generate Round Robin",

        history: "Match History",

        details: "Match Details"
    };

    const isReadOnlyModal =

        modal?.type === "history" ||

        modal?.type === "details";

    const showFullForm =

        modal?.type === "create" ||

        modal?.type === "edit" || modal?.type === "replacement";

    const showReason = [

        "edit",

        "postpone",

        "reschedule",

        "cancel", "administrative"

    ].includes(modal?.type);

    // ==========================================
    // RENDER
    // ==========================================

    return (

        <div className="matches-page" {...swipe}>


            <div className="sm-page-heading">
                <h1>Matches</h1>
                <span>{matches.length} fixtures</span>
            </div>


            {/* SYNC ERROR */}

            {syncError && (

                <div className="match-alert error">

                    <AlertTriangle size={22} />

                    <span>{syncError}</span>

                </div>

            )}

            {/* OFFLINE */}

            {!loading && !isLive && !syncError && (

                <div className="match-alert warning">

                    <WifiOff size={21} />

                    Showing cached match information.
                    Live updates may be unavailable.

                </div>

            )}

            {scoringPermission && !canScore && !scoringAuthLoading && <div className="match-alert warning">Scoring is temporarily unavailable: {loading ? "loading matches" : saving ? "saving match changes" : syncError ? "match synchronization failed" : !isLive ? "waiting for live database connection" : !tournamentReady ? "tournament settings are not initialized" : "checking access"}.</div>}
            {/* TOURNAMENT INITIALIZATION */}

            {!loading && !tournamentReady && (

                <div className="match-alert warning">

                    <AlertTriangle size={21} />

                    <div>

                        Tournament settings are not
                        initialized.

                        {isAdmin && (

                            <Link
                                to="/tournament"
                                className="block font-bold mt-2"
                            >

                                Open Tournament Settings

                            </Link>

                        )}

                    </div>

                </div>

            )}

            {/* SUCCESS MESSAGE */}

            {message && (

                <div className="match-alert success">

                    <CheckCircle2 size={21} />

                    <span className="flex-1">

                        {message}

                    </span>

                    <button
                        type="button"
                        aria-label="Dismiss message"
                        onClick={() => setMessage("")}
                    >

                        <X size={18} />

                    </button>

                </div>

            )}



            {/* ADMIN ACTIONS */}

            {isAdmin && (

                <div className="matches-admin-actions">

                    <button
                        type="button"
                        className="match-button primary"
                        disabled={!canEdit}
                        onClick={() =>
                            openModal("create")
                        }
                    >

                        <Plus size={20} />

                        Schedule Match

                    </button>

                    <button
                        type="button"
                        className="match-button secondary"
                        disabled={!canEdit}
                        onClick={() =>
                            openModal("generate")
                        }
                    >

                        <Shuffle size={19} />

                        Auto Generate

                    </button>

                </div>

            )}

            {/* FILTERS */}
            {!archive&&<><div className="classic-match-tabs" role="group" aria-label="Quick match filters">
                {[["all", "All"], ["scheduled", "Upcoming"], ["live", "Live"], ["completed", "Completed"]].map(([value, label]) => (
                    <button key={value} type="button" aria-pressed={statusFilter === value} onClick={() => setStatusFilter(value)}>{label}</button>
                ))}
            </div>

            <div className="match-filters">

                <div className="match-search">

                    <Search size={20} />

                    <input
                        value={search}
                        placeholder="Search matches or teams..."
                        onChange={event =>
                            setSearch(event.target.value)
                        }
                    />

                    {search && (

                        <button
                            type="button"
                            aria-label="Clear search"
                            onClick={() => setSearch("")}
                        >

                            <X size={17} />

                        </button>

                    )}

                </div>

                <div className="match-filter-grid">

                    <Field
                        label="Status"
                        value={statusFilter}
                        onChange={setStatusFilter}
                        options={[

                            {
                                value: "all",
                                label: "All statuses"
                            },

                            ...STATUS_OPTIONS
                        ]}
                    />

                    <Field
                        label="Team"
                        value={teamFilter}
                        onChange={setTeamFilter}
                        options={[

                            {
                                value: "all",
                                label: "All teams"
                            },

                            ...teams.map(team => ({

                                value: String(team.id),

                                label: team.name

                            }))
                        ]}
                    />

                    <Field
                        label="Stage"
                        value={stageFilter}
                        onChange={setStageFilter}
                        options={[

                            {
                                value: "all",
                                label: "All stages"
                            },

                            ...MATCH_STAGES
                        ]}
                    />

                </div>

                {(
                    search ||
                    statusFilter !== "all" ||
                    teamFilter !== "all" ||
                    stageFilter !== "all"
                ) && (

                    <button
                        type="button"
                        className="match-button secondary"
                        onClick={() => {

                            setSearch("");

                            setStatusFilter("all");

                            setTeamFilter("all");

                            setStageFilter("all");
                        }}
                    >

                        <X size={16} />

                        Clear Filters

                    </button>

                )}

            </div>

            </>}
            {/* MATCH LIST HEADING */}

            <div className="match-list-heading">

                <h2>Matches</h2>

                <span>

                    {filteredMatches.length}
                    {" of "}
                    {matches.length}

                </span>

            </div>

            {/* MATCH LIST */}

            {loading ? (

                <div className="match-loading">

                    <LoaderCircle
                        size={36}
                        className="animate-spin"
                    />

                    <p>Loading matches...</p>

                </div>

            ) : filteredMatches.length ? (

                <div className="match-grid">

                    {filteredMatches.map(match => (

                        <MatchCard
                            key={match.id}
                            match={match}
                            teams={teams}
                            canEdit={canEdit}
                            canScore={canScore}
                            onAction={openModal}
                        />

                    ))}

                </div>

            ) : (

                <div className="matches-empty">

                    <CalendarDays size={48} />

                    <h3>

                        {matches.length

                            ? "No matching fixtures"

                            : "No matches scheduled"
                        }

                    </h3>

                    <p>

                        {matches.length

                            ? "Try changing your search or filters."

                            : "Scheduled matches will appear here."
                        }

                    </p>

                    {canEdit && !matches.length && (

                        <button
                            type="button"
                            className="match-button primary"
                            onClick={() =>
                                openModal("create")
                            }
                        >

                            <Plus size={18} />

                            Schedule First Match

                        </button>

                    )}

                </div>

            )}

            {/* ==========================================
                MATCH MODALS
            ========================================== */}

            {modal && (

                <Modal
                    title={modalTitles[modal.type]}
                    onClose={closeModal}
                    busy={busy}
                >

                    {/* PUBLIC HISTORY */}

                    {modal.type === "history" && (

                        <MatchHistory
                            match={modal.match}
                        />

                    )}

                    {/* PUBLIC MATCH DETAILS */}

                    {modal.type === "details" && (

                        <MatchDetails
                            match={modal.match}
                        />

                    )}

                    {/* ADMIN FORMS */}

                    {!isReadOnlyModal && (

                        <form onSubmit={handleSubmit}>

                            <div className="flex flex-col gap-4">

                                {/* CREATE AND EDIT */}

                                {showFullForm && (

                                    <>

                                        <div className="match-form-grid">

                                            <Field
                                                label="Match Number"
                                                type="number"
                                                min={1}
                                                value={draft.matchNumber}
                                                required
                                                onChange={value =>
                                                    updateDraft(
                                                        "matchNumber",
                                                        value
                                                    )
                                                }
                                            />

                                            <Field
                                                label="Match Stage"
                                                value={draft.stage}
                                                options={MATCH_STAGES}
                                                required
                                                onChange={value =>
                                                    updateDraft(
                                                        "stage",
                                                        value
                                                    )
                                                }
                                            />

                                        </div>

                                        <Field
                                            label="Match Title"
                                            value={draft.title}
                                            placeholder="Opening match"
                                            maxLength={100}
                                            onChange={value =>
                                                updateDraft(
                                                    "title",
                                                    value
                                                )
                                            }
                                        />

                                        <div className="match-form-grid">

                                            <Field
                                                label="Team A"
                                                value={draft.teamAId}
                                                options={teamOptions}
                                                required
                                                onChange={value =>
                                                    updateDraft(
                                                        "teamAId",
                                                        value
                                                    )
                                                }
                                            />

                                            <Field
                                                label="Team B"
                                                value={draft.teamBId}
                                                options={teamOptions}
                                                required
                                                onChange={value =>
                                                    updateDraft(
                                                        "teamBId",
                                                        value
                                                    )
                                                }
                                            />

                                        </div>

                                    </>

                                )}

                                {/* DATE AND VENUE */}

                                {(
                                    showFullForm ||
                                    modal.type === "reschedule"
                                ) && (

                                    <>

                                        <Field
                                            label="Date and Time (IST)"
                                            type="datetime-local"
                                            value={draft.dateTime}
                                            disabled={
                                                modal.type === "edit"
                                            }
                                            required
                                            onChange={value =>
                                                updateDraft(
                                                    "dateTime",
                                                    value
                                                )
                                            }
                                        />

                                        <Field label="Estimated match duration (minutes)" type="number" min={15} max={720} required value={draft.durationMinutes} onChange={value => updateDraft("durationMinutes", value)} />

                                        <Field
                                            label="Venue"
                                            value={draft.venue}
                                            disabled={
                                                modal.type === "edit"
                                            }
                                            required
                                            maxLength={150}
                                            placeholder="SPL Cricket Ground"
                                            onChange={value =>
                                                updateDraft(
                                                    "venue",
                                                    value
                                                )
                                            }
                                        />

                                    </>

                                )}

                                {/* NOTES */}

                                {showFullForm && (

                                    <label className="match-field">

                                        <span>Notes</span>

                                        <textarea
                                            rows={3}
                                            maxLength={500}
                                            value={draft.notes}
                                            placeholder="Optional match information"
                                            onChange={event =>
                                                updateDraft(
                                                    "notes",
                                                    event.target.value
                                                )
                                            }
                                        />

                                    </label>

                                )}

                                {/* EDIT INFORMATION */}

                                {modal.type === "edit" && (

                                    <div className="match-alert warning">

                                        <CalendarClock size={20} />

                                        Use Reschedule to change
                                        the date, time or venue.

                                    </div>

                                )}

                                {/* POSTPONEMENT */}

                                {modal.type === "postpone" && (

                                    <div className="match-alert warning">

                                        <Clock size={22} />

                                        This match will be postponed.
                                        You can reschedule it later
                                        using the same match ID.

                                    </div>

                                )}

                                {/* CANCELLATION */}

                                {modal.type === "cancel" && (

                                    <div className="match-alert error">

                                        <AlertTriangle size={22} />

                                        Cancelling this match is
                                        permanent in the current
                                        implementation.

                                    </div>

                                )}

                                {modal.type === "administrative" && <div className="match-field">
                                    <label>Outcome<select value={administrative.outcome} onChange={e=>setAdministrative({...administrative,outcome:e.target.value})}>{["walkover","forfeiture","abandoned","no-result"].map(v=><option key={v}>{v}</option>)}</select></label>
                                    {["walkover","forfeiture"].includes(administrative.outcome) && <label>Winner<select value={administrative.winnerTeamId} onChange={e=>setAdministrative({...administrative,winnerTeamId:e.target.value})}>{[modal.match.teamAId,modal.match.teamBId].map(id=><option key={id} value={id}>{teams.find(t=>t.id===id)?.name || id}</option>)}</select></label>}
                                    {[["teamAPoints","Team A points"],["teamBPoints","Team B points"]].map(([key,label])=><label key={key}>{label}<input type="number" min="0" max="100" required value={administrative[key]} onChange={e=>setAdministrative({...administrative,[key]:e.target.value})}/></label>)}
                                    <p>NRR excluded: this match has not started. Confirming finalizes the fixture.</p>
                                </div>}
                                {/* REASON */}

                                {showReason && (

                                    <label className="match-field">

                                        <span>Reason *</span>

                                        <textarea
                                            rows={4}
                                            required
                                            minLength={3}
                                            maxLength={300}
                                            value={reason}
                                            placeholder="Enter the reason..."
                                            onChange={event =>
                                                setReason(
                                                    event.target.value
                                                )
                                            }
                                        />

                                    </label>

                                )}

                                {/* ROUND ROBIN GENERATOR */}

                                {modal.type === "generate" && (

                                    <>

                                        <Field
                                            label="League Format"
                                            value={generator.legs}
                                            options={[

                                                {
                                                    value: "1",
                                                    label: "Single Round Robin"
                                                },

                                                {
                                                    value: "2",
                                                    label: "Double Round Robin"
                                                }
                                            ]}
                                            onChange={value =>
                                                updateGenerator(
                                                    "legs",
                                                    value
                                                )
                                            }
                                        />

                                        <Field
                                            label="First Match Date and Time (IST)"
                                            type="datetime-local"
                                            value={generator.dateTime}
                                            required
                                            onChange={value =>
                                                updateGenerator(
                                                    "dateTime",
                                                    value
                                                )
                                            }
                                        />

                                        <Field
                                            label="Venue"
                                            value={generator.venue}
                                            required
                                            maxLength={150}
                                            onChange={value =>
                                                updateGenerator(
                                                    "venue",
                                                    value
                                                )
                                            }
                                        />

                                        <div className="match-form-grid">

                                            <Field label="Estimated match duration (minutes)" type="number" min={15} max={720} required value={generator.durationMinutes} onChange={value => updateGenerator("durationMinutes", value)} />
                                            <Field
                                                label="Gap Between Matches (minutes)"
                                                type="number"
                                                min={15}
                                                max={720}
                                                value={
                                                    generator.gapMinutes
                                                }
                                                onChange={value =>
                                                    updateGenerator(
                                                        "gapMinutes",
                                                        value
                                                    )
                                                }
                                            />

                                            <Field
                                                label="Matches Per Day"
                                                type="number"
                                                min={1}
                                                max={20}
                                                value={
                                                    generator.matchesPerDay
                                                }
                                                onChange={value =>
                                                    updateGenerator(
                                                        "matchesPerDay",
                                                        value
                                                    )
                                                }
                                            />

                                        </div>

                                        <button
                                            type="button"
                                            className="match-button secondary"
                                            disabled={busy}
                                            onClick={handlePreview}
                                        >

                                            <Eye size={18} />

                                            Preview Schedule

                                        </button>

                                        {preview.length > 0 && (

                                            <div className="match-preview">

                                                <h3 className="font-bold">

                                                    {preview.length}
                                                    {" matches generated"}

                                                </h3>

                                                {preview.map(item => {

                                                    const first =
                                                        teams.find(
                                                            team =>
                                                                team.id ===
                                                                item.teamAId
                                                        );

                                                    const second =
                                                        teams.find(
                                                            team =>
                                                                team.id ===
                                                                item.teamBId
                                                        );

                                                    return (

                                                        <div
                                                            key={item.id}
                                                            className="match-preview-row"
                                                        >

                                                            <strong>

                                                                Match {item.matchNumber}

                                                            </strong>

                                                            <p>

                                                                {first?.name}
                                                                {" vs "}
                                                                {second?.name}

                                                            </p>

                                                            <p className="match-muted text-xs">

                                                                {formatMatchDate(
                                                                    item.scheduledAt
                                                                )}

                                                                {" • "}

                                                                {formatMatchTime(
                                                                    item.scheduledAt
                                                                )}

                                                            </p>

                                                        </div>
                                                    );
                                                })}

                                            </div>

                                        )}

                                    </>

                                )}

                                {/* ERROR */}

                                {error && (

                                    <div
                                        className="match-alert error"
                                        role="alert"
                                    >

                                        <AlertTriangle size={21} />

                                        {error}

                                    </div>

                                )}

                                {/* FORM BUTTONS */}

                                <div className="match-form-actions">

                                    <button
                                        type="button"
                                        className="match-button secondary"
                                        disabled={busy}
                                        onClick={closeModal}
                                    >

                                        Close

                                    </button>

                                    <button
                                        type="submit"
                                        disabled={
                                            busy ||
                                            !canEdit ||
                                            (
                                                modal.type === "generate" &&
                                                !preview.length
                                            )
                                        }
                                        className={`match-button ${
                                            modal.type === "cancel"
                                                ? "danger"
                                                : "primary"
                                        }`}
                                    >

                                        {busy ? (

                                            <>

                                                <LoaderCircle
                                                    size={18}
                                                    className="animate-spin"
                                                />

                                                Saving...

                                            </>

                                        ) : (

                                            <>

                                                <CheckCircle2 size={18} />

                                                {modal.type === "create" &&
                                                    "Schedule Match"}

                                                {modal.type === "edit" &&
                                                    "Save Changes"}

                                                {modal.type === "postpone" &&
                                                    "Confirm Postpone"}

                                                {modal.type === "reschedule" &&
                                                    "Reschedule Match"}

                                                {modal.type === "cancel" &&
                                                    "Confirm Cancellation"}
                                                {modal.type === "administrative" && "Confirm Result"}
                                                {modal.type === "replacement" && "Schedule Replacement"}

                                                {modal.type === "generate" &&
                                                    "Save Schedule"}

                                            </>

                                        )}

                                    </button>

                                </div>

                            </div>

                        </form>

                    )}

                </Modal>

            )}

        </div>
    );
}