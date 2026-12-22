import {dlsResultText} from "../../utils/dlsDisplay.js";
import {getCommentaryBadge} from '../../utils/commentaryEngine.js';
import {Link} from "react-router-dom";
import ShotAnalytics from './ShotAnalytics.jsx';
import { useState, useId, useMemo, memo } from 'react';
import { buildPartnerships } from '../../utils/scorecardHistory.js';
import { buildProfessionalScorecard } from '../../utils/professionalScorecard.js';
import '../../styles/professionalScorecard.css';

const extraLabels = { wides: 'Wd', noBalls: 'Nb', byes: 'B', legByes: 'Lb', penaltyRuns: 'Penalty' };
const format = n => Number.isFinite(n) ? n.toFixed(2) : '—';
function ProfessionalScorecard({ innings: initialInnings, entries = [], result = null, hideSummary = false }) {
    const chartId = useId();
    const [selected, setSelected] = useState(null);
    const entry = entries.find(e => e.id === selected) ?? entries.find(e => e.innings === initialInnings) ?? entries[0];
    const innings = entry?.innings ?? initialInnings;
    const card = useMemo(()=>buildProfessionalScorecard(innings),[innings]);
    const partnerships = useMemo(()=>innings ? buildPartnerships(innings) : [],[innings]);
    if (!card) return <p>No innings available.</p>;
    const { summary, batting, bowling, yetToBat, extras, fallOfWickets } = card;
    const deliveries = innings.deliveries ?? [];
    let total = 0;
    const points = [0, ...deliveries.map(d => (total += d.totalRuns ?? 0))];
    const max = Math.max(1, ...points);
    const path = points.map((r,i) => `${12 + i / Math.max(1, points.length - 1) * 296},${108 - r / max * 88}`).join(' ');
    return <div className="v3-scorecard-list professional-scorecard">
        {entries.length > 1 && <div className="psc-innings-tabs" role="group" aria-label="Select innings">{entries.map(e => <button type="button" key={e.id} aria-pressed={entry?.id === e.id} onClick={() => setSelected(e.id)}>{e.label}</button>)}</div>}
        {dlsResultText(result) && <p className="psc-line"><strong>{dlsResultText(result)}</strong></p>}
        {result?.administrativeOutcome && <section className="psc-summary"><strong>{result.administrativeOutcome.replaceAll('-', ' ')}</strong><p>Points: {result.teamAPoints} – {result.teamBPoints} · NRR: {result.nrrPolicy}</p><p>{result.reason}</p></section>}
        {!hideSummary && <header className="psc-summary"><strong>{card.team}</strong><h2 key={`${entry?.id}-${summary.runs}-${summary.wickets}`} className="psc-score-pop">{summary.runs}/{summary.wickets}</h2><p>{summary.overs} overs · CRR {format(summary.runRate)}</p><small>{summary.status?.replaceAll('-', ' ')}{card.endReason ? ` · ${String(card.endReason).replaceAll('-', ' ')}` : ''}</small></header>}
        {innings.dls?.kind === "abandoned" && <p className="psc-line"><strong>DLS par score: {innings.dls.parScore}</strong></p>}
        {innings.dls?.kind === "revised" && <p className="psc-line"><strong>DLS revised target: {innings.target}</strong><span>{Math.floor(innings.maxBalls/innings.ballsPerOver)}.{innings.maxBalls%innings.ballsPerOver} overs</span></p>}
        <h3>Batting</h3>
        <div className="psc-scroll"><table className="v3-table"><thead><tr>{['Batter','R','B','4s','6s','SR'].map(h => <th scope="col" key={h}>{h}</th>)}</tr></thead><tbody>
            {batting.map(p => <tr key={p.playerId} className={p.isStriker && summary.status !== 'completed' ? 'psc-active' : ''}><td><strong><Link to={`/players/${encodeURIComponent(p.playerId)}`}>{p.name}</Link>{p.isStriker && summary.status !== 'completed' ? ' *' : ''}</strong><small className="v3-dismissal-text">{p.dismissalDescription}</small></td><td>{p.runs}</td><td>{p.balls}</td><td>{p.fours}</td><td>{p.sixes}</td><td>{p.balls ? format(p.strikeRate) : '—'}</td></tr>)}
            {!batting.length && <tr><td colSpan={6}>No batters have started.</td></tr>}
        </tbody></table></div>
        <div className="psc-line"><strong>Extras</strong><strong>{summary.extras}</strong></div><p>{extras.map(e => `${extraLabels[e.key] ?? e.key} ${e.runs}`).join(' · ')}</p>
        <div className="psc-line"><strong>Total</strong><strong>{summary.runs}/{summary.wickets} ({summary.overs})</strong></div>
        {yetToBat.length > 0 && <p><strong>Yet to bat: </strong>{yetToBat.map(p => p.name).join(', ')}</p>}
        <h3>Bowling</h3>
        <div className="psc-scroll"><table className="v3-table"><thead><tr>{['Bowler','O','M','R','W','Econ','Wd','Nb'].map(h => <th scope="col" key={h}>{h}</th>)}</tr></thead><tbody>
            {bowling.map(p => <tr key={p.playerId}><td>{p.name}</td><td>{p.overs}</td><td>{p.maidens}</td><td>{p.runs}</td><td>{p.wickets}</td><td>{p.balls ? format(p.economy) : '—'}</td><td>{p.wides}</td><td>{p.noBalls}</td></tr>)}
            {!bowling.length && <tr><td colSpan={8}>No bowling figures yet.</td></tr>}
        </tbody></table></div>
        {deliveries.length > 0 && <details className="psc-graphics"><summary>Innings graph &amp; recent deliveries</summary>
            <div className="psc-line"><strong>Innings progression</strong><small>Delivery sequence</small></div>
            <svg viewBox="0 0 320 124" role="img" aria-label={`Cumulative delivery runs, ending at ${total}`}>
                <defs><linearGradient id={chartId} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="currentColor" stopOpacity=".24"/><stop offset="100%" stopColor="currentColor" stopOpacity="0"/></linearGradient></defs>
                {[20,64,108].map(y=><line key={y} x1="12" x2="308" y1={y} y2={y} stroke="currentColor" opacity=".15" strokeDasharray="4 4"/>)}
                <polygon points={`12,108 ${path} 308,108`} fill={`url(#${chartId})`}/><polyline points={path} fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round"/>
                <text x="12" y="121" fontSize="9" fill="currentColor">Start</text><text x="308" y="121" textAnchor="end" fontSize="9" fill="currentColor">{deliveries.length} deliveries</text>
            </svg>
            <small>Recent deliveries · total runs per delivery</small><div className="psc-balls">{deliveries.slice(-6).map((d,i)=><span key={`${deliveries.length}-${i}`} className={`psc-ball ${d.isSix?'six':d.isFour?'four':''}`}>{getCommentaryBadge(d)}</span>)}</div>
        </details>}
        <details className="psc-graphics"><summary>Wagon wheel &amp; shot analytics</summary><ShotAnalytics key={entry?.id ?? "current"} innings={innings}/></details>
        <h3>Fall of wickets</h3>
        {fallOfWickets.length ? <ol className="psc-wickets">{fallOfWickets.map(w => <li key={w.wicketNumber}><strong>{w.score}/{w.wicketNumber}</strong> — {w.playerName} ({w.overs} ov)</li>)}</ol> : <p>No wickets fallen.</p>}
        <h3>Partnerships</h3>
        <p>Delivery-based batting spells · includes extras</p>
        {partnerships.map((p,i) => <section className="psc-partnership spl-simple-partnership" key={i}><div className="psc-line"><span>Partnership {i+1}</span><strong>{p.runs} runs ({p.balls} balls)</strong></div><div className="spl-partner-names">{p.players.map(x=><span key={x.id}>{x.name} <b>{x.runs} ({x.balls})</b></span>)}</div><div className="psc-share" role="img" aria-label={`Partnership contributions: ${p.players.map(x=>`${x.name} ${x.runs}`).join(', ')}, extras ${p.extras}`}>{[...p.players.map(x=>x.runs),p.extras].map((n,j)=><span key={j} style={{flexGrow:Math.max(0,n)}} className={`psc-share-${j}`}/>)}</div><small>Extras: {p.extras}</small></section>)}
        {!innings.deliveries?.length && <p>No delivery history available.</p>}
    </div>;
}

export default memo(ProfessionalScorecard);
