import {useSeason} from "../context/SeasonContext.jsx";
import {archives} from "../archive/data.js";
import {ArchiveDashboard,ArchiveStats} from "../archive/ArchiveSections.jsx";
import {rememberMatchPreview} from "../utils/liveMatchPreview.js";
import { useEffect } from "react";
import TeamShield from "../components/TeamShield.jsx";
import {dlsResultText} from "../utils/dlsDisplay.js";
import {useMatchCardPayload} from "../utils/useMatchCardPayload.js";
import {matchCardScore} from "../utils/matchCardScore.js";
import { SEASON_NUMBER } from "../utils/season.js";

import { Link } from "react-router-dom";
import { useAuction } from "../context/AuctionContext";
import { useMatches } from "../context/MatchContext";
import {
    Shield,
    ChevronRight,
    CalendarDays,
    AlertTriangle,
    Users,
    Gavel,
    Trophy
} from "lucide-react";

import {
    formatMatchDate,
    formatMatchTime
} from "../utils/matchUtils";

function TeamLogo({team}) {return <TeamShield team={team} size={36}/>;}
    function MatchRow({ match, teams }) {

        const teamById=id=>teams.find(t=>String(t.id)===String(id));
        const a = teamById(match.teamAId);
        const b = teamById(match.teamBId);

        const hasSetup = Boolean(
            match.rulesSnapshot &&
            match.playingXI &&
            match.toss
        );

        const live = match.status === "live";
        const interrupted =
            match.status === "interrupted";

        const destination = `/matches/${encodeURIComponent(match.id)}/live`;

        const payload=useMatchCardPayload(match);
        const {scoreFor,summary,situation:chase}=matchCardScore(match,payload);
        const scoreA=scoreFor(match.teamAId),scoreB=scoreFor(match.teamBId);
        const tossName=teamById(match.toss?.winnerTeamId)?.name;
        return (
            <Link
                to={destination}
                onClick={()=>rememberMatchPreview(match)}
                className="pitch-fixture"
            >
                <div className="pitch-fixture-meta">
                    <span>
                        Match {match.matchNumber}
                    </span>

                    {live ? (
                        <span className="pitch-live">
                            <i /> LIVE
                        </span>
                    ) : interrupted ? (
                        <span>Interrupted</span>
                    ) : (
                        <span>
                            {formatMatchDate(
                                match.scheduledAt
                            )}
                        </span>
                    )}
                </div>

                <div className="pitch-fixture-team">
                    <TeamLogo team={a} />
                    <strong>
                        {a?.name ||
                         match.playingXI?.teamA?.teamName ||
                         "Team " + match.teamAId}
                    </strong>{scoreA&&<span className="pitch-inline-score">{scoreA.runs}/{scoreA.wickets} <small>({scoreA.overs})</small></span>}
                </div>

                <div className="pitch-fixture-team">
                    <TeamLogo team={b} />
                    <strong>
                        {b?.name ||
                         match.playingXI?.teamB?.teamName ||
                         "Team " + match.teamBId}
                    </strong>{scoreB&&<span className="pitch-inline-score">{scoreB.runs}/{scoreB.wickets} <small>({scoreB.overs})</small></span>}
                </div>

                {(live||interrupted)&&tossName&&match.toss?.decision&&<small>{tossName} elected to {match.toss.decision}</small>}
                <div className="pitch-fixture-footer">
                    <span>
                        {dlsResultText(match.result) ?? (match.result?.winnerTeamName
                            ? match.result.winnerTeamName +
                              " won"
                            : match.status === "noResult"
                            ? "No result"
                            : live
                            ? (chase || (summary ? "Live score" : "Waiting for live score…"))
                            : interrupted
                            ? (chase || "Match interrupted")
                            : formatMatchTime(
                                match.scheduledAt
                              ))}
                    </span>

                    <ChevronRight size={17} />
                </div>
            </Link>
        );
    }

    function Section({ title, to, children }) {
        return (
            <section className="pitch-section">
                <div className="pitch-section-heading">
                    <h2>{title}</h2>

                    {to && (
                        <Link to={to}>
                            View all
                            <ChevronRight size={15} />
                        </Link>
                    )}
                </div>

                {children}
            </section>
        );
    }

export default function Dashboard() {
    useEffect(() => { window.dispatchEvent(new Event("spl:home-ready")); }, []);

    const {archive}=useSeason();
    const auction = useAuction();
    const matchContext = useMatches();

    const teams = auction.data?.teams || [];
    const players = auction.data?.players || [];
    const matches = matchContext.matches || [];

    const season =
        auction.data?.settings?.season ?? SEASON_NUMBER;

    const liveMatches = matches.filter(
        m => m.status === "live" ||
             m.status === "interrupted"
    );

    const upcoming = matches.filter(
        m => m.status === "scheduled"
    ).slice(0, 4);

    const completed = matches.filter(
        m => m.status === "completed" ||
             m.status === "noResult"
    ).slice(-3).reverse();

    function teamById(id) {
        return teams.find(
            team => String(team.id) === String(id)
        );
    }




    if(archive)return <ArchiveDashboard/>;
    return (
        <div className="pitch-dashboard">

            <div className="pitch-season">
                <div>
                    <span>SURAIAHPALLI PREMIER LEAGUE</span>
                    <h1>Season {season}</h1>
                </div>

                <Trophy size={30} />
            </div>

            {(auction.syncError ||
              matchContext.syncError ||
              (!auction.loading && !auction.isLive) ||
              (!matchContext.loading &&
               !matchContext.isLive)) && (

                <div
                    className="pitch-warning"
                    role="alert"
                >
                    <AlertTriangle size={19} />
                    Connection unavailable.
                    Displayed data may be outdated.
                </div>
            )}

            {matchContext.loading ? (

                <div
                    className="pitch-skeleton"
                    role="status"
                    aria-label="Loading matches"
                />

            ) : liveMatches.length > 0 ? (

                <Section
                    title="Live matches"
                    to="/matches"
                >
                    <div className="pitch-fixtures">
                        {liveMatches.map(match => (
                            <MatchRow teams={teams}
                                key={match.id}
                                match={match}
                            />
                        ))}
                    </div>
                </Section>

            ) : (

                <Link
                    to="/matches"
                    className="pitch-empty-live"
                >
                    <CalendarDays size={23} />

                    <div>
                        <strong>No live matches</strong>
                        <small>Explore match fixtures</small>
                    </div>

                    <ChevronRight size={19} />
                </Link>
            )}

            {archive&&<><div className="spl-card pa-panel"><strong>Champions: {archives[season].teams[archives[season].champion]}</strong></div><ArchiveStats/></>}
            <Section title="Teams" to="/teams">

                {auction.loading ? (

                    <div className="pitch-skeleton" />

                ) : (

                    <div className="pitch-teams">
                        {teams.map(team => (

                            <Link
                                to="/teams"
                                key={team.id}
                                className="pitch-team"
                            >
                                <TeamLogo team={team} />

                                <strong>{team.name}</strong>

                                <small>
                                    {auction.databaseReady
                                        ? auction.getTeamPlayers(
                                            team.id
                                          ).length + " players"
                                        : "Squad"}
                                </small>
                            </Link>

                        ))}
                    </div>
                )}
            </Section>

            <Section
                title="Upcoming matches"
                to="/matches"
            >
                {upcoming.length ? (

                    <div className="pitch-fixtures">
                        {upcoming.map(match => (
                            <MatchRow teams={teams}
                                key={match.id}
                                match={match}
                            />
                        ))}
                    </div>

                ) : (

                    <p className="pitch-empty">
                        No upcoming fixtures.
                    </p>
                )}
            </Section>

            {completed.length > 0 && (

                <Section
                    title="Recent results"
                    to="/matches"
                >
                    <div className="pitch-fixtures">
                        {completed.map(match => (
                            <MatchRow teams={teams}
                                key={match.id}
                                match={match}
                            />
                        ))}
                    </div>
                </Section>
            )}

            <Section title="League overview">

                <div className="pitch-overview">
                    <Link to="/players">
                        <Users size={19} />
                        <strong>{players.length}</strong>
                        <small>Players</small>
                    </Link>

                    <Link to="/teams">
                        <Shield size={19} />
                        <strong>{teams.length}</strong>
                        <small>Teams</small>
                    </Link>

                    <Link to="/matches">
                        <CalendarDays size={19} />
                        <strong>{matches.length}</strong>
                        <small>Matches</small>
                    </Link>

                    <Link to="/auction">
                        <Gavel size={19} />
                        <strong>Auction</strong>
                        <small>View details</small>
                    </Link>
                </div>
            </Section>

        </div>
    );
}
