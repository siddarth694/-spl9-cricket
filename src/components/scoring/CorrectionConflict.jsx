
import { useState } from "react";

import {
    ArrowLeft,
    AlertTriangle,
    ArrowLeftRight,
    Users,
    Pencil,
    History,
    Trash2,
    Undo2,
    CheckCircle2,
    ChevronRight
} from "lucide-react";

import {
    RESOLUTION_ACTIONS as ACTIONS,
    getResolutionOptions,
    resolveCorrectionConflict,
    undoLastResolution
} from "../../utils/correctionResolver";

import {
    replayValidatedEvents
} from "../../utils/scoringValidation";

import {
    getCurrentInnings,
    getEligibleBatters,
    getEligibleBowlers
} from "../../utils/inningsEngine";

import AdvancedDeliveryFields from "./AdvancedDeliveryFields";

import "../../styles/correctionConflict.css";

const selectionTypes = [
    "select-openers",
    "select-batter",
    "select-bowler"
];

const actionDetails = {
    [ACTIONS.CONFIRM_PARTICIPANTS]: {
        title: "Confirm actual participants",
        description: "Use the participants expected by the corrected history.",
        icon: Users
    },

    [ACTIONS.INSERT_STRIKE_CHANGE]: {
        title: "Authorized strike change",
        description: "Preserve the recorded batting ends using an umpire decision.",
        icon: ArrowLeftRight
    },

    [ACTIONS.EDIT_DELIVERY]: {
        title: "Edit conflicting delivery",
        description: "Correct runs, extras, dismissal or participants.",
        icon: Pencil
    },

    [ACTIONS.EDIT_SELECTION]: {
        title: "Correct earlier player selection",
        description: "Review opening players, incoming batter or bowler.",
        icon: History
    },

    [ACTIONS.INSERT_SELECTION]: {
        title: "Insert missing player selection",
        description: "Select the required batter or bowler.",
        icon: Users
    },

    [ACTIONS.REMOVE_EVENT]: {
        title: "Remove invalid selection",
        description: "Remove the conflicting player selection only.",
        icon: Trash2
    },

    [ACTIONS.REMOVE_INVALID_TAIL]: {
        title: "Remove events after match ended",
        description: "Remove subsequent events with explicit approval.",
        icon: Trash2
    }
};

function clone(value) {
    return structuredClone(value);
}

function PlayerButtons({
    players,
    selected,
    onSelect
}) {
    return (
        <div className="hc-player-options">
            {players.map(player => {

                const id =
                    player.playerId ?? player.id;

                return (
                    <button
                        key={id}
                        className={
                            selected === id
                                ? "active"
                                : ""
                        }
                        onClick={() => onSelect(id)}
                    >
                        {player.name}
                    </button>
                );
            })}

            {!players.length && (
                <p className="hc-help">
                    No eligible players available.
                </p>
            )}
        </div>
    );
}

export default function CorrectionConflict({
    match,
    resolution,
    onChange,
    onBack,
    onContinue
}) {
    const [action, setAction] = useState("");
    const [reason, setReason] = useState("");
    const [approved, setApproved] = useState(false);
    const [removeApproved, setRemoveApproved] =
        useState(false);

    const [targetIndex, setTargetIndex] =
        useState(null);

    const [selection, setSelection] =
        useState(null);

    const [draft, setDraft] = useState(null);
    const [error, setError] = useState("");

    const conflict = resolution.conflict;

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

    function resetForm() {
        setAction("");
        setReason("");
        setApproved(false);
        setRemoveApproved(false);
        setTargetIndex(null);
        setSelection(null);
        setDraft(null);
        setError("");
    }

    const options = getResolutionOptions(resolution);

    const historicalSelections =
        resolution.proposedEvents
            .map((event, index) => ({
                event,
                index
            }))
            .filter(item =>
                selectionTypes.includes(item.event.type) &&
                item.index <= (conflict?.eventIndex ?? -1)
            );

    const availableOptions = [...options];

    if (
        conflict &&
        conflict.category !== "match-ended" &&
        historicalSelections.length &&
        !availableOptions.includes(ACTIONS.EDIT_SELECTION)
    ) {
        availableOptions.push(ACTIONS.EDIT_SELECTION);
    }

    function chooseAction(type) {
        resetForm();
        setAction(type);

        const index = conflict.eventIndex;

        if (type === ACTIONS.EDIT_DELIVERY) {
            setTargetIndex(index);

            const event =
                resolution.proposedEvents[index];

            setDraft({
                ...clone(event),
                deliveryType:
                    event.deliveryType ?? "normal",
                runs: event.runs ?? 0,
                completedRuns:
                    event.completedRuns ??
                    (event.boundary ? 0 : event.runs ?? 0),
                boundary: event.boundary ?? null,
                noBallRunsType:
                    event.noBallRunsType ?? "bat"
            });
        }

        if (type === ACTIONS.INSERT_SELECTION) {
            setTargetIndex(index);

            const requiredTypes = {
                "awaiting-openers": "select-openers",
                "awaiting-batter": "select-batter",
                "awaiting-bowler": "select-bowler"
            };

            setSelection({
                type: requiredTypes[
                    conflict.requiredAction
                ]
            });
        }
    }

    function chooseHistoricalSelection(index) {
        const event =
            resolution.proposedEvents[index];

        setTargetIndex(index);
        setSelection(clone(event));
        setApproved(false);
        setError("");
    }

    function updateSelection(field, value) {
        setSelection(old => ({
            ...old,
            [field]: value
        }));

        setApproved(false);
    }

    function getSelectionContext() {
        if (targetIndex === null) return null;

        const replay = replayValidatedEvents(
            match,
            resolution.proposedEvents.slice(
                0,
                targetIndex
            )
        );

        if (!replay.success) return null;

        return getCurrentInnings(replay.state);
    }

    const selectionInnings =
        selection ? getSelectionContext() : null;

    const battingPlayers = selectionInnings
        ? Object.values(selectionInnings.batting)
        : [];

    const bowlingPlayers = selectionInnings
        ? Object.values(selectionInnings.bowling)
        : [];

    function applyResolution() {
        try {
            if (!action) {
                throw new Error(
                    "Select a resolution action."
                );
            }

            if (reason.trim().length < 3) {
                throw new Error(
                    "Enter a valid resolution reason."
                );
            }

            if (!approved) {
                throw new Error(
                    "Confirm the resolution first."
                );
            }

            const request = {
                type: action,
                reason: reason.trim(),
                confirmed: true
            };

            if (targetIndex !== null) {
                request.eventIndex = targetIndex;
            }

            if (action === ACTIONS.EDIT_DELIVERY) {
                const original =
                    resolution.proposedEvents[targetIndex];

                const changes = {};

                for (const key of [
                    "deliveryType",
                    "runs",
                    "completedRuns",
                    "boundary",
                    "noBallRunsType",
                    "wicket",
                    "shot",
                    "participants"
                ]) {
                    if (
                        draft[key] !== undefined &&
                        JSON.stringify(draft[key]) !==
                        JSON.stringify(original[key])
                    ) {
                        changes[key] = clone(draft[key]);
                    }
                }

                if (!Object.keys(changes).length) {
                    throw new Error(
                        "No delivery changes supplied."
                    );
                }

                request.changes = changes;
            }

            if ([
                ACTIONS.EDIT_SELECTION,
                ACTIONS.INSERT_SELECTION
            ].includes(action)) {

                if (!selection) {
                    throw new Error(
                        "Complete the player selection."
                    );
                }

                request.selection = selection;
            }

            if (
                action === ACTIONS.REMOVE_INVALID_TAIL
            ) {
                if (!removeApproved) {
                    throw new Error(
                        "Approve removal of subsequent events."
                    );
                }

                request.confirmRemoval = true;
            }

            const revised = resolveCorrectionConflict({
                match,
                session: resolution,
                action: request
            });

            onChange(revised);
            resetForm();

        } catch (error) {
            setError(error.message);
        }
    }

    function undoResolution() {
        try {
            const revised = undoLastResolution({
                match,
                session: resolution
            });

            onChange(revised);
            resetForm();

        } catch (error) {
            setError(error.message);
        }
    }

    function updateDeliveryType(type) {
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

        setApproved(false);
    }

    function updateRuns(runs, boundary = null) {
        setDraft(old => ({
            ...old,
            runs,
            completedRuns: boundary ? 0 : runs,
            boundary
        }));

        setApproved(false);
    }

    const specialDelivery = [
        "dead-ball",
        "before-delivery"
    ].includes(draft?.deliveryType);

    const sixAllowed =
        draft?.deliveryType === "normal" ||
        (
            draft?.deliveryType === "no-ball" &&
            draft?.noBallRunsType === "bat"
        );

    // ========================================
    // ALL CONFLICTS RESOLVED
    // ========================================

    if (resolution.success && resolution.canApply) {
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
                        <h2>Correction ready</h2>
                        <p>Replay completed successfully</p>
                    </div>
                </div>

                <div className="cc-success">
                    <CheckCircle2 size={56} />

                    <h2>All conflicts resolved</h2>

                    <p>
                        The revised history is valid.
                        Your active match has not been changed.
                    </p>

                    <strong>
                        {resolution.resolutions.length}
                        {" resolution actions"}
                    </strong>
                </div>

                {resolution.resolutions.length > 0 && (
                    <button
                        className="v3-secondary"
                        onClick={undoResolution}
                    >
                        <Undo2 size={17} />
                        Undo last resolution
                    </button>
                )}

                {error && (
                    <div className="hc-warning">
                        {error}
                    </div>
                )}

                <button
                    className="hc-primary"
                    onClick={() => onContinue(resolution)}
                >
                    Review corrected score
                    <ChevronRight size={19} />
                </button>

            </section>
        );
    }

    if (!conflict) {
        return (
            <section className="hc-screen">
                <div className="hc-warning">
                    Invalid correction session.
                </div>

                <button
                    className="v3-secondary"
                    onClick={onBack}
                >
                    Return to editor
                </button>
            </section>
        );
    }

    // ========================================
    // ACTIVE CONFLICT
    // ========================================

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
                    <h2>Resolve Conflict</h2>

                    <p>
                        {resolution.resolutions.length}
                        {" actions completed"}
                    </p>
                </div>

                <AlertTriangle size={24} />

            </div>

            <div className="hc-scroll">

                <div className="cc-alert">

                    <small>
                        INNINGS {conflict.inningsNumber}
                        {" · EVENT "}
                        {conflict.eventIndex + 1}
                    </small>

                    <h3>
                        {conflict.category
                            .replaceAll("-", " ")}
                    </h3>

                    <p>{conflict.message}</p>

                    <strong>
                        {conflict.score?.runs ?? 0}
                        /
                        {conflict.score?.wickets ?? 0}
                        {" · "}
                        {conflict.score?.overs ?? "0.0"}
                        {" overs"}
                    </strong>

                </div>

                {conflict.participantDifferences?.length > 0 && (
                    <div className="hc-section">

                        <h3>Participant differences</h3>

                        {conflict.participantDifferences.map(
                            difference => (

                            <div
                                className="cc-difference"
                                key={difference.field}
                            >

                                <small>
                                    {{
                                        strikerId: "Striker",
                                        nonStrikerId: "Non-striker",
                                        bowlerId: "Bowler"
                                    }[difference.field] ??
                                        difference.field}
                                </small>

                                <div className="cc-compare">

                                    <div>
                                        <small>Recorded</small>
                                        <strong>
                                            {playerName(
                                                difference.recorded
                                            )}
                                        </strong>
                                    </div>

                                    <ArrowLeftRight size={18} />

                                    <div>
                                        <small>Expected</small>
                                        <strong>
                                            {playerName(
                                                difference.expected
                                            )}
                                        </strong>
                                    </div>

                                </div>

                            </div>
                        ))}

                    </div>
                )}

                <div className="hc-section">

                    <h3>Choose resolution</h3>

                    {availableOptions.map(type => {

                        const details = actionDetails[type];

                        if (!details) return null;

                        const Icon = details.icon;

                        return (
                            <button
                                key={type}
                                className={
                                    "cc-action " +
                                    (action === type
                                        ? "active"
                                        : "")
                                }
                                onClick={() =>
                                    chooseAction(type)
                                }
                            >

                                <Icon size={20} />

                                <div>
                                    <strong>
                                        {details.title}
                                    </strong>

                                    <small>
                                        {details.description}
                                    </small>
                                </div>

                                <ChevronRight size={17} />

                            </button>
                        );
                    })}

                    {!availableOptions.length && (
                        <p className="hc-help">
                            This conflict has no supported
                            resolution action yet. Return
                            to the original correction.
                        </p>
                    )}

                </div>

                {/* EARLIER PLAYER SELECTION */}

                {action === ACTIONS.EDIT_SELECTION && (
                    <div className="hc-section">

                        <h3>Select historical event</h3>

                        {historicalSelections.map(
                            ({ event, index }) => (

                            <button
                                key={index}
                                className={
                                    "cc-action " +
                                    (targetIndex === index
                                        ? "active"
                                        : "")
                                }
                                onClick={() =>
                                    chooseHistoricalSelection(index)
                                }
                            >
                                <History size={17} />

                                <div>
                                    <strong>
                                        Event {index + 1}
                                        {" · "}
                                        {event.type.replaceAll("-", " ")}
                                    </strong>

                                    <small>
                                        {event.type === "select-openers"
                                            ? [
                                                playerName(event.strikerId),
                                                playerName(event.nonStrikerId),
                                                playerName(event.bowlerId)
                                            ].join(" · ")
                                            : playerName(event.playerId)}
                                    </small>
                                </div>
                            </button>

                        ))}

                    </div>
                )}

                {/* PLAYER SELECTION FORM */}

                {selection && (
                    <div className="hc-section">

                        <h3>Correct player selection</h3>

                        {!selectionInnings && (
                            <div className="hc-warning">
                                Earlier history must be
                                resolved before this
                                selection can be changed.
                            </div>
                        )}

                        {selectionInnings &&
                            selection.type === "select-openers" && (
                            <>

                                <h3>Opening striker</h3>

                                <PlayerButtons
                                    players={battingPlayers.filter(
                                        player =>
                                            player.playerId !==
                                            selection.nonStrikerId
                                    )}
                                    selected={selection.strikerId}
                                    onSelect={id =>
                                        updateSelection("strikerId", id)
                                    }
                                />

                                <h3>Opening non-striker</h3>

                                <PlayerButtons
                                    players={battingPlayers.filter(
                                        player =>
                                            player.playerId !==
                                            selection.strikerId
                                    )}
                                    selected={selection.nonStrikerId}
                                    onSelect={id =>
                                        updateSelection("nonStrikerId", id)
                                    }
                                />

                                <h3>Opening bowler</h3>

                                <PlayerButtons
                                    players={bowlingPlayers}
                                    selected={selection.bowlerId}
                                    onSelect={id =>
                                        updateSelection("bowlerId", id)
                                    }
                                />

                            </>
                        )}

                        {selectionInnings &&
                            selection.type === "select-batter" && (
                            <>

                                <h3>Incoming batter</h3>

                                <PlayerButtons
                                    players={
                                        getEligibleBatters(
                                            selectionInnings
                                        )
                                    }
                                    selected={selection.playerId}
                                    onSelect={id =>
                                        updateSelection("playerId", id)
                                    }
                                />

                            </>
                        )}

                        {selectionInnings &&
                            selection.type === "select-bowler" && (
                            <>

                                <h3>Next bowler</h3>

                                <PlayerButtons
                                    players={
                                        getEligibleBowlers(
                                            match,
                                            selectionInnings
                                        )
                                    }
                                    selected={selection.playerId}
                                    onSelect={id =>
                                        updateSelection("playerId", id)
                                    }
                                />

                            </>
                        )}

                    </div>
                )}

                {/* CONFLICTING DELIVERY EDITOR */}

                {action === ACTIONS.EDIT_DELIVERY && draft && (
                    <>

                        <div className="hc-section">

                            <h3>Delivery type</h3>

                            <div className="hc-options">

                                {[
                                    ["normal", "Normal"],
                                    ["wide", "Wide"],
                                    ["no-ball", "No-ball"],
                                    ["bye", "Bye"],
                                    ["leg-bye", "Leg bye"],
                                    ["dead-ball", "Dead ball"],
                                    ["before-delivery", "Before delivery"]
                                ].map(([value, label]) => (

                                    <button
                                        key={value}
                                        className={
                                            draft.deliveryType === value
                                                ? "active"
                                                : ""
                                        }
                                        onClick={() =>
                                            updateDeliveryType(value)
                                        }
                                    >
                                        {label}
                                    </button>

                                ))}

                            </div>

                            {draft.deliveryType === "no-ball" && (
                                <>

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
                                                onClick={() => {
                                                    setDraft(old => ({
                                                        ...old,
                                                        noBallRunsType: value,
                                                        runs: 0,
                                                        completedRuns: 0,
                                                        boundary: null
                                                    }));

                                                    setApproved(false);
                                                }}
                                            >
                                                {label}
                                            </button>

                                        ))}

                                    </div>

                                </>
                            )}

                            {!specialDelivery && (
                                <>

                                    <h3>Completed running runs</h3>

                                    <div className="hc-runs">

                                        {[0, 1, 2, 3, 4, 5, 6, 7]
                                            .map(runs => (

                                            <button
                                                key={runs}
                                                className={
                                                    !draft.boundary &&
                                                    draft.runs === runs
                                                        ? "active"
                                                        : ""
                                                }
                                                onClick={() =>
                                                    updateRuns(runs)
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
                                        aria-label="Completed runs"
                                        value={draft.completedRuns}
                                        onChange={event => {

                                            const runs = Number(
                                                event.target.value
                                            );

                                            if (
                                                Number.isInteger(runs) &&
                                                runs >= 0 &&
                                                runs <= 100
                                            ) {
                                                updateRuns(runs);
                                            }
                                        }}
                                    />

                                    <h3>Boundary allowance</h3>

                                    <div className="hc-options">

                                        <button
                                            className={
                                                draft.boundary === 4
                                                    ? "active"
                                                    : ""
                                            }
                                            onClick={() =>
                                                updateRuns(4, 4)
                                            }
                                        >
                                            FOUR
                                        </button>

                                        <button
                                            disabled={!sixAllowed}
                                            className={
                                                draft.boundary === 6
                                                    ? "active"
                                                    : ""
                                            }
                                            onClick={() =>
                                                updateRuns(6, 6)
                                            }
                                        >
                                            SIX
                                        </button>

                                    </div>

                                </>
                            )}

                        </div>

                        <AdvancedDeliveryFields
                            key={`${resolution.revision}-${targetIndex}`}
                            match={match}
                            original={
                                resolution.proposedEvents[targetIndex]
                            }
                            draft={draft}
                            setDraft={update => {
                                setDraft(update);
                                setApproved(false);
                            }}
                            inningsNumber={
                                conflict.inningsNumber
                            }
                        />

                    </>
                )}

                {/* DESTRUCTIVE ACTION WARNING */}

                {action === ACTIONS.REMOVE_INVALID_TAIL && (
                    <div className="cc-danger">

                        <h3>
                            Remove {
                                resolution.proposedEvents.length -
                                conflict.eventIndex
                            } subsequent events?
                        </h3>

                        <p>
                            These events occurred after the
                            corrected match result. They
                            will be excluded from the
                            revised history but retained
                            in the correction audit.
                        </p>

                        <label className="cc-checkbox">
                            <input
                                type="checkbox"
                                checked={removeApproved}
                                onChange={event =>
                                    setRemoveApproved(
                                        event.target.checked
                                    )
                                }
                            />

                            I approve removing these events.
                        </label>

                    </div>
                )}

                {/* CONFIRMATION */}

                {action && (
                    <div className="hc-section">

                        <h3>Resolution reason</h3>

                        <textarea
                            className="v3-input"
                            value={reason}
                            maxLength={500}
                            placeholder="Explain why this correction is necessary..."
                            onChange={event => {
                                setReason(event.target.value);
                                setApproved(false);
                            }}
                        />

                        <label className="cc-checkbox">

                            <input
                                type="checkbox"
                                checked={approved}
                                onChange={event =>
                                    setApproved(
                                        event.target.checked
                                    )
                                }
                            />

                            I have verified this resolution
                            against the actual match events.

                        </label>

                    </div>
                )}

                {/* RESOLUTION HISTORY */}

                {resolution.resolutions.length > 0 && (
                    <div className="hc-section">

                        <h3>Resolution history</h3>

                        {resolution.resolutions.map(
                            (item, index) => (

                            <div
                                className="cc-log"
                                key={item.id}
                            >
                                <CheckCircle2 size={17} />

                                <div>
                                    <strong>
                                        {index + 1}. {
                                            actionDetails[item.action]?.title ??
                                            item.action
                                        }
                                    </strong>

                                    <small>
                                        {item.reason}
                                    </small>
                                </div>
                            </div>

                        ))}

                        <button
                            className="v3-secondary"
                            onClick={undoResolution}
                        >
                            <Undo2 size={17} />
                            Undo last resolution
                        </button>

                    </div>
                )}

                {error && (
                    <div
                        className="hc-warning"
                        role="alert"
                    >
                        <AlertTriangle size={18} />
                        <span>{error}</span>
                    </div>
                )}

            </div>

            <button
                className="hc-primary"
                disabled={
                    !action ||
                    !approved ||
                    reason.trim().length < 3 ||
                    (
                        action === ACTIONS.REMOVE_INVALID_TAIL &&
                        !removeApproved
                    ) ||
                    (
                        [
                            ACTIONS.EDIT_SELECTION,
                            ACTIONS.INSERT_SELECTION
                        ].includes(action) &&
                        !selectionInnings
                    )
                }
                onClick={applyResolution}
            >
                Confirm resolution
                <ChevronRight size={19} />
            </button>

        </section>
    );
}
