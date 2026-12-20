import {useEffect,useState} from 'react';
import {Link} from 'react-router-dom';
import ProfessionalScorecard from './ProfessionalScorecard.jsx';
import MatchCommentary from './MatchCommentary.jsx';
import {getInningsSummary} from '../../utils/inningsEngine.js';
import {spectatorSessions,spectatorInnings,currentSpectatorInnings,recentBalls,spectatorConnection} from '../../utils/spectatorView.js';
import '../../styles/spectator.css';
export default function SpectatorScorecard({payload,fullPayload,compact=false,onDetailWanted,detailError,cloud,live,match,error,ready,onRetry}) {
    const [tab,setTab]=useState('Live');
    useEffect(()=>{onDetailWanted?.(['Scorecard','Overs','Insights'].includes(tab));},[tab,onDetailWanted]);
    const detailPayload=compact?fullPayload:payload;
    const detailCurrent=currentSpectatorInnings(detailPayload), detailEntries=spectatorInnings(detailPayload), detailSession=spectatorSessions(detailPayload).at(-1);
    const [online,setOnline]=useState(navigator.onLine);
    useEffect(()=>{const update=()=>setOnline(navigator.onLine);window.addEventListener('online',update);window.addEventListener('offline',update);return()=>{window.removeEventListener('online',update);window.removeEventListener('offline',update);};},[]);
    const sessions=spectatorSessions(payload), entries=spectatorInnings(payload), current=currentSpectatorInnings(payload), session=sessions.at(-1);
    const summary=current && getInningsSummary(current);
    const result=match.result ?? cloud?.result;
    const terminal=['completed','cancelled','noResult'].includes(match.status);
    const batters=current ? [current.strikerId,current.nonStrikerId].filter(Boolean).map(id=>current.batting[id]).filter(Boolean):[];
    const bowler=current?.bowling?.[current.bowlerId];
    return <main className="spectator-page">
        
        <header className="spectator-panel"><div className="spectator-line"><strong>{match.status === 'live' ? 'LIVE' : String(match.status).replaceAll('-', ' ')}</strong><small role="status">{spectatorConnection({live,online,error,ready})}</small></div>
        <h1>{match.playingXI?.teamA?.teamName ?? match.teamAName ?? 'Team A'} vs {match.playingXI?.teamB?.teamName ?? match.teamBName ?? 'Team B'}</h1>
        {entries.map(e=><div key={e.id} className="spectator-line"><span>{e.label}</span><strong>{e.innings.runs}/{e.innings.wickets} <small>({getInningsSummary(e.innings).overs})</small></strong></div>)}
        {result && <p className="spectator-result">{result.winnerTeamName ? `${result.winnerTeamName} won${result.margin != null ? ` by ${result.margin} ${result.marginType ?? ''}` : ''}` : result.type === 'tie' ? 'Match tied' : result.administrativeOutcome ?? 'No result'}{result.decidedBy === 'super-over' ? ' · Super Over' : ''}</p>}
        {!terminal && summary && <p>CRR {summary.runRate.toFixed(2)}{summary.target != null && ` · Target ${summary.target} · Need ${summary.runsRequired} from ${summary.ballsRemaining} balls · RRR ${Number(summary.requiredRunRate ?? 0).toFixed(2)}`}</p>}
        {match.status === 'interrupted' && <p>Match suspended</p>}
        {error && <p role="alert">{error} <button onClick={onRetry}>Retry</button></p>}
        {!payload && <p>{ready ? 'No saved scorecard available yet.' : 'Loading saved score…'}</p>}
        </header>
        {current && <><nav className="spectator-tabs" aria-label="Match views">{['Info','Live','Scorecard','Insights','Overs','Squads'].map(t=><button key={t} aria-pressed={tab===t} onClick={()=>setTab(t)}>{t}</button>)}</nav>
        {tab==='Info' && <section className="spectator-panel"><h2>Match information</h2><p>{match.stage || 'Match'} · {match.status}</p><p>{match.venue || 'Venue not specified'}</p></section>}
        {tab==='Squads' && <section className="spectator-panel">{['teamA','teamB'].map(key=><div key={key}><h2>{match.playingXI?.[key]?.teamName || key}</h2>{(match.playingXI?.[key]?.players || []).map((player,i)=><p key={player.id || player.playerId || i}>{player.name || player.playerName || String(player)}</p>)}</div>)}</section>}
        {tab==='Insights' && <section className="spectator-panel">{detailCurrent?<ProfessionalScorecard innings={detailCurrent} entries={detailEntries} result={result}/>:<p role="status">{detailError||'Loading match insights…'}</p>}</section>}
        {tab==='Live' && <section className="spectator-panel"><h2>{terminal ? 'Final innings' : 'Current innings'}</h2><table><thead><tr><th>Batter</th><th>R</th><th>B</th><th>4s</th><th>6s</th></tr></thead><tbody>{batters.map(p=><tr key={p.playerId}><td><Link to={`/players/${encodeURIComponent(p.playerId)}`}>{p.name}</Link>{p.playerId===current.strikerId?' *':''}</td><td>{p.runs}</td><td>{p.balls}</td><td>{p.fours}</td><td>{p.sixes}</td></tr>)}</tbody></table>{!batters.length && <p>No active batters.</p>}{bowler && <p><strong>Bowler:</strong> {bowler.name} · {bowler.wickets}/{bowler.runs}</p>}<h2>Recent deliveries</h2><div className="spectator-balls">{recentBalls(current).map(b=><span key={b.id} title={b.description}>{b.label}</span>)}</div>{!current.deliveries?.length && <p>No deliveries recorded.</p>}</section>}
        {tab==='Scorecard' && <section className="spectator-panel">{detailCurrent?<ProfessionalScorecard innings={detailCurrent} entries={detailEntries} result={result}/>:<p role="status">{detailError||'Loading current full scorecard…'}</p>}</section>}
        {tab==='Overs' && <section className="spectator-panel">{detailSession?<MatchCommentary key={detailSession.state.matchId} match={detailSession.match ?? match} session={detailSession} onBack={()=>setTab('Live')}/>:<p role="status">{detailError||'Loading current commentary…'}</p>}</section>}</>}
        
    </main>;
}
