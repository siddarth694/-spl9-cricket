import EditMatchSetup from "../components/scoring/EditMatchSetup.jsx";
import {useAuction} from "../context/AuctionContext";
import {selectionOptions} from "../utils/playerSelectionCorrection.js";
import {upcomingMilestones,compactScorerMilestones} from "../utils/upcomingMilestones.js";
import "../styles/scorerAssist.css";
import {loadAchievementBaseline} from "../utils/achievementBaseline.js";
import { useAchievementAnnouncement } from "../utils/useAchievementAnnouncement.js";
import {liveTrace} from "../utils/liveLatencyTrace.js";
import ClassicInningsBreak from "../components/scoring/ClassicInningsBreak.jsx";
import SpectatorScorecard from "../components/scoring/SpectatorScorecard.jsx";
import {automaticAwardResult} from '../utils/matchAward.js';
import { scorecardInnings } from "../utils/scorecardHistory.js";
import { dlsResultSuffix } from "../utils/dlsDisplay.js";
import ProfessionalScorecard from "../components/scoring/ProfessionalScorecard";
import { liveAdministrativeResult } from "../utils/liveAdministrativeResult.js";
import "../styles/advancedPitch.css";
import "../styles/correctionIntegration.css";
import { reopenFinalizedMatch } from "../utils/firebaseScoring";
import { createOfflineScoreJournal } from "../utils/offlineScoreJournal";


// MATCH_REOPENING_786

import HistoricalDeliveryEditor from "../components/scoring/HistoricalDeliveryEditor";
import CorrectionConflict from "../components/scoring/CorrectionConflict";
import CorrectionPreview from "../components/scoring/CorrectionPreview";

// C5_CORRECTION_INTEGRATION

import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";

import {
    ArrowLeft,
    ArrowLeftRight,
    Undo2,
    MoreHorizontal,
    RotateCcw,
    ChevronRight,
    Check,
    Trophy
} from "lucide-react";

// SUPER_OVER_SETUP_C
// SUPER_OVER_SCORING_D1
// SUPER_OVER_FINAL_UPGRADE
// EXCEPTIONAL_SITUATIONS_77

import {
    createSuperOverSession
} from "../utils/superOverEngine";

import {
    validateSuperOverTieDecision
} from "../utils/superOverRules";

import {
    applySuperOverEvent
} from "../utils/superOverEngine";

import SuperOverSetup from "../components/scoring/SuperOverSetup";

import {
    validateSuperOverEligibility
} from "../utils/superOverRules";

import CricketGround from "../components/scoring/CricketGround";
import "../styles/commentary.css";

import {
    getCommentaryBadge
} from "../utils/commentaryEngine";
import WicketIcon from "../components/scoring/WicketIcon";
import UmpireDecision from "../components/scoring/UmpireDecision";
import AdvancedUmpireMenu from "../components/scoring/AdvancedUmpireMenu";

import DeadBallDecision, {
    getDeadBallCandidate
} from "../components/scoring/DeadBallDecision";

// D33_DEAD_BALL_UI

import OverthrowDecision, {
    getOverthrowCandidate
} from "../components/scoring/OverthrowDecision";

// D34_OVERTHROW_UI

import {
    getCorrectableDelivery
} from "../utils/umpireDecisions";

import {
    createInitialScore,
    getCurrentInnings,
    getInningsSummary,
    getEligibleBatters,
    getEligibleBowlers
} from "../utils/inningsEngine";

import {
    applyValidatedEvent,
    replayValidatedEvents
} from "../utils/scoringValidation";
import { undoDeliveryHistory } from "../utils/undoDeliveryHistory.js";

import {
    WICKET_TYPES,
    validateDismissal,
    formatOvers,
    getStrikeRate,
    getEconomy
} from "../utils/scoringRules";

import "../styles/scoring.css";
import "../styles/scoringV2.css";
import "../styles/umpireDecisions.css";
import "../styles/premiumRetirement.css";
import "../styles/scoringResponsive.css";
import "../styles/pitchScoring.css";

// D331_MOBILE_SCROLLING

import {
    HeartPulse,
    UserMinus,
    UserCheck,
    Timer,
    AlertTriangle,
    ShieldCheck
} from "lucide-react";

// ==========================================
// DEMO MATCH
// ==========================================

const demoMatch = {
    id: "scoring-ui-demo",

    rulesSnapshot: {
        matchRules: {
            overs: 10,
            playingXI: 11,
            ballsPerOver: 6,
            maxOversPerBowler: 2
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

        pointsRules: {
            tieResolution: "super-over"
        }
    },

    playingXI: {
        teamA: {
            teamId: 1,
            teamName: "Team A",
            wicketkeeperId: "a3",

            players: [
                "Sandeep", "Prasad", "Tinku",
                "RK", "Karthik", "Naveen",
                "Arjun", "Vijay", "Sai",
                "Manoj", "Raju"
            ].map((name, index) => ({
                id: `a${index + 1}`,
                name
            }))
        },

        teamB: {
            teamId: 2,
            teamName: "Team B",
            wicketkeeperId: "b3",

            players: [
                "Ravi", "Kiran", "Mahesh",
                "Raju", "Ajay", "Vamsi",
                "Rahul", "Anil", "Kumar",
                "Suresh", "Naresh"
            ].map((name, index) => ({
                id: `b${index + 1}`,
                name
            }))
        }
    },

    toss: {
        battingFirstTeamId: 1,
        bowlingFirstTeamId: 2
    }
};

const blankDelivery = {
    type: "delivery",
    deliveryType: "normal",
    runs: 0,
    completedRuns: 0,
    boundary: null,
    noBallRunsType: "bat"
};

const mainWickets = [
    "bowled",
    "caught",
    "run-out",
    "lbw",
    "stumped",
    "caught-behind",
    "caught-and-bowled",
    "hit-wicket"
];

const deliveryTypes = [
    { value: "normal", label: "Normal" },
    { value: "wide", label: "Wide" },
    { value: "no-ball", label: "No-ball" },
    { value: "bye", label: "Bye" },
    { value: "leg-bye", label: "Leg bye" }
];

const playerId = player =>
    player?.playerId ?? player?.id;

function makeSession(match = demoMatch) {
    return {
        state: createInitialScore(match),
        events: []
    };
}

function battingDetails(player) {
    return `${player.runs ?? 0} (${player.balls ?? 0})`;
}

function ballLabel(ball) {
    return getCommentaryBadge(ball);
}

// ==========================================
// REUSABLE COMPONENTS
// ==========================================

function Heading({ title, subtitle }) {
    return (
        <div className="v3-heading">
            <h2>{title}</h2>
            {subtitle && <p>{subtitle}</p>}
        </div>
    );
}

function Choices({
    options,
    onSelect,
    selected,
    columns = 2
}) {
    return (
        <div
            className="v3-choices"
            style={{
                gridTemplateColumns:
                    `repeat(${columns}, minmax(0, 1fr))`
            }}
        >
            {options.map(option => (
                <button
                    type="button"
                    key={option.value}
                    disabled={option.disabled}
                    className={
                        selected === option.value
                            ? "v3-selected"
                            : ""
                    }
                    onClick={() => onSelect(option.value)}
                >
                    {option.label}
                </button>
            ))}
        </div>
    );
}

function Players({
    title,
    subtitle,
    players,
    onSelect,
    details,
    selected,
    onSkip,
    isDisabled = () => false,
    setupAction,
    skipLabel = "Skip"
}) {
    return (
        <section className="v3-step">

            <Heading
                title={title}
                subtitle={subtitle}
            />

            {setupAction && <button type="button" className="v3-secondary" onClick={setupAction}>Edit Match Setup</button>}
            <div className="v3-player-list">

                {players.map(player => (
                    <button
                        type="button"
                        key={playerId(player)}
                        disabled={isDisabled(player)}
                        className={
                            `v3-player ${
                                selected === playerId(player)
                                    ? "v3-selected"
                                    : ""
                            }`
                        }
                        onClick={() =>
                            onSelect(playerId(player))
                        }
                    >
                        <div className="v3-avatar">
                            {player.name?.[0] ?? "?"}
                        </div>

                        <div className="v3-player-info">

                            <strong>{player.name}</strong>

                            {details && (
                                <small>
                                    {details(player)}
                                </small>
                            )}

                        </div>

                        {selected === playerId(player)
                            ? <Check size={20} />
                            : <ChevronRight size={20} />
                        }

                    </button>
                ))}

                {!players.length && (
                    <p>No eligible players available.</p>
                )}

            </div>

            {onSkip && (
                <button
                    className="v3-secondary"
                    onClick={onSkip}
                >
                    {skipLabel}
                </button>
            )}

        </section>
    );
}

// ==========================================
// PREMIUM SCOREBOARD
// ==========================================

function Scoreboard({ innings, onStrike }) {

    const summary = getInningsSummary(innings);

    const striker =
        innings.batting[innings.strikerId];

    const nonStriker =
        innings.batting[innings.nonStrikerId];

    const bowler =
        innings.bowling[innings.bowlerId];

    const progress = Math.min(
        100,
        innings.legalBalls /
        Math.max(1, innings.maxBalls) * 100
    );

    return (
        <div className="v3-scoreboard">

            <section className="v3-hero">

                <div className="v3-hero-top">

                    <strong>
                        {innings.battingTeamName}
                    </strong>

                    <span>
                        Innings {innings.number}
                    </span>

                </div>

                <div className="v3-score-line">

                    <strong className="v3-score">
                        {innings.runs}/{innings.wickets}
                    </strong>

                    <span className="v3-overs">
                        {formatOvers(
                            innings.legalBalls,
                            innings.ballsPerOver
                        )}
                        {" / "}
                        {formatOvers(innings.maxBalls, innings.ballsPerOver)}
                    </span>

                    <div className="v3-rate">

                        <small>CRR</small>

                        <strong>
                            {Number(
                                summary.runRate ?? 0
                            ).toFixed(2)}
                        </strong>

                    </div>

                </div>

                <div className="v3-progress">
                    <div style={{
                        width: `${progress}%`
                    }} />
                </div>

                <div className="v3-hero-bottom">

                    <span>
                        {summary.ballsRemaining}
                        {" balls remaining"}
                    </span>

                    <span>
                        {innings.maxBalls === 6 &&
                         innings.maxWickets === 2
                            ? Math.max(
                                0,
                                innings.maxWickets - innings.wickets
                              ) + " wickets left · "
                            : ""}
                        Extras {summary.extras}
                    </span>

                </div>

                {innings.target != null && (
                    <div className="v3-target">

                        {innings.dls?.kind === "revised" ? "DLS revised target" : "Target"} {innings.target}
                        {" · "}
                        Need {summary.runsRequired}
                        {" runs from "}
                        {summary.ballsRemaining}
                        {" balls"}
                        {" · RRR "}
                        {summary.requiredRunRate ?? "—"}

                    </div>
                )}

            </section>

            {innings.freeHit && (
                <div className="v3-freehit">
                    ⚡ FREE HIT
                </div>
            )}

            <section className="v3-statistics">

                <table className="v3-table">

                    <thead>
                        <tr>
                            <th>BATTERS</th>
                            <th>R</th>
                            <th>B</th>
                            <th>4s</th>
                            <th>6s</th>
                            <th>SR</th>
                        </tr>
                    </thead>

                    <tbody>

                        {[striker, nonStriker].map(
                            (player, index) => (
                                <tr
                                    key={index}
                                    className={
                                        index === 0
                                            ? "v3-striker"
                                            : ""
                                    }
                                >
                                    <td>
                                        <button
                                            onClick={onStrike}
                                            disabled={!onStrike}
                                        >
                                            {player?.name ?? "—"}

                                            {index === 0 && player
                                                ? " *"
                                                : ""}
                                        </button>
                                    </td>

                                    <td className="v3-bold">
                                        {player?.runs ?? 0}
                                    </td>

                                    <td>
                                        {player?.balls ?? 0}
                                    </td>

                                    <td>
                                        {player?.fours ?? 0}
                                    </td>

                                    <td>
                                        {player?.sixes ?? 0}
                                    </td>

                                    <td>
                                        {getStrikeRate(
                                            player?.runs ?? 0,
                                            player?.balls ?? 0
                                        ).toFixed(1)}
                                    </td>

                                </tr>
                            )
                        )}

                    </tbody>

                </table>

                <div className="v3-divider" />

                <table className="v3-table">

                    <thead>
                        <tr>
                            <th>BOWLER</th>
                            <th>O</th>
                            <th>M</th>
                            <th>R</th>
                            <th>W</th>
                            <th>ECON</th>
                        </tr>
                    </thead>

                    <tbody>

                        <tr>

                            <td>
                                {bowler?.name ?? "—"}
                            </td>

                            <td>
                                {formatOvers(
                                    bowler?.balls ?? 0,
                                    innings.ballsPerOver
                                )}
                            </td>

                            <td>
                                {bowler?.maidens ?? 0}
                            </td>

                            <td>
                                {bowler?.runs ?? 0}
                            </td>

                            <td>
                                {bowler?.wickets ?? 0}
                            </td>

                            <td>
                                {getEconomy(
                                    bowler?.runs ?? 0,
                                    bowler?.balls ?? 0,
                                    innings.ballsPerOver
                                ).toFixed(2)}
                            </td>

                        </tr>

                    </tbody>

                </table>

            </section>

        </div>
    );
}

// ==========================================
// MAIN SCORING CONTROLLER
// ==========================================


const retirementDesign = {

    "retired-hurt": {
        title: "Retired Hurt",
        subtitle: "Injury or illness",
        icon: HeartPulse,
        tone: "amber",
        impacts: [
            "No wicket lost",
            "No ball consumed",
            "Previous statistics preserved",
            "Can return after a wicket with approval"
        ]
    },

    "retired-out": {
        title: "Retired Out",
        subtitle: "Non-delivery dismissal",
        icon: UserMinus,
        tone: "red",
        impacts: [
            "Team loses one wicket",
            "No ball consumed",
            "No bowler wicket credited",
            "Batsman cannot return"
        ]
    },

    "return-retired-batter": {
        title: "Return to batting",
        subtitle: "Returning retired-hurt batsman",
        icon: UserCheck,
        tone: "teal",
        impacts: [
            "Previous statistics preserved",
            "No additional ball consumed",
            "Umpire approval required"
        ]
    },

    "timed-out": {
        title: "Timed Out",
        subtitle: "Incoming batsman dismissal",
        icon: Timer,
        tone: "orange",
        impacts: [
            "Team loses one wicket",
            "No additional ball consumed",
            "No bowler wicket credited",
            "Umpire approval required"
        ]
    }
};

function RetirementActionCard({ action, onClick }) {

    const design = retirementDesign[action];

    const Icon = design.icon;

    return (
        <button
            type="button"
            className="pr-action-card"
            data-tone={design.tone}
            onClick={onClick}
        >

            <div className="pr-icon">
                <Icon size={26} />
            </div>

            <div className="pr-action-info">
                <strong>{design.title}</strong>
                <small>{design.subtitle}</small>
                <span>{design.impacts[0]}</span>
            </div>

            <ChevronRight size={20} />

        </button>
    );
}

function PremiumRetirementConfirm({
    action,
    player,
    reason,
    onReason,
    approved,
    onApproval,
    onConfirm,
    onCancel
}) {

    const design = retirementDesign[action];

    const Icon = design.icon;

    const approvalRequired =
        action === "return-retired-batter" ||
        action === "timed-out";

    const canConfirm =
        Boolean(player) &&
        reason.trim().length >= 3 &&
        (!approvalRequired || approved);

    const statistics = [
        ["Runs", player?.runs ?? 0],
        ["Balls", player?.balls ?? 0],
        ["4s", player?.fours ?? 0],
        ["6s", player?.sixes ?? 0]
    ];

    return (
        <section
            className="pr-screen"
            data-tone={design.tone}
        >

            <div className="pr-heading">

                <div className="pr-icon">
                    <Icon size={28} />
                </div>

                <div>
                    <h2>{design.title}</h2>
                    <p>{design.subtitle}</p>
                </div>

            </div>

            <div className="pr-player-card">

                <div className="pr-player-top">

                    <div className="pr-avatar">
                        {player?.name?.[0] ?? "?"}
                    </div>

                    <div>
                        <h3>{player?.name}</h3>

                        <p>
                            {action === "return-retired-batter"
                                ? "Retired hurt"
                                : action === "timed-out"
                                    ? "Incoming batsman"
                                    : "Active batsman"}
                        </p>
                    </div>

                </div>

                <div className="pr-stats">

                    {statistics.map(([label, value]) => (

                        <div key={label}>
                            <strong>{value}</strong>
                            <small>{label}</small>
                        </div>

                    ))}

                </div>

            </div>

            <div className="pr-impact">

                <div className="pr-impact-title">
                    <AlertTriangle size={17} />
                    <strong>Match impact</strong>
                </div>

                {design.impacts.map(impact => (

                    <div
                        className="pr-impact-row"
                        key={impact}
                    >
                        <Check size={15} />
                        <span>{impact}</span>
                    </div>

                ))}

            </div>

            <div className="pr-reason">

                <label htmlFor="retirement-reason">
                    Reason
                </label>

                <textarea
                    id="retirement-reason"
                    value={reason}
                    maxLength={500}
                    placeholder="Enter the reason for this decision..."
                    onChange={e => onReason(e.target.value)}
                />

                <small>{reason.length}/500</small>

            </div>

            {approvalRequired && (

                <button
                    type="button"
                    className={
                        "pr-approval " +
                        (approved ? "approved" : "")
                    }
                    aria-pressed={approved}
                    onClick={() => onApproval(!approved)}
                >

                    <ShieldCheck size={22} />

                    <span>
                        {approved
                            ? "Umpire approval confirmed"
                            : "Confirm umpire approval"}
                    </span>

                    {approved && <Check size={18} />}

                </button>

            )}

            <div className="pr-actions">

                <button
                    type="button"
                    className="pr-confirm"
                    disabled={!canConfirm}
                    onClick={onConfirm}
                >
                    <Check size={20} />
                    Confirm {design.title}
                </button>

                <button
                    type="button"
                    className="pr-cancel"
                    onClick={onCancel}
                >
                    Cancel
                </button>

            </div>

        </section>
    );
}

// FIREBASE_SCORING_78
export default function ScoringDemo({
    liveMatch = null,
    cloudPayload = null,
    cloudVersion = 0,
    cloudEnabled = false,
    onPersist = null,
    offlineScope = null,
    initialOfflineDraft = null
}) {

    const startupPayload = initialOfflineDraft?.payload ?? cloudPayload;
    const [setupCorrection,setSetupCorrection]=useState(startupPayload?.setupCorrection ?? null);
    const match = {...(liveMatch || demoMatch), ...(setupCorrection || {})};
    const auction=useAuction();

    const [journal] = useState(() =>
        liveMatch && offlineScope
            ? createOfflineScoreJournal({
                scope: offlineScope,
                initialDraft: initialOfflineDraft
            })
            : null
    );

    const [loadedMatchVersion, setLoadedMatchVersion] =
        useState(initialOfflineDraft?.baseMatchVersion ?? liveMatch?.version);

    const [cleanupFailed, setCleanupFailed] = useState(false);

    const [cloudSaving, setCloudSaving] =
        useState(false);

    const [cloudError, setCloudError] =
        useState("");

    const [loadedVersion, setLoadedVersion] =
        useState(initialOfflineDraft?.baseCloudVersion ?? cloudVersion);

    const cloudSaveLock = useRef(false);

    const navigate = useNavigate();

    const contentRef = useRef(null);

    const [regularSession, setRegularSession] =
    useState(() => {
        const saved = startupPayload?.regularSession;

        if (!saved) {
            return makeSession(match);
        }

        if (!saved.state || !Array.isArray(saved.events)) {
            throw new Error(
                "Invalid saved scoring session. Recovery required."
            );
        }

        return saved;
    });


    const [scoringMode, setScoringMode] =
        useState(
            startupPayload?.superOverSession
                ? "super-over"
                : "regular"
        );

    const [superOverSession, setSuperOverSession] =
        useState(startupPayload?.superOverSession ?? null);

    const superOverLock = useRef(Boolean(startupPayload?.superOverSession));

    const [superOverRounds, setSuperOverRounds] =
        useState(startupPayload?.superOverRounds ?? []);

    const [tieDecision, setTieDecision] =
        useState(startupPayload?.tieDecision ?? null);

    const [tieAction, setTieAction] =
        useState("repeat");

    const [tieReason, setTieReason] =
        useState("");

    const [tieApproved, setTieApproved] =
        useState(false);

    // ADVANCED_PITCH_710B2

    const [pitchFocus, setPitchFocus] = useState(false);

    const [pitchCelebration, setPitchCelebration] =
        useState(null);

    useEffect(() => {
        if (!pitchCelebration) return;

        const timer = window.setTimeout(
            () => setPitchCelebration(null),
            950
        );

        return () => window.clearTimeout(timer);

    }, [pitchCelebration]);

    useEffect(() => {
        if (!pitchFocus) return;

        const root = document.documentElement;

        root.classList.add("pitch-focus-mode");

        function exitFocus(event) {
            if (event.key === "Escape") {
                setPitchFocus(false);
            }
        }

        window.addEventListener("keydown", exitFocus);

        return () => {
            root.classList.remove("pitch-focus-mode");

            window.removeEventListener(
                "keydown",
                exitFocus
            );
        };

    }, [pitchFocus]);

    function celebratePitchDelivery(nextState, event) {

        if (event.type !== "delivery") return;

        if (
            document.documentElement.dataset.animations
                === "disabled" ||
            window.matchMedia(
                "(prefers-reduced-motion: reduce)"
            ).matches
        ) {
            return;
        }

        const deliveries = (nextState?.innings ?? [])
            .flatMap(item => item.deliveries ?? []);

        const ball = deliveries.find(
            item => item.id === event.id
        );

        if (!ball) return;

        const label =
            ball.wicketCount > 0
                ? "WICKET"
                : ball.isSix
                    ? "SIX"
                    : ball.isFour
                        ? "FOUR"
                        : null;

        if (label) {
            setPitchCelebration({
                id: event.id,
                label
            });
        }
    }

    const [screen, setScreen] =
        useState("score");

    const [pendingBowler, setPendingBowler] = useState(null);
    const [achievementRole,setAchievementRole]=useState("Batting");
    const [selectionRole,setSelectionRole]=useState("striker");

    const [exceptionAction, setExceptionAction] =
        useState("");

    const [exceptionPlayer, setExceptionPlayer] =
        useState("");

    const [exceptionReason, setExceptionReason] =
        useState("");

    const [exceptionApproved, setExceptionApproved] =
        useState(false);

    const [draft, setDraft] =
        useState({ ...blankDelivery });

    const [wicket, setWicket] =
        useState(null);

    const [openingStriker, setOpeningStriker] =
        useState("");

    const [openingNonStriker, setOpeningNonStriker] =
        useState("");

    const [desiredStriker, setDesiredStriker] =
        useState("");

    const [reason, setReason] =
        useState("");

    const [notes, setNotes] =
        useState("");

    const [error, setError] =
        useState("");

    const [historyIndex, setHistoryIndex] =
        useState(0);

    const [groundBack, setGroundBack] =
        useState("score");

    const [retirementAction, setRetirementAction] =
        useState("retired-hurt");

    const [retirementPlayer, setRetirementPlayer] =
        useState("");

    const [retirementReason, setRetirementReason] =
        useState("");

    const [umpireApproved, setUmpireApproved] =
        useState(false);

    const [umpireCorrectionReason, setUmpireCorrectionReason] =
        useState("Short Run");

    const [correctionResolution, setCorrectionResolution] =
        useState(null);

    const [correctionAudit, setCorrectionAudit] =
        useState(startupPayload?.correctionAudit ?? []);

    const [correctionNotice, setCorrectionNotice] =
        useState("");

    // MATCH_LIFECYCLE_785

    const [finalization, setFinalization] =
        useState(startupPayload?.finalization ?? null);

    const officiallyEnded =
        Boolean(finalization?.confirmed);

    const persistentPayload = {
        ...(setupCorrection ? {setupCorrection} : {}),
        finalization,
        regularSession,
        superOverSession,
        superOverRounds,
        tieDecision,
        correctionAudit
    };

    // AUTO_SAVE_783

    const payloadSignature =
        JSON.stringify(persistentPayload);

    const [savedSignature, setSavedSignature] =
        useState(initialOfflineDraft ? "" : payloadSignature);

    const localSignature = useRef(
        initialOfflineDraft ? payloadSignature : null
    );

    const [lastSavedAt, setLastSavedAt] = useState(null);

    const dirty =
        Boolean(liveMatch) &&
        payloadSignature !== savedSignature;

    const cloudConflict =
        Boolean(liveMatch) &&
        (
            cloudVersion !== loadedVersion ||
            (journal && liveMatch.version !== loadedMatchVersion)
        );

    const canUpload =
        cloudEnabled &&
        !cloudConflict &&
        (!journal || (liveMatch.scoringVersion ?? 0) === cloudVersion);

    // PHASE_8_3_1: allow further scoring after a durable local commit.
    const locallySaved = Boolean(journal) &&
        localSignature.current === payloadSignature;

    const autoSaveBlocked = Boolean(liveMatch) && (
        cloudSaving || cleanupFailed || cloudConflict ||
        (journal
            ? (dirty && !locallySaved) || (canUpload && Boolean(cloudError))
            : !canUpload || dirty || Boolean(cloudError))
    );

    const previousPayloadSignature = useRef(payloadSignature);
    useEffect(() => {
        const changed = previousPayloadSignature.current !== payloadSignature;
        previousPayloadSignature.current = payloadSignature;
        if (changed && journal && !canUpload && !cleanupFailed) {
            setCloudError("");
        }
    }, [payloadSignature, journal, canUpload, cleanupFailed]);

    const previouslyUploadable = useRef(canUpload);
    useEffect(() => {
        const reconnected = canUpload && !previouslyUploadable.current;
        previouslyUploadable.current = canUpload;
        if (reconnected && locallySaved && !cleanupFailed) {
            setCloudError("");
        }
    }, [canUpload, locallySaved, cleanupFailed]);

    async function saveLiveScore() {
        if (
            !liveMatch ||
            !dirty ||
            cleanupFailed ||
            cloudSaveLock.current ||
            typeof onPersist !== "function"
        ) return;

        const needsLocalSave =
            journal && localSignature.current !== payloadSignature;

        if (!needsLocalSave && !canUpload) return;

        const savingPayload = persistentPayload;
        const savingSignature = payloadSignature;

        liveTrace("save start", {version: loadedVersion + 1});
        cloudSaveLock.current = true;
        setCloudSaving(true);
        setCloudError("");

        try {
            let record = journal?.getPending();

            // Commit locally before attempting Firebase.
            if (needsLocalSave) {
                record = await journal.stage({
                    payload: savingPayload,
                    baseCloudVersion: loadedVersion,
                    baseMatchVersion: loadedMatchVersion
                });

                localSignature.current = savingSignature;
            }

            if (!canUpload) return;

            liveTrace("cloud persist start", {version: loadedVersion + 1});
            const version = await onPersist(
                savingPayload,
                loadedVersion,
                journal ? loadedMatchVersion : undefined
            );

            liveTrace("cloud confirmed", {version});
            setSavedSignature(savingSignature);
            setLoadedVersion(version);

            if (journal) {
                setLoadedMatchVersion(loadedMatchVersion + 1);

                try {
                    await journal.confirmCloudSave(record, version);
                    localSignature.current = null;
                } catch (error) {
                    setCleanupFailed(true);

                    setCloudError(
                        "Score saved online, but local cleanup failed. " +
                        "Review the saved draft before continuing. " +
                        error.message
                    );
                    return;
                }
            }

            setLastSavedAt(new Date().toLocaleTimeString("en-IN", {
                hour: "2-digit",
                minute: "2-digit",
                second: "2-digit"
            }));

        } catch (error) {
            setCloudError(error.message);
        } finally {
            cloudSaveLock.current = false;
            setCloudSaving(false);
        }
    }

    useEffect(() => {
        if (
            !liveMatch ||
            !dirty ||
            cloudSaving ||
            (cloudError && (canUpload || !journal ||
                localSignature.current !== payloadSignature)) ||
            cleanupFailed ||
            cloudSaveLock.current
        ) return;

        if (
            canUpload ||
            (journal && localSignature.current !== payloadSignature)
        ) {
            void saveLiveScore();
        }
    }, [
        liveMatch?.id,
        canUpload,
        dirty,
        cloudSaving,
        cloudError,
        cleanupFailed,
        journal,
        payloadSignature,
        loadedVersion,
        loadedMatchVersion
    ]);

    // Warn before refreshing or closing
    // a page containing unsaved scoring changes.

    useEffect(() => {

        if (
            !liveMatch ||
            (!dirty && !cloudSaving)
        ) {
            return;
        }

        function preventUnsavedExit(event) {
            event.preventDefault();
            event.returnValue = "";
        }

        window.addEventListener(
            "beforeunload",
            preventUnsavedExit
        );

        return () => {
            window.removeEventListener(
                "beforeunload",
                preventUnsavedExit
            );
        };

    }, [
        liveMatch?.id,
        dirty,
        cloudSaving
    ]);

    function reloadCloudScore() {
        if (cloudSaveLock.current) return;

        if (journal) {
            if (dirty && localSignature.current !== payloadSignature) {
                setCloudError(
                    "Retry saving the latest local draft before reloading."
                );
                return;
            }

            window.location.reload();
            return;
        }

        if (
            dirty &&
            !window.confirm("Discard unsaved changes and load cloud score?")
        ) return;

        setRegularSession(
            cloudPayload?.regularSession || makeSession(match)
        );

        setSuperOverSession(
            cloudPayload?.superOverSession ?? null
        );

        setSuperOverRounds(
            cloudPayload?.superOverRounds ?? []
        );

        setTieDecision(
            cloudPayload?.tieDecision ?? null
        );

        setCorrectionAudit(
            cloudPayload?.correctionAudit ?? []
        );

        superOverLock.current =
            Boolean(cloudPayload?.superOverSession);

        setFinalization(
            cloudPayload?.finalization ?? null
        );

        setSetupCorrection(cloudPayload?.setupCorrection ?? null);
        const restoredPayload = {
            ...(cloudPayload?.setupCorrection ? {setupCorrection:cloudPayload.setupCorrection} : {}),
            finalization:
                cloudPayload?.finalization ?? null,
            regularSession:
                cloudPayload?.regularSession ||
                makeSession(match),

            superOverSession:
                cloudPayload?.superOverSession ?? null,

            superOverRounds:
                cloudPayload?.superOverRounds ?? [],

            tieDecision:
                cloudPayload?.tieDecision ?? null,

            correctionAudit:
                cloudPayload?.correctionAudit ?? []
        };

        setSavedSignature(
            JSON.stringify(restoredPayload)
        );

        setLoadedVersion(cloudVersion);
        setLastSavedAt(null);

        setScoringMode(
            cloudPayload?.superOverSession
                ? "super-over"
                : "regular"
        );
        setCloudError("");
        clearScoringDraft();
        go("score");
    }

    const correctionActive = [
        "historical-editor",
        "correction-conflict",
        "correction-preview"
    ].includes(screen);

    const isSuperOver =
        scoringMode === "super-over" &&
        Boolean(superOverSession);

    const session = isSuperOver
        ? superOverSession
        : regularSession;

    const activeMatch = isSuperOver
        ? superOverSession.match
        : match;

    const regularLocked =
        !isSuperOver && Boolean(superOverSession);

    const { state, events } = session;
    const achievementBaseline = useRef(null);
    const [assistBaseline,setAssistBaseline] = useState(null);
    const baselineKey = JSON.stringify([liveMatch?.id, match.playingXI]);
    useEffect(()=>{achievementBaseline.current=null;setAssistBaseline(null);},[baselineKey]);
    useEffect(()=>{let active=true;if(liveMatch && cloudEnabled && !isSuperOver && !achievementBaseline.current)loadAchievementBaseline(match).then(b=>{if(active){achievementBaseline.current=b;setAssistBaseline(b);}}).catch(()=>{});return ()=>{active=false;};},[baselineKey,cloudEnabled,isSuperOver]);
    const [showConnectionWarning,setShowConnectionWarning]=useState(false);
    useEffect(()=>{if(cloudEnabled || cloudSaving){setShowConnectionWarning(false);return;}const timer=setTimeout(()=>setShowConnectionWarning(true),700);return ()=>clearTimeout(timer);},[cloudEnabled,cloudSaving]);
    // Match and scorecard listeners can acknowledge the same transaction in
    // different frames. Keep the UI stable while still blocking unsafe writes.
    const [showVersionWarning, setShowVersionWarning] = useState(false);
    useEffect(() => {
        if (!cloudConflict || cloudSaving) {
            setShowVersionWarning(false);
            return;
        }
        const timer = setTimeout(() => setShowVersionWarning(true), 900);
        return () => clearTimeout(timer);
    }, [cloudConflict, cloudSaving]);
    const achievementAnnouncement = useAchievementAnnouncement(activeMatch.id, state, events);
    const assistData = events.find(e=>e.achievementBaseline)?.achievementBaseline ?? assistBaseline;

    const superOverFinalized =
        Boolean(tieDecision);

    const activeLocked =
        officiallyEnded ||
        regularLocked ||
        (isSuperOver && superOverFinalized);

    const finalMatchResult =
        superOverSession?.state.status === "completed"
            ? {
                ...superOverSession.state.result,
                ...(regularSession.state.result?.dls ? {dls: regularSession.state.result.dls} : {}),
                decidedBy: "super-over",
                round: superOverSession.round
            }
            : tieDecision?.action === "declare-tie"
                ? {
                    type: "tie",
                    ...(regularSession.state.result?.dls ? {dls: regularSession.state.result.dls} : {}),
                    decidedBy: "super-over"
                }
                : null;

    const provisionalResult =
        finalMatchResult ||
        (
            !superOverSession &&
            regularSession.state.status === "completed"
                ? regularSession.state.result
                : null
        ) ||
        (
            !superOverSession &&
            regularSession.state.status === "tied" &&
            match.rulesSnapshot.pointsRules
                ?.tieResolution === "shared"
                ? regularSession.state.result
                : null
        );

    function finalizeMatch(administrative = null) {

        if (officiallyEnded) return;
        if (liveMatch && (!canUpload || dirty || cloudError)) {
            setError("Synchronize the score online before ending the match.");
            return;
        }

        if (
            liveMatch &&
            (
                autoSaveBlocked ||
                cloudConflict ||
                cloudSaveLock.current
            )
        ) {
            setError(
                "Score is not synchronized. Please try again."
            );
            return;
        }

        if (!provisionalResult) {
            setError(
                "Resolve the match result before ending the match."
            );
            return;
        }

        let selectedResult = provisionalResult;
        if (administrative) {
            try { selectedResult = liveAdministrativeResult(regularSession.state, administrative); }
            catch (error) { setError(error.message); return; }
        }
        selectedResult = automaticAwardResult(regularSession, selectedResult);
        const confirmed = window.confirm(
            "Officially end this match? " +
            "The result will be locked."
        );

        if (!confirmed) return;

        setFinalization({
            confirmed: true,
            confirmedAt: new Date().toISOString(),
            result: selectedResult,
            ...(administrative ? {administrative} : {})
        });

        setError("");
    }

    async function reopenMatch() {

        if (
            !liveMatch ||
            !cloudEnabled ||
            !canUpload || dirty || cloudError ||
            autoSaveBlocked ||
            cloudConflict ||
            cloudSaveLock.current
        ) {
            setError("Match is not synchronized.");
            return;
        }

        const reason = window.prompt(
            "Enter the reason for reopening this match:"
        );

        if (reason === null) return;

        const cleanReason = reason.trim();

        if (
            cleanReason.length < 3 ||
            cleanReason.length > 500
        ) {
            setError(
                "Reason must contain 3 to 500 characters."
            );
            return;
        }

        if (!window.confirm(
            "Reopen this official match? " +
            "The previous official result will be archived."
        )) return;

        cloudSaveLock.current = true;
        setCloudSaving(true);
        setCloudError("");

        try {
            await reopenFinalizedMatch({
                matchId: liveMatch.id,
                expectedVersion: loadedVersion,
                reason: cleanReason
            });

            window.location.reload();

        } catch (error) {

            setCloudError(error.message);

        } finally {

            cloudSaveLock.current = false;
            setCloudSaving(false);
        }
    }

    function configureAbandonment() {
        if (!liveMatch || officiallyEnded || superOverSession || !canUpload || dirty || cloudError || autoSaveBlocked || cloudConflict || cloudSaveLock.current) {
            setError("Synchronize the regular score online before finalizing abandonment."); return;
        }
        const defaults = match.rulesSnapshot.pointsRules?.noResult ?? 1;
        const teamAPoints = window.prompt("Points for Team A", String(defaults));
        if (teamAPoints === null) return;
        const teamBPoints = window.prompt("Points for Team B", String(defaults));
        if (teamBPoints === null) return;
        const reason = window.prompt("Reason for abandonment", regularSession.state.result?.reason || "");
        if (reason === null) return;
        const nrrPolicy = window.confirm("Include actual eligible innings in NRR? OK = include, Cancel = exclude") ? "actual" : "exclude";
        finalizeMatch({outcome:"abandoned", teamAPoints, teamBPoints, reason, nrrPolicy});
    }

    function renderFinalization() {

        if (!provisionalResult) return null;

        return (
            <div className="so-rules">

                <h3>
                    {officiallyEnded
                        ? "Match officially ended"
                        : "Confirm final result"}
                </h3>

                <strong>
                    {provisionalResult.type === "win"
                        ? provisionalResult.winnerTeamName + " won"
                        : provisionalResult.type === "tie"
                            ? "Match tied"
                            : "No result"}{dlsResultSuffix(provisionalResult)}
                </strong>

                {provisionalResult.margin != null && (
                    <p>
                        Won by {provisionalResult.margin}
                        {" "}
                        {provisionalResult.marginType}
                    </p>
                )}

                {!officiallyEnded && (
                    <>
                        <p>
                            Review the score before ending the match.
                        </p>

                        <button
                            type="button"
                            className="v3-primary"
                            onClick={() => finalizeMatch()}
                        >
                            <Check size={20} />
                            End Match
                        </button>
                        {liveMatch && !superOverSession && provisionalResult.type === "no-result" && (
                            <button type="button" className="v3-secondary" onClick={configureAbandonment}>Finalize abandonment / custom points &amp; NRR</button>
                        )}
                    </>
                )}

                {officiallyEnded && liveMatch && (
                    <button
                        type="button"
                        className="v3-secondary"
                        disabled={
                            autoSaveBlocked ||
                            !canUpload || dirty || Boolean(cloudError) ||
                            cloudConflict ||
                            cloudSaving
                        }
                        onClick={reopenMatch}
                    >
                        Reopen Match
                    </button>
                )}

                {officiallyEnded && (
                    <button
                        type="button"
                        className="v3-primary"
                        onClick={() => navigate("/matches")}
                    >
                        Back to Matches
                    </button>
                )}

            </div>
        );
    }

    function setSession(nextSession) {
        if (activeLocked) {
            throw new Error("Scoring session is locked.");
        }

        if (isSuperOver) {
            setSuperOverSession(previous => ({
                ...previous,
                state: nextSession.state,
                events: nextSession.events
            }));
        } else {
            if (regularLocked) {
                throw new Error(
                    "Regular match scoring is locked."
                );
            }

            setRegularSession(nextSession);
        }
    }

    const superOverActive = [
        "super-over-setup",
        "super-over-ready"
    ].includes(screen);

    let canStartSuperOver = false;

    try {
        canStartSuperOver =
            !isSuperOver &&
            !superOverSession &&
            validateSuperOverEligibility(match, state);
    } catch {
        canStartSuperOver = false;
    }

    const hasHistoricalDeliveries =
        events.some(event => event.type === "delivery");

    const innings = getCurrentInnings(state);

    const batters = getEligibleBatters(innings);

    const bowlers = getEligibleBowlers(
        activeMatch,
        innings
    );

    const fielders = Object.values(
        innings.fielding
    );

    const striker =
        innings.batting[innings.strikerId];

    const nonStriker =
        innings.batting[innings.nonStrikerId];

    const currentBatters =
        [striker, nonStriker].filter(Boolean);

    // D36_UMPIRE_INTEGRATION

    const canScore =
        state.status === "scoring";

    const umpireStatusSupported =
        [
        "scoring",
        "awaiting-batter",
        "awaiting-bowler",
        "innings-break",
        "completed",
        "tied"
    ].includes(state.status);

    const umpireActive = [
        "umpire-menu",
        "umpire-decision",
        "dead-ball-decision",
        "overthrow-decision"
    ].includes(screen);

    const canDeadBall = Boolean(
        getDeadBallCandidate(session)
    );

    const canOverthrow = Boolean(
        getOverthrowCandidate(session)
    );

    const correctableDelivery =
        getCorrectableDelivery(events);

    const canCorrect = Boolean(
        umpireStatusSupported &&
        correctableDelivery?.supported &&
        (
            canScore ||
            correctableDelivery.index === events.length - 1
        ) &&
        !correctableDelivery.event.runDeduction &&
        !correctableDelivery.event.overthrow &&
        !correctableDelivery.event.deadBallDecision &&
        !correctableDelivery.event.correctionHistory?.length &&
        correctableDelivery.availableRuns > 0
    );

    const canOpenUmpire = Boolean(
        (!state.exceptionalHistory?.length || (!isSuperOver && state.innings.length === 2)) &&
        !activeLocked &&
        umpireStatusSupported &&
        (
            (!isSuperOver && state.innings.length === 2 && ["awaiting-batter", "awaiting-bowler"].includes(state.status)) ||
            canScore ||
            canCorrect ||
            canDeadBall ||
            canOverthrow
        )
    );

    // Normal mode uses document scrolling; focus mode owns its scroll area.
    useEffect(() => {
        const content = contentRef.current;
        if (!content) return;
        if (pitchFocus || window.matchMedia("(max-width: 767px)").matches) {
            content.scrollTop = 0;
        } else {
            window.scrollTo({ top: 0, left: 0, behavior: "instant" });
        }
    }, [screen, state.status, pitchFocus]);

    function go(next) {
        setError("");
        setScreen(next);
    }

    function clearScoringDraft() {
        setDraft({ ...blankDelivery });
        setWicket(null);
        setOpeningStriker("");
        setOpeningNonStriker("");
        setDesiredStriker("");
        setReason("");
        setNotes("");
        setHistoryIndex(0);
        setGroundBack("score");
        setRetirementPlayer("");
        setRetirementReason("");
        setUmpireApproved(false);
        setCorrectionResolution(null);
        setCorrectionNotice("");
    }

    function enterSuperOver() {
        if (!superOverSession) {
            setError("Super Over is not initialized.");
            return;
        }

        clearScoringDraft();
        setScoringMode("super-over");
        go("score");
    }

    function viewRegularResult() {
        clearScoringDraft();
        setScoringMode("regular");
        go("score");
    }


    // REPEAT_SUPER_OVER_FIX

    function submitSuperOverTie() {

        if (officiallyEnded) {
            setError("This match is already ended.");
            return;
        }

        if (
            liveMatch &&
            (
                autoSaveBlocked ||
                cloudConflict ||
                cloudSaveLock.current
            )
        ) {
            setError(
                "Score synchronization is incomplete. Try again."
            );
            return;
        }

        try {

            if (!isSuperOver || !superOverSession) {
                throw new Error("Super Over is unavailable.");
            }

            if (tieDecision) {
                throw new Error("A decision already exists.");
            }

            if (superOverSession.state.status !== "tied") {
                throw new Error("Super Over is not tied.");
            }

            const decision = validateSuperOverTieDecision({
                superOverState: superOverSession.state,
                action: tieAction,
                reason: tieReason,
                approved: tieApproved
            });

            const audit = {
                ...decision,
                id: crypto.randomUUID(),
                recordedAt: new Date().toISOString(),
                round: superOverSession.round
            };

            if (tieAction === "repeat") {

                const previous = JSON.parse(
                    JSON.stringify(superOverSession)
                );

                const round = Number(previous.round) + 1;

                if (!Number.isSafeInteger(round) || round < 2) {
                    throw new Error("Invalid Super Over round.");
                }

                if (
                    superOverRounds.some(
                        item => item.round === previous.round
                    )
                ) {
                    throw new Error("Round already archived.");
                }

                const next = createSuperOverSession({
                    match,
                    regularState: regularSession.state,
                    nominations:
                        previous.match.superOver.nominations,
                    unavailablePlayerIds:
                        previous.match.superOver
                            .unavailablePlayerIds ?? []
                });

                next.round = round;
                next.match.superOver.round = round;

                next.match.id =
                    match.id + "::super-over::" + round;

                next.state = createInitialScore(next.match);
                next.events = [];

                if (next.state.status !== "awaiting-openers") {
                    throw new Error(
                        "New Super Over could not be initialized."
                    );
                }

                setSuperOverRounds(old => [
                    ...old,
                    {
                        ...previous,
                        decision: audit
                    }
                ]);

                clearScoringDraft();

                setSuperOverSession(next);
                setTieDecision(null);
                setScoringMode("super-over");

                superOverLock.current = true;

            } else {

                setTieDecision(audit);
                clearScoringDraft();
            }

            setTieAction("repeat");
            setTieReason("");
            setTieApproved(false);

            go("score");

        } catch (error) {

            console.error("Super Over decision:", error);

            setError(error.message);
        }
    }

    function openExceptionalMenu() {

        if (activeLocked) return;

        setExceptionAction("");
        setExceptionPlayer("");
        setExceptionReason("");
        setExceptionApproved(false);

        go("exceptional-menu");
    }

    function submitExceptionalEvent() {

        if (activeLocked) return;

        const event = {
            type: exceptionAction,
            reason: exceptionReason.trim(),
            umpireApproved: exceptionApproved,
            playerId: exceptionPlayer,
            phaseId: exceptionPlayer
        };

        const next = record(event);

        if (next) {
            clearScoringDraft();
            setExceptionAction("");
            setExceptionPlayer("");
            setExceptionReason("");
            setExceptionApproved(false);
            go("score");
        }
    }

    function renderExceptionalMenu() {

        const suspended = state.status === "suspended";

        const actions = suspended
            ? [
                {
                    value: "resume-match",
                    label: "Resume match"
                },
                {
                    value: "end-match",
                    label: "End match — No result"
                }
            ]
            : [
                {
                    value: "suspend-match",
                    label: "Suspend match"
                },
                {
                    value: "replace-bowler",
                    label: "Replace injured bowler",
                    disabled: isSuperOver || !canScore
                },
                {
                    value: "replace-wicketkeeper",
                    label: "Change wicketkeeper",
                    disabled: isSuperOver || !canScore
                },
                {
                    value: "activate-powerplay",
                    label: "Activate powerplay",
                    disabled:
                        isSuperOver ||
                        !canScore ||
                        !activeMatch.rulesSnapshot.powerplayRules?.enabled
                },
                {
                    value: "end-innings",
                    label: "End first innings",
                    disabled:
                        isSuperOver ||
                        !canScore ||
                        innings.number !== 1
                },
                {
                    value: "end-match",
                    label: "End match — No result"
                }
            ];

        let players = [];

        if (exceptionAction === "replace-bowler") {
            players = bowlers.filter(
                p => p.playerId !== innings.bowlerId
            );
        }

        if (exceptionAction === "replace-wicketkeeper") {
            players = fielders.filter(
                p => p.playerId !== innings.wicketkeeperId
            );
        }

        const needsPlayer = [
            "replace-bowler",
            "replace-wicketkeeper",
            "activate-powerplay"
        ].includes(exceptionAction);

        return (
            <section className="v3-step">

                <Heading
                    title="Exceptional match situations"
                    subtitle="Authorized decisions only"
                />

                <Choices
                    columns={1}
                    options={actions}
                    selected={exceptionAction}
                    onSelect={value => {
                        setExceptionAction(value);
                        setExceptionPlayer("");
                        setExceptionReason("");
                        setExceptionApproved(false);
                        setError("");
                    }}
                />

                {players.length > 0 && (
                    <Choices
                        columns={1}
                        selected={exceptionPlayer}
                        onSelect={setExceptionPlayer}
                        options={players.map(p => ({
                            value: p.playerId,
                            label: p.name
                        }))}
                    />
                )}

                {exceptionAction === "activate-powerplay" && (
                    <Choices
                        columns={1}
                        selected={exceptionPlayer}
                        onSelect={setExceptionPlayer}
                        options={(
                            activeMatch.rulesSnapshot.powerplayRules
                                ?.phases ?? []
                        ).filter(
                            p => p.type !== "mandatory"
                        ).map(p => ({
                            value: p.id,
                            label: p.name
                        }))}
                    />
                )}

                {exceptionAction && (
                    <>
                        <textarea
                            value={exceptionReason}
                            maxLength={500}
                            placeholder="Reason for this decision"
                            onChange={e =>
                                setExceptionReason(e.target.value)
                            }
                            style={{
                                width: "100%",
                                minHeight: 90,
                                padding: 12,
                                background: "#142338",
                                color: "#fff",
                                borderRadius: 10
                            }}
                        />

                        <label>
                            <input
                                type="checkbox"
                                checked={exceptionApproved}
                                onChange={e =>
                                    setExceptionApproved(e.target.checked)
                                }
                            />
                            {" "}Confirm umpire approval
                        </label>

                        <button
                            className="v3-primary"
                            disabled={
                                !exceptionApproved ||
                                exceptionReason.trim().length < 3 ||
                                (needsPlayer && !exceptionPlayer)
                            }
                            onClick={submitExceptionalEvent}
                        >
                            Confirm decision
                        </button>
                    </>
                )}

                <button
                    className="v3-secondary"
                    onClick={() => go("score")}
                >
                    Cancel
                </button>

                {(state.exceptionalHistory ?? []).map(
                    (item, index) => (
                        <div
                            className="so-rules"
                            key={item.id ?? index}
                        >
                            <strong>
                                {item.type.replaceAll("-", " ")}
                            </strong>
                            <p>{item.reason}</p>
                            <small>
                                Innings {item.inningsNumber}
                                {" · "}
                                {item.legalBalls} legal balls
                            </small>
                        </div>
                    )
                )}

            </section>
        );
    }

    function openSuperOverSetup() {
        if (!canStartSuperOver || superOverLock.current) {
            setError("Super Over setup is unavailable.");
            return;
        }

        go("super-over-setup");
    }

    function canEditSuperOverNominations() {
        return !isSuperOver && !officiallyEnded && !tieDecision &&
            !autoSaveBlocked && !cloudConflict && !cloudSaveLock.current &&
            superOverRounds.length === 0 && superOverSession?.round === 1 &&
            superOverSession.events.length === 0 &&
            superOverSession.state.status === "awaiting-openers";
    }

    function confirmSuperOverSetup(nextSession) {
        if ((superOverLock.current || superOverSession) && !canEditSuperOverNominations()) {
            throw new Error("Super Over is already initialized.");
        }

        if (screen !== "super-over-setup") {
            throw new Error("Super Over setup is not active.");
        }

        validateSuperOverEligibility(match, state);

        if (
            nextSession.parentMatchId !== match.id ||
            nextSession.state.status !== "awaiting-openers" ||
            nextSession.events.length !== 0 ||
            JSON.stringify(nextSession.regularState) !==
                JSON.stringify(state)
        ) {
            throw new Error("Invalid or outdated Super Over session.");
        }

        superOverLock.current = true;
        setSuperOverSession(nextSession);

        go("super-over-ready");
    }

    function openHistoricalCorrection() {
        if (
            officiallyEnded ||
            autoSaveBlocked ||
            cloudConflict ||
            cloudSaveLock.current
        ) {
            setError("Editing is currently unavailable.");
            return;
        }


        if (state.exceptionalHistory?.length) {
            setError(
                "Historical editing across exceptional decisions is disabled."
            );
            return;
        }
        if (superOverActive || activeLocked) {
            setError(
                "Regular match editing is locked during Super Over."
            );
            return;
        }

        if (!hasHistoricalDeliveries) {
            setError("No historical deliveries available.");
            return;
        }

        setCorrectionResolution(null);
        setCorrectionNotice("");
        go("historical-editor");
    }

    function receiveCorrectionPreview(resolution) {
        setCorrectionResolution(resolution);

        go(
            resolution.success && resolution.canApply
                ? "correction-preview"
                : "correction-conflict"
        );
    }

    function closeHistoricalCorrection() {
        setCorrectionResolution(null);
        go("score");
    }

    function cancelHistoricalCorrection() {
        if (
            window.confirm(
                "Discard this correction? Match data will remain unchanged."
            )
        ) {
            closeHistoricalCorrection();
        }
    }

    function applyHistoricalCorrection(result) {
        if (
            !result?.success ||
            !result.state ||
            !Array.isArray(result.events) ||
            !result.correction
        ) {
            throw new Error(
                "Invalid verified correction result."
            );
        }

        if (
            !correctionResolution ||
            !correctionResolution.canApply
        ) {
            throw new Error(
                "Correction is not ready to apply."
            );
        }

        setSession({
            ...session,
            state: result.state,
            events: result.events
        });

        setCorrectionAudit(previous => [
            ...previous,
            {
                ...result.correction,
                matchId: activeMatch.id,
                scope: isSuperOver
                    ? "super-over"
                    : "regular"
            }
        ]);

        setCorrectionResolution(null);

        setDraft({ ...blankDelivery });
        setWicket(null);
        setOpeningStriker("");
        setOpeningNonStriker("");
        setDesiredStriker("");
        setReason("");
        setNotes("");
        setHistoryIndex(0);
        setGroundBack("score");

        setCorrectionNotice(
            "Historical correction applied successfully."
        );

        go("score");
    }

    function record(event) {

        if (
            liveMatch &&
            (
                autoSaveBlocked ||
                cloudConflict ||
                cloudSaveLock.current
            )
        ) {
            setError(
                "Wait until the current score is saved."
            );

            return null;
        }

        if (correctionActive || (umpireActive && !(screen === "umpire-menu" && ["verified-dls", "remove-dls", "set-dls-minimum"].includes(event.type))) || superOverActive || activeLocked) {
            return null;
        }


        try {

            const scoringEvent = {
                ...event,
                id: crypto.randomUUID(),
                recordedAt: new Date().toISOString()
            };

            if (isSuperOver) {
                const next = applySuperOverEvent(
                    superOverSession,
                    scoringEvent
                );

                setSuperOverSession(next);

                celebratePitchDelivery(
                    next.state,
                    scoringEvent
                );

                go("score");

                return next.state;
            }

            const result = applyValidatedEvent(
                activeMatch,
                state,
                scoringEvent
            );

            setSession({
                state: result.state,
                events: [...events, (event.type === "delivery" && achievementBaseline.current && !events.some(e=>e.achievementBaseline)) ? {...result.event,achievementBaseline:achievementBaseline.current} : result.event]
            });

            celebratePitchDelivery(
                result.state,
                result.event
            );

            if (event.type !== "set-dls-minimum") go("score");
            else setError("");

            return result.state;

        } catch (error) {

            setError(error.message);

            return null;
        }
    }

    // ======================================
    // UNDO COMPLETE DELIVERY
    // ======================================

    function undo() {

        if (
            liveMatch &&
            (
                autoSaveBlocked ||
                cloudConflict ||
                cloudSaveLock.current
            )
        ) {
            setError(
                "Wait until the current score is saved."
            );

            return;
        }

        if (state.status === "suspended") {
            setError("Resume the match before editing.");
            return;
        }

        if (events.some(event =>
            [
                "suspend-match",
                "resume-match",
                "replace-bowler",
                "replace-wicketkeeper",
                "activate-powerplay",
                "end-innings",
                "end-match"
            ].includes(event.type)
        )) {
            setError(
                "Undo across exceptional decisions is disabled."
            );
            return;
        }

        if (correctionActive || umpireActive || superOverActive || activeLocked) {
            return;
        }

        setCorrectionNotice("");


        let index = events.length - 1;

        while (
            index >= 0 &&
            ![
                "delivery",
                "retirement",
                "return-retired-batter",
                "timed-out"
            ].includes(events[index].type)
        ) {
            index--;
        }

        if (index < 0) {
            setError("No scoring actions to undo.");
            return;
        }

        const lastAction = events[index];

        const message =
            lastAction.type === "retirement"
                ? "Undo retirement and restore batsman?"
                : lastAction.type === "return-retired-batter"
                    ? "Undo returning batsman?"
                    : lastAction.type === "timed-out"
                        ? "Undo timed-out dismissal?"
                        : lastAction.wicket
                            ? "Undo wicket and restore previous batsmen?"
                            : "Undo the last delivery?";

        if (!window.confirm(message)) return;

        try {

            const result = replayValidatedEvents(
                activeMatch,
                undoDeliveryHistory(events, index, activeMatch)
            );

            if (!result.success) {
                throw new Error(result.message);
            }

            setSession({
                state: result.state,
                events: result.events
            });

            setDraft({ ...blankDelivery });
            setWicket(null);
            setDesiredStriker("");
            setReason("");
            setNotes("");
            setHistoryIndex(0);
            setOpeningStriker("");
            setOpeningNonStriker("");

            go("score");

        } catch (error) {
            setError(error.message);
        }
    }

    // ======================================
    // UMPIRE CORRECTIONS
    // ======================================

    function openUmpireDecision() {
        if (
            officiallyEnded ||
            autoSaveBlocked ||
            cloudConflict ||
            cloudSaveLock.current
        ) {
            setError("Editing is currently unavailable.");
            return;
        }

        if (
            !canOpenUmpire ||
            correctionActive ||
            superOverActive ||
            activeLocked
        ) {
            setError("Umpire menu is unavailable.");
            return;
        }

        go("umpire-menu");
    }

    function openDeadBallDecision() {

        if (!canDeadBall || correctionActive) {
            setError(
                "No eligible delivery for a dead ball ruling."
            );
            return;
        }

        go("dead-ball-decision");
    }

    function openOverthrowDecision() {

        if (!canOverthrow || correctionActive) {
            setError(
                "No eligible delivery for an overthrow ruling."
            );
            return;
        }

        go("overthrow-decision");
    }

    function openRunCorrection(selectedReason) {
        if (!canCorrect) {
            setError("No eligible running runs to correct.");
            return;
        }

        setUmpireCorrectionReason(selectedReason);
        go("umpire-decision");
    }

    function applyUmpireCorrection(nextSession) {

        if (
            !nextSession?.state ||
            !Array.isArray(nextSession.events)
        ) {
            throw new Error(
                "Invalid verified umpire decision."
            );
        }

        const verified = replayValidatedEvents(
            activeMatch,
            nextSession.events
        );

        if (!verified.success) {
            throw new Error(
                verified.message ??
                "Umpire decision replay failed."
            );
        }

        setSession({
            state: verified.state,
            events: verified.events
        });

        setDraft({ ...blankDelivery });
        setWicket(null);
        setDesiredStriker("");
        setReason("");
        setNotes("");
        setOpeningStriker("");
        setOpeningNonStriker("");
        setHistoryIndex(0);
        setGroundBack("score");

        setCorrectionNotice(
            "Umpire decision applied successfully."
        );

        go("score");
    }

    // ======================================
    // AUTOMATIC GROUND NAVIGATION
    // ======================================

    function openGround(delivery, back = screen) {

        try {

            applyValidatedEvent(
                activeMatch,
                state,
                {
                    ...delivery,
                    id: crypto.randomUUID(),
                    recordedAt: new Date().toISOString()
                }
            );

            setDraft(delivery);

            if (
                delivery.deliveryType === "dead-ball" ||
                delivery.deliveryType === "before-delivery"
            ) {
                record(delivery);
                return;
            }

            setGroundBack(back);

            go("ground");

        } catch (error) {
            setError(error.message);
        }
    }

    function quickRun(runs) {

        const boundary =
            runs === 4 || runs === 6
                ? runs
                : null;

        setWicket(null);

        openGround({
            ...blankDelivery,
            runs,
            completedRuns: boundary ? 0 : runs,
            boundary
        });
    }

    function startExtras(type) {

        setWicket(null);

        setDraft({
            ...blankDelivery,
            deliveryType: type
        });

        go("extras");
    }

    // ======================================
    // WICKET VALIDATION
    // ======================================

    function dismissalAllowed(type, deliveryType) {

        try {

            return validateDismissal({
                wicketType: type,
                deliveryType,
                freeHit: Boolean(innings.freeHit)
            });

        } catch {
            return false;
        }
    }

    function wicketAllowed(type) {

        return deliveryTypes.some(item =>
            dismissalAllowed(type, item.value)
        );
    }

    function startWicket() {

        setWicket(null);

        setDraft({ ...blankDelivery });

        go("wicket");
    }

    function chooseWicket(type) {

        if (!wicketAllowed(type)) {

            setError(
                "This dismissal is not allowed " +
                "on the current delivery."
            );

            return;
        }

        const selected = {
            type,
            playerId: innings.strikerId,
            firstFielderId: null,
            secondFielderId: null,
            survivingBatterEnd: null,
            directHit: false
        };

        setWicket(selected);

        if (
            type === "run-out" ||
            type === "obstructing-field"
        ) {
            go("dismissed-batter");
            return;
        }

        if (type === "caught") {
            go("fielder");
            return;
        }

        if (
            type === "stumped" ||
            type === "hit-wicket"
        ) {
            go("wicket-delivery");
            return;
        }

        finishWicket(
            selected,
            { ...blankDelivery }
        );
    }

    function finishWicket(
        selected = wicket,
        delivery = draft
    ) {

        const wicketData = {
            type: selected.type,
            playerId: selected.playerId
        };

        if (selected.type === "caught") {

            wicketData.fielderId =
                selected.firstFielderId;
        }

        if (selected.type === "run-out") {

            Object.assign(wicketData, {

                firstFielderId:
                    selected.firstFielderId,

                secondFielderId:
                    selected.secondFielderId,

                survivingBatterEnd:
                    selected.survivingBatterEnd,

                directHit: false
            });
        }

        if (selected.type === "obstructing-field") {

            wicketData.survivingBatterEnd =
                selected.survivingBatterEnd;
        }

        setWicket(selected);

        openGround({
            ...delivery,
            wicket: wicketData
        });
    }

    function chooseWicketDelivery(type) {

        const next = {
            ...draft,
            deliveryType: type
        };

        setDraft(next);

        if (type === "before-delivery") {

            setWicket(old => ({
                ...old,
                playerId: innings.nonStrikerId,
                survivingBatterEnd: "striker"
            }));

            go("fielder");

            return;
        }

        if (
            wicket.type === "run-out" ||
            wicket.type === "obstructing-field"
        ) {
            go("wicket-runs");
            return;
        }

        finishWicket(wicket, next);
    }

    // ======================================
    // STRIKE CONFIRMATION
    // ======================================

    function requestStrikeConfirmation(nextState) {

        const nextInnings =
            getCurrentInnings(nextState);

        setDesiredStriker(
            nextInnings.strikerId
        );

        setReason("");
        setNotes("");

        go("confirm-strike");
    }

    function startRetirement(action) {

        setRetirementAction(action);
        setRetirementPlayer("");
        setRetirementReason("");
        setUmpireApproved(false);

        go("retirement-player");
    }

    function cancelRetirement() {

        setRetirementPlayer("");
        setRetirementReason("");
        setUmpireApproved(false);

        go("score");
    }

    function submitRetirement() {

        if (!retirementPlayer) {
            setError("Select a batsman.");
            return;
        }

        if (retirementReason.trim().length < 3) {
            setError("Enter a valid reason.");
            return;
        }

        let event;

        if (retirementAction === "return-retired-batter") {

            if (!umpireApproved) {
                setError("Umpire approval is required.");
                return;
            }

            event = {
                type: "return-retired-batter",
                playerId: retirementPlayer,
                reason: retirementReason.trim(),
                umpireApproved: true
            };

        } else if (retirementAction === "timed-out") {

            if (!umpireApproved) {
                setError("Umpire approval is required.");
                return;
            }

            event = {
                type: "timed-out",
                playerId: retirementPlayer,
                reason: retirementReason.trim(),
                umpireApproved: true
            };

        } else {

            event = {
                type: "retirement",
                retirementType: retirementAction,
                playerId: retirementPlayer,
                reason: retirementReason.trim()
            };
        }

        const next = record(event);

        if (next) {

            setRetirementPlayer("");
            setRetirementReason("");
            setUmpireApproved(false);

            if (next.status === "scoring") {
                requestStrikeConfirmation(next);
            }
        }
    }

    function renderRetirementForm() {

        const labels = {
            "retired-hurt": "Retired Hurt",
            "retired-out": "Retired Out",
            "return-retired-batter": "Return to batting",
            "timed-out": "Timed Out"
        };

        const descriptions = {
            "retired-hurt":
                "No wicket or delivery will be added.",
            "retired-out":
                "One wicket. No bowler credit.",
            "return-retired-batter":
                "Previous batting statistics will be preserved.",
            "timed-out":
                "One wicket. No additional delivery."
        };

        const approvalRequired =
            retirementAction === "return-retired-batter" ||
            retirementAction === "timed-out";

        if (screen === "retirement-player") {

            let players = currentBatters.filter(
                p => p.status === "batting"
            );

            if (retirementAction === "timed-out") {

                players = Object.values(
                    innings.batting
                ).filter(
                    p => p.status === "yet-to-bat"
                );

            } else if (
                retirementAction === "return-retired-batter"
            ) {

                players =
                    innings.pendingBatterReason === "wicket"
                        ? Object.values(
                            innings.batting
                        ).filter(
                            p => p.status === "retired-hurt"
                        )
                        : [];
            }

            return (
                <Players
                    title={labels[retirementAction]}
                    subtitle={descriptions[retirementAction]}
                    players={players}
                    details={p =>
                        battingDetails(p) +
                        (p.status === "retired-hurt"
                            ? " · Retired hurt"
                            : "")
                    }
                    onSelect={id => {

                        setRetirementPlayer(id);

                        go("retirement-confirm");
                    }}
                    onSkip={cancelRetirement}
                    skipLabel="Cancel"
                />
            );
        }

        return (
            <PremiumRetirementConfirm
                action={retirementAction}
                player={innings.batting[retirementPlayer]}
                reason={retirementReason}
                onReason={setRetirementReason}
                approved={umpireApproved}
                onApproval={setUmpireApproved}
                onConfirm={submitRetirement}
                onCancel={cancelRetirement}
            />
        );
    }

    function selectIncomingBatter(id) {

        const next = record({
            type: "select-batter",
            playerId: id
        });

        if (next?.status === "scoring") {
            requestStrikeConfirmation(next);
        }
    }

    function selectNextBowler(id) {

        const next = record({
            type: "select-bowler",
            playerId: id
        });

        if (next?.status === "scoring") {
            requestStrikeConfirmation(next);
        }
    }

    function manualStrike() {

        setReason("");
        setNotes("");

        go("strike-menu");
    }

    function changeStrikerOnly() {

        setDesiredStriker(
            innings.nonStrikerId
        );

        setReason("");
        setNotes("");

        go("confirm-strike");
    }

    function confirmManualStrike() {

        if (
            desiredStriker === innings.strikerId
        ) {
            go("score");
            return;
        }

        if (
            desiredStriker !== innings.nonStrikerId
        ) {
            setError("Invalid striker selected.");
            return;
        }

        if (!["Umpire Decision", "Other"].includes(reason)) {

            setError(
                "Select a valid strike-change reason."
            );

            return;
        }

        record({
            type: "strike-change",
            reason,
            notes
        });
    }

    function resetDemo() {

        if (liveMatch) {
            setError("Live match reset is disabled.");
            return;
        }

        if (!window.confirm("Reset demo match?")) {
            return;
        }

        setFinalization(null);
        setRegularSession(makeSession());
        setScoringMode("regular");

        setSuperOverSession(null);
        setSuperOverRounds([]);
        setTieDecision(null);
        setTieReason("");
        setTieApproved(false);
        setTieAction("repeat");
        superOverLock.current = false;
        setCorrectionResolution(null);
        setCorrectionAudit([]);
        setCorrectionNotice("");

        setOpeningStriker("");
        setOpeningNonStriker("");
        setDesiredStriker("");
        setReason("");
        setNotes("");
        setHistoryIndex(0);
        setWicket(null);
        setDraft({ ...blankDelivery });

        go("score");
    }

    // ======================================
    // MAIN SCORE SCREEN
    // ======================================

    function renderScore() {

       const recent = innings.currentOver.slice(-6);
       let upcoming=[];
       try { if(!isSuperOver) upcoming=compactScorerMilestones(upcomingMilestones(state,innings,assistData,{scorer:true,includeFielding:false})); } catch {}

        return (
            <section className="v3-main-score">

                <div className="spl-scoring-summary">
                <Scoreboard
                    innings={innings}
                    onStrike={manualStrike}
                />

                <div className="v3-recent">

                   <span>THIS OVER · {Math.floor(innings.legalBalls / innings.ballsPerOver)+1}</span>

                    {Array.from(
                        { length: 6 },
                        (_, index) => {

                            const ball = recent[index];

                            return (
                                <button
                                    key={
                                        ball?.id ??
                                        "empty-" + index
                                    }
                                    disabled={!ball}
                                    className={
                                        `v3-ball ${
                                            ball?.wicketCount
                                                ? "wicket"
                                                : ball?.isSix
                                                    ? "six"
                                                    : ball?.isFour
                                                        ? "four"
                                                        : ""
                                        }`
                                    }
                                    onClick={() => {

                                        setHistoryIndex(
                                            innings.deliveries.findIndex(
                                                item => item.id === ball.id
                                            )
                                        );

                                        go("history");
                                    }}
                                >
                                    {ball
                                        ? ballLabel(ball)
                                        : "–"}
                                </button>
                            );
                        }
                    )}

                </div>

                </div>
                <div className="v3-controls">

                    <div className="v3-extra-grid">

                        {[
                            ["WD", "wide"],
                            ["NB", "no-ball"],
                            ["BYE", "bye"],
                            ["LB", "leg-bye"]
                        ].map(([label, type]) => (
                            <button
                                key={type}
                                onClick={() =>
                                    startExtras(type)
                                }
                            >
                                {label}
                            </button>
                        ))}

                    </div>

                    <div className="v3-run-grid">

                        {[0, 1, 2, 3, 4, 6].map(runs => (
                            <button
                                key={runs}
                                className={`v3-run-${runs}`}
                                onClick={() => quickRun(runs)}
                            >
                                {runs}
                            </button>
                        ))}

                        <button
                            className="v3-wicket-run"
                            onClick={startWicket}
                        >
                            W
                        </button>

                        <button
                            className="v3-other-run"
                            onClick={() =>
                                startExtras("normal")
                            }
                        >
                            Other
                        </button>

                    </div>

                    <div className="v3-action-grid">

                        <button onClick={undo}>
                            <Undo2 size={19} />
                            Undo
                        </button>

                        <button onClick={manualStrike}>
                            <ArrowLeftRight size={19} />
                            Strike
                        </button>

                        <button onClick={() => go("more")}>
                            <MoreHorizontal size={19} />
                            More
                        </button>

                    </div>

                </div>

                {(upcoming.length>0||achievementAnnouncement.length>0)&&<section className={`spl-scorer-assist${achievementAnnouncement.length ? " is-achievement" : ""}`} aria-label="Scorer assist">
                    <div className="spl-assist-heading">{achievementAnnouncement.length ? <Trophy size={15}/> : <span aria-hidden="true">◎</span>}{achievementAnnouncement.length ? "PLAYER ACHIEVEMENT" : "APPROACHING MILESTONES"}</div>
                    <div className="spl-assist-body" tabIndex={0}>
                        {achievementAnnouncement.length>0&&<div role="status" aria-live="polite">{achievementAnnouncement.map((text,i)=><p key={i}>{text}</p>)}</div>}{upcoming.map((m,i)=><div className="spl-assist-item" key={`${m.id}-${i}`}><p><strong>{m.name}</strong> · {m.text.replace(/ \(recorded statistics\)/g, "").replace(" away from breaking the record for ", " to SPL record: ").replace(" away from completing ", " to ").replace("recorded career", "career").replace(" in SPL history", "").replace(/\.$/, "")}</p></div>)}
                    </div>
                </section>}
                <nav className="v3-tabs">

                    <button
                        onClick={() => go("commentary")}
                    >
                        Achievements
                    </button>

                    <button className="active">
                        Scoring
                    </button>

                    <button
                        onClick={() => go("scorecard")}
                    >
                        Scorecard
                    </button>

                    <button
                        disabled={!innings.deliveries.length}
                        onClick={() => {

                            setHistoryIndex(
                                innings.deliveries.length - 1
                            );

                            go("history");
                        }}
                    >
                        History
                    </button>

                </nav>

            </section>
        );
    }

    // ======================================
    // SCORING WORKFLOW
    // ======================================

    const canEditSetup=Boolean(liveMatch && canUpload && !dirty && !activeLocked && !autoSaveBlocked && !superOverSession && regularSession.events.length===0 && regularSession.state.status==='awaiting-openers');
    function renderContent() {
        if(screen==='edit-match-setup') return canEditSetup ? <EditMatchSetup match={match} squads={{teamA:auction.getTeamPlayers(match.teamAId),teamB:auction.getTeamPlayers(match.teamBId)}} onCancel={()=>go('score')} onApply={next=>{if(!canEditSetup)return;setSetupCorrection(next);setRegularSession(makeSession({...match,...next}));setOpeningStriker("");setOpeningNonStriker("");go('score');}}/> : <section className="v3-step"><p>Setup correction is available online before opening selections, after pending saves finish.</p><button className="v3-primary" onClick={()=>go('score')}>Return</button></section>;

        if(screen === "correct-player-selection") {
            const blocked = activeLocked || autoSaveBlocked || cloudConflict || cloudSaveLock.current;
            let options=[], selectionError="";
            if(!blocked) { try {options=selectionOptions(activeMatch,events,selectionRole);} catch(e) {selectionError=e.message;} }
            return <section className="v3-step"><Heading title="Correct Player Selection" subtitle="Correct a batter or bowler, including recorded statistics for the selected appearance or spell." />
                <Choices columns={3} options={[{value:"striker",label:"Striker"},{value:"nonStriker",label:"Non-striker"},{value:"bowler",label:"Bowler"}]} onSelect={setSelectionRole}/>
                <p>Selected: {selectionRole==="bowler"?innings.bowling[innings.bowlerId]?.name:selectionRole==="striker"?striker?.name:nonStriker?.name}</p>
                {!options.length && <p>{blocked ? "Correction temporarily unavailable: wait for saving to finish or resolve any scoring conflict. Finalized matches cannot be corrected." : selectionError ? `Unable to replay selection: ${selectionError}` : "No eligible replacement. No replacement can safely replay the recorded events with the current playing XI and match rules."}</p>}
                {options.map(p=><button className="v3-secondary" key={p.id} onClick={()=>{
                    if(activeLocked || autoSaveBlocked || cloudConflict || cloudSaveLock.current || !window.confirm(`Replace selected player with ${p.name}? Are you sure? All associated runs, balls, boundaries and wickets for this appearance or bowling spell will be awarded to the replacement player. Team score and delivery outcomes will remain unchanged.`)) return;
                    try {const fresh=selectionOptions(activeMatch,events,selectionRole).find(x=>x.id===p.id); if(!fresh) throw Error("Selection is no longer eligible."); setSession({state:fresh.result.state,events:fresh.result.events});setDraft({...blankDelivery});setWicket(null);setDesiredStriker("");setPendingBowler(null);go("score");} catch(e){setError(e.message);}
                }}>{p.name}</button>)}
                <button className="v3-primary" onClick={()=>go("score")}>Return to scoring</button></section>;
        }


        if (screen === "exceptional-menu") {
            return renderExceptionalMenu();
        }

        if (state.status === "suspended") {
            return (
                <section className="v3-step">

                    <Heading
                        title="MATCH SUSPENDED"
                        subtitle={state.suspension?.reason}
                    />

                    <Scoreboard innings={innings} />

                    <button
                        className="v3-primary"
                        onClick={openExceptionalMenu}
                    >
                        Resume / Match decision
                    </button>

                </section>
            );
        }

        if (state.result?.type === "no-result") {
            return (
                <section className="v3-step">

                    <Heading
                        title="MATCH ENDED — NO RESULT"
                        subtitle={state.result.reason}
                    />

                    <Scoreboard innings={innings} />

                    {renderFinalization()}

                    {!liveMatch && (
                        <button
                            className="v3-secondary"
                            onClick={resetDemo}
                        >
                            Reset demo
                        </button>
                    )}

                </section>
            );
        }

        if (screen === "super-over-setup") {
            return (
                <SuperOverSetup
                    match={match}
                    regularState={state}
                    initialNominations={superOverSession?.match.superOver.nominations}
                    onConfirm={confirmSuperOverSetup}
                    onBack={() => go("score")}
                    hideBack
                />
            );
        }

        if (
            screen === "super-over-ready" &&
            superOverSession
        ) {
            return (
                <section className="so-setup">

                    <div className="so-heading">
                        <div className="so-trophy">
                            <Trophy size={30} />
                        </div>

                        <h2>SUPER OVER READY</h2>

                        <p>Both team nominations confirmed</p>
                    </div>

                    <div className="so-information">
                        <ShieldCheck size={24} />

                        <div>
                            <strong>
                                Super Over initialized
                            </strong>

                            <small>
                                Original match score preserved.
                                Separate scoring session created.
                            </small>
                        </div>
                    </div>

                    {superOverSession.match.superOver.nominations.map(
                        nomination => {

                            const team = [
                                match.playingXI.teamA,
                                match.playingXI.teamB
                            ].find(
                                item => item.teamId === nomination.teamId
                            );

                            const name = id =>
                                team.players.find(
                                    player => player.id === id
                                )?.name ?? id;

                            return (
                                <div
                                    className="so-selection"
                                    key={team.teamId}
                                >
                                    <h3>{team.teamName}</h3>

                                    {nomination.batterIds.map(
                                        (id, index) => (
                                            <div
                                                className="so-selection-row"
                                                key={id}
                                            >
                                                <span>
                                                    Batsman {index + 1}
                                                </span>

                                                <strong>{name(id)}</strong>
                                            </div>
                                        )
                                    )}

                                    <div className="so-selection-row">
                                        <span>Bowler</span>

                                        <strong>
                                            {name(nomination.bowlerId)}
                                        </strong>
                                    </div>
                                </div>
                            );
                        }
                    )}

                    <div className="so-rules">
                        <h3>Scoring configuration</h3>

                        <div>6 legal balls per innings</div>
                        <div>Maximum 2 wickets</div>
                        <div>Separate player statistics</div>
                        <div>Excluded from NRR</div>
                        <div>Manual resolution if tied</div>
                    </div>

                    {canEditSuperOverNominations() && <button type="button" className="so-secondary" onClick={() => go("super-over-setup")}>Edit Super Over nominations</button>}
                    <button
                        type="button"
                        className="so-primary"
                        onClick={enterSuperOver}
                    >
                        Start Super Over Scoring
                    </button>

                    <button
                        type="button"
                        className="so-secondary"
                        onClick={() => go("score")}
                    >
                        View regular match result
                    </button>

                </section>
            );
        }


        // ADVANCED UMPIRE MENU

        if (screen === "umpire-menu") {
            return (
                <AdvancedUmpireMenu
                    session={session}
                    canCorrect={canCorrect}
                    canDeadBall={canDeadBall}
                    onDeadBall={openDeadBallDecision}
                    canOverthrow={canOverthrow}
                    onOverthrow={openOverthrowDecision}
                    onCorrection={openRunCorrection}
                    onStrike={changeStrikerOnly}
                    onDls={!isSuperOver && !activeLocked ? record : null}
                    onBack={() => go("score")}
                />
            );
        }

        // UMPIRE DECISION SCREEN

        if (screen === "umpire-decision") {

            return (
                <UmpireDecision
                    match={activeMatch}
                    session={session}
                    initialReason={umpireCorrectionReason}
                    onApply={applyUmpireCorrection}
                    onBack={() => go("umpire-menu")}
                />
            );
        }



        if (screen === "overthrow-decision") {
            return (
                <OverthrowDecision
                    match={activeMatch}
                    session={session}
                    onApply={applyUmpireCorrection}
                    onBack={() => go("umpire-menu")}
                />
            );
        }

        // Dead ball decisions take priority over
        // pending player and bowler selection.

        if (screen === "dead-ball-decision") {
            return (
                <DeadBallDecision
                    match={activeMatch}
                    session={session}
                    onApply={applyUmpireCorrection}
                    onBack={() => go("umpire-menu")}
                />
            );
        }

        // Historical corrections must take priority
        // over normal match status screens.

        if (screen === "historical-editor") {
            return (
                <HistoricalDeliveryEditor
                    match={activeMatch}
                    session={session}
                    onBack={cancelHistoricalCorrection}
                    onPreview={receiveCorrectionPreview}
                />
            );
        }

        if (
            screen === "correction-conflict" &&
            correctionResolution
        ) {
            return (
                <CorrectionConflict
                    match={activeMatch}
                    resolution={correctionResolution}
                    onChange={setCorrectionResolution}
                    onBack={() => {
                        if (
                            window.confirm(
                                "Return to delivery editor? Current resolution progress will be discarded."
                            )
                        ) {
                            setCorrectionResolution(null);
                            go("historical-editor");
                        }
                    }}
                    onContinue={resolution => {
                        setCorrectionResolution(resolution);
                        go("correction-preview");
                    }}
                />
            );
        }

        if (
            screen === "correction-preview" &&
            correctionResolution
        ) {
            return (
                <CorrectionPreview
                    match={activeMatch}
                    session={session}
                    resolution={correctionResolution}
                    correctedBy="local-demo-scorer"
                    onApply={applyHistoricalCorrection}
                    onBack={() =>
                        go("correction-conflict")
                    }
                    onCancel={closeHistoricalCorrection}
                />
            );
        }


        if (screen === "commentary") {
            const players = ["teamA","teamB"].flatMap(k=>match.playingXI?.[k]?.players??[]);
            let rows=[];
            try { if(!isSuperOver) rows=upcomingMilestones(state,innings,assistData,{players}); } catch {}
            return (
                <section className="mc-screen">
                    <div className="mc-heading">
                        <div className="mc-heading-icon"><Trophy size={23}/></div>
                        <div><h2>Achievements</h2><p>Upcoming match player milestones</p></div>
                    </div>
                    {!rows.length && <p>{isSuperOver?"Career milestones exclude Super Overs.":!assistData?"Achievement data unavailable.":"No upcoming achievements."}</p>}
                    <div className="spl-achievement-tabs" role="group" aria-label="Achievement category">{["Batting","Bowling","Fielding"].map(role=><button key={role} aria-pressed={achievementRole===role} onClick={()=>setAchievementRole(role)}>{role}</button>)}</div>
                    {["SPL legacy record","Career milestone","Season milestone","Personal best"].map(category=>{const group=rows.filter(r=>r.role===achievementRole&&r.category===category);return group.length>0&&<section className="spl-achievement-group" key={category}><h3>{category}</h3>{group.map((r,i)=><div className="spl-achievement-row" key={`${r.id}-${i}`}><div><strong>{r.name}</strong><small>{r.text.split(" away from ")[1]?.replace(" (recorded statistics)","").replace("recorded career","career").replace(/\.$/,"")}</small></div><b>{r.text.split(" away from ")[0]}</b></div>)}</section>})}
                    {rows.length>0&&!rows.some(r=>r.role===achievementRole)&&<p>No upcoming {achievementRole.toLowerCase()} achievements.</p>}

                </section>
            );
        }

        if (
            screen === "retirement-player" ||
            screen === "retirement-confirm"
        ) {
            return renderRetirementForm();
        }

        if (screen === "retirement-menu") {

            return (
                <section className="pr-screen">

                    <div className="pr-heading">

                        <div
                            className="pr-icon"
                            data-tone="teal"
                        >
                            <HeartPulse size={28} />
                        </div>

                        <div>
                            <h2>Retirement</h2>
                            <p>Select the required action</p>
                        </div>

                    </div>

                    <RetirementActionCard
                        action="retired-hurt"
                        onClick={() =>
                            startRetirement("retired-hurt")
                        }
                    />

                    <RetirementActionCard
                        action="retired-out"
                        onClick={() =>
                            startRetirement("retired-out")
                        }
                    />

                    <button
                        className="pr-cancel"
                        onClick={cancelRetirement}
                    >
                        Cancel
                    </button>

                </section>
            );
        }

        if (screen === "retirement-history") {

            const retirementEvents = events.filter(
                event => [
                    "retirement",
                    "return-retired-batter",
                    "timed-out"
                ].includes(event.type)
            );

            const allPlayers = [
                ...match.playingXI.teamA.players,
                ...match.playingXI.teamB.players
            ];

            return (
                <section className="v3-step">

                    <Heading title="Retirement history" />

                    <div className="v3-scorecard-list">

                        {!retirementEvents.length && (
                            <p>No retirement events recorded.</p>
                        )}

                        {retirementEvents.map(event => (

                            <div
                                className="v3-history-card"
                                key={event.id}
                            >

                                <strong>
                                    {allPlayers.find(
                                        p => p.id === event.playerId
                                    )?.name ?? event.playerId}
                                </strong>

                                <p>
                                    {(
                                        event.retirementType ??
                                        event.type
                                    ).replaceAll("-", " ")}
                                </p>

                                <p>{event.reason}</p>

                                {event.umpireApproved && (
                                    <small>Umpire approved</small>
                                )}

                            </div>

                        ))}

                    </div>

                    <button
                        className="v3-primary"
                        onClick={() => go("score")}
                    >
                        Return to scoring
                    </button>

                </section>
            );
        }

        // OPENING PLAYERS

        if (state.status === "awaiting-openers") {

            if (!openingStriker) {

                return (
                    <Players
                        title="Opening striker"
                    setupAction={canEditSetup && !superOverSession ? () => go("edit-match-setup") : undefined}
                        subtitle="Select the batsman facing the first ball"
                        players={batters}
                        onSelect={setOpeningStriker}
                    />
                );
            }

            if (!openingNonStriker) {

                return (
                    <Players
                        title="Opening non-striker"
                    setupAction={canEditSetup && !superOverSession ? () => go("edit-match-setup") : undefined}
                        players={batters.filter(
                            p =>
                                playerId(p) !== openingStriker
                        )}
                        onSelect={setOpeningNonStriker}
                    />
                );
            }

            return (
                <Players
                    title="Opening bowler"
                    setupAction={canEditSetup && !superOverSession ? () => go("edit-match-setup") : undefined}
                    players={bowlers}
                    onSelect={id => {

                        const next = record({
                            type: "select-openers",
                            strikerId: openingStriker,
                            nonStrikerId: openingNonStriker,
                            bowlerId: id
                        });

                        if (next) {

                            setOpeningStriker("");
                            setOpeningNonStriker("");

                            requestStrikeConfirmation(next);
                        }
                    }}
                />
            );
        }

        // INCOMING BATSMAN

        if (state.status === "awaiting-batter") {

            const returning =
                innings.pendingBatterReason === "wicket"
                    ? Object.values(innings.batting).filter(
                        p => p.status === "retired-hurt"
                    )
                    : [];

            const incoming = batters.filter(
                p => p.status === "yet-to-bat"
            );

            return (
                <section className="v3-step">

                    <Heading
                        title="Next batsman"
                        subtitle="Choose the incoming player"
                    />

                    <div className="v3-player-list">

                        {incoming.map(player => (

                            <button
                                className="v3-player"
                                key={playerId(player)}
                                onClick={() =>
                                    selectIncomingBatter(
                                        playerId(player)
                                    )
                                }
                            >

                                <div className="v3-avatar">
                                    {player.name?.[0] ?? "?"}
                                </div>

                                <div className="v3-player-info">
                                    <strong>{player.name}</strong>
                                    <small>Yet to bat</small>
                                </div>

                                <ChevronRight size={20} />

                            </button>

                        ))}

                        {returning.length > 0 && (

                            <div className="v3-return-label">
                                AVAILABLE TO RETURN
                            </div>

                        )}

                        {returning.map(player => (

                            <button
                                className="v3-player v3-return-player"
                                key={playerId(player)}
                                onClick={() => {

                                    setRetirementAction(
                                        "return-retired-batter"
                                    );

                                    setRetirementPlayer(
                                        playerId(player)
                                    );

                                    setRetirementReason("");
                                    setUmpireApproved(false);

                                    go("retirement-confirm");
                                }}
                            >

                                <div className="v3-avatar">
                                    {player.name?.[0] ?? "?"}
                                </div>

                                <div className="v3-player-info">

                                    <strong>{player.name}</strong>

                                    <small>
                                        {battingDetails(player)}
                                        {" · Retired hurt"}
                                    </small>

                                </div>

                                <ChevronRight size={20} />

                            </button>

                        ))}

                    </div>

                    <button
                        className="v3-secondary"
                        disabled={!incoming.length}
                        onClick={() =>
                            startRetirement("timed-out")
                        }
                    >
                        Declare incoming batsman timed out
                    </button>

                </section>
            );
        }

        // NEXT BOWLER

        if (state.status === "awaiting-bowler") {
            const bowlerSelectionKey = `${activeMatch.id}:${innings.number}:${innings.legalBalls}:${events.length}`;
            return (
                <>
                <Players
                    title="Next bowler"
                    subtitle="Over completed"
                    players={Object.values(innings.bowling)}
                    isDisabled={p=>!bowlers.some(b=>playerId(b)===playerId(p))}
                    details={p => {

                        const balls = p.balls ?? 0;

                        const remaining = Math.max(
                            0,
                            activeMatch.rulesSnapshot.matchRules
                                .maxOversPerBowler *
                            innings.ballsPerOver - balls
                        );

                        return (
                            `${formatOvers(remaining, innings.ballsPerOver)} overs left` +
                            ` · ${p.wickets ?? 0} W` +
                            ` · Econ ${balls ? ((p.runs??0)*innings.ballsPerOver/balls).toFixed(2) : "—"}` +
                            (remaining===0 ? " · Quota completed" : !bowlers.some(b=>playerId(b)===playerId(p)) ? " · Unavailable" : "")
                        );
                    }}
                    selected={pendingBowler?.key === bowlerSelectionKey ? pendingBowler.id : null}
                    onSelect={id => setPendingBowler({key: bowlerSelectionKey, id})}
                    onSkip={() => go("retirement-menu")}
                    skipLabel="Retirement options"
                />

                </>
            );
        }

        // INNINGS BREAK

        if (state.status === "innings-break") {

            return (
                <section className="v3-step">

                    <ClassicInningsBreak innings={innings} match={match} onScorecard={()=>go("scorecard")} onStart={()=>record({type:"start-second-innings"})}/>

                </section>
            );
        }

        // MATCH RESULT

        if (
            state.status === "completed" ||
            state.status === "tied"
        ) {

            return (
                <section className="v3-step v3-result">

                    <Trophy size={48} />

                    <Heading
                        title={
                            state.status === "tied"
                                ? isSuperOver
                                    ? "Super Over tied"
                                    : "Match tied"
                                : `${
                                    state.result?.winnerTeamName ??
                                    "Winning team"
                                } won`
                        }
                        subtitle={
                            `${state.result?.margin ?? ""} ${
                                state.result?.marginType ?? ""
                            }${dlsResultSuffix(state.result)}`
                        }
                    />

                    {canStartSuperOver && (
                        <button
                            type="button"
                            className="v3-primary"
                            onClick={openSuperOverSetup}
                        >
                            <Trophy size={20} />
                            Start Super Over
                        </button>
                    )}

                    {regularLocked && finalMatchResult && (
                        <div className="so-rules">
                            <h3>Final match result</h3>
                            <strong>
                                {finalMatchResult.type === "tie"
                                    ? "Match tied"
                                    : finalMatchResult.winnerTeamName +
                                      " won the Super Over"}
                            </strong>
                        </div>
                    )}

                    {canEditSuperOverNominations() && <button type="button" className="so-secondary" onClick={() => go("super-over-setup")}>Edit Super Over nominations</button>}
                    {regularLocked && (
                        <button
                            type="button"
                            className="v3-primary"
                            onClick={enterSuperOver}
                        >
                            <Trophy size={20} />
                            View Super Over
                        </button>
                    )}

                    {isSuperOver && (
                        <>
                            {superOverRounds.map(round => (
                                <div
                                    className="so-rules"
                                    key={round.round}
                                >
                                    <h3>
                                        Previous Super Over {round.round}
                                    </h3>

                                    {round.state.innings.map(item => (
                                        <div key={item.number}>
                                            {item.battingTeamName}
                                            {" "}
                                            {item.runs}/{item.wickets}
                                        </div>
                                    ))}

                                    <small>
                                        {round.decision.reason}
                                    </small>
                                </div>
                            ))}

                            <div className="so-rules">
                                {state.innings.map(item => (
                                    <div
                                        className="so-selection-row"
                                        key={item.number}
                                    >
                                        <span>
                                            {item.battingTeamName}
                                        </span>

                                        <strong>
                                            {item.runs}/{item.wickets}
                                        </strong>
                                    </div>
                                ))}

                                {state.status === "tied" && (
                                    <div className="so-rules">

                                        {tieDecision ? (
                                            <>
                                                <strong>
                                                    {tieDecision.action === "declare-tie"
                                                        ? "Final result: Tie"
                                                        : "Decision deferred"}
                                                </strong>

                                                <p>{tieDecision.reason}</p>

                                                {tieDecision.action === "defer" && (
                                                    <button
                                                        className="v3-secondary"
                                                        onClick={() => {
                                                            setTieDecision(null);
                                                            setTieApproved(false);
                                                        }}
                                                    >
                                                        Resume tie decision
                                                    </button>
                                                )}
                                            </>
                                        ) : (
                                            <>
                                                <h3>Resolve tied Super Over</h3>

                                                <Choices
                                                    columns={1}
                                                    selected={tieAction}
                                                    onSelect={setTieAction}
                                                    options={[
                                                        {
                                                            value: "repeat",
                                                            label: "Repeat Super Over"
                                                        },
                                                        {
                                                            value: "declare-tie",
                                                            label: "Declare match tied"
                                                        },
                                                        {
                                                            value: "defer",
                                                            label: "Defer decision"
                                                        }
                                                    ]}
                                                />

                                                <textarea
                                                    value={tieReason}
                                                    maxLength={500}
                                                    placeholder="Reason for decision"
                                                    onChange={e =>
                                                        setTieReason(e.target.value)
                                                    }
                                                    style={{
                                                        width: "100%",
                                                        minHeight: 80,
                                                        padding: 12,
                                                        background: "#142338",
                                                        color: "#ffffff",
                                                        borderRadius: 8
                                                    }}
                                                />

                                                <label>
                                                    <input
                                                        type="checkbox"
                                                        checked={tieApproved}
                                                        onChange={e =>
                                                            setTieApproved(
                                                                e.target.checked
                                                            )
                                                        }
                                                    />
                                                    {" "}Confirm authorized decision
                                                </label>

                                                <button
                                                    className="v3-primary"
                                                    disabled={
                                                        !tieApproved ||
                                                        tieReason.trim().length < 3
                                                    }
                                                    type="button"
                                                    onClick={event => {
                                                        event.preventDefault();
                                                        submitSuperOverTie();
                                                    }}
                                                >
                                                    Confirm decision
                                                </button>
                                            </>
                                        )}

                                    </div>
                                )}
                            </div>

                            <button
                                className="v3-secondary"
                                onClick={() => go("commentary")}
                            >
                                Super Over Achievements
                            </button>

                            <button
                                className="v3-secondary"
                                onClick={viewRegularResult}
                            >
                                View regular match result
                            </button>
                        </>
                    )}

                    {renderFinalization()}

                    {!officiallyEnded && (
                        <button
                            type="button"
                            className="v3-secondary"
                            disabled={activeLocked}
                            onClick={undo}
                        >
                            Undo last action
                        </button>
                    )}

                </section>
            );
        }

        // MAIN SCREEN

        if (screen === "score") {
            return renderScore();
        }

        // STRIKE ACTION MENU

        if (screen === "strike-menu") {

            return (
                <section className="v3-step">

                    <Heading
                        title="Strike and umpire decisions"
                        subtitle="Choose the required action"
                    />

                    <Choices
                        columns={1}
                        options={[
                            {
                                value: "strike",
                                label: "Change striker only"
                            },
                            {
                                value: "correction",
                                label: "Umpire Decisions",
                                disabled: !canScore
                            }
                        ]}
                        onSelect={value => {

                            if (value === "correction") {

                                openUmpireDecision();

                            } else {

                                changeStrikerOnly();
                            }
                        }}
                    />

                    <p>
                        Open Umpire Decisions to view
                        available match rulings.
                    </p>

                    <button
                        className="v3-secondary"
                        onClick={() => go("score")}
                    >
                        Cancel
                    </button>

                </section>
            );
        }

        // GROUND

        if (screen === "ground") {

            return (
                <CricketGround
                    delivery={draft}
                    onSelect={shot =>
                        record({ ...draft, shot })
                    }
                    onSkip={() =>
                        record({
                            ...draft,
                            shot: null
                        })
                    }
                    onBack={() => go(groundBack)}
                />
            );
        }

        // EXTRAS

        if (screen === "extras") {

            const type = draft.deliveryType;

            const penalty =
                type === "wide"
                    ? activeMatch.rulesSnapshot.extrasRules.wideRuns
                    : type === "no-ball"
                        ? activeMatch.rulesSnapshot.extrasRules.noBallRuns
                        : 0;

            const allowSix =
                type === "normal" ||
                (
                    type === "no-ball" &&
                    draft.noBallRunsType === "bat"
                );

            const prefix =
                type === "wide" ? "Wide" :
                type === "no-ball" ? "No-ball" :
                type === "bye" ? "Bye" :
                type === "leg-bye" ? "Leg bye" : "";

            const batCredit =
                type === "normal" ||
                (
                    type === "no-ball" &&
                    draft.noBallRunsType === "bat"
                );

            const batterRuns = batCredit
                ? draft.runs : 0;

            const extras =
                penalty + (batCredit ? 0 : draft.runs);

            return (
                <section className="v3-step">

                    <Heading
                        title={prefix || "Other runs"}
                        subtitle={
                            penalty
                                ? `Automatic penalty +${penalty}`
                                : "Choose how runs were scored"
                        }
                    />

                    {type === "no-ball" && (
                        <Choices
                            columns={3}
                            selected={draft.noBallRunsType}
                            options={[
                                { value: "bat", label: "Off bat" },
                                { value: "bye", label: "Byes" },
                                { value: "leg-bye", label: "Leg byes" }
                            ]}
                            onSelect={value =>
                                setDraft(old => ({
                                    ...old,
                                    noBallRunsType: value,
                                    boundary: null,
                                    completedRuns: old.runs
                                }))
                            }
                        />
                    )}

                    <strong>Physically completed runs</strong>

                    <Choices
                        columns={2}
                        selected={
                            draft.boundary === null
                                ? draft.runs
                                : null
                        }
                        options={
                            [0, 1, 2, 3, 4, 5, 6, 7].map(
                                value => ({
                                    value,
                                    label: value === 0
                                        ? prefix
                                            ? prefix + " only"
                                            : "No run"
                                        : (prefix ? prefix + " + " : "") +
                                            value +
                                            (value === 1 ? " run" : " runs")
                                })
                            )
                        }
                        onSelect={runs =>
                            setDraft(old => ({
                                ...old,
                                runs,
                                completedRuns: runs,
                                boundary: null
                            }))
                        }
                    />

                    <strong>Boundary allowance</strong>

                    <Choices
                        columns={allowSix ? 2 : 1}
                        selected={draft.boundary}
                        options={[
                            {
                                value: 4,
                                label: (prefix ? prefix + " + " : "") +
                                    "Boundary 4"
                            },
                            ...(allowSix ? [{
                                value: 6,
                                label: (prefix ? prefix + " + " : "") +
                                    "Boundary 6"
                            }] : [])
                        ]}
                        onSelect={boundary =>
                            setDraft(old => ({
                                ...old,
                                runs: boundary,
                                completedRuns: 0,
                                boundary
                            }))
                        }
                    />

                    <div className="v3-total">
                        Total runs
                        <strong>{draft.runs + penalty}</strong>
                    </div>

                    <small>
                        Batter: {batterRuns}
                        {" · Extras: "}{extras}
                        {" · Completed: "}{draft.completedRuns}
                        {draft.boundary ? ` · Boundary ${draft.boundary}` : ""}
                    </small>

                    <button
                        className="v3-primary"
                        onClick={() => openGround(draft)}
                    >
                        Continue
                    </button>

                </section>
            );
        }

        // CLICKABLE WICKET ICONS

        if (screen === "wicket") {

            return (
                <section className="v3-step">

                    <Heading
                        title="How was the batter out?"
                        subtitle={`${striker?.name ?? ""} on strike`}
                    />

                    <div className="v3-wicket-grid">

                        {mainWickets.map(type => (

                            <button
                                type="button"
                                key={type}
                                disabled={!wicketAllowed(type)}
                                onClick={() => chooseWicket(type)}
                            >

                                <WicketIcon
                                    type={type}
                                    size={40}
                                />

                                <span>
                                    {WICKET_TYPES.find(
                                        item =>
                                            item.value === type
                                    )?.label ?? type}
                                </span>

                            </button>

                        ))}

                        <button
                            type="button"
                            onClick={() => go("other-wicket")}
                        >
                            <WicketIcon type="other" />
                            <span>Other</span>
                        </button>

                    </div>

                </section>
            );
        }

        // OTHER WICKETS

        if (screen === "other-wicket") {

            return (
                <section className="v3-step">

                    <Heading title="Other dismissals" />

                    <Choices
                        columns={1}
                        options={WICKET_TYPES.filter(
                            item =>
                                !mainWickets.includes(item.value)
                        ).map(item => ({
                            ...item,
                            disabled: !wicketAllowed(item.value)
                        }))}
                        onSelect={chooseWicket}
                    />

                    <button
                        className="v3-secondary"
                        onClick={() =>
                            startRetirement("retired-hurt")
                        }
                    >
                        Retired Hurt
                    </button>

                    <button
                        className="v3-secondary"
                        onClick={() =>
                            startRetirement("retired-out")
                        }
                    >
                        Retired Out
                    </button>

                </section>
            );
        }

        // DISMISSED BATSMAN

        if (screen === "dismissed-batter") {

            return (
                <Players
                    title="Who is out?"
                    players={currentBatters}
                    details={p =>
                        `${
                            playerId(p) === innings.strikerId
                                ? "Striker"
                                : "Non-striker"
                        } · ${battingDetails(p)}`
                    }
                    onSelect={id => {

                        setWicket(old => ({
                            ...old,
                            playerId: id
                        }));

                        go("wicket-delivery");
                    }}
                />
            );
        }

        // WICKET DELIVERY TYPE

        if (screen === "wicket-delivery") {

            const options = [...deliveryTypes];

            if (
                wicket.type === "run-out" &&
                wicket.playerId === innings.nonStrikerId
            ) {

                options.push({
                    value: "before-delivery",
                    label: "Before delivery"
                });
            }

            return (
                <section className="v3-step">

                    <Heading title="Delivery type" />

                    <Choices
                        options={options.map(item => ({
                            ...item,
                            disabled: !dismissalAllowed(
                                wicket.type,
                                item.value
                            )
                        }))}
                        onSelect={chooseWicketDelivery}
                    />

                </section>
            );
        }

        // RUNS BEFORE WICKET

        if (screen === "wicket-runs") {

            return (
                <section className="v3-step">

                    <Heading
                        title="Completed runs"
                        subtitle="Runs completed before dismissal"
                    />

                    <Choices
                        columns={4}
                        options={
                            [0, 1, 2, 3, 4, 5, 6, 7].map(
                                value => ({
                                    value,
                                    label: value
                                })
                            )
                        }
                        onSelect={runs => {

                            setDraft(old => ({
                                ...old,
                                runs,
                                completedRuns: runs
                            }));

                            go(
                                draft.deliveryType === "no-ball"
                                    ? "wicket-credit"
                                    : wicket.type === "run-out"
                                        ? "fielder"
                                        : "surviving-end"
                            );
                        }}
                    />

                </section>
            );
        }

        // NO-BALL CREDIT DURING WICKET

        if (screen === "wicket-credit") {

            return (
                <section className="v3-step">

                    <Heading title="Credit additional runs" />

                    <Choices
                        columns={1}
                        options={[
                            {
                                value: "bat",
                                label: "Bat"
                            },
                            {
                                value: "bye",
                                label: "Byes"
                            },
                            {
                                value: "leg-bye",
                                label: "Leg byes"
                            }
                        ]}
                        onSelect={value => {

                            setDraft(old => ({
                                ...old,
                                noBallRunsType: value
                            }));

                            go(
                                wicket.type === "run-out"
                                    ? "fielder"
                                    : "surviving-end"
                            );
                        }}
                    />

                </section>
            );
        }

        // FIRST FIELDER

        if (screen === "fielder") {

            return (
                <Players
                    title={
                        wicket.type === "caught"
                            ? "Who took the catch?"
                            : "Select first fielder"
                    }
                    players={fielders}
                    onSelect={id => {

                        const selected = {
                            ...wicket,
                            firstFielderId: id
                        };

                        setWicket(selected);

                        if (wicket.type === "caught") {

                            finishWicket(selected);

                        } else {

                            go("second-fielder");
                        }
                    }}
                />
            );
        }

        // OPTIONAL SECOND FIELDER

        if (screen === "second-fielder") {

            return (
                <Players
                    title="Second fielder"
                    subtitle="Optional — select only if assisted"
                    players={fielders.filter(
                        p =>
                            playerId(p) !== wicket.firstFielderId
                    )}
                    onSelect={id => {

                        setWicket(old => ({
                            ...old,
                            secondFielderId: id,
                            directHit: false
                        }));

                        go("surviving-end");
                    }}
                    onSkip={() => {

                        setWicket(old => ({
                            ...old,
                            secondFielderId: null,
                            directHit: false
                        }));

                        go("surviving-end");
                    }}
                    skipLabel="No second fielder"
                />
            );
        }

        // SURVIVING BATSMAN END

        if (screen === "surviving-end") {

            const survivor =
                wicket.playerId === innings.strikerId
                    ? nonStriker
                    : striker;

            return (
                <section className="v3-step">

                    <Heading
                        title={`Where is ${survivor?.name}?`}
                        subtitle="Select end before over-end rotation"
                    />

                    <div className="v3-pitch-choice">

                        <button
                            disabled={
                                draft.deliveryType ===
                                "before-delivery"
                            }
                            onClick={() => finishWicket({
                                ...wicket,
                                survivingBatterEnd: "non-striker"
                            })}
                        >
                            Non-striker's end
                        </button>

                        <div className="v3-mini-pitch">

                            <span>|||</span>

                            <strong>
                                {survivor?.name}
                            </strong>

                            <span>|||</span>

                        </div>

                        <button
                            onClick={() => finishWicket({
                                ...wicket,
                                survivingBatterEnd: "striker"
                            })}
                        >
                            Striker's end
                        </button>

                    </div>

                </section>
            );
        }

        // CONFIRM STRIKE

        if (screen === "confirm-strike") {

            return (
                <section className="v3-step">

                    <Heading
                        title="Confirm striker"
                        subtitle="Who will face the next ball?"
                    />

                    <div className="v3-strike-options">

                        {currentBatters.map(player => (

                            <button
                                key={playerId(player)}
                                className={
                                    `v3-player ${
                                        desiredStriker ===
                                        playerId(player)
                                            ? "v3-selected"
                                            : ""
                                    }`
                                }
                                onClick={() =>
                                    setDesiredStriker(
                                        playerId(player)
                                    )
                                }
                            >

                                <div className="v3-avatar">
                                    {player.name?.[0] ?? "?"}
                                </div>

                                <div className="v3-player-info">

                                    <strong>
                                        {player.name}
                                    </strong>

                                    <small>
                                        {battingDetails(player)}
                                    </small>

                                </div>

                                {desiredStriker ===
                                    playerId(player) && (
                                    <Check size={22} />
                                )}

                            </button>

                        ))}

                    </div>

                    {canCorrect && (

                        <button
                            className="v3-secondary"
                            onClick={openUmpireDecision}
                        >
                            Short run / Disallowed run
                        </button>

                    )}

                    <button
                        className="v3-primary"
                        disabled={!desiredStriker}
                        onClick={() => {

                            if (
                                desiredStriker ===
                                innings.strikerId
                            ) {

                                go("score");

                            } else {

                                go("strike-reason");
                            }
                        }}
                    >
                        Confirm striker
                    </button>

                </section>
            );
        }

        // MANUAL STRIKE REASON

        if (screen === "strike-reason") {

            return (
                <section className="v3-step">

                    <Heading
                        title="Reason for strike change"
                        subtitle="This action changes batting ends only"
                    />

                    <Choices
                        selected={reason}
                        options={[
                            {
                                value: "Umpire Decision",
                                label: "Umpire Decision"
                            },
                            {
                                value: "Other",
                                label: "Other"
                            }
                        ]}
                        onSelect={setReason}
                    />

                    {reason === "Other" && (

                        <input
                            className="v3-input"
                            placeholder="Enter reason"
                            value={notes}
                            maxLength={500}
                            onChange={e =>
                                setNotes(e.target.value)
                            }
                        />

                    )}

                    {canCorrect && (

                        <button
                            className="v3-secondary"
                            onClick={openUmpireDecision}
                        >
                            Correct short / disallowed runs
                        </button>

                    )}

                    <button
                        className="v3-primary"
                        disabled={
                            !reason ||
                            (
                                reason === "Other" &&
                                notes.trim().length < 3
                            )
                        }
                        onClick={confirmManualStrike}
                    >
                        Confirm change
                    </button>

                </section>
            );
        }

        // DELIVERY HISTORY

        if (screen === "history") {

            const ball =
                innings.deliveries[historyIndex];

            const event = ball
                ? events.find(item =>
                    item.type === "delivery" &&
                    item.id === ball.id
                )
                : null;

            const corrections =
                event?.correctionHistory ?? [];

            return (
                <section className="v3-step">

                    <Heading
                        title="Delivery history"
                        subtitle={
                            `${historyIndex + 1} of ${
                                innings.deliveries.length
                            }`
                        }
                    />

                    {ball && (

                        <div className="v3-history-card">

                            <strong>
                                {ballLabel(ball)}
                            </strong>

                            <p>
                                {ball.bowlerName}
                                {" to "}
                                {ball.strikerName}
                            </p>

                            <p>
                                {ball.shot?.region ??
                                    "Location not recorded"}
                            </p>

                            {corrections.map(
                                (correction, index) => (

                                    <p key={
                                        correction.id ?? index
                                    }>
                                        {correction.reason}
                                        {": "}
                                        {correction.previousRuns}
                                        {" → "}
                                        {correction.correctedRuns}
                                        {" running runs"}
                                    </p>

                                )
                            )}

                        </div>

                    )}

                    <div className="v3-choices">

                        <button
                            disabled={historyIndex <= 0}
                            onClick={() =>
                                setHistoryIndex(i => i - 1)
                            }
                        >
                            Previous
                        </button>

                        <button
                            disabled={
                                historyIndex >=
                                innings.deliveries.length - 1
                            }
                            onClick={() =>
                                setHistoryIndex(i => i + 1)
                            }
                        >
                            Next
                        </button>

                    </div>

                    {canCorrect &&
                        historyIndex ===
                        innings.deliveries.length - 1 && (

                        <button
                            className="v3-secondary"
                            onClick={openUmpireDecision}
                        >
                            Correct running runs
                        </button>

                    )}

                    <button
                        className="v3-primary"
                        onClick={() => go("score")}
                    >
                        Return to scoring
                    </button>

                </section>
            );
        }

        // BATTING SCORECARD

        if (screen === "scorecard") {

            return (
                <section className="v3-step">

                    <Heading title="Professional scorecard" />
                    <ProfessionalScorecard innings={innings} entries={scorecardInnings(regularSession, superOverRounds, superOverSession)} result={finalization?.confirmed ? finalization.result : provisionalResult} />

                    <button
                        className="v3-primary"
                        onClick={() => go("score")}
                    >
                        Return to scoring
                    </button>

                </section>
            );
        }

        // MORE ACTIONS

        if (screen === "more") {

            return (
                <section className="v3-step">

                    <Heading title="Match actions" />

                    <button
                        className="v3-primary"
                        onClick={openExceptionalMenu}
                    >
                        Exceptional match situations
                    </button>

                    <Choices
                        columns={2}
                        options={[
                            {
                                value: "retirement-menu",
                                label: "Retirement"
                            },
                            {
                                value: "retirement-history",
                                label: "Retirement history"
                            }
                        ]}
                        onSelect={go}
                    />

                    <Choices
                        columns={1}
                        options={[
                            {
                                value: "undo",
                                label: "Undo last action"
                            },
                            {
                                value: "umpire-decision",
                                label: "Umpire Decisions",
                                disabled: !canScore
                            },
                            {
                                value: "edit-match-setup", label: "Edit Match Setup", disabled: !canEditSetup
                            },
                            {
                                value: "correct-player-selection",
                                label: "Correct Player Selection",
                                disabled: activeLocked
                            },
                            {
                                value: "historical-editor",
                                label: "Edit Historical Delivery",
                                disabled: !hasHistoricalDeliveries || activeLocked
                            },
                            {
                                value: "strike-menu",
                                label: "Change batting ends"
                            },
                            {
                                value: "dead-ball",
                                label: "Record dead ball"
                            },
                            {
                                value: "scorecard",
                                label: "Professional scorecard"
                            },
                            {
                                value: "history",
                                label: "Delivery history",
                                disabled: !innings.deliveries.length
                            }
                        ]}
                        onSelect={value => {

                            if (value === "undo") {

                                undo();

                            } else if (
                                value === "umpire-decision"
                            ) {

                                openUmpireDecision();

                            } else if (value === "historical-editor") {
                                openHistoricalCorrection();
                            } else if (
                                value === "dead-ball"
                            ) {

                                openGround({
                                    ...blankDelivery,
                                    deliveryType: "dead-ball"
                                });

                            } else {

                                if (value === "history") {

                                    setHistoryIndex(
                                        innings.deliveries.length - 1
                                    );
                                }

                                go(value);
                            }
                        }}
                    />

                </section>
            );
        }

        return renderScore();
    }

    // ======================================
    // BACK NAVIGATION
    // ======================================

    function handleBack() {
        if (screen === "edit-match-setup") { go("score"); return; }

        if (superOverActive) {
            if (
                screen === "super-over-setup" &&
                !window.confirm("Discard Super Over nominations?")
            ) {
                return;
            }

            go("score");
            return;
        }


        if (screen === "overthrow-decision") {
            go("umpire-menu");
            return;
        }

        if (screen === "dead-ball-decision") {
            go("umpire-menu");
            return;
        }

        if (screen === "umpire-decision") {
            go("umpire-menu");
            return;
        }

        if (screen === "umpire-menu") {
            go("score");
            return;
        }

        if (correctionActive) {

            if (screen === "correction-preview") {
                go("correction-conflict");
                return;
            }

            if (screen === "correction-conflict") {
                if (
                    window.confirm(
                        "Discard resolution progress and return to editor?"
                    )
                ) {
                    setCorrectionResolution(null);
                    go("historical-editor");
                }

                return;
            }

            cancelHistoricalCorrection();
            return;
        }


        if (screen === "commentary") {
            go("score");
            return;
        }

        if (
            screen === "retirement-confirm" ||
            screen === "retirement-player" ||
            screen === "retirement-menu" ||
            screen === "retirement-history"
        ) {

            cancelRetirement();

            return;
        }

        if (liveMatch && screen === "score" && (cloudSaving || (dirty && (!journal || localSignature.current !== payloadSignature)))) {
            setError("Wait until the current score is saved before leaving.");
            return;
        }

        if (state.status === "awaiting-openers") {

            if (openingNonStriker) {

                setOpeningNonStriker("");

            } else if (openingStriker) {

                setOpeningStriker("");

            } else if (
                window.confirm(
                    liveMatch
                        ? dirty || cloudSaving
                            ? "Local draft saved. Leave scoring?"
                            : "Exit live scoring?"
                        : "Exit demo?"
                )
            ) {

                navigate("/matches");
            }

            return;
        }

        if (!canScore && screen === "score") {
            // Back must never undo a recorded delivery.
            if (!dirty && !cloudSaving && window.confirm("Leave scoring? Saved scores are preserved.")) navigate("/matches");
            return;
        }

        if (screen === "score") {

            if (
                window.confirm(
                    liveMatch
                        ? dirty || cloudSaving
                            ? "Local draft saved. Leave scoring?"
                            : "Exit scoring? Saved scores are preserved."
                        : "Exit demo? Progress will be lost."
                )
            ) {
                navigate("/matches");
            }

            return;
        }

        if (screen === "ground") {

            go(groundBack);

            return;
        }

        const previous = {

            "other-wicket": "wicket",

            "dismissed-batter": "wicket",

            "wicket-delivery": "wicket",

            "wicket-runs": "wicket-delivery",

            "wicket-credit": "wicket-runs",

            "fielder":
                wicket?.type === "caught"
                    ? "wicket"
                    : "wicket-delivery",

            "second-fielder": "fielder",

            "surviving-end":
                wicket?.type === "run-out"
                    ? "second-fielder"
                    : "wicket-runs",

            "strike-reason": "confirm-strike",

            "confirm-strike": "score",

            "strike-menu": "score",

            "umpire-decision": "score",

            "extras": "score",

            "history": "score",

            "scorecard": "score",

            "more": "score"
        };

        go(previous[screen] ?? "score");
    }

    // ======================================
    // FULL SCREEN LAYOUT
    // ======================================

    const backActionRef = useRef(null);
    backActionRef.current = handleBack;
    useEffect(() => {
        const token = window.location.href;
        const state = window.history.state || {};
        if (state.splScoringGuard !== token) {
            window.history.pushState({...state, splScoringGuard: token}, "", token);
        }
        const onBack = event => {
            if (window.location.href !== token || event.state?.splScoringGuard === token) return;
            event.stopImmediatePropagation();
            window.history.pushState({...event.state, splScoringGuard: token}, "", token);
            backActionRef.current?.();
        };
        window.addEventListener("popstate", onBack, true);
        return () => window.removeEventListener("popstate", onBack, true);
    }, []);

    if (officiallyEnded && liveMatch && liveMatch.status === 'completed') return <><SpectatorScorecard match={{...liveMatch,result:liveMatch.result??finalization.result}} payload={persistentPayload} live={cloudEnabled} ready={true}/><section className="cm-admin spectator-panel"><h2>Match management</h2>{renderFinalization()}{cloudError&&<p role="alert">{cloudError}</p>}</section></>;
    return (
        <main
            className={
                "v3-app pitch-advanced" +
                (pitchFocus ? " pitch-focused" : "")
            }
        >

            {pitchCelebration && (
                <div
                    key={pitchCelebration.id}
                    className={
                        "pitch-celebration " +
                        pitchCelebration.label.toLowerCase()
                    }
                    role="status"
                    aria-live="polite"
                >
                    <div className="pitch-celebration-inner">

                        <small>SPL PREMIER LEAGUE</small>

                        <strong>
                            {pitchCelebration.label}
                        </strong>

                        <span>
                            {pitchCelebration.label === "SIX"
                                ? "Maximum!"
                                : pitchCelebration.label === "FOUR"
                                    ? "Boundary!"
                                    : "Breakthrough!"}
                        </span>

                    </div>
                </div>
            )}

            <style>{`
                .v3-return-label {
                    color: #2dd4bf;
                    font-size: 11px;
                    font-weight: 700;
                    letter-spacing: 0.08em;
                    padding: 12px 4px 6px;
                }

                .v3-return-player {
                    border-color: #14b8a6 !important;
                }

                .v3-dismissal-text {
                    display: block;
                    font-size: 10px;
                    font-weight: 400;
                    opacity: 0.75;
                    margin-top: 3px;
                    white-space: normal;
                }

                [data-theme="light"] .v3-return-label {
                    color: #0f766e;
                }
            `}</style>

            <header className="v3-topbar">

                <button
                    className="v3-icon-button"
                    onClick={handleBack}
                    aria-label="Back"
                >
                    <ArrowLeft size={21} />
                </button>

                <div className="v3-brand">

                    <strong>
                        {isSuperOver
                            ? "SUPER OVER"
                            : "SPL PREMIER LEAGUE"}
                    </strong>

                    <small>
                        {isSuperOver
                            ? `Round ${superOverSession.round} · 6 balls · 2 wickets`
                            : match.playingXI.teamA.teamName + " vs " + match.playingXI.teamB.teamName}
                    </small>

                </div>

</header>

            {error && (

                <div
                    className="v3-error"
                    role="alert"
                >

                    <span>{error}</span>

                    <button
                        onClick={() => setError("")}
                    >
                        ×
                    </button>

                </div>

            )}

            <div
                className={
                    "v3-content" +
                    (screen === "score"
                        ? " pitch-score-content"
                        : " pitch-workflow-content")
                }
                data-pitch-screen={screen}
                ref={contentRef}
            >


                {screen === "score" &&
                    !canScore &&
                    canOpenUmpire &&
                    !correctionActive &&
                    !activeLocked && (
                    <div className="ci-toolbar">
                        <button
                            type="button"
                            className="ci-edit-button"
                            onClick={openUmpireDecision}
                        >
                            <ShieldCheck size={18} />
                            Umpire Decisions
                        </button>
                    </div>
                )}

                {!correctionActive &&
                    !superOverActive &&
                    !activeLocked &&
                    correctionNotice && (
                    <div
                        className="ci-notice"
                        role="status"
                    >
                        <span>{correctionNotice}</span>

                        <button
                            type="button"
                            aria-label="Dismiss notification"
                            onClick={() =>
                                setCorrectionNotice("")
                            }
                        >
                            ×
                        </button>
                    </div>
                )}

                {isSuperOver && (
                    <div className="so-mode-banner">

                        <strong>SUPER OVER</strong>

                        <span>
                            Regular match: {
                                regularSession.state.innings.map(
                                    item =>
                                        `${item.battingTeamName} ${item.runs}/${item.wickets}`
                                ).join(" · ")
                            }
                        </span>

                        <small>
                            Separate statistics · Excluded from NRR
                        </small>

                        {screen === "score" && (
                            <button
                                type="button"
                                onClick={viewRegularResult}
                            >
                                View regular result
                            </button>
                        )}

                    </div>
                )}

                {liveMatch &&
                    !cloudSaving &&
                    (
                        (cloudConflict && showVersionWarning) ||
                        showConnectionWarning ||
                        cloudError
                    ) && (

                    <div className="so-mode-banner spl-save-warning">

                        <strong role="alert">
                            {cloudConflict
                                ? "Score updated on another device"
                                : !cloudEnabled
                                    ? "Connection lost"
                                    : "Unable to save score"}
                        </strong>

                        <p>
                            {cleanupFailed
                                ? cloudError
                                : cloudConflict
                                    ? "Review the latest score before continuing."
                                    : !cloudEnabled
                                        ? cloudError || (journal
                                            ? "Offline mode: continue scoring after each local save. Synchronization resumes when connected."
                                            : "Scoring will resume when connected.")
                                        : cloudError}

                            {journal && dirty &&
                                localSignature.current === payloadSignature &&
                                " Your score is saved locally."}
                        </p>

                        {cloudError &&
                            !cleanupFailed &&
                            dirty &&
                            (canUpload || (journal &&
                                localSignature.current !== payloadSignature)) && (

                            <button onClick={saveLiveScore}>
                                Retry Save
                            </button>
                        )}

                        {(cloudConflict || cleanupFailed) &&
                            cloudEnabled && (

                            <button onClick={reloadCloudScore}>
                                {journal ? "Review saved score" : "Reload latest score"}
                            </button>
                        )}

                    </div>
                )}

                <div inert={
                    Boolean(liveMatch) &&
                    (
                        autoSaveBlocked ||
                        cloudConflict
                    )
                        ? true
                        : undefined
                }>
                    {renderContent()}
                </div>

            </div>

            {["scorecard","commentary","history"].includes(screen) && <div className="spl-return-dock"><button className="v3-primary" onClick={()=>go("score")}>Return to scoring</button></div>}
            {screen !== "commentary" && [
                "awaiting-batter",
                "awaiting-bowler"
            ].includes(state.status) && (

                <div className="v3-pending-undo spl-bowler-dock">
                    {screen === "score" && state.status === "awaiting-bowler" && pendingBowler?.key === `${activeMatch.id}:${innings.number}:${innings.legalBalls}:${events.length}` && bowlers.some(p=>playerId(p)===pendingBowler.id) && <button type="button" className="v3-primary spl-confirm-bowler" disabled={activeLocked || autoSaveBlocked || cloudConflict} onClick={()=>{const id=pendingBowler.id;setPendingBowler(null);selectNextBowler(id);}}>Confirm {bowlers.find(p=>playerId(p)===pendingBowler.id)?.name}</button>}

                    <button onClick={undo}>

                        <Undo2 size={17} />

                        Undo last action

                    </button>

                </div>

            )}

        </main>
    );
}