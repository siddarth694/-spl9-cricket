// D36_UMPIRE_INTEGRATION

import { useState } from "react";

import UmpireDecisionPreview
    from "./UmpireDecisionPreview";

// D35_UNIFIED_PREVIEW

import {
    CircleStop,
    ShieldCheck,
    ArrowRight,
    ArrowLeft,
    AlertTriangle,
    Check
} from "lucide-react";

import {
    prepareDeadBallDecision
} from "../../utils/deadBallEngine";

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

export function getDeadBallCandidate(session) {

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

    if (event.type !== "delivery") {
        return null;
    }

    if (
        !event.id ||
        !event.participants?.strikerId ||
        !event.participants?.nonStrikerId ||
        !event.participants?.bowlerId
    ) {
        return null;
    }

    if (
        event.runDeduction ||
        event.overthrow ||
        event.deadBallDecision ||
        event.correctionHistory?.length
    ) {
        return null;
    }

    const type = event.deliveryType ?? "normal";

    if (![
        "normal",
        "wide",
        "no-ball",
        "bye",
        "leg-bye"
    ].includes(type)) {
        return null;
    }

    const illegal = [
        "wide",
        "no-ball"
    ].includes(type);

    const canCancel = !illegal;

    const canRetain =
        !event.wicket &&
        !event.boundary;

    if (!canCancel && !canRetain) {
        return null;
    }

    return {
        index,
        event,
        illegal,
        canCancel,
        canRetain
    };
}

// ==========================================
// DEAD BALL DECISION
// ==========================================

export default function DeadBallDecision({
    match,
    session,
    onApply,
    onBack
}) {

    const candidate =
        getDeadBallCandidate(session);

    const original = candidate?.event;

    const innings =
        getCurrentInnings(session.state);

    const summary =
        getInningsSummary(innings);

    const participants =
        original?.participants;

    const originalStriker =
        participants?.strikerId ?? "";

    const originalNonStriker =
        participants?.nonStrikerId ?? "";

    const originalRuns =
        original?.runs ?? 0;

    const illegal =
        candidate?.illegal ?? false;

    const [mode, setMode] = useState(
        candidate?.canCancel
            ? "cancel-delivery"
            : "retain-umpire-awarded-score"
    );

    const [retainedRuns, setRetainedRuns] =
        useState(originalRuns);

    const [countsAsBall, setCountsAsBall] =
        useState(!illegal);

    const [strikerId, setStrikerId] =
        useState("");

    const [reason, setReason] =
        useState("");

    const [notes, setNotes] =
        useState("");

    const [approved, setApproved] =
        useState(false);

    const [preview, setPreview] =
        useState(null);

    const [error, setError] =
        useState("");

    const cancelled =
        mode === "cancel-delivery";

    const actualRetainedRuns =
        cancelled ? 0 : retainedRuns;

    const actualCountsAsBall =
        cancelled || illegal
            ? false
            : countsAsBall;

    const actualStriker =
        cancelled
            ? originalStriker
            : strikerId;

    const actualNonStriker =
        actualStriker === originalStriker
            ? originalNonStriker
            : originalStriker;

    const extrasRules =
        match.rulesSnapshot.extrasRules ?? {};

    const mandatoryExtras =
        original?.deliveryType === "wide"
            ? extrasRules.wideRuns ?? 1
            : original?.deliveryType === "no-ball"
                ? extrasRules.noBallRuns ?? 1
                : 0;

    const validRuns =
        Number.isSafeInteger(actualRetainedRuns) &&
        actualRetainedRuns >= 0 &&
        actualRetainedRuns <= originalRuns;

    const validEnds =
        Boolean(
            actualStriker &&
            actualNonStriker &&
            actualStriker !== actualNonStriker &&
            [
                originalStriker,
                originalNonStriker
            ].includes(actualStriker)
        );

    const validMode =
        cancelled
            ? candidate?.canCancel
            : candidate?.canRetain;

    const validBallCount =
        illegal ||
        actualCountsAsBall ||
        actualRetainedRuns === 0;

    const canPreview = Boolean(
        candidate &&
        validMode &&
        validRuns &&
        validEnds &&
        validBallCount &&
        reason.trim().length >= 3 &&
        reason.trim().length <= 500 &&
        approved
    );

    function invalidate() {
        setApproved(false);
        setPreview(null);
        setError("");
    }

    function updateField(setter, value) {
        setter(value);
        invalidate();
    }

    function changeMode(value) {
        setMode(value);
        setStrikerId("");
        invalidate();
    }

    function changeRuns(value) {

        setRetainedRuns(value);

        if (!illegal && value > 0) {
            setCountsAsBall(true);
        }

        invalidate();
    }

    function getName(id, source = innings) {
        return source.batting[id]?.name ?? "—";
    }

    function buildDecision() {

        if (!canPreview) {
            throw new Error(
                "Complete all required umpire decision details."
            );
        }

        const decision = {
            type: "dead-ball",

            deliveryId: original.id,

            mode,

            retainedRuns: actualRetainedRuns,

            countsAsBall: actualCountsAsBall,

            retainWicket: false,

            strikerId: actualStriker,

            nonStrikerId: actualNonStriker,

            reason: reason.trim(),

            notes: notes.trim(),

            umpireApproved: true
        };

        const revisedDelivery =
            prepareDeadBallDecision({
                delivery: original,
                decision
            });

        const revisedEvents = [
            ...session.events.slice(
                0,
                candidate.index
            ),

            revisedDelivery,

            ...session.events.slice(
                candidate.index + 1
            )
        ];

        const replay = replayValidatedEvents(
            match,
            revisedEvents
        );

        if (!replay.success) {
            throw new Error(
                "Dead ball correction failed: " +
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
                    "Review the decision preview first."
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

    return (
        <section className="ud-screen ud-advanced">

            <header className="ud-advanced-heading">

                <div
                    className="ud-heading-icon"
                    style={{
                        color: "#60a5fa",
                        background: "#60a5fa18",
                        borderColor: "#60a5fa30"
                    }}
                >
                    <CircleStop size={27} />
                </div>

                <div>
                    <h2>Dead Ball Decision</h2>

                    <p>
                        Umpire-confirmed delivery ruling
                    </p>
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
                            Historical or combined rulings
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
                            {originalRuns + mandatoryExtras}
                            {" runs"}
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

                        {original.wicket && (
                            <p>
                                Recorded dismissal:{" "}
                                {original.wicket.type}
                            </p>
                        )}

                        {original.boundary && (
                            <p>
                                Boundary: {original.boundary}
                            </p>
                        )}

                        {mandatoryExtras > 0 && (
                            <div className="ud-protected">
                                <ShieldCheck size={17} />

                                {mandatoryExtras}
                                {" mandatory extra run(s) protected"}
                            </div>
                        )}

                    </div>

                    <div className="ud-label">
                        Select umpire decision
                    </div>

                    <div className="ud-players">

                        <button
                            type="button"
                            disabled={!candidate.canCancel}
                            aria-pressed={cancelled}
                            className={
                                cancelled ? "selected" : ""
                            }
                            onClick={() =>
                                changeMode("cancel-delivery")
                            }
                        >

                            <CircleStop size={23} />

                            <div className="ud-player-info">

                                <strong>
                                    Cancel entire delivery
                                </strong>

                                <small>
                                    {candidate.canCancel
                                        ? "Remove runs, ball and dismissal"
                                        : "Wide and no-ball cancellation unsupported"}
                                </small>

                            </div>

                            {cancelled && <Check size={19} />}

                        </button>

                        <button
                            type="button"
                            disabled={!candidate.canRetain}
                            aria-pressed={!cancelled}
                            className={
                                !cancelled ? "selected" : ""
                            }
                            onClick={() =>
                                changeMode(
                                    "retain-umpire-awarded-score"
                                )
                            }
                        >

                            <ShieldCheck size={23} />

                            <div className="ud-player-info">

                                <strong>
                                    Retain awarded score
                                </strong>

                                <small>
                                    {candidate.canRetain
                                        ? "Preserve valid umpire-awarded runs"
                                        : "Wicket or boundary requires separate review"}
                                </small>

                            </div>

                            {!cancelled && <Check size={19} />}

                        </button>

                    </div>

                    {!cancelled && (

                        <>

                            <div className="ud-label">
                                Runs to retain
                            </div>

                            <p className="ud-caption">
                                Excludes mandatory wide
                                or no-ball extras.
                            </p>

                            <div className="ud-runs">

                                {Array.from(
                                    {
                                        length:
                                            Math.min(
                                                originalRuns,
                                                8
                                            ) + 1
                                    },
                                    (_, index) => index
                                ).map(value => (

                                    <button
                                        key={value}
                                        type="button"
                                        aria-pressed={
                                            retainedRuns === value
                                        }
                                        className={
                                            retainedRuns === value
                                                ? "selected"
                                                : ""
                                        }
                                        onClick={() =>
                                            changeRuns(value)
                                        }
                                    >
                                        {value}
                                    </button>

                                ))}

                            </div>

                            {originalRuns > 8 && (

                                <input
                                    type="number"
                                    min="0"
                                    max={originalRuns}
                                    step="1"
                                    value={retainedRuns}
                                    aria-label="Retained runs"
                                    onChange={event =>
                                        changeRuns(
                                            Number(
                                                event.target.value
                                            )
                                        )
                                    }
                                />

                            )}

                            <div className="ud-label">
                                Legal ball ruling
                            </div>

                            <div className="ud-reasons">

                                <button
                                    type="button"
                                    disabled={illegal}
                                    aria-pressed={
                                        actualCountsAsBall
                                    }
                                    className={
                                        actualCountsAsBall
                                            ? "selected"
                                            : ""
                                    }
                                    onClick={() =>
                                        updateField(
                                            setCountsAsBall,
                                            true
                                        )
                                    }
                                >
                                    Count ball
                                </button>

                                <button
                                    type="button"
                                    disabled={
                                        !illegal &&
                                        retainedRuns > 0
                                    }
                                    aria-pressed={
                                        !actualCountsAsBall
                                    }
                                    className={
                                        !actualCountsAsBall
                                            ? "selected"
                                            : ""
                                    }
                                    onClick={() =>
                                        updateField(
                                            setCountsAsBall,
                                            false
                                        )
                                    }
                                >
                                    Do not count
                                </button>

                            </div>

                            {illegal && (
                                <p className="ud-caption">
                                    Wide and no-ball deliveries
                                    remain illegal deliveries.
                                </p>
                            )}

                            {!illegal && retainedRuns > 0 && (
                                <p className="ud-caption">
                                    Retained ordinary runs on
                                    an uncounted ball require
                                    separate review.
                                </p>
                            )}

                            <div className="ud-label">
                                Confirm batting ends
                            </div>

                            <p className="ud-caption">
                                Select the batter at the original
                                striker's end before any
                                end-of-over rotation.
                            </p>

                            <div className="ud-players">

                                {[
                                    originalStriker,
                                    originalNonStriker
                                ].map(id => (

                                    <button
                                        key={id}
                                        type="button"
                                        aria-pressed={
                                            strikerId === id
                                        }
                                        className={
                                            strikerId === id
                                                ? "selected"
                                                : ""
                                        }
                                        onClick={() =>
                                            updateField(
                                                setStrikerId,
                                                id
                                            )
                                        }
                                    >

                                        <div className="ud-avatar">
                                            {getName(id)[0]}
                                        </div>

                                        <div className="ud-player-info">
                                            <strong>
                                                {getName(id)}
                                            </strong>
                                        </div>

                                        {strikerId === id &&
                                            <Check size={19} />}

                                    </button>

                                ))}

                            </div>

                        </>

                    )}

                    <div className="ud-run-summary">

                        <div>

                            <strong>
                                {actualRetainedRuns +
                                    mandatoryExtras}
                            </strong>

                            <small>Total retained</small>

                        </div>

                        <div>

                            <strong>
                                {actualCountsAsBall ? 1 : 0}
                            </strong>

                            <small>Legal balls</small>

                        </div>

                        <div>

                            <strong>0</strong>

                            <small>Wickets retained</small>

                        </div>

                    </div>

                    {actualStriker && (

                        <div className="ud-ends">

                            <div>

                                <small>Striker's end</small>

                                <strong>
                                    {getName(actualStriker)}
                                </strong>

                            </div>

                            <div>

                                <small>Non-striker's end</small>

                                <strong>
                                    {getName(actualNonStriker)}
                                </strong>

                            </div>

                        </div>

                    )}

                    {cancelled && (

                        <div className="ud-protected">

                            <ShieldCheck size={18} />

                            Original batting ends restored.
                            The cancelled ball must be replayed.

                        </div>

                    )}

                    <label
                        className="ud-label"
                        htmlFor="db-reason"
                    >
                        Reason for decision *
                    </label>

                    <textarea
                        id="db-reason"
                        rows={2}
                        maxLength={500}
                        value={reason}
                        placeholder="Enter the umpire's reason..."
                        onChange={event =>
                            updateField(
                                setReason,
                                event.target.value
                            )
                        }
                    />

                    <label
                        className="ud-label"
                        htmlFor="db-notes"
                    >
                        Additional notes (optional)
                    </label>

                    <textarea
                        id="db-notes"
                        rows={2}
                        maxLength={1000}
                        value={notes}
                        placeholder="Additional instructions..."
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
                            decisionTitle={cancelled ? "Cancel Dead Ball Delivery" : "Retain Awarded Score"}
                            reason={reason}
                            notes={notes}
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
