
import { useMemo, useState } from "react";

import {
    ArrowLeft,
    Pencil,
    History,
    ChevronRight,
    AlertTriangle,
    Check
} from "lucide-react";

import {
    getHistoricalDeliveries,
    previewHistoricalCorrection,
    CORRECTION_REASONS
} from "../../utils/correctionEngine";

import {
    createResolutionSession
} from "../../utils/correctionResolver";

import AdvancedDeliveryFields from "./AdvancedDeliveryFields";

import "../../styles/historicalCorrection.css";

const deliveryTypes = [
    ["normal", "Normal"],
    ["wide", "Wide"],
    ["no-ball", "No-ball"],
    ["bye", "Bye"],
    ["leg-bye", "Leg bye"],
    ["dead-ball", "Dead ball"],
    ["before-delivery", "Before delivery"]
];

const runOptions = [0, 1, 2, 3, 4, 5, 6, 7];

function deliveryLabel(event) {
    const type = event.deliveryType ?? "normal";

    const labels = {
        normal: "Normal",
        wide: "Wide",
        "no-ball": "No-ball",
        bye: "Bye",
        "leg-bye": "Leg bye",
        "dead-ball": "Dead ball",
        "before-delivery": "Before delivery"
    };

    return labels[type] ?? type;
}

function deliveryBadge(event) {
    if (event.wicket) return "W";

    switch (event.deliveryType) {
        case "wide":
            return "Wd";
        case "no-ball":
            return "Nb";
        case "bye":
            return "B";
        case "leg-bye":
            return "Lb";
        case "dead-ball":
            return "DB";
        default:
            return String(event.runs ?? 0);
    }
}

export default function HistoricalDeliveryEditor({
    match,
    session,
    onBack,
    onPreview
}) {
    const [inningsFilter, setInningsFilter] =
        useState("all");

    const [selectedIndex, setSelectedIndex] =
        useState(null);

    const [draft, setDraft] =
        useState(null);

    const [reason, setReason] =
        useState("");

    const [notes, setNotes] =
        useState("");

    const [error, setError] =
        useState("");

    const deliveries = useMemo(
        () => getHistoricalDeliveries(session.events),
        [session.events]
    );

    const playerNames = useMemo(() => {
        const names = {};

        for (const team of [
            match.playingXI.teamA,
            match.playingXI.teamB
        ]) {
            for (const player of team.players) {
                names[player.playerId ?? player.id] =
                    player.name;
            }
        }

        return names;
    }, [match]);

    const filteredDeliveries = deliveries
        .filter(item =>
            inningsFilter === "all" ||
            item.inningsNumber === Number(inningsFilter)
        )
        .reverse();

    const original = selectedIndex === null
        ? null
        : session.events[selectedIndex];

    function selectDelivery(index) {
        const event = session.events[index];

        setSelectedIndex(index);

        setDraft({
            deliveryType:
                event.deliveryType ?? "normal",

            runs: event.runs ?? 0,

            completedRuns:
                event.completedRuns ??
                (event.boundary ? 0 : event.runs ?? 0),

            boundary: event.boundary ?? null,

            noBallRunsType:
                event.noBallRunsType ?? "bat",

            participants:
                structuredClone(event.participants ?? null),

            wicket:
                structuredClone(event.wicket ?? null),

            shot:
                structuredClone(event.shot ?? null)
        });

        setReason("");
        setNotes("");
        setError("");
    }

    function updateType(type) {
        setDraft(old => ({
            ...old,
            deliveryType: type,
            runs: 0,
            completedRuns: 0,
            boundary: null,
            noBallRunsType: "bat",

            wicket:
                type === "dead-ball"
                    ? null
                    : old.wicket,

            shot:
                ["dead-ball", "before-delivery"].includes(type)
                    ? null
                    : old.shot
        }));

        setError("");
    }

    function selectRuns(runs) {
        setDraft(old => ({
            ...old,
            runs,
            completedRuns: runs,
            boundary: null
        }));

        setError("");
    }

    function selectBoundary(runs) {
        setDraft(old => ({
            ...old,
            runs,
            completedRuns: 0,
            boundary: runs
        }));

        setError("");
    }

    function goToHistory() {
        setSelectedIndex(null);
        setDraft(null);
        setError("");
    }

    function previewCorrection() {
        try {
            if (!reason) {
                throw new Error(
                    "Select a correction reason."
                );
            }

            if (
                reason === "Other" &&
                notes.trim().length < 3
            ) {
                throw new Error(
                    "Describe the correction reason."
                );
            }

            if (
                draft.deliveryType === "before-delivery" &&
                draft.wicket?.type !== "run-out"
            ) {
                throw new Error(
                    "Before-delivery events require a run-out."
                );
            }

            const changes = {};

            for (const key of Object.keys(draft)) {
                if (
                    JSON.stringify(draft[key] ?? null) !==
                    JSON.stringify(original[key] ?? null)
                ) {
                    changes[key] = draft[key];
                }
            }

            const fullReason = notes.trim()
                ? `${reason}: ${notes.trim()}`
                : reason;

            const preview =
                previewHistoricalCorrection({
                    match,
                    events: session.events,
                    eventIndex: selectedIndex,
                    changes,
                    reason: fullReason
                });

            const resolution =
                createResolutionSession({
                    match,
                    preview
                });

            onPreview(resolution);

        } catch (error) {
            setError(error.message);
        }
    }

    // =====================================
    // HISTORICAL DELIVERY LIST
    // =====================================

    if (!original || !draft) {
        return (
            <section className="hc-screen">

                <div className="hc-heading">

                    <button
                        className="hc-icon"
                        onClick={onBack}
                        aria-label="Go back"
                    >
                        <ArrowLeft size={20} />
                    </button>

                    <div>
                        <h2>Delivery History</h2>
                        <p>
                            Select any previous delivery
                        </p>
                    </div>

                    <History size={23} />

                </div>

                <div className="hc-summary">
                    <strong>{deliveries.length}</strong>
                    <span>Recorded deliveries</span>
                </div>

                <div className="hc-filter">

                    {[
                        ["all", "All"],
                        ["1", "1st innings"],
                        ["2", "2nd innings"]
                    ].map(([value, label]) => (

                        <button
                            key={value}
                            className={
                                inningsFilter === value
                                    ? "active"
                                    : ""
                            }
                            onClick={() =>
                                setInningsFilter(value)
                            }
                        >
                            {label}
                        </button>

                    ))}

                </div>

                <div className="hc-list">

                    {filteredDeliveries.map(item => {

                        const event =
                            session.events[item.eventIndex];

                        const participants =
                            item.participants ?? {};

                        const batter =
                            playerNames[
                                participants.strikerId
                            ] ?? "Unknown batter";

                        const bowler =
                            playerNames[
                                participants.bowlerId
                            ] ?? "Unknown bowler";

                        return (
                            <button
                                key={item.eventIndex}
                                className="hc-delivery"
                                onClick={() =>
                                    selectDelivery(
                                        item.eventIndex
                                    )
                                }
                            >

                                <div
                                    className="hc-ball"
                                    data-wicket={
                                        Boolean(event.wicket)
                                    }
                                >
                                    {deliveryBadge(event)}
                                </div>

                                <div className="hc-delivery-info">

                                    <small>
                                        Innings {item.inningsNumber}
                                        {" · Delivery "}
                                        {item.deliveryNumber}
                                    </small>

                                    <strong>
                                        {bowler} to {batter}
                                    </strong>

                                    <span>
                                        {deliveryLabel(event)}
                                        {" · "}
                                        {event.runs ?? 0}
                                        {" recorded runs"}
                                        {event.boundary
                                            ? " · Boundary"
                                            : ""}
                                        {event.wicket
                                            ? ` · ${event.wicket.type}`
                                            : ""}
                                    </span>

                                </div>

                                <Pencil size={17} />

                            </button>
                        );
                    })}

                    {!filteredDeliveries.length && (
                        <div className="hc-empty">
                            <History size={35} />
                            <strong>No deliveries</strong>
                            <p>
                                Recorded deliveries will
                                appear here.
                            </p>
                        </div>
                    )}

                </div>

                <button
                    className="v3-secondary"
                    onClick={onBack}
                >
                    Return to scoring
                </button>

            </section>
        );
    }

    // =====================================
    // DELIVERY EDITOR
    // =====================================

    const specialDelivery = [
        "dead-ball",
        "before-delivery"
    ].includes(original.deliveryType);

    const restricted = false;

    const exceptionalDraft = [
        "dead-ball",
        "before-delivery"
    ].includes(draft.deliveryType);

    const inningsNumber =
        deliveries.find(
            item => item.eventIndex === selectedIndex
        )?.inningsNumber ?? 1;

    const sixAllowed =
        draft.deliveryType === "normal" ||
        (
            draft.deliveryType === "no-ball" &&
            draft.noBallRunsType === "bat"
        );

    const extrasRules =
        match.rulesSnapshot.extrasRules ?? {};

    const penalty =
        draft.deliveryType === "wide"
            ? extrasRules.wideRuns ?? 1
            : draft.deliveryType === "no-ball"
                ? extrasRules.noBallRuns ?? 1
                : 0;

    return (
        <section className="hc-screen">

            <div className="hc-heading">

                <button
                    className="hc-icon"
                    onClick={goToHistory}
                    aria-label="Return to history"
                >
                    <ArrowLeft size={20} />
                </button>

                <div>
                    <h2>Edit Delivery</h2>
                    <p>Historical score correction</p>
                </div>

                <Pencil size={22} />

            </div>

            <div className="hc-scroll">

                <div className="hc-original">

                    <small>ORIGINAL DELIVERY</small>

                    <strong>
                        {deliveryLabel(original)}
                        {" · "}
                        {original.runs ?? 0} runs
                    </strong>

                    <span>
                        {playerNames[
                            original.participants?.bowlerId
                        ] ?? "Bowler"}
                        {" to "}
                        {playerNames[
                            original.participants?.strikerId
                        ] ?? "Batter"}
                    </span>

                </div>

                {restricted ? (

                    <div className="hc-warning">
                        <AlertTriangle size={20} />
                        <span>
                            Wicket and exceptional delivery
                            editing will be enabled in the
                            next implementation stage.
                        </span>
                    </div>

                ) : (

                    <>

                        <div className="hc-section">

                            <h3>Delivery type</h3>

                            <div className="hc-options">

                                {deliveryTypes.map(
                                    ([value, label]) => (

                                    <button
                                        key={value}
                                        className={
                                            draft.deliveryType === value
                                                ? "active"
                                                : ""
                                        }
                                        onClick={() =>
                                            updateType(value)
                                        }
                                    >
                                        {label}
                                    </button>

                                ))}

                            </div>

                        </div>

                        {draft.deliveryType === "no-ball" && (

                            <div className="hc-section">

                                <h3>Additional runs credited to</h3>

                                <div className="hc-options">

                                    {[
                                        ["bat", "Batter"],
                                        ["bye", "Byes"],
                                        ["leg-bye", "Leg byes"]
                                    ].map(([value, label]) => (

                                        <button
                                            key={value}
                                            className={
                                                draft.noBallRunsType === value
                                                    ? "active"
                                                    : ""
                                            }
                                            onClick={() =>
                                                setDraft(old => ({
                                                    ...old,
                                                    noBallRunsType: value,
                                                    runs: 0,
                                                    completedRuns: 0,
                                                    boundary: null
                                                }))
                                            }
                                        >
                                            {label}
                                        </button>

                                    ))}

                                </div>

                            </div>
                        )}

                        <div className="hc-section">

                            <h3>Completed running runs</h3>

                            {exceptionalDraft && (
                                <p className="hc-help">
                                    No running runs are recorded
                                    for this delivery type.
                                </p>
                            )}

                            <div className="hc-runs"
                                 style={{
                                     display: exceptionalDraft
                                         ? "none"
                                         : undefined
                                 }}>

                                {runOptions.map(runs => (

                                    <button
                                        key={runs}
                                        className={
                                            !draft.boundary &&
                                            draft.runs === runs
                                                ? "active"
                                                : ""
                                        }
                                        onClick={() =>
                                            selectRuns(runs)
                                        }
                                    >
                                        {runs}
                                    </button>

                                ))}

                            </div>

                            <input
                                className="v3-input"
                                type="number"
                                min="0"
                                max="100"
                                step="1"
                                aria-label="Completed running runs"
                                disabled={exceptionalDraft}
                                value={draft.completedRuns}
                                onChange={e => {
                                    const value = Number(
                                        e.target.value
                                    );

                                    if (
                                        Number.isInteger(value) &&
                                        value >= 0 &&
                                        value <= 100
                                    ) {
                                        selectRuns(value);
                                    }
                                }}
                            />

                        </div>

                        <div className="hc-section">

                            <h3>Boundary allowance</h3>

                            <div className="hc-options">

                                <button
                                    className={
                                        draft.boundary === 4
                                            ? "active"
                                            : ""
                                    }
                                    disabled={exceptionalDraft}
                                    onClick={() =>
                                        selectBoundary(4)
                                    }
                                >
                                    FOUR
                                </button>

                                <button
                                    disabled={!sixAllowed || exceptionalDraft}
                                    className={
                                        draft.boundary === 6
                                            ? "active"
                                            : ""
                                    }
                                    onClick={() =>
                                        selectBoundary(6)
                                    }
                                >
                                    SIX
                                </button>

                            </div>

                        </div>

                        <div className="hc-total">

                            <div>
                                <small>Corrected total</small>
                                <strong>
                                    {draft.runs + penalty}
                                </strong>
                            </div>

                            <div>
                                <span>
                                    Completed: {draft.completedRuns}
                                </span>
                                <span>
                                    Penalty: {penalty}
                                </span>
                                <span>
                                    Boundary: {draft.boundary ?? 0}
                                </span>
                            </div>

                        </div>

                        <AdvancedDeliveryFields
                            key={selectedIndex}
                            match={match}
                            original={original}
                            draft={draft}
                            setDraft={setDraft}
                            inningsNumber={inningsNumber}
                        />

                        <div className="hc-section">

                            <h3>Correction reason</h3>

                            <div className="hc-reasons">

                                {CORRECTION_REASONS.map(item => (

                                    <button
                                        key={item}
                                        className={
                                            reason === item
                                                ? "active"
                                                : ""
                                        }
                                        onClick={() =>
                                            setReason(item)
                                        }
                                    >
                                        {item}

                                        {reason === item && (
                                            <Check size={15} />
                                        )}
                                    </button>

                                ))}

                            </div>

                            <textarea
                                className="v3-input"
                                placeholder="Additional notes..."
                                value={notes}
                                maxLength={450}
                                onChange={e =>
                                    setNotes(e.target.value)
                                }
                            />

                        </div>

                    </>
                )}

                {error && (
                    <div className="hc-warning" role="alert">
                        <AlertTriangle size={18} />
                        <span>{error}</span>
                    </div>
                )}

            </div>

            <button
                className="hc-primary"
                disabled={restricted || !reason}
                onClick={previewCorrection}
            >
                Preview correction
                <ChevronRight size={20} />
            </button>

        </section>
    );
}
