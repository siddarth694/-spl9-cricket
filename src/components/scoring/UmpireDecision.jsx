// D36_UMPIRE_INTEGRATION

import { useState } from "react";

import UmpireDecisionPreview
    from "./UmpireDecisionPreview";

// D35_UNIFIED_PREVIEW

import {
    ArrowRight,
    Check,
    AlertTriangle,
    ShieldCheck,
    MinusCircle,
    Ban,
    ArrowLeft
} from "lucide-react";

import {
    getCorrectableDelivery
} from "../../utils/umpireDecisions";

import {
    prepareRunDeduction
} from "../../utils/runDeductionEngine";

import {
    replayValidatedEvents
} from "../../utils/scoringValidation";

import {
    getCurrentInnings,
    getInningsSummary
} from "../../utils/inningsEngine";

export default function UmpireDecision({
    match,
    session,
    initialReason = "Short Run",
    onApply,
    onBack
}) {
    const { state, events } = session;

    const innings = getCurrentInnings(state);

    const selected = getCorrectableDelivery(events);

    const original = selected?.event;

    const [reason, setReason] = useState(initialReason);

    const [deduction, setDeduction] = useState(1);

    const [strikerId, setStrikerId] = useState("");

    const [decisionReason, setDecisionReason] = useState("");

    const [notes, setNotes] = useState("");

    const [approved, setApproved] = useState(false);

    const [preview, setPreview] = useState(null);

    const [error, setError] = useState("");

    const availableRuns = selected?.availableRuns ?? 0;

    const physicalRuns =
        original?.completedRuns ?? availableRuns;

    const participants = original?.participants;

    const originalStriker =
        innings.batting[participants?.strikerId];

    const originalNonStriker =
        innings.batting[participants?.nonStrikerId];

    const players = [
        originalStriker,
        originalNonStriker
    ].filter(Boolean);

    const nonStrikerId = players.find(
        player => player.playerId !== strikerId
    )?.playerId;

    const isShortRun = reason === "Short Run";

    const Icon = isShortRun ? MinusCircle : Ban;

    const supported = Boolean(
        [
        "scoring",
        "awaiting-batter",
        "awaiting-bowler",
        "innings-break",
        "completed",
        "tied"
    ].includes(state.status) &&
        selected?.supported &&
        (
            state.status === "scoring" ||
            selected.index === events.length - 1
        ) &&
        original?.id &&
        participants?.strikerId &&
        participants?.nonStrikerId &&
        participants?.bowlerId &&
        !original.runDeduction &&
        !original.overthrow &&
        !original.deadBallDecision &&
        !original.correctionHistory?.length &&
        availableRuns > 0 &&
        physicalRuns === availableRuns &&
        players.length === 2
    );

    const validDeduction =
        Number.isSafeInteger(deduction) &&
        deduction >= 1 &&
        deduction <= availableRuns;

    const canPreview =
        supported &&
        validDeduction &&
        Boolean(strikerId && nonStrikerId) &&
        decisionReason.trim().length >= 3 &&
        approved;

    const deliveryLabels = {
        normal: "Normal delivery",
        wide: "Wide",
        "no-ball": "No-ball",
        bye: "Bye",
        "leg-bye": "Leg bye"
    };

    const extrasRules =
        match.rulesSnapshot.extrasRules ?? {};

    const mandatoryExtras =
        original?.deliveryType === "wide"
            ? extrasRules.wideRuns ?? 1
            : original?.deliveryType === "no-ball"
                ? extrasRules.noBallRuns ?? 1
                : 0;

    function updateField(setter, value) {
        setter(value);
        setPreview(null);
        setError("");
        setApproved(false);
    }

    function buildCorrection() {
        if (!canPreview) {
            throw new Error(
                "Complete all required decision details."
            );
        }

        const decision = {
            type: isShortRun
                ? "short-run"
                : "disallowed-runs",

            deliveryId: original.id,

            reason: decisionReason.trim(),

            notes: notes.trim(),

            umpireApproved: true,

            strikerId,

            nonStrikerId,

            ...(isShortRun
                ? {
                    shortRuns: deduction,
                    deliberate: false
                }
                : {
                    disallowedRuns: deduction
                })
        };

        const revisedDelivery = prepareRunDeduction({
            delivery: original,
            decision
        });

        const revisedEvents = [
            ...events.slice(0, selected.index),
            revisedDelivery,
            ...events.slice(selected.index + 1)
        ];

        const replay = replayValidatedEvents(
            match,
            revisedEvents
        );

        if (!replay.success) {
            throw new Error(
                "Correction cannot be applied: " +
                (replay.message ?? "Replay failed.")
            );
        }

        return {
            state: replay.state,
            events: replay.events
        };
    }

    function previewCorrection() {
        try {
            setError("");
            setPreview({
                ...buildCorrection(),
                sourceEvents: JSON.stringify(events)
            });
        } catch (error) {
            setPreview(null);
            setError(error.message);
        }
    }

    function applyCorrection() {
        try {
            if (!preview) {
                throw new Error(
                    "Review the correction preview first."
                );
            }

            if (
                preview.sourceEvents !==
                JSON.stringify(events)
            ) {
                throw new Error(
                    "Scoring history changed. Preview again."
                );
            }

            const result = buildCorrection();

            if (
                JSON.stringify(result.events) !==
                JSON.stringify(preview.events)
            ) {
                throw new Error(
                    "Correction changed. Generate a new preview."
                );
            }

            onApply(result);

        } catch (error) {
            setPreview(null);
            setError(error.message);
        }
    }



    return (
        <section className="ud-screen ud-advanced">

            <header className="ud-advanced-heading">

                <div className="ud-heading-icon">
                    <Icon size={27} />
                </div>

                <div>
                    <h2>
                        {isShortRun
                            ? "Short Run Decision"
                            : "Disallowed Runs"}
                    </h2>

                    <p>Umpire-confirmed run correction</p>
                </div>

            </header>

            {error && (
                <div className="ud-error" role="alert">
                    <AlertTriangle size={19} />
                    <span>{error}</span>
                </div>
            )}

            {!supported ? (
                <>
                    <div className="ud-error">
                        <AlertTriangle size={19} />

                        <span>
                            No eligible delivery is available.
                            Previously ruled deliveries,
                            wickets and boundaries cannot
                            use this correction.
                        </span>
                    </div>

                    <button
                        className="ud-back"
                        onClick={onBack}
                    >
                        Return to decisions
                    </button>
                </>
            ) : (
                <>
                    <div className="ud-original">

                        <div className="ud-eyebrow">
                            ORIGINAL DELIVERY
                        </div>

                        <strong className="ud-original-runs">
                            {physicalRuns} running runs
                        </strong>

                        <p>
                            {originalStriker?.name}
                            {" · "}
                            {deliveryLabels[
                                original.deliveryType
                            ] ?? "Normal delivery"}
                        </p>

                        {mandatoryExtras > 0 && (
                            <div className="ud-protected">
                                <ShieldCheck size={16} />

                                {mandatoryExtras}
                                {" mandatory extra run(s) preserved"}
                            </div>
                        )}

                    </div>

                    <div className="ud-reasons">

                        {[
                            "Short Run",
                            "Disallowed Run"
                        ].map(item => (
                            <button
                                key={item}
                                type="button"
                                aria-pressed={reason === item}
                                className={
                                    reason === item
                                        ? "selected"
                                        : ""
                                }
                                onClick={() =>
                                    updateField(setReason, item)
                                }
                            >
                                {item}
                            </button>
                        ))}

                    </div>

                    <div className="ud-label">
                        Runs to deduct
                    </div>

                    <div className="ud-runs">

                        {Array.from(
                            {
                                length: Math.min(
                                    availableRuns,
                                    8
                                )
                            },
                            (_, index) => index + 1
                        ).map(value => (
                            <button
                                type="button"
                                key={value}
                                aria-pressed={deduction === value}
                                className={
                                    deduction === value
                                        ? "selected"
                                        : ""
                                }
                                onClick={() =>
                                    updateField(
                                        setDeduction,
                                        value
                                    )
                                }
                            >
                                {value}
                            </button>
                        ))}

                    </div>

                    {availableRuns > 8 && (
                        <input
                            type="number"
                            aria-label="Runs to deduct"
                            min="1"
                            max={availableRuns}
                            step="1"
                            value={deduction}
                            onChange={event =>
                                updateField(
                                    setDeduction,
                                    Number(event.target.value)
                                )
                            }
                        />
                    )}

                    <div className="ud-run-summary">

                        <div>
                            <strong>{physicalRuns}</strong>
                            <small>Physical</small>
                        </div>

                        <div>
                            <strong className="ud-negative">
                                {validDeduction
                                    ? `-${deduction}`
                                    : "—"}
                            </strong>

                            <small>Deducted</small>
                        </div>

                        <div>
                            <strong className="ud-accent">
                                {validDeduction
                                    ? availableRuns - deduction
                                    : "—"}
                            </strong>

                            <small>Awarded</small>
                        </div>

                    </div>

                    <div className="ud-label">
                        Confirm batting ends
                    </div>

                    <p className="ud-caption">
                        Select the batter at the original
                        striker's end after running,
                        before any end-of-over rotation.
                    </p>

                    <div className="ud-players">

                        {players.map(player => (
                            <button
                                key={player.playerId}
                                type="button"
                                aria-pressed={
                                    strikerId === player.playerId
                                }
                                className={
                                    strikerId === player.playerId
                                        ? "selected"
                                        : ""
                                }
                                onClick={() =>
                                    updateField(
                                        setStrikerId,
                                        player.playerId
                                    )
                                }
                            >

                                <div className="ud-avatar">
                                    {player.name?.[0] ?? "?"}
                                </div>

                                <div className="ud-player-info">
                                    <strong>
                                        {player.name}
                                    </strong>

                                    <small>
                                        {player.runs}
                                        {" runs · "}
                                        {player.balls}
                                        {" balls"}
                                    </small>
                                </div>

                                {strikerId === player.playerId
                                    && <Check size={20} />}

                            </button>
                        ))}

                    </div>

                    {strikerId && nonStrikerId && (
                        <div className="ud-ends">

                            <div>
                                <small>Striker's end</small>

                                <strong>
                                    {innings.batting[strikerId]?.name}
                                </strong>
                            </div>

                            <div>
                                <small>Non-striker's end</small>

                                <strong>
                                    {innings.batting[nonStrikerId]?.name}
                                </strong>
                            </div>

                        </div>
                    )}

                    <label
                        className="ud-label"
                        htmlFor="ud-decision-reason"
                    >
                        Reason for decision *
                    </label>

                    <textarea
                        id="ud-decision-reason"
                        rows={2}
                        maxLength={500}
                        value={decisionReason}
                        placeholder={
                            isShortRun
                                ? "Example: Batter failed to ground the bat."
                                : "Example: Umpire disallowed the completed runs."
                        }
                        onChange={event =>
                            updateField(
                                setDecisionReason,
                                event.target.value
                            )
                        }
                    />

                    <label
                        className="ud-label"
                        htmlFor="ud-notes"
                    >
                        Additional notes (optional)
                    </label>

                    <textarea
                        id="ud-notes"
                        rows={2}
                        maxLength={1000}
                        value={notes}
                        placeholder="Additional umpire instructions..."
                        onChange={event =>
                            updateField(
                                setNotes,
                                event.target.value
                            )
                        }
                    />

                    <button
                        type="button"
                        aria-pressed={approved}
                        className={
                            "ud-approval " +
                            (approved ? "selected" : "")
                        }
                        onClick={() => {
                            setApproved(!approved);
                            setPreview(null);
                            setError("");
                        }}
                    >
                        <ShieldCheck size={23} />

                        <span>
                            {approved
                                ? "Umpire approval confirmed"
                                : "Confirm umpire approval"}
                        </span>

                        {approved && <Check size={18} />}
                    </button>

                    <button
                        type="button"
                        className="ud-apply ud-preview-button"
                        disabled={!canPreview}
                        onClick={previewCorrection}
                    >
                        Preview correction
                        <ArrowRight size={18} />
                    </button>


                    {preview ? (

                        <UmpireDecisionPreview
                            session={session}
                            preview={preview}
                            original={original}
                            decisionTitle={isShortRun ? "Short Run" : "Disallowed Runs"}
                            reason={decisionReason}
                            notes={notes}
                            canApply={canPreview}
                            onApply={applyCorrection}
                            onCancel={() => {
                                setPreview(null);
                                setError("");
                            }}
                        />

                    ) : (

                        <div className="ud-actions">

                            <button
                                type="button"
                                className="ud-back"
                                onClick={onBack}
                            >
                                <ArrowLeft size={16} />
                                Cancel
                            </button>

                        </div>

                    )}

                </>
            )}

        </section>
    );
}
