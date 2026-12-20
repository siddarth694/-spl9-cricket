// D36_UMPIRE_INTEGRATION

import {
    ShieldCheck,
    MinusCircle,
    Ban,
    CircleStop,
    Repeat,
    ArrowLeftRight,
    ChevronRight,
    ArrowLeft
} from "lucide-react";

import {
    getCurrentInnings,
    getInningsSummary
} from "../../utils/inningsEngine";

import {
    getCommentaryBadge
} from "../../utils/commentaryEngine";

import "../../styles/advancedUmpireMenu.css";

export default function AdvancedUmpireMenu({
    session,
    canCorrect,
    canDeadBall,
    onDeadBall,
    canOverthrow,
    onOverthrow,
    onCorrection,
    onStrike,
    onBack
}) {
    const innings = getCurrentInnings(session.state);
    const summary = getInningsSummary(innings);

    const canScore = session.state.status === "scoring";

    const striker =
        innings.batting[innings.strikerId];

    const nonStriker =
        innings.batting[innings.nonStrikerId];

    const recent = innings.currentOver.slice(-6);

    const actions = [
        {
            id: "short-run",
            title: "Short Run",
            description: "Deduct incomplete running runs",
            icon: MinusCircle,
            tone: "amber",
            enabled: Boolean(canCorrect),
            unavailable: "No eligible running runs",
            onClick: () => onCorrection("Short Run")
        },
        {
            id: "disallowed-runs",
            title: "Disallowed Runs",
            description: "Remove runs disallowed by umpire",
            icon: Ban,
            tone: "red",
            enabled: Boolean(canCorrect),
            unavailable: "No eligible running runs",
            onClick: () => onCorrection("Disallowed Run")
        },
        {
            id: "dead-ball",
            title: "Dead Ball",
            description: "Cancel delivery or retain valid runs",
            icon: CircleStop,
            tone: "blue",
            enabled: Boolean(canDeadBall),
            unavailable: "No eligible latest delivery",
            onClick: onDeadBall
        },
        {
            id: "overthrow",
            title: "Overthrow",
            description: "Running runs and boundary allowance",
            icon: Repeat,
            tone: "purple",
            enabled: Boolean(canOverthrow),
            unavailable: "No eligible latest delivery",
            onClick: onOverthrow
        },
        {
            id: "strike",
            title: "Correct Strike",
            description: "Confirm actual batting ends",
            icon: ArrowLeftRight,
            tone: "teal",
            enabled:
                canScore &&
                Boolean(striker && nonStriker),
            unavailable: "Two active batters required",
            onClick: onStrike
        }
    ];

    return (
        <section className="aum-screen">

            <header className="aum-heading">
                <div className="aum-heading-icon">
                    <ShieldCheck size={27} />
                </div>

                <div>
                    <h2>Umpire Decisions</h2>
                    <p>Match rulings and corrections</p>
                </div>
            </header>

            <section className="aum-score-card">

                <div className="aum-score-top">
                    <span>{innings.battingTeamName}</span>
                    <span>Innings {innings.number}</span>
                </div>

                <div className="aum-score-main">
                    <strong>
                        {innings.runs}/{innings.wickets}
                    </strong>

                    <div>
                        <strong>{summary.overs}</strong>
                        <small>OVERS</small>
                    </div>
                </div>

                {innings.target != null && (
                    <div className="aum-target">
                        Target {innings.target}
                        {" · Need "}
                        {summary.runsRequired}
                        {" from "}
                        {summary.ballsRemaining}
                        {" balls"}
                    </div>
                )}

                {innings.freeHit && (
                    <div className="aum-freehit">
                        FREE HIT ACTIVE
                    </div>
                )}

                <div className="aum-batters">

                    <div>
                        <small>STRIKER</small>
                        <strong>
                            {striker?.name ?? "—"} *
                        </strong>
                    </div>

                    <div>
                        <small>NON-STRIKER</small>
                        <strong>
                            {nonStriker?.name ?? "—"}
                        </strong>
                    </div>

                </div>

                <div className="aum-over">
                    <small>THIS OVER</small>

                    <div className="aum-balls">
                        {Array.from(
                            { length: 6 },
                            (_, index) => {
                                const ball = recent[index];

                                return (
                                    <span
                                        key={index}
                                        data-kind={
                                            ball?.wicketCount
                                                ? "wicket"
                                                : ball?.isFour ||
                                                  ball?.isSix
                                                    ? "boundary"
                                                    : "normal"
                                        }
                                    >
                                        {ball
                                            ? getCommentaryBadge(ball)
                                            : "–"}
                                    </span>
                                );
                            }
                        )}
                    </div>
                </div>

            </section>

            <div className="aum-section-label">
                SELECT DECISION
            </div>

            <div className="aum-actions">

                {actions.map(action => {
                    const Icon = action.icon;

                    return (
                        <button
                            key={action.id}
                            type="button"
                            className="aum-action"
                            data-tone={action.tone}
                            disabled={!action.enabled}
                            onClick={action.onClick}
                        >
                            <div className="aum-action-icon">
                                <Icon size={23} />
                            </div>

                            <div className="aum-action-info">
                                <strong>{action.title}</strong>

                                <small>
                                    {action.description}
                                </small>

                                {!action.enabled && (
                                    <span className="aum-unavailable">
                                        {action.unavailable}
                                    </span>
                                )}
                            </div>

                            <ChevronRight
                                size={19}
                                className="aum-chevron"
                            />
                        </button>
                    );
                })}

            </div>

            <div className="aum-notice">
                <ShieldCheck size={19} />

                <span>
                    Record only decisions confirmed
                    by the match umpire.
                </span>
            </div>

            <button
                type="button"
                className="aum-back"
                onClick={onBack}
            >
                <ArrowLeft size={18} />
                Return to scoring
            </button>

        </section>
    );
}
