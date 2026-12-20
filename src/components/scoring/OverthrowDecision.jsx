// D36_UMPIRE_INTEGRATION

import { useState } from "react";

import UmpireDecisionPreview
    from "./UmpireDecisionPreview";

// D35_UNIFIED_PREVIEW

import {
    Repeat,
    ShieldCheck,
    ArrowRight,
    ArrowLeft,
    AlertTriangle,
    Check,
    Trophy
} from "lucide-react";

import {
    prepareOverthrow
} from "../../utils/overthrowEngine";

import {
    replayValidatedEvents
} from "../../utils/scoringValidation";

import {
    getCurrentInnings,
    getInningsSummary
} from "../../utils/inningsEngine";

import "../../styles/umpireDecisions.css";

// ==========================================
// DELIVERY ELIGIBILITY
// ==========================================

export function getOverthrowCandidate(session) {

    if (!session?.events?.length) {
        return null;
    }

    if (![
        "scoring",
        "awaiting-batter",
        "awaiting-bowler",
        "innings-break",
        "completed",
        "tied"
    ].includes(session.state.status)) {
        return null;
    }

    const index = session.events.length - 1;

    const event = session.events[index];

    if (
        event.type !== "delivery" ||
        !event.id ||
        !event.participants?.strikerId ||
        !event.participants?.nonStrikerId ||
        !event.participants?.bowlerId
    ) {
        return null;
    }

    if (
        event.wicket ||
        event.boundary ||
        event.overthrow ||
        event.runDeduction ||
        event.deadBallDecision ||
        event.correctionHistory?.length
    ) {
        return null;
    }

    if (![
        "normal",
        "wide",
        "no-ball",
        "bye",
        "leg-bye"
    ].includes(event.deliveryType ?? "normal")) {
        return null;
    }

    return { index, event };
}

// ==========================================
// OVERTHROW DECISION
// ==========================================

export default function OverthrowDecision({
    match,
    session,
    onApply,
    onBack
}) {

    const candidate = getOverthrowCandidate(session);

    const original = candidate?.event;

    const innings = getCurrentInnings(session.state);

    const summary = getInningsSummary(innings);

    const originalRuns = original?.runs ?? 0;

    const participants = original?.participants;

    const originalStriker =
        participants?.strikerId ?? "";

    const originalNonStriker =
        participants?.nonStrikerId ?? "";

    const [mode, setMode] = useState("boundary");

    const [completedRuns, setCompletedRuns] =
        useState(original?.completedRuns ?? 0);

    const [crossed, setCrossed] = useState(null);

    const [reason, setReason] = useState("");

    const [approved, setApproved] = useState(false);

    const [timing, setTiming] = useState(false);

    const [preview, setPreview] = useState(null);

    const [error, setError] = useState("");

    const extrasRules =
        match.rulesSnapshot.extrasRules ?? {};

    const mandatoryExtras =
        original?.deliveryType === "wide"
            ? extrasRules.wideRuns ?? 1
            : original?.deliveryType === "no-ball"
                ? extrasRules.noBallRuns ?? 1
                : 0;

    const isBoundary = mode === "boundary";

    const runningCredit =
        completedRuns +
        (isBoundary && crossed === true ? 1 : 0);

    const allowance = isBoundary ? 4 : 0;

    const awardedRuns = runningCredit + allowance;

    const totalRuns = awardedRuns + mandatoryExtras;

    const originalTotal =
        originalRuns + mandatoryExtras;

    const additionalRuns =
        awardedRuns - originalRuns;

    const scoreBeforeDelivery =
        innings.runs - originalTotal;

    const runsRequiredBeforeDelivery =
        innings.target == null
            ? null
            : innings.target - scoreBeforeDelivery;

    const winningBoundary =
        isBoundary &&
        runsRequiredBeforeDelivery !== null &&
        totalRuns >= runsRequiredBeforeDelivery;

    const targetReachedBeforeThrow =
        winningBoundary &&
        completedRuns + mandatoryExtras >=
            runsRequiredBeforeDelivery;

    const excessiveWinningRuns =
        !isBoundary &&
        runsRequiredBeforeDelivery !== null &&
        totalRuns > runsRequiredBeforeDelivery;

    const rotate = runningCredit % 2 !== 0;

    const strikerEnd = rotate
        ? originalNonStriker
        : originalStriker;

    const nonStrikerEnd = rotate
        ? originalStriker
        : originalNonStriker;

    const validRuns =
        Number.isSafeInteger(completedRuns) &&
        completedRuns >= 0 &&
        awardedRuns <= 100 &&
        additionalRuns > 0 &&
        (isBoundary || completedRuns > 0);

    const canPreview = Boolean(
        candidate &&
        validRuns &&
        (!isBoundary || crossed !== null) &&
        !targetReachedBeforeThrow &&
        !excessiveWinningRuns &&
        (!winningBoundary || timing) &&
        reason.trim().length >= 3 &&
        reason.trim().length <= 500 &&
        approved
    );

    function getName(id, source = innings) {
        return source.batting[id]?.name ?? "—";
    }

    function invalidate() {
        setApproved(false);
        setTiming(false);
        setPreview(null);
        setError("");
    }

    function updateField(setter, value) {
        setter(value);
        invalidate();
    }

    function changeMode(value) {
        setMode(value);
        setCrossed(null);
        invalidate();
    }

    // ======================================
    // VERIFIED ENGINE REPLAY
    // ======================================

    function buildDecision() {

        if (!canPreview) {
            throw new Error(
                "Complete all required overthrow details."
            );
        }

        const revisedDelivery = prepareOverthrow({
            delivery: original,
            mode,
            completedRuns,
            crossedAtThrow:
                isBoundary && crossed === true,
            reason: reason.trim(),
            umpireApproved: true,

            ...(winningBoundary
                ? {
                    boundaryReachedBeforeWinningRun:
                        timing
                }
                : {})
        });

        // Preserve original delivery for future audit.
        // This metadata does not affect scoring.

        revisedDelivery.overthrowOriginalDelivery =
            JSON.parse(JSON.stringify(original));

        const revisedEvents = [
            ...session.events.slice(0, candidate.index),
            revisedDelivery,
            ...session.events.slice(candidate.index + 1)
        ];

        const replay = replayValidatedEvents(
            match,
            revisedEvents
        );

        if (!replay.success) {
            throw new Error(
                "Overthrow correction failed: " +
                (replay.message ?? "Replay failed.")
            );
        }

        return {
            state: replay.state,
            events: replay.events
        };
    }

    function previewDecision() {

        try {

            setError("");

            setPreview({
                sourceEvents: JSON.stringify(
                    session.events
                ),
                result: buildDecision()
            });

        } catch (error) {

            setPreview(null);
            setError(error.message);
        }
    }

    function applyDecision() {

        try {

            if (!preview) {
                throw new Error(
                    "Preview the decision first."
                );
            }

            if (
                preview.sourceEvents !==
                JSON.stringify(session.events)
            ) {
                throw new Error(
                    "Scoring history changed. Preview again."
                );
            }

            const result = buildDecision();

            if (
                JSON.stringify(result.events) !==
                JSON.stringify(preview.result.events)
            ) {
                throw new Error(
                    "Decision changed. Preview again."
                );
            }

            onApply(result);

        } catch (error) {

            setPreview(null);
            setError(error.message);
        }
    }



    const labels = {
        normal: "Normal delivery",
        wide: "Wide",
        "no-ball": "No-ball",
        bye: "Bye",
        "leg-bye": "Leg bye"
    };

    // ======================================
    // USER INTERFACE
    // ======================================

    return (
        <section className="ud-screen ud-advanced">

            <header className="ud-advanced-heading">

                <div
                    className="ud-heading-icon"
                    style={{
                        color: "#c084fc",
                        background: "#c084fc18",
                        borderColor: "#c084fc30"
                    }}
                >
                    <Repeat size={27} />
                </div>

                <div>
                    <h2>Overthrow Decision</h2>
                    <p>Umpire-confirmed additional runs</p>
                </div>

            </header>

            {error && (
                <div className="ud-error" role="alert">
                    <AlertTriangle size={19} />
                    <span>{error}</span>
                </div>
            )}

            {!candidate ? (

                <>
                    <div className="ud-error">
                        <AlertTriangle size={19} />
                        <span>
                            No eligible latest delivery.
                            Historical and combined rulings
                            require separate review.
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
                            {originalTotal} runs
                        </strong>

                        <p>
                            {getName(originalStriker)}
                            {" · "}
                            {labels[original.deliveryType]
                                ?? "Normal delivery"}
                        </p>

                        <p>
                            Current score: {innings.runs}/
                            {innings.wickets}
                            {" · "}
                            {summary.overs} overs
                        </p>

                        {mandatoryExtras > 0 && (
                            <div className="ud-protected">
                                <ShieldCheck size={17} />

                                {mandatoryExtras}
                                {" mandatory extra run(s) protected"}
                            </div>
                        )}

                    </div>

                    <div className="ud-label">
                        Overthrow type
                    </div>

                    <div className="ud-players">

                        <button
                            type="button"
                            aria-pressed={!isBoundary}
                            className={
                                !isBoundary ? "selected" : ""
                            }
                            onClick={() =>
                                changeMode("running")
                            }
                        >
                            <Repeat size={23} />

                            <div className="ud-player-info">
                                <strong>
                                    Running overthrow
                                </strong>
                                <small>
                                    Additional completed runs
                                </small>
                            </div>

                            {!isBoundary &&
                                <Check size={19} />}
                        </button>

                        <button
                            type="button"
                            aria-pressed={isBoundary}
                            className={
                                isBoundary ? "selected" : ""
                            }
                            onClick={() =>
                                changeMode("boundary")
                            }
                        >
                            <Repeat size={23} />

                            <div className="ud-player-info">
                                <strong>
                                    Overthrow boundary
                                </strong>
                                <small>
                                    Running credit + four runs
                                </small>
                            </div>

                            {isBoundary &&
                                <Check size={19} />}
                        </button>

                    </div>

                    <label
                        className="ud-label"
                        htmlFor="ot-completed-runs"
                    >
                        {isBoundary
                            ? "Completed runs at instant of throw"
                            : "Total completed running runs"}
                    </label>

                    <p className="ud-caption">
                        {isBoundary
                            ? "Count only runs completed when the fielder threw the ball."
                            : "Include original running runs and all additional completed runs."}
                    </p>

                    <div className="ud-runs">

                        {Array.from(
                            { length: 9 },
                            (_, index) => index
                        ).map(value => (

                            <button
                                key={value}
                                type="button"
                                aria-pressed={
                                    completedRuns === value
                                }
                                className={
                                    completedRuns === value
                                        ? "selected"
                                        : ""
                                }
                                onClick={() =>
                                    updateField(
                                        setCompletedRuns,
                                        value
                                    )
                                }
                            >
                                {value}
                            </button>

                        ))}

                    </div>

                    <input
                        id="ot-completed-runs"
                        type="number"
                        min="0"
                        max="100"
                        step="1"
                        value={completedRuns}
                        onChange={event =>
                            updateField(
                                setCompletedRuns,
                                event.target.value === ""
                                    ? ""
                                    : Number(event.target.value)
                            )
                        }
                    />

                    {isBoundary && (

                        <>

                            <div className="ud-label">
                                Had the batters crossed
                                at the instant of throw?
                            </div>

                            <div className="ud-reasons">

                                <button
                                    type="button"
                                    aria-pressed={crossed === true}
                                    className={
                                        crossed === true
                                            ? "selected"
                                            : ""
                                    }
                                    onClick={() =>
                                        updateField(
                                            setCrossed,
                                            true
                                        )
                                    }
                                >
                                    Yes, crossed
                                </button>

                                <button
                                    type="button"
                                    aria-pressed={crossed === false}
                                    className={
                                        crossed === false
                                            ? "selected"
                                            : ""
                                    }
                                    onClick={() =>
                                        updateField(
                                            setCrossed,
                                            false
                                        )
                                    }
                                >
                                    No, not crossed
                                </button>

                            </div>

                            <p className="ud-caption">
                                Crossing adds one running run
                                to the boundary calculation.
                            </p>

                        </>

                    )}

                    <div className="ud-run-summary">

                        <div>
                            <strong>{runningCredit}</strong>
                            <small>Running credit</small>
                        </div>

                        <div>
                            <strong>{allowance}</strong>
                            <small>Boundary allowance</small>
                        </div>

                        <div>
                            <strong>{mandatoryExtras}</strong>
                            <small>Mandatory extras</small>
                        </div>

                    </div>

                    <div className="ud-original">

                        <div className="ud-eyebrow">
                            TOTAL DELIVERY RUNS
                        </div>

                        <strong className="ud-original-runs">
                            {totalRuns}
                        </strong>

                        <p>
                            Additional runs: {additionalRuns}
                        </p>

                        <p>
                            Ordinary fours and sixes added: 0
                        </p>

                    </div>

                    {additionalRuns <= 0 && (
                        <div className="ud-error">
                            <AlertTriangle size={18} />
                            <span>
                                An overthrow must increase
                                the recorded runs.
                            </span>
                        </div>
                    )}

                    <div className="ud-label">
                        Batting ends before over rotation
                    </div>

                    <div className="ud-ends">

                        <div>
                            <small>Striker's end</small>
                            <strong>
                                {getName(strikerEnd)}
                            </strong>
                        </div>

                        <div>
                            <small>Non-striker's end</small>
                            <strong>
                                {getName(nonStrikerEnd)}
                            </strong>
                        </div>

                    </div>

                    {innings.target != null && (

                        <div className="ud-original">

                            <div className="ud-eyebrow">
                                CHASE INFORMATION
                            </div>

                            <p>Target: {innings.target}</p>

                            <p>
                                Runs required before delivery:
                                {" "}
                                {runsRequiredBeforeDelivery}
                            </p>

                            <p>
                                Projected score:
                                {" "}
                                {innings.runs + additionalRuns}
                            </p>

                        </div>

                    )}

                    {targetReachedBeforeThrow && (

                        <div className="ud-error">
                            <AlertTriangle size={19} />
                            <span>
                                Target already reached before
                                the overthrow. Record only
                                the winning runs.
                            </span>
                        </div>

                    )}

                    {excessiveWinningRuns && (

                        <div className="ud-error">
                            <AlertTriangle size={19} />
                            <span>
                                Running runs cannot continue
                                beyond the winning run.
                            </span>
                        </div>

                    )}

                    {winningBoundary &&
                        !targetReachedBeforeThrow && (

                        <>

                            <div className="ud-protected">
                                <Trophy size={20} />

                                Winning overthrow boundary
                            </div>

                            <button
                                type="button"
                                aria-pressed={timing}
                                className={
                                    "ud-approval " +
                                    (timing ? "selected" : "")
                                }
                                onClick={() => {
                                    setTiming(!timing);
                                    setApproved(false);
                                    setPreview(null);
                                    setError("");
                                }}
                            >

                                <ShieldCheck size={23} />

                                <span>
                                    Boundary became valid
                                    before the winning run
                                    was completed.
                                </span>

                                {timing && <Check size={18} />}

                            </button>

                        </>

                    )}

                    <label
                        className="ud-label"
                        htmlFor="ot-reason"
                    >
                        Reason for decision *
                    </label>

                    <textarea
                        id="ot-reason"
                        rows={2}
                        maxLength={500}
                        value={reason}
                        placeholder="Enter umpire's ruling..."
                        onChange={event =>
                            updateField(
                                setReason,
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
                        onClick={previewDecision}
                    >
                        Preview decision
                        <ArrowRight size={18} />
                    </button>


                    {preview ? (

                        <UmpireDecisionPreview
                            session={session}
                            preview={preview.result}
                            original={original}
                            decisionTitle={isBoundary ? "Overthrow Boundary" : "Running Overthrow"}
                            reason={reason}
                            notes={""}
                            canApply={canPreview}
                            onApply={applyDecision}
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
