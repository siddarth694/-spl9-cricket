
import { useState } from "react";

import {
    ShieldCheck,
    ArrowRight,
    ArrowLeft,
    Check,
    Trophy,
    AlertTriangle
} from "lucide-react";

import {
    getInningsSummary
} from "../../utils/inningsEngine";

import "../../styles/umpireDecisions.css";

const STAT_GROUPS = [
    {
        key: "batting",
        label: "Batting",
        fields: {
            runs: "Runs",
            balls: "Balls faced",
            fours: "Fours",
            sixes: "Sixes",
            dots: "Dot balls",
            status: "Batting status"
        }
    },
    {
        key: "bowling",
        label: "Bowling",
        fields: {
            runs: "Runs conceded",
            balls: "Legal balls",
            wickets: "Wickets",
            maidens: "Maidens",
            dots: "Dot balls",
            wides: "Wides",
            noBalls: "No-balls"
        }
    },
    {
        key: "fielding",
        label: "Fielding",
        fields: {
            catches: "Catches",
            stumpings: "Stumpings",
            runOuts: "Run-outs",
            directHitRunOuts: "Direct run-outs",
            assistedRunOuts: "Assisted run-outs"
        }
    }
];

function readable(value) {

    if (value === null || value === undefined) {
        return "—";
    }

    if (typeof value === "boolean") {
        return value ? "Active" : "Inactive";
    }

    return String(value).replaceAll("-", " ");
}

function difference(before, after) {

    if (before === after) {
        return "Unchanged";
    }

    if (
        typeof before === "number" &&
        typeof after === "number"
    ) {
        const change = after - before;

        return change > 0
            ? `+${change}`
            : String(change);
    }

    return `${readable(before)} → ${readable(after)}`;
}

function getPlayerChanges(before, after) {

    const changes = [];

    for (const group of STAT_GROUPS) {

        const previous = before[group.key] ?? {};

        const revised = after[group.key] ?? {};

        const ids = new Set([
            ...Object.keys(previous),
            ...Object.keys(revised)
        ]);

        for (const id of ids) {

            const oldPlayer = previous[id] ?? {};

            const newPlayer = revised[id] ?? {};

            const fields = [];

            for (const [key, label] of
                Object.entries(group.fields)) {

                const oldValue = oldPlayer[key];

                const newValue = newPlayer[key];

                if (oldValue !== newValue) {

                    fields.push({
                        key,
                        label,
                        before: oldValue,
                        after: newValue
                    });
                }
            }

            if (fields.length) {

                changes.push({
                    id: `${group.key}-${id}`,
                    name:
                        newPlayer.name ??
                        oldPlayer.name ??
                        id,
                    category: group.label,
                    fields
                });
            }
        }
    }

    return changes;
}

function getResultLabel(result) {

    if (!result) {
        return "No final result";
    }

    if (result.type === "win") {

        return `${result.winnerTeamName} wins by ` +
            `${result.margin} ${result.marginType}`;
    }

    if (result.type === "tie") {
        return "Match tied";
    }

    return readable(result.type);
}

function ImpactRow({ label, before, after }) {

    const changed = before !== after;

    return (
        <div className="udp-impact-row">

            <span>{label}</span>

            <div className="udp-impact-value">

                <strong>
                    {readable(before)}
                    {" → "}
                    {readable(after)}
                </strong>

                <small className={
                    changed
                        ? "udp-changed"
                        : "udp-unchanged"
                }>
                    {difference(before, after)}
                </small>

            </div>

        </div>
    );
}

function getDeliveryLabel(event) {

    if (!event) {
        return "Unavailable";
    }

    return readable(event.deliveryType ?? "normal");
}

export default function UmpireDecisionPreview({
    session,
    preview,
    original,
    decisionTitle,
    reason,
    notes = "",
    canApply,
    onApply,
    onCancel
}) {

    const [confirmed, setConfirmed] = useState(false);

    const currentState = session.state;

    const revisedState = preview.state;

    // Compare the same innings even if its status changes.

    const inningsIndex = currentState.currentInnings;

    const before = currentState.innings[inningsIndex];

    const after = revisedState.innings[inningsIndex];

    if (!before || !after) {

        return (
            <div className="ud-error">
                <AlertTriangle size={20} />
                Unable to compare innings safely.
            </div>
        );
    }

    const oldSummary = getInningsSummary(before);

    const newSummary = getInningsSummary(after);

    const playerChanges = getPlayerChanges(
        before,
        after
    );

    const revisedDelivery = preview.events.find(
        event => event.id === original?.id
    );

    const stale =
        !revisedDelivery ||
        !original ||
        !session.events.some(
            event => event.id === original.id
        );

    function batterName(innings, id) {

        return innings.batting[id]?.name ?? "—";
    }

    function bowlerName(innings, id) {

        return innings.bowling[id]?.name ?? "—";
    }

    const impacts = [
        ["Team runs", before.runs, after.runs],
        ["Wickets", before.wickets, after.wickets],
        ["Legal balls", before.legalBalls, after.legalBalls],
        ["Overs", oldSummary.overs, newSummary.overs],
        ["Total extras", oldSummary.extras, newSummary.extras],
        ["Wides", before.extras.wides, after.extras.wides],
        ["No-balls", before.extras.noBalls, after.extras.noBalls],
        ["Byes", before.extras.byes, after.extras.byes],
        ["Leg byes", before.extras.legByes, after.extras.legByes],
        ["Free hit", before.freeHit, after.freeHit]
    ];

    if (before.target !== null || after.target !== null) {

        impacts.push(
            ["Target", before.target, after.target],
            [
                "Runs required",
                oldSummary.runsRequired,
                newSummary.runsRequired
            ],
            [
                "Balls remaining",
                oldSummary.ballsRemaining,
                newSummary.ballsRemaining
            ]
        );
    }

    const resultChanged =
        JSON.stringify(currentState.result) !==
        JSON.stringify(revisedState.result);

    return (

        <section
            className="ud-result udp-review"
            aria-label="Umpire decision review"
        >

            <div className="udp-heading">

                <ShieldCheck size={26} />

                <div>
                    <h3>Review Umpire Decision</h3>
                    <p>{decisionTitle}</p>
                </div>

            </div>

            <div className="ud-preview udp-score">

                <div>
                    <small>Current score</small>

                    <strong>
                        {before.runs}/{before.wickets}
                    </strong>

                    <small>{oldSummary.overs} overs</small>
                </div>

                <ArrowRight size={23} />

                <div>
                    <small>Revised score</small>

                    <strong className="ud-accent">
                        {after.runs}/{after.wickets}
                    </strong>

                    <small>{newSummary.overs} overs</small>
                </div>

            </div>

            <h4>Delivery comparison</h4>

            <div className="udp-panel">

                <ImpactRow
                    label="Delivery type"
                    before={getDeliveryLabel(original)}
                    after={getDeliveryLabel(revisedDelivery)}
                />

                <ImpactRow
                    label="Runs excluding mandatory extras"
                    before={original?.runs ?? 0}
                    after={revisedDelivery?.runs ?? 0}
                />

                <ImpactRow
                    label="Recorded dismissal"
                    before={original?.wicket?.type ?? "None"}
                    after={revisedDelivery?.wicket?.type ?? "None"}
                />

                <ImpactRow
                    label="Ordinary boundary"
                    before={original?.boundary ?? "None"}
                    after={revisedDelivery?.boundary ?? "None"}
                />

            </div>

            <h4>Scoring impact</h4>

            <div className="udp-panel">

                {impacts.map(([label, oldValue, newValue]) => (

                    <ImpactRow
                        key={label}
                        label={label}
                        before={oldValue}
                        after={newValue}
                    />

                ))}

            </div>

            <h4>Player statistics impact</h4>

            {playerChanges.length === 0 ? (

                <div className="udp-panel udp-empty">
                    No changes to player statistics.
                </div>

            ) : (

                playerChanges.map(player => (

                    <div
                        className="udp-panel"
                        key={player.id}
                    >

                        <div className="udp-player-heading">

                            <strong>{player.name}</strong>

                            <small>{player.category}</small>

                        </div>

                        {player.fields.map(field => (

                            <ImpactRow
                                key={field.key}
                                label={field.label}
                                before={field.before}
                                after={field.after}
                            />

                        ))}

                    </div>

                ))

            )}

            <h4>Batting ends and bowler</h4>

            <div className="udp-panel">

                <ImpactRow
                    label="Next striker"
                    before={batterName(
                        before,
                        before.strikerId
                    )}
                    after={batterName(
                        after,
                        after.strikerId
                    )}
                />

                <ImpactRow
                    label="Non-striker"
                    before={batterName(
                        before,
                        before.nonStrikerId
                    )}
                    after={batterName(
                        after,
                        after.nonStrikerId
                    )}
                />

                <ImpactRow
                    label="Current bowler"
                    before={bowlerName(
                        before,
                        before.bowlerId
                    )}
                    after={bowlerName(
                        after,
                        after.bowlerId
                    )}
                />

            </div>

            <h4>Match status and result</h4>

            <div className="udp-panel">

                <ImpactRow
                    label="Innings status"
                    before={before.status}
                    after={after.status}
                />

                <ImpactRow
                    label="Scoring status"
                    before={currentState.status}
                    after={revisedState.status}
                />

                <ImpactRow
                    label="Match result"
                    before={getResultLabel(
                        currentState.result
                    )}
                    after={getResultLabel(
                        revisedState.result
                    )}
                />

            </div>

            {resultChanged && (

                <div className="udp-warning">

                    <Trophy size={22} />

                    <div>
                        <strong>Match result affected</strong>

                        <p>
                            {getResultLabel(
                                revisedState.result
                            )}
                        </p>
                    </div>

                </div>

            )}

            <h4>Umpire ruling</h4>

            <div className="udp-panel udp-reason">

                <small>DECISION</small>

                <strong>{decisionTitle}</strong>

                <small>REASON</small>

                <p>{reason}</p>

                {notes.trim() && (

                    <>
                        <small>ADDITIONAL NOTES</small>
                        <p>{notes}</p>
                    </>

                )}

            </div>

            <div className="ud-protected">

                <ShieldCheck size={19} />

                Scoring engine replay verified.

            </div>

            <p className="udp-description">
                The actual score remains unchanged until
                you confirm and apply this decision.
            </p>

            <button
                type="button"
                className={
                    "ud-approval udp-confirm " +
                    (confirmed ? "selected" : "")
                }
                aria-pressed={confirmed}
                disabled={!canApply || stale}
                onClick={() =>
                    setConfirmed(value => !value)
                }
            >

                <ShieldCheck size={23} />

                <span>
                    {confirmed
                        ? "All scoring changes reviewed"
                        : "I have reviewed all scoring changes"}
                </span>

                {confirmed && <Check size={19} />}

            </button>

            <div className="ud-actions udp-actions">

                <button
                    type="button"
                    className="ud-back"
                    onClick={onCancel}
                >
                    <ArrowLeft size={18} />
                    Edit decision
                </button>

                <button
                    type="button"
                    className="ud-apply"
                    disabled={
                        !confirmed ||
                        !canApply ||
                        stale
                    }
                    onClick={() => {

                        if (
                            confirmed &&
                            canApply &&
                            !stale
                        ) {
                            onApply();
                        }
                    }}
                >
                    <Check size={18} />
                    Confirm and apply
                </button>

            </div>

        </section>
    );
}
