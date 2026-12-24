import {
    useState,
    useMemo
} from "react";

import {
    useParams,
    Link,
    useNavigate
} from "react-router-dom";

import {
    ArrowLeft,
    ArrowRight,
    Settings2,
    Users,
    Shield,
    Trophy,
    CheckCircle2,
    AlertTriangle,
    LoaderCircle,
    Play,
    Coins,
    LockKeyhole,
    Search,
    Zap
} from "lucide-react";

import { useAuth } from "../context/AuthContext";
import { useAuction } from "../context/AuctionContext";
import { useTournament } from "../context/TournamentContext";
import { useMatches } from "../context/MatchContext";
import { useMatchSetup } from "../context/MatchSetupContext";

import PowerplaySettings from "../components/PowerplaySettings";

import {
    createSetupDraft,
    validatePlayingXI,
    validateToss,
    buildMatchSetup
} from "../utils/matchSetup";

import {
    createMatchRulesSnapshot
} from "../utils/tournamentRules";

import "../styles/tournament.css";
import "../styles/matchSetup.css";
import "../styles/simpleMatches.css";


function NumberField({
    label,
    value,
    onChange,
    min,
    max,
    disabled
}) {
    return (
        <label className="sm-field">
            <span>{label}</span>
            <input
                type="number"
                min={min}
                max={max}
                step={1}
                disabled={disabled}
                value={value}
                onChange={event =>
                    onChange(
                        event.target.value === ""
                            ? ""
                            : Number(event.target.value)
                    )
                }
            />
        </label>
    );
}

function PlayerSelection({
    team,
    squad,
    selection,
    requiredPlayers,
    onChange
}) {
    const [search, setSearch] = useState("");

    const ids = selection.playerIds;

    const filtered = squad.filter(player =>
        player.name.toLowerCase().includes(
            search.trim().toLowerCase()
        )
    );

    function toggle(id) {
        const selected = ids.includes(id);

        if (!selected && ids.length >= requiredPlayers) {
            return;
        }

        const next = selected
            ? ids.filter(item => item !== id)
            : [...ids, id];

        onChange({
            playerIds: next,
            captainId: next.includes(selection.captainId)
                ? selection.captainId : "",
            wicketkeeperId:
                next.includes(selection.wicketkeeperId)
                    ? selection.wicketkeeperId : ""
        });
    }

    return (
        <div className="sm-player-section">

            <div className="sm-selection-heading">
                <strong>{team.name}</strong>

                <span>
                    {ids.length}/{requiredPlayers}
                </span>
            </div>

            {squad.length < requiredPlayers && (
                <div className="setup-alert error">
                    Not enough players in this squad.
                </div>
            )}

            <input
                className="sm-player-search"
                placeholder="Search players..."
                value={search}
                onChange={event =>
                    setSearch(event.target.value)
                }
            />

            <div className="sm-player-actions">
                <button
                    type="button"
                    onClick={() => onChange({
                        playerIds: squad
                            .slice(0, requiredPlayers)
                            .map(p => p.id),
                        captainId: "",
                        wicketkeeperId: ""
                    })}
                >
                    Select first {requiredPlayers}
                </button>

                <button
                    type="button"
                    onClick={() => onChange({
                        playerIds: [],
                        captainId: "",
                        wicketkeeperId: ""
                    })}
                >
                    Clear
                </button>
            </div>

            <div className="sm-player-columns">
                <span>PLAYER</span>
                <span>C</span>
                <span>WK</span>
            </div>

            <div className="sm-player-list">
                {filtered.map(player => {
                    const selected = ids.includes(player.id);

                    return (
                        <div
                            key={player.id}
                            className={
                                "sm-player-row" +
                                (selected ? " selected" : "")
                            }
                        >
                            <label className="sm-player-label">
                                <input
                                    type="checkbox"
                                    checked={selected}
                                    disabled={
                                        !selected &&
                                        ids.length >= requiredPlayers
                                    }
                                    onChange={() =>
                                        toggle(player.id)
                                    }
                                />

                                <div>
                                    <strong>{player.name}</strong>
                                    <small>{player.role}</small>
                                </div>
                            </label>

                            <button
                                type="button"
                                aria-label={
                                    "Captain: " + player.name
                                }
                                aria-pressed={
                                    selection.captainId === player.id
                                }
                                disabled={!selected}
                                className={
                                    "sm-role-button" +
                                    (selection.captainId === player.id
                                        ? " active" : "")
                                }
                                onClick={() => onChange({
                                    ...selection,
                                    captainId: player.id
                                })}
                            >
                                C
                            </button>

                            <button
                                type="button"
                                aria-label={
                                    "Wicketkeeper: " + player.name
                                }
                                aria-pressed={
                                    selection.wicketkeeperId ===
                                    player.id
                                }
                                disabled={!selected}
                                className={
                                    "sm-role-button" +
                                    (selection.wicketkeeperId ===
                                        player.id
                                        ? " active" : "")
                                }
                                onClick={() => onChange({
                                    ...selection,
                                    wicketkeeperId: player.id
                                })}
                            >
                                WK
                            </button>
                        </div>
                    );
                })}

                {!filtered.length && (
                    <p className="setup-muted">
                        No matching players.
                    </p>
                )}
            </div>

            <div className="sm-role-summary">
                <span>
                    C: {squad.find(p =>
                        p.id === selection.captainId
                    )?.name || "Not selected"}
                </span>

                <span>
                    WK: {squad.find(p =>
                        p.id === selection.wicketkeeperId
                    )?.name || "Not selected"}
                </span>
            </div>
        </div>
    );
}

function SetupWizard({
    match,
    tournament,
    tournamentVersion,
    auctionVersion,
    teamA,
    teamB,
    squadA,
    squadB,
    online
}) {
    const navigate = useNavigate();

    const { starting, startMatch } = useMatchSetup();

    const [step, setStep] = useState(0);
    const [activeTeam, setActiveTeam] = useState("teamA");
    const [error, setError] = useState("");

    const [draft, setDraft] = useState(
        () => createSetupDraft(tournament)
    );

    const [baseVersions] = useState({
        match: match.version,
        tournament: tournamentVersion,
        auction: auctionVersion
    });

    const overridesAllowed =
        tournament.matchRules.allowMatchOverrides;

    const originalPP = tournament.powerplayRules;

    const [powerplayOvers, setPowerplayOvers] = useState(
        () => originalPP.enabled
            ? originalPP.phases.reduce(
                (total, phase) =>
                    total + (
                        phase.type === "mandatory"
                            ? phase.endOver - phase.startOver + 1
                            : phase.duration
                    ),
                0
            )
            : 0
    );

    const stale =
        baseVersions.match !== match.version ||
        baseVersions.tournament !== tournamentVersion ||
        baseVersions.auction !== auctionVersion;

    const rules = draft.matchRules;

    function updateRule(key, value) {
        setError("");

        setDraft(previous => {
            const next = {
                ...previous,
                matchRules: {
                    ...previous.matchRules,
                    [key]: value
                }
            };

            if (
                key === "playingXI" &&
                value !== previous.matchRules.playingXI
            ) {
                next.teamA = {
                    playerIds: [],
                    captainId: "",
                    wicketkeeperId: ""
                };

                next.teamB = {
                    playerIds: [],
                    captainId: "",
                    wicketkeeperId: ""
                };
            }

            return next;
        });
    }

    function updateTeam(key, selection) {
        setError("");
        setDraft(previous => ({
            ...previous,
            [key]: selection
        }));
    }

    function prepareDraft() {
        if (!overridesAllowed) {
            return draft;
        }

        if (
            !Number.isInteger(powerplayOvers) ||
            powerplayOvers < 0 ||
            powerplayOvers > rules.overs
        ) {
            throw new Error(
                "Powerplay overs must be between 0 and total overs."
            );
        }

        const normalLimit = Math.min(
            originalPP.normalMaxFieldersOutside,
            Math.max(0, rules.playingXI - 2)
        );

        const originalPhase = originalPP.phases.find(
            phase => phase.type === "mandatory"
        );

        const ppLimit = Math.min(
            originalPhase?.maxFieldersOutside ?? 2,
            normalLimit
        );

        return {
            ...draft,

            extrasRules: {
                ...tournament.extrasRules
            },

            powerplayRules: {
                ...originalPP,

                enabled: powerplayOvers > 0,

                normalMaxFieldersOutside: normalLimit,

                phases: powerplayOvers > 0
                    ? [{
                        id: "pp1",
                        name: "Powerplay",
                        type: "mandatory",
                        startOver: 1,
                        endOver: powerplayOvers,
                        duration: powerplayOvers,
                        maxFieldersOutside: ppLimit
                    }]
                    : []
            }
        };
    }

    function validateSettings() {
        const prepared = prepareDraft();

        createMatchRulesSnapshot(
            tournament,
            overridesAllowed
                ? {
                    matchRules: prepared.matchRules,
                    extrasRules: prepared.extrasRules,
                    powerplayRules: prepared.powerplayRules
                }
                : {},
            tournamentVersion
        );

        if (
            squadA.length < rules.playingXI ||
            squadB.length < rules.playingXI
        ) {
            throw new Error(
                "Both teams must have enough available players."
            );
        }
    }

    function validateTeam(key) {
        validatePlayingXI(
            draft[key],
            key === "teamA" ? squadA : squadB,
            rules.playingXI,
            key === "teamA" ? teamA.name : teamB.name
        );
    }

    function goTo(next) {
        setError("");
        setStep(next);
        window.scrollTo(0, 0);
    }

    function nextStep() {
        setError("");

        try {
            if (step === 0) {
                validateSettings();
                setActiveTeam("teamA");
                goTo(1);
                return;
            }

            if (step === 1) {
                validateTeam(activeTeam);

                if (activeTeam === "teamA") {
                    setActiveTeam("teamB");
                    return;
                }

                validateTeam("teamA");
                validateTeam("teamB");

                goTo(2);
            }

        } catch (exception) {
            setError(exception.message);
        }
    }

    async function handleStart() {
        if (!online || stale || starting) return;

        setError("");

        try {
            validateSettings();

            const prepared = prepareDraft();

            buildMatchSetup({
                match,
                tournament,
                tournamentVersion,
                draft: prepared,
                teamA,
                teamB,
                squadA,
                squadB
            });

            await startMatch({
                matchId: match.id,

                expectedMatchVersion:
                    baseVersions.match,

                expectedTournamentVersion:
                    baseVersions.tournament,

                expectedAuctionVersion:
                    baseVersions.auction,

                draft: prepared
            });

            navigate(
                "/matches/" + match.id + "/scoring",
                { replace: true }
            );

        } catch (exception) {
            setError(exception.message);
        }
    }

    const selectedTeam = activeTeam === "teamA"
        ? teamA : teamB;

    const selectedSquad = activeTeam === "teamA"
        ? squadA : squadB;

    const tossWinner = [teamA, teamB].find(
        team => team.id === Number(draft.toss.winnerTeamId)
    );

    const otherTeam = tossWinner?.id === teamA.id
        ? teamB : teamA;

    const battingFirst = draft.toss.decision === "bat"
        ? tossWinner : otherTeam;

    const bowlingFirst = draft.toss.decision === "bowl"
        ? tossWinner : otherTeam;

    return (
        <div className="sm-setup">

            <Link to="/matches" className="setup-back">
                <ArrowLeft size={17} />
                Matches
            </Link>

            <header className="sm-setup-heading">
                <small>Match {match.matchNumber}</small>
                <h1>{teamA.name} vs {teamB.name}</h1>
            </header>

            <nav className="sm-steps">
                {["Settings", "Playing XI", "Toss"].map(
                    (label, index) => (
                        <button
                            type="button"
                            key={label}
                            disabled={index > step || starting}
                            className={
                                index === step ? "active" : ""
                            }
                            onClick={() => goTo(index)}
                        >
                            {index + 1}. {label}
                        </button>
                    )
                )}
            </nav>

            {stale && (
                <div className="setup-alert error">
                    Match information changed.
                    Reload before starting.
                </div>
            )}

            {!online && (
                <div className="setup-alert error">
                    Live database connection unavailable.
                </div>
            )}

            <fieldset disabled={starting}
                className="sm-setup-fieldset">

                {step === 0 && (
                    <section className="sm-setup-panel">

                        <h2>Match settings</h2>

                        {!overridesAllowed && (
                            <p className="setup-muted">
                                Tournament settings are locked.
                            </p>
                        )}

                        <div className="sm-fields">
                            <NumberField
                                label="Total overs"
                                min={1}
                                max={50}
                                value={rules.overs}
                                disabled={!overridesAllowed}
                                onChange={value =>
                                    updateRule("overs", value)
                                }
                            />

                            <NumberField
                                label="Max overs per bowler"
                                min={1}
                                max={rules.overs}
                                value={rules.maxOversPerBowler}
                                disabled={!overridesAllowed}
                                onChange={value =>
                                    updateRule(
                                        "maxOversPerBowler",
                                        value
                                    )
                                }
                            />

                            <NumberField
                                label="Players per team"
                                min={2}
                                max={11}
                                value={rules.playingXI}
                                disabled={!overridesAllowed}
                                onChange={value =>
                                    updateRule("playingXI", value)
                                }
                            />

                            <NumberField
                                label="Powerplay overs"
                                min={0}
                                max={rules.overs}
                                value={powerplayOvers}
                                disabled={!overridesAllowed}
                                onChange={value => {
                                    setPowerplayOvers(value);
                                    setError("");
                                }}
                            />
                        </div>

                        <p className="setup-muted">
                            {powerplayOvers > 0
                                ? overridesAllowed
                                    ? "Powerplay: overs 1–" +
                                        powerplayOvers
                                    : "Tournament powerplay settings"
                                : "No powerplay"}
                        </p>

                    </section>
                )}

                {step === 1 && (
                    <section className="sm-setup-panel">

                        <div className="sm-team-tabs">
                            {[
                                ["teamA", teamA],
                                ["teamB", teamB]
                            ].map(([key, team]) => (
                                <button
                                    type="button"
                                    key={key}
                                    className={
                                        activeTeam === key
                                            ? "active" : ""
                                    }
                                    onClick={() => {
                                        setActiveTeam(key);
                                        setError("");
                                    }}
                                >
                                    {team.name}
                                    <small>
                                        {draft[key].playerIds.length}
                                        /{rules.playingXI}
                                    </small>
                                </button>
                            ))}
                        </div>

                        <PlayerSelection
                            key={activeTeam}
                            team={selectedTeam}
                            squad={selectedSquad}
                            selection={draft[activeTeam]}
                            requiredPlayers={rules.playingXI}
                            onChange={selection =>
                                updateTeam(activeTeam, selection)
                            }
                        />

                    </section>
                )}

                {step === 2 && (
                    <section className="sm-setup-panel">

                        <h2>Who won the toss?</h2>

                        <div className="sm-toss-grid">
                            {[teamA, teamB].map(team => (
                                <button
                                    type="button"
                                    key={team.id}
                                    aria-pressed={
                                        tossWinner?.id === team.id
                                    }
                                    className={
                                        tossWinner?.id === team.id
                                            ? "active" : ""
                                    }
                                    onClick={() => {
                                        setError("");
                                        setDraft(previous => ({
                                            ...previous,
                                            toss: {
                                                winnerTeamId:
                                                    String(team.id),
                                                decision: ""
                                            }
                                        }));
                                    }}
                                >
                                    <Shield size={25} />
                                    {team.name}
                                </button>
                            ))}
                        </div>

                        <h3>
                            {tossWinner
                                ? tossWinner.name + " elected to"
                                : "Toss decision"}
                        </h3>

                        <div className="sm-toss-grid">
                            {["bat", "bowl"].map(decision => (
                                <button
                                    type="button"
                                    key={decision}
                                    disabled={!tossWinner}
                                    aria-pressed={
                                        draft.toss.decision === decision
                                    }
                                    className={
                                        draft.toss.decision === decision
                                            ? "active" : ""
                                    }
                                    onClick={() => {
                                        setError("");
                                        setDraft(previous => ({
                                            ...previous,
                                            toss: {
                                                ...previous.toss,
                                                decision
                                            }
                                        }));
                                    }}
                                >
                                    {decision === "bat"
                                        ? "Bat" : "Bowl"}
                                </button>
                            ))}
                        </div>

                        {tossWinner && draft.toss.decision && (
                            <div className="sm-toss-summary">
                                <div>
                                    <small>Batting first</small>
                                    <strong>
                                        {battingFirst.name}
                                    </strong>
                                </div>

                                <div>
                                    <small>Bowling first</small>
                                    <strong>
                                        {bowlingFirst.name}
                                    </strong>
                                </div>
                            </div>
                        )}

                        <div className="sm-rule-summary">
                            {rules.overs} overs
                            {" · "}
                            {rules.maxOversPerBowler} max/bowler
                            {" · "}
                            {powerplayOvers} PP overs
                        </div>

                        <p className="setup-muted">
                            Starting locks the match configuration.
                        </p>

                    </section>
                )}

            </fieldset>

            {error && (
                <div className="setup-alert error" role="alert">
                    {error}
                </div>
            )}

            <div className="sm-navigation">

                <button
                    type="button"
                    className="setup-button secondary"
                    disabled={step === 0 || starting}
                    onClick={() => {
                        if (
                            step === 1 &&
                            activeTeam === "teamB"
                        ) {
                            setActiveTeam("teamA");
                            setError("");
                        } else {
                            goTo(Math.max(0, step - 1));
                        }
                    }}
                >
                    <ArrowLeft size={17} />
                    Back
                </button>

                {step < 2 ? (
                    <button
                        type="button"
                        className="setup-button primary"
                        disabled={starting}
                        onClick={nextStep}
                    >
                        {step === 0
                            ? "Select players"
                            : activeTeam === "teamA"
                                ? "Next team"
                                : "Continue to toss"}
                        <ArrowRight size={17} />
                    </button>
                ) : (
                    <button
                        type="button"
                        className="setup-button primary"
                        disabled={
                            !online ||
                            stale ||
                            starting ||
                            !tossWinner ||
                            !draft.toss.decision
                        }
                        onClick={handleStart}
                    >
                        {starting
                            ? "Starting..."
                            : "Start Match"}
                        <Play size={18} />
                    </button>
                )}

            </div>
        </div>
    );
}


export default function MatchSetup() {

    const { matchId } = useParams();

    const { canScore, authLoading } = useAuth();

    const auction = useAuction();

    const tournamentContext = useTournament();

    const matchesContext = useMatches();

    const match = matchesContext.matches.find(
        item => item.id === matchId
    );

    if (
        authLoading ||
        auction.loading ||
        tournamentContext.loading ||
        matchesContext.loading
    ) {

        return (

            <div className="setup-empty">

                <LoaderCircle
                    size={36}
                    className="animate-spin"
                />

                <p>Loading match setup...</p>

            </div>
        );
    }

    if (!canScore) {

        return (

            <div className="setup-empty">

                <LockKeyhole size={40} />

                <h2>Administrator access required</h2>

                <Link to="/admin">Admin Login</Link>

            </div>
        );
    }

    if (
        !match ||
        !auction.databaseReady ||
        !tournamentContext.initialized
    ) {

        return (

            <div className="setup-empty">

                <AlertTriangle size={40} />

                <h2>Match setup unavailable</h2>

                <Link to="/matches">Back to Matches</Link>

            </div>
        );
    }

    if (match.status !== "scheduled") {

        return (

            <div className="setup-empty">

                <LockKeyhole size={40} />

                <h2>Match setup is locked</h2>

                <p>

                    Only scheduled matches can be configured.

                </p>

                <Link to="/matches">Back to Matches</Link>

            </div>
        );
    }

    const teamA = auction.data.teams.find(
        team => team.id === match.teamAId
    );

    const teamB = auction.data.teams.find(
        team => team.id === match.teamBId
    );

    if (!teamA || !teamB) {

        return (

            <div className="setup-empty">

                <AlertTriangle size={40} />

                <h2>Match teams unavailable</h2>

                <Link to="/matches">Back to Matches</Link>

            </div>
        );
    }

    const online =
        auction.isLive &&
        tournamentContext.isLive &&
        matchesContext.isLive &&
        !auction.syncError &&
        !tournamentContext.syncError &&
        !matchesContext.syncError &&
        !auction.saving &&
        !tournamentContext.saving &&
        !matchesContext.saving;

    return (

        <SetupWizard
            key={match.id}
            match={match}
            tournament={tournamentContext.tournament}
            tournamentVersion={tournamentContext.version}
            auctionVersion={auction.version}
            teamA={teamA}
            teamB={teamB}
            squadA={auction.getTeamPlayers(teamA.id)}
            squadB={auction.getTeamPlayers(teamB.id)}
            online={online}
        />
    );
}