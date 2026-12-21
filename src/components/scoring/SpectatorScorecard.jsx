import {completedScores} from "../../utils/completedScores.js";
import CompletedSummary from "./CompletedSummary.jsx";
import TeamShield from "../TeamShield.jsx";
import {dlsResultSuffix,allocationOvers} from "../../utils/dlsDisplay.js";
import {useEffect,useState,useRef,useMemo} from 'react';
import {Link} from 'react-router-dom';
import {buildPartnerships} from '../../utils/scorecardHistory.js';
import MatchStats from './MatchStats.jsx';
import ProfessionalScorecard from './ProfessionalScorecard.jsx';
import MatchCommentary from './MatchCommentary.jsx';
import {getInningsSummary} from '../../utils/inningsEngine.js';
import {spectatorSessions,spectatorInnings,currentSpectatorInnings,recentBalls,spectatorConnection} from '../../utils/spectatorView.js';
import '../../styles/spectator.css';
export default function SpectatorScorecard({payload,fullPayload,compact=false,onDetailWanted,detailError,cloud,live,match,error,ready,onRetry}) {
    const [tab,setTab]=useState(match.status==='completed'?'Summary':'Live');
    useEffect(()=>{onDetailWanted?.(['Summary','Live','Scorecard','Overs','Stats'].includes(tab));},[tab,onDetailWanted]);
    const detailPayload=compact?fullPayload:payload;
    const detailCurrent=currentSpectatorInnings(detailPayload), detailEntries=spectatorInnings(detailPayload), detailSession=spectatorSessions(detailPayload).at(-1);
    const [online,setOnline]=useState(navigator.onLine);
    useEffect(()=>{const update=()=>setOnline(navigator.onLine);window.addEventListener('online',update);window.addEventListener('offline',update);return()=>{window.removeEventListener('online',update);window.removeEventListener('offline',update);};},[]);
    const sessions=spectatorSessions(payload), entries=spectatorInnings(payload), current=currentSpectatorInnings(payload), session=sessions.at(-1);
    const summary=current && getInningsSummary(current);
    const officialResult=match.result ?? cloud?.result;
    const pendingDls= !officialResult && sessions[0]?.state?.result?.dls ? sessions[0].state.result : null;
    const result=officialResult ?? pendingDls;
    const finished=match.status==='completed';
    useEffect(()=>{if(finished)setTab('Summary');},[finished,match.id]);
    const terminal=['completed','cancelled','noResult'].includes(match.status);
    const batters=current ? [current.strikerId,current.nonStrikerId].filter(Boolean).map(id=>current.batting[id]).filter(Boolean):[];
    const bowler=current?.bowling?.[current.bowlerId];
    const last = useRef(null);
    const [celebration,setCelebration]=useState('');
    const latest=current?.deliveries?.at(-1);
    const eventKey=latest?.id==null?null:`${match.id}:${session?.round??0}:${current.number}:${latest.id}`;
    useEffect(()=>{
        if(!eventKey)return;
        const previous=last.current;last.current={key:eventKey,live:live&&online&&!error};setCelebration('');
        if(!previous?.live||previous.key===eventKey||!live||!online||error||terminal||document.hidden||document.documentElement.dataset.animations==='disabled'||window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;
        const label=latest.wicket?'WICKET':latest.boundary===6?'SIX':latest.boundary===4?'FOUR':latest.isSix?'SIX':latest.isFour?'FOUR':'';
        if(!label)return;setCelebration(label);const timer=setTimeout(()=>setCelebration(''),1100);return ()=>clearTimeout(timer);
    },[eventKey,live,online,error,terminal]);
    const partnership=useMemo(()=>buildPartnerships(detailCurrent).at(-1),[detailCurrent]);
    return <main className={`spectator-page ${finished?"cm-page":""}`}>
        
        <header className={finished?"spectator-panel cm-scoreboard":"spectator-panel"}>{celebration && <div className={`spl-spectator-celebration ${celebration.toLowerCase()}`} role="status"><div><small>SPL PREMIER LEAGUE</small><strong>{celebration}</strong><small>{celebration==='SIX'?'Maximum!':celebration==='FOUR'?'Boundary!':'Breakthrough!'}</small></div></div>}<div className="spectator-line"><strong>{match.status === 'live' ? 'LIVE' : String(match.status).replaceAll('-', ' ')}</strong><small role="status">{spectatorConnection({live,online,error,ready})}</small></div>
        <h1 hidden={finished}>{match.playingXI?.teamA?.teamName ?? match.teamAName ?? 'Team A'} vs {match.playingXI?.teamB?.teamName ?? match.teamBName ?? 'Team B'}</h1>
        {finished&&completedScores(match,detailPayload,payload).map(({name,innings:i},k)=><div className="cm-score" key={k}><TeamShield team={{name}}/><div><b>{name}</b><small>{i?getInningsSummary(i).overs+" overs":detailError?"Scorecard unavailable":"Awaiting saved score"}</small></div><strong>{i&&Number.isFinite(i.runs)&&Number.isFinite(i.wickets)?`${i.runs}/${i.wickets}`:"—"}</strong></div>)}{entries.filter(e=>!finished||!e.id.startsWith("0-")).map(e=><div key={e.id} className="spectator-line"><span>{e.label}</span><strong>{e.innings.runs}/{e.innings.wickets} <small>({getInningsSummary(e.innings).overs}{e.innings.dls?.kind === "revised" ? `/${allocationOvers(e.innings)}` : ""})</small></strong></div>)}
        {result && <p className={`spectator-result ${finished?"cm-result":""}`}>{pendingDls && "Provisional · "}{result.winnerTeamName ? `${result.winnerTeamName} won${result.margin != null ? ` by ${result.margin} ${result.marginType ?? ''}` : ''}` : result.type === 'tie' ? 'Match tied' : result.administrativeOutcome ?? 'No result'}{result.decidedBy === 'super-over' ? ' · Super Over' : dlsResultSuffix(result)}</p>}
        {terminal && current?.dls?.kind === "revised" && <p>DLS revised target: {current.target} · {allocationOvers(current)} overs</p>}
        {!terminal && summary && <p>CRR {summary.runRate.toFixed(2)}{summary.target != null && ` · ${current.dls?.kind === "revised" ? "DLS revised target" : "Target"} ${summary.target} · Need ${summary.runsRequired} from ${summary.ballsRemaining} balls · RRR ${Number(summary.requiredRunRate ?? 0).toFixed(2)}`}</p>}
        {match.status === 'interrupted' && <p>Match suspended</p>}
        {error && <p role="alert">{error} <button onClick={onRetry}>Retry</button></p>}
        {!payload && <p>{ready ? 'No saved scorecard available yet.' : 'Loading saved score…'}</p>}
        </header>
        {(current||finished) && <><nav className={`spectator-tabs ${finished?"cm-tabs":""}`} aria-label="Match views">{(finished?['Summary','Scorecard','Overs','Stats','Info','Squads']:['Info','Live','Scorecard','Stats','Overs','Squads']).map(t=><button key={t} aria-pressed={tab===t} onClick={()=>setTab(t)}>{t}</button>)}</nav>
        {tab==='Summary'&&finished&&<CompletedSummary match={match} result={result} payload={detailPayload} onScorecard={()=>setTab('Scorecard')}/>}
        {tab==='Info' && <section className="spectator-panel"><h2>Match information</h2><p>{match.stage || 'Match'} · {match.status}</p><p>{match.venue || 'Venue not specified'}</p></section>}
        {tab==='Squads' && <section className="spectator-panel">{['teamA','teamB'].map(key=><div key={key}><h2>{match.playingXI?.[key]?.teamName || key}</h2>{(match.playingXI?.[key]?.players || []).map((player,i)=><p key={player.id || player.playerId || i}>{player.name || player.playerName || String(player)}</p>)}</div>)}</section>}
        {tab==='Stats' && <section className="spectator-panel">{detailCurrent?<MatchStats entries={detailEntries}/>:<p role="status">{detailError||'Loading match statistics…'}</p>}</section>}
        {tab==='Live' && <section className="spectator-panel"><h2>{terminal ? 'Final innings' : 'Current innings'}</h2><table><thead><tr><th>Batter</th><th>R</th><th>B</th><th>4s</th><th>6s</th><th>SR</th></tr></thead><tbody>{batters.map(p=><tr key={p.playerId}><td><Link to={`/players/${encodeURIComponent(p.playerId)}`}>{p.name}</Link>{p.playerId===current.strikerId?' *':''}</td><td>{p.runs}</td><td>{p.balls}</td><td>{p.fours}</td><td>{p.sixes}</td><td>{p.balls?(p.runs*100/p.balls).toFixed(1):"—"}</td></tr>)}</tbody></table>{!batters.length && <p>No active batters.</p>}{partnership && <p>Partnership: {partnership.runs} ({partnership.balls})</p>}{bowler && <p><strong>Bowler:</strong> {bowler.name} · {bowler.wickets}/{bowler.runs}</p>}<h2>Recent deliveries</h2><div className="spectator-balls">{recentBalls(current).map(b=><span key={b.id} title={b.description}>{b.label}</span>)}</div>{!current.deliveries?.length && <p>No deliveries recorded.</p>}</section>}
        {tab==='Live' && <section className="spectator-panel spl-live-commentary"><div className="spectator-line"><h2>Commentary</h2><button onClick={()=>setTab('Overs')}>View all ›</button></div>{detailSession?<MatchCommentary match={detailSession.match??match} session={detailSession} embedded/>:<p role="status">{detailError||'Loading commentary…'}</p>}</section>}
        {tab==='Scorecard'  && <section className="spectator-panel">{detailCurrent?<ProfessionalScorecard innings={detailCurrent} entries={detailEntries} result={result} hideSummary={detailEntries.length===1}/>:<p role="status">{detailError||'Loading current full scorecard…'}</p>}</section>}
        {tab==='Overs' && <section className="spectator-panel">{detailSession?<MatchCommentary key={detailSession.state.matchId} match={detailSession.match ?? match} session={detailSession} embedded/>:<p role="status">{detailError||'Loading current commentary…'}</p>}</section>}</>}
        
    </main>;
}
