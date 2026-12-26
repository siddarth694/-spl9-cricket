
import { useState, useRef } from "react";

import {
    Trophy,
    Check,
    ArrowLeft,
    ArrowRight,
    ShieldCheck,
    Users
} from "lucide-react";

import {
    getSuperOverBattingOrder,
    getSuperOverEligiblePlayers,
    validateSuperOverNomination,
    validateSuperOverNominations
} from "../../utils/superOverRules";

import {
    createSuperOverSession
} from "../../utils/superOverEngine";

import "../../styles/superOverSetup.css";

export default function SuperOverSetup({
    match,
    regularState,
    unavailablePlayerIds = [],
    initialNominations,
    onConfirm,
    onBack
}) {
    const order = getSuperOverBattingOrder(
        match,
        regularState
    );

    const teams = [
        match.playingXI.teamA,
        match.playingXI.teamB
    ];

    const orderedTeams = [
        teams.find(
            team => team.teamId === order.battingFirstTeamId
        ),
        teams.find(
            team => team.teamId === order.bowlingFirstTeamId
        )
    ];

    const [step, setStep] = useState(0);

    const [nominations, setNominations] = useState(
        () => orderedTeams.map(team => ({
            teamId: team.teamId,
            batterIds: [...(initialNominations?.find(n => n.teamId === team.teamId)?.batterIds ?? [])],
            bowlerId: initialNominations?.find(n => n.teamId === team.teamId)?.bowlerId ?? null
        }))
    );

    const [approved, setApproved] = useState(false);
    const [error, setError] = useState("");
    const [submitting, setSubmitting] = useState(false);

    const submissionLock = useRef(false);
    const screenRef = useRef(null);

    const reviewing = step === 2;

    const team = orderedTeams[step];

    const nomination = nominations[step];

    const eligiblePlayers = reviewing
        ? []
        : getSuperOverEligiblePlayers(
            match,
            team.teamId,
            unavailablePlayerIds
        );

    const eligibleIds = new Set(
        eligiblePlayers.map(player => player.id)
    );

    function changeStep(next) {
        setStep(next);
        setError("");
        setApproved(false);

        screenRef.current?.scrollIntoView({
            block: "start"
        });
    }

    function updateNomination(update) {
        setNominations(previous =>
            previous.map((item, index) =>
                index === step
                    ? update(item)
                    : item
            )
        );

        setApproved(false);
        setError("");
    }

    function toggleBatter(id) {
        if (!eligibleIds.has(id)) return;

        updateNomination(item => {
            const selected = item.batterIds.includes(id);

            if (!selected && item.batterIds.length >= 3) {
                return item;
            }

            return {
                ...item,
                batterIds: selected
                    ? item.batterIds.filter(value => value !== id)
                    : [...item.batterIds, id]
            };
        });
    }

    function selectBowler(id) {
        if (!eligibleIds.has(id)) return;

        updateNomination(item => ({
            ...item,
            bowlerId: item.bowlerId === id ? null : id
        }));
    }

    function nextStep() {
        try {
            validateSuperOverNomination({
                match,
                ...nomination,
                unavailablePlayerIds
            });

            changeStep(step + 1);

        } catch (error) {
            setError(error.message);
        }
    }

    function previousStep() {
        if (step === 0) {
            onBack();
            return;
        }

        changeStep(step - 1);
    }

    function playerName(team, id) {
        return team.players.find(
            player => player.id === id
        )?.name ?? "Not selected";
    }

    async function confirmSetup() {
        if (
            !reviewing ||
            !approved ||
            submissionLock.current
        ) {
            return;
        }

        submissionLock.current = true;
        setSubmitting(true);
        setError("");

        try {
            const validated = validateSuperOverNominations({
                match,
                nominations,
                unavailablePlayerIds
            });

            const session = createSuperOverSession({
                match,
                regularState,
                nominations: validated,
                unavailablePlayerIds
            });

            await onConfirm(session);

        } catch (error) {
            setError(error.message);
            submissionLock.current = false;
            setSubmitting(false);
        }
    }

    const canContinue =
        !reviewing &&
        nomination.batterIds.length === 3 &&
        Boolean(nomination.bowlerId);

    return (
        <section
            className="so-setup"
            ref={screenRef}
        >
            <div className="so-heading">
                <div className="so-trophy">
                    <Trophy size={30} />
                </div>

                <h2>SUPER OVER</h2>

                <p>
                    6 balls · 2 wickets · 3 batsmen
                </p>
            </div>

            <div className="so-score-grid">
                {regularState.innings.map(item => (
                    <div
                        className="so-score-card"
                        key={item.battingTeamId}
                    >
                        <span>{item.battingTeamName}</span>

                        <strong>
                            {item.runs}/{item.wickets}
                        </strong>

                        <small>
                            {item.battingTeamId ===
                                order.battingFirstTeamId
                                ? "Bats first"
                                : "Bowls first"}
                        </small>
                    </div>
                ))}
            </div>

            <div className="so-information">
                <ShieldCheck size={20} />

                <div>
                    <strong>
                        {orderedTeams[0].teamName} bats first
                    </strong>

                    <small>
                        The chasing team from the regular
                        match starts the Super Over.
                    </small>
                </div>
            </div>

            <div className="so-progress">
                {["Team 1", "Team 2", "Review"].map(
                    (label, index) => (
                        <div
                            key={label}
                            className={
                                index === step
                                    ? "active"
                                    : index < step
                                        ? "complete"
                                        : ""
                            }
                        >
                            <span>
                                {index < step
                                    ? <Check size={15} />
                                    : index + 1}
                            </span>

                            <small>{label}</small>
                        </div>
                    )
                )}
            </div>

            {!reviewing ? (
                <>
                    <div className="so-section-heading">
                        <div>
                            <h3>{team.teamName}</h3>

                            <p>Select Super Over players</p>
                        </div>

                        <span className="so-count">
                            {nomination.batterIds.length}/3 BAT
                        </span>
                    </div>

                    <div className="so-player-list">
                        {team.players.map(player => {
                            const eligible =
                                eligibleIds.has(player.id);

                            const selectedBatter =
                                nomination.batterIds.includes(
                                    player.id
                                );

                            const selectedBowler =
                                nomination.bowlerId === player.id;

                            return (
                                <div
                                    className={
                                        "so-player " +
                                        (!eligible
                                            ? "unavailable"
                                            : "")
                                    }
                                    key={player.id}
                                >
                                    <div className="so-avatar">
                                        {player.name?.[0] ?? "?"}
                                    </div>

                                    <div className="so-player-info">
                                        <strong>{player.name}</strong>

                                        <small>
                                            {!eligible
                                                ? "Unavailable"
                                                : player.id ===
                                                    team.wicketkeeperId
                                                    ? "Wicketkeeper"
                                                    : player.role ??
                                                        "Playing XI"}
                                        </small>
                                    </div>

                                    <button
                                        type="button"
                                        className={
                                            "so-role-button " +
                                            (selectedBatter
                                                ? "selected"
                                                : "")
                                        }
                                        aria-label={
                                            `Select ${player.name} as batsman`
                                        }
                                        aria-pressed={selectedBatter}
                                        disabled={
                                            !eligible ||
                                            (
                                                !selectedBatter &&
                                                nomination.batterIds.length >= 3
                                            )
                                        }
                                        onClick={() =>
                                            toggleBatter(player.id)
                                        }
                                    >
                                        BAT
                                        {selectedBatter && (
                                            <Check size={13} />
                                        )}
                                    </button>

                                    <button
                                        type="button"
                                        className={
                                            "so-role-button " +
                                            (selectedBowler
                                                ? "selected"
                                                : "")
                                        }
                                        aria-label={
                                            `Select ${player.name} as bowler`
                                        }
                                        aria-pressed={selectedBowler}
                                        disabled={!eligible}
                                        onClick={() =>
                                            selectBowler(player.id)
                                        }
                                    >
                                        BOWL
                                        {selectedBowler && (
                                            <Check size={13} />
                                        )}
                                    </button>
                                </div>
                            );
                        })}
                    </div>

                    <div className="so-selection">
                        <h3>
                            <Users size={18} />
                            Selected players
                        </h3>

                        {[0, 1, 2].map(index => (
                            <div
                                className="so-selection-row"
                                key={index}
                            >
                                <span>Batsman {index + 1}</span>

                                <strong>
                                    {playerName(
                                        team,
                                        nomination.batterIds[index]
                                    )}
                                </strong>
                            </div>
                        ))}

                        <div className="so-selection-row">
                            <span>Bowler</span>

                            <strong>
                                {playerName(
                                    team,
                                    nomination.bowlerId
                                )}
                            </strong>
                        </div>
                    </div>
                </>
            ) : (
                <>
                    <div className="so-section-heading">
                        <div>
                            <h3>Review nominations</h3>

                            <p>
                                Verify both teams before starting.
                            </p>
                        </div>
                    </div>

                    {orderedTeams.map((item, index) => (
                        <div
                            className="so-selection"
                            key={item.teamId}
                        >
                            <div className="so-review-heading">
                                <div>
                                    <h3>{item.teamName}</h3>

                                    <small>
                                        {index === 0
                                            ? "Bats first"
                                            : "Bowls first"}
                                    </small>
                                </div>

                                <button
                                    type="button"
                                    className="so-edit"
                                    disabled={submitting}
                                    onClick={() => changeStep(index)}
                                >
                                    Edit
                                </button>
                            </div>

                            {nominations[index].batterIds.map(
                                (id, position) => (
                                    <div
                                        className="so-selection-row"
                                        key={id}
                                    >
                                        <span>
                                            Batsman {position + 1}
                                        </span>

                                        <strong>
                                            {playerName(item, id)}
                                        </strong>
                                    </div>
                                )
                            )}

                            <div className="so-selection-row">
                                <span>Bowler</span>

                                <strong>
                                    {playerName(
                                        item,
                                        nominations[index].bowlerId
                                    )}
                                </strong>
                            </div>
                        </div>
                    ))}

                    <div className="so-rules">
                        <h3>Super Over rules</h3>

                        {[
                            "One over per team",
                            "Maximum two wickets",
                            "Wide and no-ball require extra deliveries",
                            "Player statistics recorded separately",
                            "Excluded from Net Run Rate",
                            "Tied Super Over requires manual decision",
                            "Regular match score remains unchanged"
                        ].map(rule => (
                            <div key={rule}>
                                <Check size={16} />
                                <span>{rule}</span>
                            </div>
                        ))}
                    </div>

                    <button
                        type="button"
                        className={
                            "so-approval " +
                            (approved ? "approved" : "")
                        }
                        aria-pressed={approved}
                        disabled={submitting}
                        onClick={() => setApproved(value => !value)}
                    >
                        <ShieldCheck size={23} />

                        <span>
                            {approved
                                ? "Nominations confirmed"
                                : "I confirm both team nominations"}
                        </span>

                        {approved && <Check size={18} />}
                    </button>
                </>
            )}

            {error && (
                <div className="so-error" role="alert">
                    {error}
                </div>
            )}

            <div className="so-actions">
                <button
                    type="button"
                    className="so-primary"
                    disabled={
                        reviewing
                            ? !approved || submitting
                            : !canContinue
                    }
                    onClick={
                        reviewing ? confirmSetup : nextStep
                    }
                >
                    {reviewing
                        ? submitting
                            ? "Initializing..."
                            : "Confirm Super Over"
                        : step === 0
                            ? `Continue to ${orderedTeams[1].teamName}`
                            : "Review nominations"}

                    {reviewing
                        ? <Check size={19} />
                        : <ArrowRight size={19} />}
                </button>

                <button
                    type="button"
                    className="so-secondary"
                    disabled={submitting}
                    onClick={previousStep}
                >
                    <ArrowLeft size={18} />

                    {step === 0 ? "Cancel setup" : "Back"}
                </button>
            </div>
        </section>
    );
}
