
import { useMemo, useState } from "react";

import {
    MessageSquare,
    Trophy,
    Flag,
    Activity,
    UserPlus
} from "lucide-react";

import {
    buildMatchCommentary
} from "../../utils/matchCommentary";

import {
    formatOvers,
    getRunRate
} from "../../utils/scoringRules";

import {
    matchesCommentaryFilter
} from "../../utils/commentaryEngine";

import "../../styles/commentary.css";

const filters = [
    ["all", "All"],
    ["wickets", "Wickets"],
    ["boundaries", "Boundaries"],
    ["extras", "Extras"],
    ["overs", "Overs"],
    ["milestone", "Milestones"],
    ["match-situation", "Chase"]
];

function getTone(item) {

    if (matchesCommentaryFilter(item, "wickets")) {
        return "wicket";
    }

    if (matchesCommentaryFilter(item, "extras")) {
        return "extra";
    }

    if (matchesCommentaryFilter(item, "boundaries")) {
        return "boundary";
    }

    return "normal";
}

function BallBadge({ item }) {
    return (
        <span
            className="mc-ball"
            data-tone={getTone(item)}
        >
            {item.badge ?? "•"}
        </span>
    );
}

function OverSummary({ item }) {
    const details = item.details ?? {};

    return (
        <article className="mc-over">

            <div className="mc-over-heading">
                <strong>{item.title}</strong>
                <b>{item.score}/{item.wickets}</b>
            </div>

            <div className="mc-over-balls">
                {(details.balls ?? []).map((ball, index) => (
                    <BallBadge
                        key={ball.id ?? index}
                        item={ball}
                    />
                ))}
            </div>

            <div className="mc-over-stats">
                {[
                    ["Runs", details.runs],
                    ["Wickets", details.wickets],
                    ["Extras", details.extras]
                ].map(([label, value]) => (
                    <div key={label}>
                        <strong>{value ?? 0}</strong>
                        <small>{label}</small>
                    </div>
                ))}
            </div>

            <p>{item.text}</p>

            {details.bowlerName && (
                <small>{details.bowlerName}</small>
            )}

            {details.maiden && (
                <span className="mc-maiden">
                    MAIDEN OVER
                </span>
            )}

        </article>
    );
}

function Announcement({ item }) {
    const Icon =
        item.category === "match-result"
            ? Trophy
            : ["innings-end", "chase-start"].includes(
                item.category
            )
                ? Flag
                : ["new-batter", "new-bowler"].includes(
                    item.category
                )
                    ? UserPlus
                    : Activity;

    return (
        <article
            className="mc-announcement"
            data-tone={getTone(item)}
        >
            <div className="mc-event-icon">
                <Icon size={20} />
            </div>

            <div className="mc-event-body">
                <strong>{item.title}</strong>
                <p>{item.text}</p>
                <small>
                    {item.score}/{item.wickets}
                    {" · "}
                    {item.overs} overs
                </small>
            </div>
        </article>
    );
}

function AchievementLines({ item }) {
    return item.achievements?.length ? <div className="mc-achievement-lines">{item.achievements.map((a,i)=><p key={i}>{a.text}</p>)}</div> : null;
}

function DeliveryCard({ item }) {
    return (
        <article
            className="mc-delivery"
            data-tone={getTone(item)}
        >
            <div className="mc-ball-column">

                <small>{item.overs}</small>

                <BallBadge item={item} />

            </div>

            <div className="mc-event-body">

                <p>{item.text}</p>
                <AchievementLines item={item}/>

                {item.totalExtras > 0 && (
                    <small style={{
                        display: "block",
                        marginBottom: 4
                    }}>
                        {[
                            item.extras?.wides > 0 &&
                                `Wd: ${item.extras.wides}`,
                            item.extras?.noBalls > 0 &&
                                `Nb: ${item.extras.noBalls}`,
                            item.extras?.byes > 0 &&
                                `B: ${item.extras.byes}`,
                            item.extras?.legByes > 0 &&
                                `Lb: ${item.extras.legByes}`,
                            item.batterRuns > 0 &&
                                `Bat: ${item.batterRuns}`,
                            item.completedRuns > 0 &&
                                `Completed: ${item.completedRuns}`,
                            item.isBoundary &&
                                `Boundary: ${item.boundaryRuns}`,
                            item.isWicket && "Wicket"
                        ].filter(Boolean).join(" · ")}
                    </small>
                )}

                <small>
                    Score: {item.score}/{item.wickets}
                </small>

            </div>
        </article>
    );
}

export default function MatchCommentary({
    match,
    session,
    onBack, embedded = false, hideBack = false, classic = false, preview = false
}) {

    const [filter, setFilter] = useState("all");

    const extraFilters = [
        ["extras", "All extras"],
        ["wides", "Wides"],
        ["no-balls", "No-balls"],
        ["byes", "Byes"],
        ["leg-byes", "Leg byes"]
    ];

    const extrasSelected = extraFilters.some(
        ([value]) => value === filter
    );

    const [selectedInnings, setSelectedInnings] =
        useState("current");

    const [limit, setLimit] = useState(40);

    const { state, events } = session;

    const result = useMemo(
        () => buildMatchCommentary(match, events),
        [match, events]
    );

    const inningsNumber =
        selectedInnings === "current"
            ? state.currentInnings + 1
            : Number(selectedInnings);

    const innings = state.innings.find(
        item => item.number === inningsNumber
    );

    const commentary = result.commentary.filter(item => {

        if (item.inningsNumber !== inningsNumber) {
            return false;
        }

        return matchesCommentaryFilter(item, filter);

    });

    function changeFilter(value) {
        setFilter(value);
        setLimit(40);
    }

    function changeInnings(value) {
        setSelectedInnings(value);
        setLimit(40);
    }

    if (classic) return <section className="classic-commentary">{!preview&&<div className="classic-commentary-controls"><select aria-label="Innings" value={selectedInnings} onChange={e=>changeInnings(e.target.value)}><option value="current">Current innings</option>{state.innings.map(i=><option key={i.number} value={i.number}>{i.battingTeamName}</option>)}</select><select aria-label="Commentary filter" value={filter} onChange={e=>changeFilter(e.target.value)}>{[...filters,...extraFilters.filter(([v])=>v!=="extras")].map(([v,l])=><option key={v} value={v}>{v==='all'?'Full':l}</option>)}</select></div>}<div className="classic-feed spectator-panel">{!result.success&&<p role="alert">{result.message}</p>}{!commentary.length&&<p>No commentary yet.</p>}{commentary.slice(0,preview?6:limit).map(item=>!preview&&item.category==="over-summary"?<OverSummary key={item.id} item={item}/>:<article className="classic-event" key={item.id}><div className="classic-event-ball"><small>{item.overs}</small>{["START","RESULT"].includes(item.badge)?<span className="classic-event-label">{item.badge==="START"?"Start":"Result"}</span>:<BallBadge item={item}/>}</div><div>{item.kind==='announcement'&&<strong>{item.title}</strong>}<p>{item.text}</p><AchievementLines item={item}/></div></article>)}</div>{!preview&&commentary.length>limit&&<button className="classic-outline" onClick={()=>setLimit(v=>v+40)}>Load older commentary</button>}</section>;
    return (
        <section className={"mc-screen"+(embedded?" mc-embedded":"")}>

            <div className="mc-heading">

                <div className="mc-heading-icon">
                    <MessageSquare size={23} />
                </div>

                <div>
                    <h2>Commentary</h2>
                    <p>Ball-by-ball match updates</p>
                </div>

                <span className="mc-status">
                    AUTO
                </span>

            </div>

            {innings && (
                <div className="mc-score">

                    <div className="mc-score-top">
                        <strong>
                            {innings.battingTeamName}
                        </strong>

                        <small>
                            INNINGS {innings.number}
                        </small>
                    </div>

                    <div className="mc-score-main">

                        <strong>
                            {innings.runs}/{innings.wickets}
                        </strong>

                        <span>
                            ({formatOvers(
                                innings.legalBalls,
                                innings.ballsPerOver
                            )})
                        </span>

                        <div className="mc-crr">
                            <small>CRR</small>
                            <b>
                                {getRunRate(
                                    innings.runs,
                                    innings.legalBalls,
                                    innings.ballsPerOver
                                ).toFixed(2)}
                            </b>
                        </div>

                    </div>

                    {innings.target != null && (
                        <div className="mc-target">
                            Target {innings.target}
                            {" · Need "}
                            {Math.max(
                                0,
                                innings.target - innings.runs
                            )}
                            {" from "}
                            {Math.max(
                                0,
                                innings.maxBalls -
                                innings.legalBalls
                            )}
                            {" balls"}
                        </div>
                    )}

                </div>
            )}

            <div className="mc-innings-tabs">

                <button
                    aria-pressed={
                        selectedInnings === "current"
                    }
                    onClick={() => changeInnings("current")}
                >
                    Current
                </button>

                {state.innings.map(item => (
                    <button
                        key={item.number}
                        aria-pressed={
                            selectedInnings ===
                            String(item.number)
                        }
                        onClick={() =>
                            changeInnings(String(item.number))
                        }
                    >
                        Innings {item.number}
                    </button>
                ))}

            </div>

            {embedded ? <div className="mc-single-filter"><select aria-label="Filter commentary" value={filter} onChange={e=>changeFilter(e.target.value)}>{[...filters,...extraFilters.filter(([v])=>v!=="extras")].map(([v,l])=><option key={v} value={v}>{v==="all"?"Filter · All":l}</option>)}</select></div> : <>
            <div className="mc-filters">

                {filters.map(([value, label]) => (
                    <button
                        key={value}
                        aria-pressed={
                            value === "extras"
                                ? extrasSelected
                                : filter === value
                        }
                        onClick={() => changeFilter(value)}
                    >
                        {label}
                    </button>
                ))}

            </div>

            {extrasSelected && (
                <div className="mc-filters">
                    {extraFilters.map(([value, label]) => (
                        <button
                            key={value}
                            aria-pressed={filter === value}
                            onClick={() => changeFilter(value)}
                        >
                            {label}
                        </button>
                    ))}
                </div>
            )}

            </>}
            {!result.success && (
                <div className="mc-error" role="alert">
                    Commentary replay stopped:
                    {" "}{result.message}
                </div>
            )}

            <div className="mc-feed">

                <div className="mc-feed-label">
                    <span>LATEST FIRST</span>
                    <span>
                        {commentary.length} updates
                    </span>
                </div>

                {!commentary.length && (
                    <div className="mc-empty">
                        <MessageSquare size={32} />
                        <strong>No commentary yet</strong>
                        <p>
                            {filter === "all"
                                ? "Match updates will appear here."
                                : "No updates match this filter."}
                        </p>
                    </div>
                )}

                {commentary.slice(0, limit).map(item => {

                    if (item.category === "over-summary") {
                        return (
                            <OverSummary
                                key={item.id}
                                item={item}
                            />
                        );
                    }

                    if (item.kind === "announcement") {
                        return (
                            <Announcement
                                key={item.id}
                                item={item}
                            />
                        );
                    }

                    return (
                        <DeliveryCard
                            key={item.id}
                            item={item}
                        />
                    );
                })}

                {commentary.length > limit && (
                    <button
                        className="mc-load-more"
                        onClick={() =>
                            setLimit(old => old + 40)
                        }
                    >
                        Load older commentary
                    </button>
                )}

            </div>

            {!embedded && !hideBack && <button
                className="mc-back"
                onClick={onBack}
            >
                Return to scoring
            </button>}

        </section>
    );
}
