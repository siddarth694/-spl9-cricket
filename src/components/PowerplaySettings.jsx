import {
    Zap,
    Plus,
    Trash2,
    AlertTriangle,
    CheckCircle2,
    Shield
} from "lucide-react";

import {
    POWERPLAY_TYPES,
    validatePowerplayRules,
    getTotalPowerplayOvers
} from "../utils/tournamentRules.js";

function NumberField({
    label,
    value,
    min,
    max,
    disabled,
    onChange
}) {

    return (

        <label className="tournament-field">

            <span className="tournament-label">
                {label}
            </span>

            <input
                type="number"
                className="tournament-input"
                value={value}
                min={min}
                max={max}
                step={1}
                disabled={disabled}
                onChange={event => {

                    const value = event.target.value;

                    onChange(
                        value === ""
                            ? ""
                            : Number(value)
                    );
                }}
            />

        </label>
    );
}

function PowerplayToggle({
    checked,
    disabled,
    onChange
}) {

    return (

        <button
            type="button"
            role="switch"
            aria-label="Enable Powerplay"
            aria-checked={checked}
            disabled={disabled}
            className={`tournament-switch ${
                checked ? "enabled" : ""
            }`}
            onClick={() => onChange(!checked)}
        >

            <span className="tournament-switch-knob" />

        </button>
    );
}

export default function PowerplaySettings({
    value,
    matchRules,
    disabled = false,
    onChange
}) {

    const matchOvers =
        Number(matchRules.overs) || 0;

    const maximumFielders = Math.max(
        0,
        Number(matchRules.playingXI) - 2
    );

    const totalPowerplayOvers =
        getTotalPowerplayOvers(value);

    let validationError = "";

    try {

        validatePowerplayRules(
            value,
            matchRules
        );

    } catch (error) {

        validationError = error.message;
    }

    function updateSettings(key, nextValue) {

        if (disabled) return;

        onChange({
            ...value,
            [key]: nextValue
        });
    }

    function updatePhase(id, key, nextValue) {

        if (disabled) return;

        const phases = value.phases.map(phase => {

            if (phase.id !== id) {
                return phase;
            }

            const updated = {
                ...phase,
                [key]: nextValue
            };

            if (
                updated.type === "mandatory" &&
                updated.startOver !== "" &&
                updated.endOver !== ""
            ) {

                updated.duration = Math.max(
                    1,
                    Number(updated.endOver) -
                    Number(updated.startOver) + 1
                );
            }

            return updated;
        });

        updateSettings(
            "phases",
            phases
        );
    }

    // Find the first over not already assigned
    // to another Powerplay window.

    function getAvailableOver() {

        for (
            let over = 1;
            over <= matchOvers;
            over++
        ) {

            const occupied = value.phases.some(
                phase =>
                    over >= Number(phase.startOver) &&
                    over <= Number(phase.endOver)
            );

            if (!occupied) {
                return over;
            }
        }

        return null;
    }

    const availableOver =
        getAvailableOver();

    function addPowerplay() {

        if (
            disabled ||
            availableOver === null
        ) {
            return;
        }

        const existingNames = new Set(
            value.phases.map(phase => phase.name)
        );

        let number = 1;

        while (
            existingNames.has(
                `Powerplay ${number}`
            )
        ) {
            number++;
        }

        const newPhase = {

            id: crypto.randomUUID(),

            name: `Powerplay ${number}`,

            type: "mandatory",

            startOver: availableOver,

            endOver: availableOver,

            duration: 1,

            maxFieldersOutside: Math.max(
                0,
                Math.min(
                    2,
                    maximumFielders,
                    Number(
                        value.normalMaxFieldersOutside
                    )
                )
            )
        };

        updateSettings(
            "phases",
            [
                ...value.phases,
                newPhase
            ]
        );
    }

    function removePowerplay(id) {

        if (disabled) return;

        updateSettings(
            "phases",
            value.phases.filter(
                phase => phase.id !== id
            )
        );
    }

    const progress = matchOvers > 0
        ? Math.min(
            100,
            totalPowerplayOvers /
            matchOvers * 100
        )
        : 0;

    return (

        <section className="tournament-section powerplay-section">

            <div className="tournament-section-header">

                <div className="tournament-section-icon">

                    <Zap size={23} />

                </div>

                <div className="flex-1 min-w-0">

                    <h2 className="tournament-section-title">
                        Powerplay Rules
                    </h2>

                    <p className="tournament-description">
                        Configure fielding restrictions and
                        Powerplay phases.
                    </p>

                </div>

            </div>

            <div className="tournament-switch-row">

                <div className="tournament-switch-text">

                    <p className="tournament-switch-title">
                        Enable Powerplay
                    </p>

                    <p className="tournament-description">
                        Apply configurable Powerplay rules
                        during matches.
                    </p>

                </div>

                <PowerplayToggle
                    checked={value.enabled}
                    disabled={disabled}
                    onChange={next =>
                        updateSettings(
                            "enabled",
                            next
                        )
                    }
                />

            </div>

            {!value.enabled ? (

                <div className="powerplay-disabled">

                    <Shield size={24} />

                    <div>

                        <p className="font-semibold">
                            Powerplay disabled
                        </p>

                        <p className="tournament-description">
                            No Powerplay-specific restrictions
                            will be applied.
                            Your saved configuration is retained.
                        </p>

                    </div>

                </div>

            ) : (

                <>

                    <div className="powerplay-summary">

                        <div className="powerplay-summary-grid">

                            <div className="powerplay-stat">

                                <strong>
                                    {matchOvers}
                                </strong>

                                <span>
                                    Match Overs
                                </span>

                            </div>

                            <div className="powerplay-stat">

                                <strong>
                                    {totalPowerplayOvers}
                                </strong>

                                <span>
                                    Powerplay Overs
                                </span>

                            </div>

                            <div className="powerplay-stat">

                                <strong>
                                    {Math.max(
                                        0,
                                        matchOvers -
                                        totalPowerplayOvers
                                    )}
                                </strong>

                                <span>
                                    Normal Overs
                                </span>

                            </div>

                        </div>

                        <div
                            className="powerplay-progress"
                            role="progressbar"
                            aria-label="Powerplay overs allocation"
                            aria-valuemin={0}
                            aria-valuemax={100}
                            aria-valuenow={
                                Math.round(progress)
                            }
                        >

                            <div
                                className="powerplay-progress-fill"
                                style={{
                                    width: `${progress}%`
                                }}
                            />

                        </div>

                        <p className="tournament-description">

                            {Math.round(progress)}% of match overs
                            allocated to Powerplay.

                        </p>

                    </div>

                    <div className="mt-4">

                        <NumberField
                            label="Maximum Fielders Outside Circle — Normal Overs"
                            value={
                                value.normalMaxFieldersOutside
                            }
                            min={0}
                            max={maximumFielders}
                            disabled={disabled}
                            onChange={next =>
                                updateSettings(
                                    "normalMaxFieldersOutside",
                                    next
                                )
                            }
                        />

                    </div>

                    <div className="powerplay-phase-list">

                        {value.phases.map(
                            (phase, index) => {

                                const duration =
                                    phase.type === "mandatory"
                                        ? Math.max(
                                            0,
                                            Number(phase.endOver) -
                                            Number(phase.startOver) + 1
                                        )
                                        : Number(phase.duration);

                                return (

                                    <div
                                        className="powerplay-phase"
                                        key={phase.id}
                                    >

                                        <div className="powerplay-phase-header">

                                            <div className="flex items-center gap-2">

                                                <Zap size={18} />

                                                <span className="font-bold text-sm">
                                                    Phase {index + 1}
                                                </span>

                                            </div>

                                            {!disabled && (

                                                <button
                                                    type="button"
                                                    className="powerplay-remove"
                                                    aria-label={`Remove ${phase.name}`}
                                                    onClick={() =>
                                                        removePowerplay(
                                                            phase.id
                                                        )
                                                    }
                                                >

                                                    <Trash2 size={17} />

                                                </button>

                                            )}

                                        </div>

                                        <div className="tournament-fields">

                                            <label className="tournament-field full">

                                                <span className="tournament-label">
                                                    Powerplay Name
                                                </span>

                                                <input
                                                    type="text"
                                                    className="tournament-input"
                                                    value={phase.name}
                                                    maxLength={50}
                                                    disabled={disabled}
                                                    onChange={event =>
                                                        updatePhase(
                                                            phase.id,
                                                            "name",
                                                            event.target.value
                                                        )
                                                    }
                                                />

                                            </label>

                                            <label className="tournament-field full">

                                                <span className="tournament-label">
                                                    Powerplay Type
                                                </span>

                                                <select
                                                    className="tournament-input"
                                                    value={phase.type}
                                                    disabled={disabled}
                                                    onChange={event =>
                                                        updatePhase(
                                                            phase.id,
                                                            "type",
                                                            event.target.value
                                                        )
                                                    }
                                                >

                                                    {POWERPLAY_TYPES.map(
                                                        option => (

                                                            <option
                                                                key={option.value}
                                                                value={option.value}
                                                            >

                                                                {option.label}

                                                            </option>
                                                        )
                                                    )}

                                                </select>

                                            </label>

                                            <NumberField
                                                label={
                                                    phase.type === "mandatory"
                                                        ? "Start Over"
                                                        : "Earliest Start Over"
                                                }
                                                value={phase.startOver}
                                                min={1}
                                                max={matchOvers}
                                                disabled={disabled}
                                                onChange={next =>
                                                    updatePhase(
                                                        phase.id,
                                                        "startOver",
                                                        next
                                                    )
                                                }
                                            />

                                            <NumberField
                                                label={
                                                    phase.type === "mandatory"
                                                        ? "End Over"
                                                        : "Latest Finish Over"
                                                }
                                                value={phase.endOver}
                                                min={1}
                                                max={matchOvers}
                                                disabled={disabled}
                                                onChange={next =>
                                                    updatePhase(
                                                        phase.id,
                                                        "endOver",
                                                        next
                                                    )
                                                }
                                            />

                                            {phase.type !== "mandatory" && (

                                                <NumberField
                                                    label="Duration in Overs"
                                                    value={phase.duration}
                                                    min={1}
                                                    max={Math.max(
                                                        1,
                                                        Number(phase.endOver) -
                                                        Number(phase.startOver) + 1
                                                    )}
                                                    disabled={disabled}
                                                    onChange={next =>
                                                        updatePhase(
                                                            phase.id,
                                                            "duration",
                                                            next
                                                        )
                                                    }
                                                />

                                            )}

                                            <NumberField
                                                label="Max Fielders Outside"
                                                value={phase.maxFieldersOutside}
                                                min={0}
                                                max={Math.max(
                                                    0,
                                                    Math.min(
                                                        maximumFielders,
                                                        Number(
                                                            value.normalMaxFieldersOutside
                                                        )
                                                    )
                                                )}
                                                disabled={disabled}
                                                onChange={next =>
                                                    updatePhase(
                                                        phase.id,
                                                        "maxFieldersOutside",
                                                        next
                                                    )
                                                }
                                            />

                                        </div>

                                        <div className="powerplay-phase-info">

                                            <span>
                                                {Number.isFinite(duration)
                                                    ? duration
                                                    : 0
                                                } Powerplay Overs
                                            </span>

                                            <span>
                                                Max {phase.maxFieldersOutside}
                                                {" "}outside
                                            </span>

                                        </div>

                                        {phase.type !== "mandatory" && (

                                            <p className="tournament-description mt-3">

                                                The {
                                                    phase.type === "batting"
                                                        ? "batting"
                                                        : "bowling"
                                                } team may select the start
                                                of this Powerplay within
                                                the configured window.

                                            </p>

                                        )}

                                    </div>
                                );
                            }
                        )}

                    </div>

                    {!disabled && (

                        <button
                            type="button"
                            className="powerplay-add"
                            disabled={
                                availableOver === null
                            }
                            onClick={addPowerplay}
                        >

                            <Plus size={19} />

                            Add Powerplay Phase

                        </button>

                    )}

                    {validationError ? (

                        <div
                            className="powerplay-validation error"
                            role="alert"
                        >

                            <AlertTriangle
                                size={19}
                                className="shrink-0"
                            />

                            <span>
                                {validationError}
                            </span>

                        </div>

                    ) : (

                        <div className="powerplay-validation success">

                            <CheckCircle2
                                size={19}
                                className="shrink-0"
                            />

                            <span>
                                Powerplay configuration is valid.
                            </span>

                        </div>

                    )}

                </>
            )}

        </section>
    );
}