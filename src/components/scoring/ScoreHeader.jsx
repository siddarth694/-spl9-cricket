import {
    getInningsSummary
} from "../../utils/inningsEngine";

import {
    formatOvers,
    getStrikeRate,
    getEconomy
} from "../../utils/scoringRules";

export default function ScoreHeader({
    innings,
    onStrikeChange
}) {
    const summary = getInningsSummary(innings);

    const striker =
        innings.batting[innings.strikerId];

    const nonStriker =
        innings.batting[innings.nonStrikerId];

    const bowler =
        innings.bowling[innings.bowlerId];

    function BatterRow({ player, active }) {
        return (
            <tr className={active ? "sv-active-batter" : ""}>
                <td>
                    <button
                        onClick={onStrikeChange}
                        disabled={!striker || !nonStriker}
                    >
                        {player?.name ?? "—"}
                        {active && player ? " *" : ""}
                    </button>
                </td>

                <td>{player?.runs ?? 0}</td>
                <td>{player?.balls ?? 0}</td>
                <td>{player?.fours ?? 0}</td>
                <td>{player?.sixes ?? 0}</td>

                <td>
                    {getStrikeRate(
                        player?.runs ?? 0,
                        player?.balls ?? 0
                    ).toFixed(1)}
                </td>
            </tr>
        );
    }

    return (
        <div className="sv-score-header">

            <section className="sv-scoreboard">

                <div className="sv-team-line">
                    <strong>{innings.battingTeamName}</strong>
                    <span>Innings {innings.number}</span>
                </div>

                <div className="sv-score-line">

                    <strong>
                        {summary.runs}/{summary.wickets}
                    </strong>

                    <span>
                        ({summary.overs}/{
                            `${Math.floor(innings.maxBalls / innings.ballsPerOver)}.${innings.maxBalls % innings.ballsPerOver}`
                        })
                    </span>

                    <div className="sv-crr">
                        <small>CRR</small>
                        <b>{summary.runRate}</b>
                    </div>

                </div>

                <div className="sv-score-info">
                    <span>Extras: {summary.extras}</span>

                    <span>
                        {summary.ballsRemaining} balls left
                    </span>
                </div>

                {innings.target != null && (
                    <div className="sv-chase">
                        {innings.dls?.kind === "revised" && `DLS target ${innings.target} · `}Need {summary.runsRequired} from{" "}
                        {summary.ballsRemaining} balls
                        {" · "}
                        RRR {summary.requiredRunRate ?? "—"}
                    </div>
                )}

            </section>

            {summary.freeHit && (
                <div className="sv-free-hit">
                    ⚡ FREE HIT
                </div>
            )}

            <div className="sv-stat-card">

                <table className="sv-stats">

                    <thead>
                        <tr>
                            <th>Batter</th>
                            <th>R</th>
                            <th>B</th>
                            <th>4s</th>
                            <th>6s</th>
                            <th>SR</th>
                        </tr>
                    </thead>

                    <tbody>

                        <BatterRow
                            player={striker}
                            active
                        />

                        <BatterRow
                            player={nonStriker}
                            active={false}
                        />

                    </tbody>

                </table>

            </div>

            <div className="sv-stat-card">

                <table className="sv-stats">

                    <thead>
                        <tr>
                            <th>Bowler</th>
                            <th>O</th>
                            <th>M</th>
                            <th>R</th>
                            <th>W</th>
                            <th>Econ</th>
                        </tr>
                    </thead>

                    <tbody>
                        <tr>

                            <td>{bowler?.name ?? "—"}</td>

                            <td>
                                {formatOvers(
                                    bowler?.balls ?? 0,
                                    innings.ballsPerOver
                                )}
                            </td>

                            <td>{bowler?.maidens ?? 0}</td>
                            <td>{bowler?.runs ?? 0}</td>
                            <td>{bowler?.wickets ?? 0}</td>

                            <td>
                                {getEconomy(
                                    bowler?.runs ?? 0,
                                    bowler?.balls ?? 0,
                                    innings.ballsPerOver
                                ).toFixed(2)}
                            </td>

                        </tr>
                    </tbody>

                </table>

            </div>

        </div>
    );
}