import { SEASON_NUMBER } from "../utils/season.js";
import {
    useEffect,
    useState
} from "react";

import { Link } from "react-router-dom";

import {
    motion,
    useReducedMotion
} from "motion/react";

import {
    Trophy,
    Settings2,
    Target,
    Calculator,
    CircleDot,
    CloudRain,
    Sparkles,
    Save,
    RotateCcw,
    RefreshCw,
    ShieldCheck,
    Eye,
    Radio,
    WifiOff,
    AlertTriangle,
    CheckCircle2,
    LoaderCircle,
    ArrowLeft
} from "lucide-react";

import {
    useTournament
} from "../context/TournamentContext.jsx";

import {
    useTheme
} from "../context/ThemeContext.jsx";

import {
    TOURNAMENT_FORMATS,
    PLAYOFF_FORMATS,
    TIE_RULES,
    createDefaultTournament,
    validateTournament
} from "../utils/tournamentRules.js";

import "../styles/tournament.css";
import PowerplaySettings from "../components/PowerplaySettings.jsx";

function clone(value) {
    return JSON.parse(JSON.stringify(value));
}

function Section({
    icon: Icon,
    title,
    description,
    children
}) {

    return (
        <section className="tournament-section">

            <div className="tournament-section-header">

                <div className="tournament-section-icon">
                    <Icon size={22} />
                </div>

                <div>
                    <h2 className="tournament-section-title">
                        {title}
                    </h2>

                    <p className="tournament-description">
                        {description}
                    </p>
                </div>

            </div>

            {children}

        </section>
    );
}

function Field({
    label,
    value,
    onChange,
    disabled,
    type = "text",
    min,
    max,
    options,
    full = false
}) {

    return (
        <label
            className={`tournament-field ${
                full ? "full" : ""
            }`}
        >

            <span className="tournament-label">
                {label}
            </span>

            {options ? (

                <select
                    className="tournament-input"
                    value={value}
                    disabled={disabled}
                    onChange={event =>
                        onChange(event.target.value)
                    }
                >

                    {options.map(option => (
                        <option
                            key={option.value}
                            value={option.value}
                        >
                            {option.label}
                        </option>
                    ))}

                </select>

            ) : (

                <input
                    className="tournament-input"
                    type={type}
                    value={value}
                    min={min}
                    max={max}
                    step={type === "number" ? 1 : undefined}
                    disabled={disabled}
                    onChange={event => {

                        const next = event.target.value;

                        onChange(
                            type === "number" && next !== ""
                                ? Number(next)
                                : next
                        );
                    }}
                />

            )}

        </label>
    );
}

function Toggle({
    title,
    description,
    checked,
    disabled,
    onChange
}) {

    return (
        <div className="tournament-switch-row">

            <div className="tournament-switch-text">

                <p className="tournament-switch-title">
                    {title}
                </p>

                <p className="tournament-description">
                    {description}
                </p>

            </div>

            <button
                type="button"
                role="switch"
                aria-label={title}
                aria-checked={checked}
                disabled={disabled}
                onClick={() => onChange(!checked)}
                className={`tournament-switch ${
                    checked ? "enabled" : ""
                }`}
            >
                <span className="tournament-switch-knob" />
            </button>

        </div>
    );
}

function Alert({ type, children }) {

    const Icon = type === "success"
        ? CheckCircle2
        : AlertTriangle;

    return (
        <div
            className={`tournament-alert ${type}`}
            role={type === "error" ? "alert" : "status"}
        >

            <Icon size={20} className="shrink-0" />

            <div>{children}</div>

        </div>
    );
}

export default function TournamentSettings() {

    const {
        tournament,
        version,
        loading,
        saving,
        initialized,
        isLive,
        syncError,
        isAdmin,
        saveTournament
    } = useTournament();

    const { animationsEnabled } = useTheme();

    const reducedMotion = useReducedMotion();

    const shouldAnimate =
        animationsEnabled && !reducedMotion;

    const [draft, setDraft] = useState(
        () => clone(tournament)
    );

    const [baseVersion, setBaseVersion] =
        useState(version);

    const [dirty, setDirty] = useState(false);

    const [pendingVersion, setPendingVersion] =
        useState(null);

    const [message, setMessage] = useState("");
    const [error, setError] = useState("");

    const waitingForSync = pendingVersion !== null;

    const conflict =
        dirty &&
        version !== baseVersion &&
        !saving &&
        !waitingForSync;

    const canEdit =
        isAdmin &&
        !loading &&
        !saving &&
        !waitingForSync &&
        isLive &&
        !syncError;

    const disabled = !canEdit || conflict;

    // Keep unsaved edits safe during remote updates.

    useEffect(() => {

        if (!dirty && pendingVersion === null) {

            setDraft(clone(tournament));
            setBaseVersion(version);
        }

    }, [
        tournament,
        version,
        dirty,
        pendingVersion
    ]);

    // Wait for Firebase to confirm the saved version.

    useEffect(() => {

        if (
            pendingVersion !== null &&
            version !== null &&
            version >= pendingVersion &&
            !syncError
        ) {

            setDraft(clone(tournament));
            setBaseVersion(version);
            setDirty(false);
            setPendingVersion(null);

            setMessage(
                "Tournament settings saved and synchronized."
            );
        }

    }, [
        pendingVersion,
        version,
        tournament,
        syncError
    ]);

    // Discard private form state after logout.

    useEffect(() => {

        if (!isAdmin) {

            setDirty(false);
            setPendingVersion(null);
            setMessage("");
            setError("");
        }

    }, [isAdmin]);

    // Warn before closing the browser with unsaved edits.

    useEffect(() => {

        if (!dirty) return;

        function handleBeforeUnload(event) {
            event.preventDefault();
            event.returnValue = "";
        }

        window.addEventListener(
            "beforeunload",
            handleBeforeUnload
        );

        return () => {
            window.removeEventListener(
                "beforeunload",
                handleBeforeUnload
            );
        };

    }, [dirty]);

    function updateRoot(key, value) {

        if (disabled) return;

        setDraft(previous => ({
            ...previous,
            [key]: value
        }));

        setDirty(true);
        setMessage("");
        setError("");
    }

    function updateRule(section, key, value) {

        if (disabled) return;

        setDraft(previous => {

            const next = {
                ...previous,

                [section]: {
                    ...previous[section],
                    [key]: value
                }
            };

            function updatePowerplay(nextPowerplayRules) {

    if (disabled) return;

    setDraft(previous => ({

        ...previous,

        powerplayRules: nextPowerplayRules
    }));

    setDirty(true);
    setMessage("");
    setError("");
}

            // Smart NRR depends on NRR.

            if (
                section === "pointsRules" &&
                key === "enableNRR" &&
                value === false
            ) {

                next.features = {
                    ...next.features,
                    smartNRR: false
                };
            }

            return next;
        });

        setDirty(true);
        setMessage("");
        setError("");
    }

    function updatePowerplay(nextPowerplayRules) {

    if (disabled) return;

    setDraft(previous => ({
        ...previous,
        powerplayRules: nextPowerplayRules
    }));

    setDirty(true);
    setMessage("");
    setError("");
}


    function reloadLatest() {

        if (
            dirty &&
            !window.confirm(
                "Discard unsaved changes and reload the latest settings?"
            )
        ) {
            return;
        }

        setDraft(clone(tournament));
        setBaseVersion(version);
        setDirty(false);
        setPendingVersion(null);
        setMessage("");
        setError("");
    }

    function resetDefaults() {

        if (disabled) return;

        if (!window.confirm(
            "Restore default tournament settings in the form? Nothing will be saved until you press Save."
        )) {
            return;
        }

        setDraft(createDefaultTournament());
        setDirty(true);
        setMessage("");
        setError("");
    }

    async function handleSave() {

        setMessage("");
        setError("");

        try {

            if (!canEdit) {
                throw new Error(
                    "Administrator access and a live connection are required."
                );
            }

            if (conflict) {
                throw new Error(
                    "Reload the latest tournament settings before saving."
                );
            }

            validateTournament(draft);

            if (!window.confirm(
                initialized
                    ? "Save tournament settings?"
                    : `Initialize the Season ${SEASON_NUMBER} tournament?`
            )) {
                return;
            }

            const savedVersion =
                await saveTournament(
                    draft,
                    baseVersion
                );

            setPendingVersion(savedVersion);

        } catch (err) {

            setError(
                err.message ||
                "Unable to save tournament settings."
            );
        }
    }

    if (loading) {

        return (
            <div className="min-h-[60vh] flex flex-col items-center justify-center gap-4">

                <LoaderCircle
                    size={38}
                    className="animate-spin spl-primary"
                />

                <p className="spl-muted">
                    Loading tournament settings...
                </p>

            </div>
        );
    }

    const match = draft.matchRules;
    const points = draft.pointsRules;
    const extras = draft.extrasRules;
    const interruption = draft.interruptionRules;
    const features = draft.features;

    const featureOptions = [
        [
            "liveScores",
            "Live scores",
            "Enable live match score updates."
        ],
        [
            "playerStats",
            "Player statistics",
            "Enable match and career statistics."
        ],
        [
            "achievements",
            "Player achievements",
            "Track configurable player milestones."
        ],
        [
            "upcomingMilestones",
            "Upcoming milestones",
            "Display progress towards milestones."
        ],
        [
            "celebrations",
            "Live celebrations",
            "Allow achievement animations and popups."
        ],
        [
            "smartNRR",
            "Smart NRR calculator",
            "Calculate qualification scenarios."
        ],
        [
            "playerOfMatch",
            "Player of the Match",
            "Enable match award selection."
        ]
    ];

    return (

        <div className="tournament-page">

            <Link
                to="/"
                className="inline-flex items-center gap-2 spl-muted text-sm"
            >
                <ArrowLeft size={17} />
                Back to Dashboard
            </Link>

            <motion.header
                className="tournament-hero"
                initial={
                    shouldAnimate
                        ? { opacity: 0, y: 10 }
                        : false
                }
                animate={{ opacity: 1, y: 0 }}
                transition={{
                    duration: shouldAnimate ? 0.3 : 0
                }}
            >

                <div className="tournament-hero-content">

                    <p className="tournament-eyebrow">
                        SPL Cricket Management
                    </p>

                    <div className="flex items-center gap-3 mt-4">

                        <Trophy
                            size={34}
                            className="text-yellow-400 shrink-0"
                        />

                        <h1 className="text-2xl sm:text-4xl font-black">
                            Tournament Settings
                        </h1>

                    </div>

                    <p className="text-sm text-green-100 mt-3 max-w-xl">
                        Configure competition rules, match formats,
                        scoring preferences and advanced cricket features.
                    </p>

                    <div className="flex flex-wrap gap-3 mt-5 text-xs">

                        <span className="rounded-full bg-white/10 px-3 py-2">
                            Season {draft.season}
                        </span>

                        <span className="rounded-full bg-white/10 px-3 py-2">
                            {draft.shortName || "SPL"}
                        </span>

                        <span className="rounded-full bg-white/10 px-3 py-2">
                            {isAdmin ? "Admin Mode" : "Spectator Mode"}
                        </span>

                    </div>

                </div>

            </motion.header>

            <div className="tournament-status">

                {isLive && !syncError ? (

                    <span
                        className="flex items-center gap-2 font-bold"
                        style={{ color: "var(--spl-success)" }}
                    >
                        <Radio size={17} />
                        LIVE
                    </span>

                ) : (

                    <span
                        className="flex items-center gap-2"
                        style={{ color: "var(--spl-warning)" }}
                    >
                        <WifiOff size={17} />
                        Offline
                    </span>

                )}

                <span className="spl-muted">
                    {initialized
                        ? `Settings version ${version}`
                        : "Not initialized"}
                </span>

                <span className="ml-auto flex items-center gap-2">

                    {isAdmin
                        ? <ShieldCheck size={17} />
                        : <Eye size={17} />
                    }

                    {isAdmin
                        ? "Administrator"
                        : "Read-only"
                    }

                </span>

            </div>

            {!initialized && (

                <Alert type="warning">

                    {isAdmin
                        ? "Review the default rules and save to initialize the tournament."
                        : "The tournament has not been initialized. Showing proposed default rules."
                    }

                </Alert>

            )}

            {syncError && (

                <Alert type="error">
                    {isAdmin
                        ? syncError
                        : "Unable to synchronize tournament settings."
                    }
                </Alert>

            )}

            {!isLive && !syncError && (

                <Alert type="warning">
                    Live connection unavailable. Editing is disabled.
                </Alert>

            )}

            {conflict && (

                <Alert type="warning">

                    Tournament settings were changed on another device.
                    Reload the latest settings before editing or saving.

                    <button
                        type="button"
                        className="spl-button mt-3"
                        onClick={reloadLatest}
                    >
                        <RefreshCw size={16} />
                        Reload Latest
                    </button>

                </Alert>

            )}

            {message && (
                <Alert type="success">
                    {message}
                </Alert>
            )}

            {error && (
                <Alert type="error">
                    {error}
                </Alert>
            )}

            <div className="tournament-grid">

                {/* TOURNAMENT IDENTITY */}

                <Section
                    icon={Trophy}
                    title="Tournament Identity"
                    description="League information and competition format."
                >

                    <div className="tournament-fields">

                        <Field
                            label="Tournament Name"
                            value={draft.name}
                            full
                            disabled={disabled}
                            onChange={value =>
                                updateRoot("name", value)
                            }
                        />

                        <Field
                            label="Short Name"
                            value={draft.shortName}
                            disabled={disabled}
                            onChange={value =>
                                updateRoot("shortName", value)
                            }
                        />

                        <Field
                            label="Season"
                            value={draft.season}
                            type="number"
                            disabled
                        />

                        <Field
                            label="Tournament Format"
                            value={draft.format}
                            options={TOURNAMENT_FORMATS}
                            full
                            disabled={disabled}
                            onChange={value =>
                                updateRoot("format", value)
                            }
                        />

                        <Field
                            label="Playoff Format"
                            value={draft.playoffFormat}
                            options={PLAYOFF_FORMATS}
                            full
                            disabled={disabled}
                            onChange={value =>
                                updateRoot("playoffFormat", value)
                            }
                        />

                    </div>

                </Section>

                {/* MATCH CONFIGURATION */}

                <Section
                    icon={Settings2}
                    title="Match Configuration"
                    description="Default match rules for future fixtures."
                >

                    <div className="tournament-fields">

                        <Field
                            label="Overs per Innings"
                            type="number"
                            min={1}
                            max={50}
                            value={match.overs}
                            disabled={disabled}
                            onChange={value =>
                                updateRule(
                                    "matchRules",
                                    "overs",
                                    value
                                )
                            }
                        />

                        <Field
                            label="Max Overs per Bowler"
                            type="number"
                            min={1}
                            max={match.overs}
                            value={match.maxOversPerBowler}
                            disabled={disabled}
                            onChange={value =>
                                updateRule(
                                    "matchRules",
                                    "maxOversPerBowler",
                                    value
                                )
                            }
                        />

                        <Field
                            label="Playing Squad Size"
                            type="number"
                            min={2}
                            max={11}
                            value={match.playingXI}
                            disabled={disabled}
                            onChange={value =>
                                updateRule(
                                    "matchRules",
                                    "playingXI",
                                    value
                                )
                            }
                        />

                        <Field
                            label="Balls per Over"
                            value={match.ballsPerOver}
                            type="number"
                            disabled
                        />

                    </div>

                    <div className="mt-4">

                        <Toggle
                            title="Match-Level Overrides"
                            description="Allow different rules for individual matches."
                            checked={match.allowMatchOverrides}
                            disabled={disabled}
                            onChange={value =>
                                updateRule(
                                    "matchRules",
                                    "allowMatchOverrides",
                                    value
                                )
                            }
                        />

                    </div>

                </Section>

                {/* POINTS AND NRR */}

                <Section
                    icon={Calculator}
                    title="Points and Net Run Rate"
                    description="League standings and tie resolution."
                >

                    <div className="tournament-fields">

                        {[
                            ["win", "Win Points"],
                            ["loss", "Loss Points"],
                            ["tie", "Tie Points"],
                            ["noResult", "No Result Points"]
                        ].map(([key, label]) => (

                            <Field
                                key={key}
                                label={label}
                                type="number"
                                min={0}
                                max={100}
                                value={points[key]}
                                disabled={disabled}
                                onChange={value =>
                                    updateRule(
                                        "pointsRules",
                                        key,
                                        value
                                    )
                                }
                            />

                        ))}

                        <Field
                            label="Tie Resolution"
                            value={points.tieResolution}
                            options={TIE_RULES}
                            full
                            disabled={disabled}
                            onChange={value =>
                                updateRule(
                                    "pointsRules",
                                    "tieResolution",
                                    value
                                )
                            }
                        />

                    </div>

                    <div className="mt-4">

                        <Toggle
                            title="Net Run Rate"
                            description="Enable NRR calculations for league standings."
                            checked={points.enableNRR}
                            disabled={disabled}
                            onChange={value =>
                                updateRule(
                                    "pointsRules",
                                    "enableNRR",
                                    value
                                )
                            }
                        />

                    </div>

                </Section>

                {/* EXTRAS */}

                <Section
                    icon={CircleDot}
                    title="Extras and Delivery Rules"
                    description="Configure wide, no-ball and extra-run rules."
                >

                    <div className="tournament-fields">

                        <Field
                            label="Wide Penalty Runs"
                            type="number"
                            min={1}
                            max={10}
                            value={extras.wideRuns}
                            disabled={disabled}
                            onChange={value =>
                                updateRule(
                                    "extrasRules",
                                    "wideRuns",
                                    value
                                )
                            }
                        />

                        <Field
                            label="No-Ball Penalty Runs"
                            type="number"
                            min={1}
                            max={10}
                            value={extras.noBallRuns}
                            disabled={disabled}
                            onChange={value =>
                                updateRule(
                                    "extrasRules",
                                    "noBallRuns",
                                    value
                                )
                            }
                        />

                    </div>

                    <div className="mt-4">

                        {[
                            [
                                "wideExtraBall",
                                "Extra Ball for Wide",
                                "Wide does not count as a legal delivery."
                            ],
                            [
                                "noBallExtraBall",
                                "Extra Ball for No-Ball",
                                "No-ball does not count as a legal delivery."
                            ],
                            [
                                "freeHit",
                                "Free Hit",
                                "Enable free hit after a no-ball."
                            ],
                            [
                                "byes",
                                "Byes",
                                "Allow bye scoring."
                            ],
                            [
                                "legByes",
                                "Leg Byes",
                                "Allow leg-bye scoring."
                            ]
                        ].map(([key, title, description]) => (

                            <Toggle
                                key={key}
                                title={title}
                                description={description}
                                checked={extras[key]}
                                disabled={disabled}
                                onChange={value =>
                                    updateRule(
                                        "extrasRules",
                                        key,
                                        value
                                    )
                                }
                            />

                        ))}

                    </div>

                </Section>

                {/* INTERRUPTED MATCHES */}
                {/* POWERPLAY RULES */}

<PowerplaySettings
    value={draft.powerplayRules}
    matchRules={draft.matchRules}
    disabled={disabled}
    onChange={updatePowerplay}
/>

                <Section
                    icon={CloudRain}
                    title="Interrupted Matches"
                    description="Flexible decisions for rain and other interruptions."
                >

                    {[
                        [
                            "allowResume",
                            "Resume Match",
                            "Continue from the last recorded delivery."
                        ],
                        [
                            "allowRestart",
                            "Restart Match",
                            "Restart an interrupted match from the beginning."
                        ],
                        [
                            "allowReschedule",
                            "Reschedule Match",
                            "Move the match to another date or time."
                        ],
                        [
                            "allowNoResult",
                            "Declare No Result",
                            "Allow a permanent no-result decision."
                        ]
                    ].map(([key, title, description]) => (

                        <Toggle
                            key={key}
                            title={title}
                            description={description}
                            checked={interruption[key]}
                            disabled={disabled}
                            onChange={value =>
                                updateRule(
                                    "interruptionRules",
                                    key,
                                    value
                                )
                            }
                        />

                    ))}

                </Section>

                {/* ADVANCED FEATURES */}

                <Section
                    icon={Sparkles}
                    title="Advanced Cricket Features"
                    description="Preferences for upcoming cricket modules."
                >

                    {featureOptions.map(
                        ([key, title, description]) => (

                            <Toggle
                                key={key}
                                title={title}
                                description={description}
                                checked={features[key]}
                                disabled={
                                    disabled ||
                                    (
                                        key === "smartNRR" &&
                                        !points.enableNRR
                                    )
                                }
                                onChange={value =>
                                    updateRule(
                                        "features",
                                        key,
                                        value
                                    )
                                }
                            />

                        )
                    )}

                </Section>

            </div>

            <Section
                icon={Target}
                title="Historical Rules Protection"
                description="How future matches will preserve their original rules."
            >

                <div className="text-sm spl-muted leading-relaxed space-y-2">

                    <p>
                        Tournament settings provide defaults for new matches.
                    </p>

                    <p>
                        Individual match overrides can be enabled or disabled.
                    </p>

                    <p>
                        The scoring module will save a fixed rules snapshot
                        when a match begins.
                    </p>

                    <p>
                        Future settings changes will not automatically modify
                        completed match results or historical statistics.
                    </p>

                </div>

            </Section>

            {isAdmin && (

                <div className="tournament-actions">

                    <div>

                        <p className="font-semibold text-sm">

                            {saving || waitingForSync
                                ? "Synchronizing settings..."
                                : dirty
                                    ? "Unsaved changes"
                                    : initialized
                                        ? "Settings synchronized"
                                        : "Tournament setup required"
                            }

                        </p>

                        <p className="tournament-description">
                            Changes affect the tournament module only.
                        </p>

                    </div>

                    <div className="tournament-action-buttons">

                        <button
                            type="button"
                            className="spl-button"
                            disabled={
                                saving ||
                                waitingForSync
                            }
                            onClick={reloadLatest}
                        >
                            <RefreshCw size={17} />
                            Reload
                        </button>

                        <button
                            type="button"
                            className="spl-button"
                            disabled={disabled}
                            onClick={resetDefaults}
                        >
                            <RotateCcw size={17} />
                            Defaults
                        </button>

                        <button
                            type="button"
                            className="tournament-save"
                            disabled={
                                disabled ||
                                (initialized && !dirty)
                            }
                            onClick={handleSave}
                        >

                            {saving || waitingForSync
                                ? <LoaderCircle
                                    size={19}
                                    className="animate-spin"
                                  />
                                : <Save size={19} />
                            }

                            {saving || waitingForSync
                                ? "Saving..."
                                : initialized
                                    ? "Save Settings"
                                    : "Initialize Tournament"
                            }

                        </button>

                    </div>

                </div>

            )}

            {!isAdmin && (

                <div className="tournament-status">

                    <Eye size={19} />

                    <span>
                        Spectator view — only administrators can modify tournament rules.
                    </span>

                </div>

            )}

        </div>
    );
}