import {celebrationFrame,celebrationTransition} from '../../utils/spectatorCelebration.js';
import {formatMatchDate,formatMatchTime} from '../../utils/matchUtils.js';
import {useTabSwipe} from '../../utils/tabSwipe.js';
import ClassicInningsBreak,{ClassicStats} from "./ClassicInningsBreak.jsx";
import {ChevronRight,Trophy,Table2} from "lucide-react";
import {completedScores} from "../../utils/completedScores.js";
import CompletedSummary from "./CompletedSummary.jsx";
import TeamShield from "../TeamShield.jsx";
import {dlsResultSuffix,allocationOvers} from "../../utils/dlsDisplay.js";
import {useEffect,useState,useRef,useMemo,memo} from 'react';
import {Link} from 'react-router-dom';
import {buildPartnerships} from '../../utils/scorecardHistory.js';
import MatchStats from './MatchStats.jsx';
import ProfessionalScorecard from './ProfessionalScorecard.jsx';
import MatchCommentary from './MatchCommentary.jsx';
import {getInningsSummary} from '../../utils/inningsEngine.js';
import {spectatorSessions,spectatorInnings,currentSpectatorInnings,recentBalls,spectatorConnection} from '../../utils/spectatorView.js';
import '../../styles/spectator.css';
import {upcomingMilestones,compactMilestones} from '../../utils/upcomingMilestones.js';
function SpectatorScorecard({payload,fullPayload,compact=false,onDetailWanted,detailError,cloud,live,match,error,ready,onRetry}) {
    const [squadTeam,setSquadTeam]=useState('teamA');
    const [tab,setTab]=useState(match.status==='completed'?'Summary':'Live');
    useEffect(()=>{onDetailWanted?.(['Summary','Live','Scorecard','Overs','Stats'].includes(tab));},[tab,onDetailWanted]);
    const detailPayload=compact?fullPayload:payload;
    const {current:detailCurrent,entries:detailEntries,session:detailSession}=useMemo(()=>({current:currentSpectatorInnings(detailPayload),entries:spectatorInnings(detailPayload),session:spectatorSessions(detailPayload).at(-1)}),[detailPayload]);
    const milestones=useMemo(()=>{try{const baseline=detailSession?.events?.find(e=>e.achievementBaseline)?.achievementBaseline;return detailSession?.state&&detailCurrent?compactMilestones(upcomingMilestones(detailSession.state,detailCurrent,baseline)):[];}catch{return [];}},[detailSession,detailCurrent]);
    const [online,setOnline]=useState(navigator.onLine);
    useEffect(()=>{const update=()=>setOnline(navigator.onLine);window.addEventListener('online',update);window.addEventListener('offline',update);return()=>{window.removeEventListener('online',update);window.removeEventListener('offline',update);};},[]);
    const {sessions,entries,current,session}=useMemo(()=>{const sessions=spectatorSessions(payload);return {sessions,entries:spectatorInnings(payload),current:currentSpectatorInnings(payload),session:sessions.at(-1)};},[payload]);
    const waiting=match.status==="live"&&!current&&!match.scoringVersion;
    const summary=useMemo(()=>current && getInningsSummary(current),[current]);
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
    const frame=useMemo(()=>celebrationFrame({match,session,innings:current,confirmed:live&&online&&!error&&!terminal}),[match,session,current,live,online,error,terminal]);
    const animationKey=JSON.stringify([frame.scope,frame.version,frame.confirmed,frame.count,frame.ids]);
    useEffect(()=>{
        const previous=last.current;last.current=frame;setCelebration('');
        if(document.hidden||document.documentElement.dataset.animations==='disabled'||window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;
        const label=celebrationTransition(previous,frame);
        if(!label)return;setCelebration(label);const timer=setTimeout(()=>setCelebration(''),label==='UNDO'?1500:1100);return ()=>clearTimeout(timer);
    },[animationKey]);
    const partnership=useMemo(()=>buildPartnerships(detailCurrent).at(-1),[detailCurrent]);
    const breaking=!terminal&&current?.number===1&&current.status==='completed';
    const tabs=(finished?['Summary','Scorecard','Overs','Stats','Info','Squads']:['Info','Live','Scorecard','Stats','Overs','Squads']);
    const swipe=useTabSwipe(tabs,tab,setTab,!!current||finished||waiting);
    const nav=<nav className={`spectator-tabs ${finished?"cm-tabs":"classic-tabs"}`} aria-label="Match views">{tabs.map(t=><button key={t} aria-pressed={tab===t} onClick={()=>setTab(t)}>{!finished&&t==='Stats'?'Insights':t}</button>)}</nav>;
    return <main className={`spectator-page ${finished?"cm-page":"spl-live-redesign"}`} {...swipe}>
        
        {!finished&&(current||waiting)&&nav}
        {(!breaking||tab!=='Live')&&<header className={finished?"spectator-panel cm-scoreboard":"spectator-panel spl-live-hero"}>{celebration && <div className={`spl-spectator-celebration ${celebration.toLowerCase()}`} role="status"><div><small>SPL PREMIER LEAGUE</small><strong>{celebration==='UNDO'?'LAST DELIVERY UNDONE':celebration}</strong><small>{celebration==='UNDO'?'Score corrected':celebration==='SIX'?'Maximum!':celebration==='FOUR'?'Boundary!':'Breakthrough!'}</small></div></div>}<div className="spectator-line"><strong>{match.status === 'live' ? 'LIVE' : String(match.status).replaceAll('-', ' ')}</strong><small role="status">{spectatorConnection({live,online,error,ready})}</small></div>
        <h1 hidden={true}>{match.playingXI?.teamA?.teamName ?? match.teamAName ?? 'Team A'} vs {match.playingXI?.teamB?.teamName ?? match.teamBName ?? 'Team B'}</h1>
        {finished&&completedScores(match,detailPayload,payload).map(({name,innings:i},k)=><div className="cm-score" key={k}><TeamShield team={{name}}/><div><b>{name}</b><small>{i?getInningsSummary(i).overs+" overs":detailError?"Scorecard unavailable":"Awaiting saved score"}</small></div><strong>{i&&Number.isFinite(i.runs)&&Number.isFinite(i.wickets)?`${i.runs}/${i.wickets}`:"—"}</strong></div>)}{entries.filter(e=>finished?!e.id.startsWith("0-"):e.innings===current).map(e=><div key={e.id} className="spectator-line spl-live-score"><span>{e.label}</span>{finished?<strong>{e.innings.runs}/{e.innings.wickets} <small>({getInningsSummary(e.innings).overs}{e.innings.dls?.kind === "revised" ? `/${allocationOvers(e.innings)}` : ""})</small></strong>:<div className="spl-hero-score-row"><strong>{e.innings.runs}/{e.innings.wickets} <span style={{display:"inline",fontSize:"0.48em",fontWeight:400,color:"inherit",whiteSpace:"nowrap"}}>({getInningsSummary(e.innings).overs}{e.innings.dls?.kind === "revised" ? `/${allocationOvers(e.innings)}` : ""} ov)</span></strong>{!terminal && summary && e.innings===current && <span className="spl-hero-rate"><span style={{display:"inline-block",fontWeight:400,color:"inherit",marginInlineEnd:4}}>CRR</span><b>{summary.runRate.toFixed(2)}</b></span>}</div>}</div>)}
        {result && <p className={`spectator-result ${finished?"cm-result":""}`}>{pendingDls && "Provisional · "}{result.winnerTeamName ? `${result.winnerTeamName} won${result.margin != null ? ` by ${result.margin} ${result.marginType ?? ''}` : ''}` : result.type === 'tie' ? 'Match tied' : result.administrativeOutcome ?? 'No result'}{result.decidedBy === 'super-over' ? ' · Super Over' : dlsResultSuffix(result)}</p>}
        {terminal && current?.dls?.kind === "revised" && <p>DLS revised target: {current.target} · {allocationOvers(current)} overs</p>}
        {!terminal && summary && summary.target != null && <div className="spl-hero-chase"><div className="spl-hero-target-row"><span className="spl-hero-rate"><small>{current.dls?.kind === "revised" ? "DLS target" : "Target"}</small><b>{summary.target}</b></span><span className="spl-hero-rate"><span style={{display:"inline-block",fontWeight:400,color:"inherit",marginInlineEnd:4}}>RRR</span><b>{Number(summary.requiredRunRate ?? 0).toFixed(2)}</b></span></div><p>Need {summary.runsRequired} runs from {summary.ballsRemaining} balls</p></div>}
        {match.status === 'interrupted' && <p>Match suspended</p>}
        {error && <p role="alert">{error} <button onClick={onRetry}>Retry</button></p>}
        {waiting&&<><div className="spectator-line"><strong>{match.playingXI?.teamA?.teamName??match.teamAName} vs {match.playingXI?.teamB?.teamName??match.teamBName}</strong></div><div className="spl-hero-score-row"><strong>0/0 <small>(0.0 ov)</small></strong><span className="spl-hero-rate">CRR <b>0.00</b></span></div><p>Waiting for opening players</p></>}
        {!payload && !waiting && <p>{ready ? 'No saved scorecard available yet.' : 'Loading saved score…'}</p>}
        </header>} 
        {(current||finished||waiting) && <>{finished&&nav}
        {tab==='Summary'&&finished&&<CompletedSummary match={match} result={result} payload={detailPayload} onScorecard={()=>setTab('Scorecard')}/>}
        {tab==='Info' && <section className="spectator-panel spl-match-info"><h2>Match information</h2>{[['Match',match.matchNumber!=null?`Match ${match.matchNumber}`:null],['Teams',`${match.playingXI?.teamA?.teamName??match.teamAName??'Team A'} vs ${match.playingXI?.teamB?.teamName??match.teamBName??'Team B'}`],['Scheduled',match.scheduledAt?`${formatMatchDate(match.scheduledAt)} · ${formatMatchTime(match.scheduledAt)}`:null],['Stage',match.stage],['Status',match.status],['Venue',match.venue],['Format',match.rulesSnapshot?.matchRules?.overs!=null?`${match.rulesSnapshot.matchRules.overs} overs`:null],['Toss',match.toss?.winnerTeamId!=null&&match.toss?.decision?`${String(match.toss.winnerTeamId)===String(match.teamAId)?match.playingXI?.teamA?.teamName??match.teamAName:match.playingXI?.teamB?.teamName??match.teamBName} elected to ${match.toss.decision}`:null],['Result',result?.winnerTeamName?`${result.winnerTeamName} won${result.margin!=null?` by ${result.margin} ${result.marginType??''}`:''}`:result?.type==='tie'?'Match tied':result?.administrativeOutcome]].filter(([,v])=>v!=null&&v!=='').map(([label,value])=><div className="spl-info-row" key={label}><small>{label}</small><strong>{value}</strong></div>)}</section>}
        {tab==='Squads' && <section className="spectator-panel spl-squad"><h2>Squads</h2><div className="spl-squad-tabs">{['teamA','teamB'].map((key,n)=><button key={key} aria-pressed={squadTeam===key} onClick={()=>setSquadTeam(key)}>{match.playingXI?.[key]?.teamName??(n?match.teamBName:match.teamAName)??`Team ${n?'B':'A'}`}</button>)}</div><h3>Playing XI</h3>{(match.playingXI?.[squadTeam]?.players??[]).map((player,i)=>{const name=player.name??player.playerName??String(player),id=player.playerId??player.id;return <div className="spl-squad-row" key={id??i}><span className="spl-squad-avatar" aria-hidden="true">{name.charAt(0)}</span><div>{id?<Link to={`/players/${encodeURIComponent(id)}`}>{name}</Link>:<strong>{name}</strong>}{player.role&&<small>{player.role}</small>}</div>{(player.isCaptain||(id!=null&&String(id)===String(match.playingXI?.[squadTeam]?.captainId)))&&<small className="spl-squad-badge" aria-label="Captain">C</small>}{(player.isWicketkeeper||(id!=null&&String(id)===String(match.playingXI?.[squadTeam]?.wicketkeeperId)))&&<small className="spl-squad-badge" aria-label="Wicketkeeper">WK</small>}</div>})}{!match.playingXI?.[squadTeam]?.players?.length&&<p>No playing XI recorded.</p>}</section>}
        {tab==='Stats' && <section className="spectator-panel">{detailCurrent?<MatchStats entries={detailEntries}/>:<p role="status">{detailError||(waiting?'No deliveries recorded yet.':'Loading match statistics…')}</p>}</section>}
        {breaking&&tab==='Live'&&<small role="status">{spectatorConnection({live,online,error,ready})}{error&&<button onClick={onRetry}>Retry</button>}</small>}
        {tab==='Live' && (breaking?<ClassicInningsBreak innings={detailCurrent??current} match={match} chasingName={String(current.battingTeamId)===String(match.teamAId)?match.playingXI?.teamB?.teamName??match.teamBName:match.playingXI?.teamA?.teamName??match.teamAName} details={!!detailCurrent||!compact}/>:current&&<ClassicStats innings={current} batters={batters} bowlers={bowler?[bowler]:[]} partnership={partnership}/>)}
        {tab==='Live'&&!breaking&&!terminal&&milestones.length>0&&<section className="spectator-panel spl-live-milestones"><strong>Approaching milestones</strong>{milestones.map(m=><p key={`${m.role}-${m.id}`}><b>{m.name}</b> · {m.text}</p>)}</section>}
        {tab==='Live'&&<><div className="classic-quick-links"><Link to="/leaderboards"><Trophy size={17}/>Leaderboard</Link><Link to="/points-table"><Table2 size={17}/>Points table</Link></div><button className="classic-commentary-heading" onClick={()=>setTab('Overs')}><strong>Commentary</strong><ChevronRight size={22}/></button>{detailSession?<MatchCommentary key="live-preview" match={detailSession.match??match} session={detailSession} embedded classic preview/>:<p role="status">{detailError||(waiting?'Waiting for opening players':'Loading commentary…')}</p>}</>}
        {tab==='Scorecard'  && <section className="spectator-panel">{detailCurrent?<ProfessionalScorecard innings={detailCurrent} entries={detailEntries} result={result} hideSummary={detailEntries.length===1}/>:<p role="status">{detailError||(waiting?'No deliveries recorded yet.':'Loading current full scorecard…')}</p>}</section>}
        {tab==='Overs' && <section className="spectator-panel">{detailSession?<MatchCommentary key={detailSession.state.matchId} match={detailSession.match ?? match} session={detailSession} embedded classic/>:<p role="status">{detailError||(waiting?'No deliveries recorded yet.':'Loading current commentary…')}</p>}</section>}</>}
        
    </main>;
}

export default memo(SpectatorScorecard);
