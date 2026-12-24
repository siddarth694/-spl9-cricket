import {useSeason} from "../context/SeasonContext.jsx";
import {archives,stats} from "../archive/data.js";
import {archiveBucket,historicalPlayers} from "../archive/legacy.js";
import {legacyData,legacyRank} from "../utils/legacyRecords.js";
import {ArchiveStandings} from "../archive/ArchiveSections.jsx";
import {confirmedFinal} from "../utils/refinement.js";
import {useEffect,useMemo,useState} from 'react';
import {Link,useLocation,useNavigate} from 'react-router-dom';
import {Trophy,Award,Target,ChevronRight,CalendarDays,Shield} from 'lucide-react';
import {collection,doc,getDocsFromServer,query,where} from 'firebase/firestore';
import {db} from '../firebase.js';
import {SEASON_CATALOG,seasonId} from '../utils/season.js';
import {readAnalyticsDocument} from '../utils/analyticsServerRead.js';
import {readAnalyticsScore} from '../utils/playerAnalytics.js';
import {rankPlayers,categories} from '../utils/leaderboards.js';
import {rankMvp} from '../utils/mvpRankings.js';
import {eligibleHistory,historicalAnalytics} from '../utils/historicalAnalytics.js';
import {buildStandings} from '../utils/standings.js';
import '../styles/approvedClassic.css';
import '../styles/historyExperience.css';
const readableName=value=>typeof value==='string'&&value.trim()&&!/^\d+$/.test(value.trim())?value.trim():null;
function resolveSeasonNames(matches,auction){
 const names=new Map();
 for(const m of matches)for(const side of ['A','B']){const name=readableName(m[`team${side}Name`])??readableName(m.playingXI?.[`team${side}`]?.teamName);if(name)names.set(String(m[`team${side}Id`]),name);}
 for(const t of auction?.teams??[]){const name=readableName(t.name);if(name)names.set(String(t.id),name);}
 return matches.map(m=>({...m,teamAName:names.get(String(m.teamAId))??'Team name unavailable',teamBName:names.get(String(m.teamBId))??'Team name unavailable'}));
}
const catalog=()=>SEASON_CATALOG.filter(s=>['active','archived'].includes(s.status)).sort((a,b)=>b.number-a.number);
const player=p=><Link to={`/players/${encodeURIComponent(p.id)}`}>{p.name}</Link>;
const result=m=>m.result?.summary??m.result?.description??(m.result?.type==='win'?`${m.result.winnerTeamName??(String(m.result.winnerTeamId)===String(m.teamAId)?m.teamAName:m.teamBName)??'Winning team'} won${m.result.margin?` by ${m.result.margin} ${m.result.marginType??''}`:''}`:m.result?.type==='tie'?'Tied':m.status==='abandoned'?'Abandoned':'No result');
function Tabs({items,value,onChange}){return <nav className="approved-tabs">{items.map(t=><button key={t} aria-pressed={value===t} onClick={()=>onChange(t)}>{t}</button>)}</nav>}
function MatchCard({m,records}){const rec=records.find(r=>r.match.id===m.id);return <Link className="approved-card hx-match" to={`/matches/${encodeURIComponent(m.id)}/live?season=${m.season}`}><div className="approved-row"><small>{m.stage} · {String(m.scheduledAt??'').slice(0,10)}</small><ChevronRight className="approved-end" size={16}/></div>{['A','B'].map(k=>{const i=rec?.innings.find(i=>String(i.battingTeamId)===String(m[`team${k}Id`]));const a=m.archiveScores?.[m[`team${k}Id`]];return <div className="hx-line" key={k}><strong>{m[`team${k}Name`]??m[`team${k}Id`]}</strong><span>{a?`${a.runs}/${a.wickets} (${a.overs})`:i?`${i.runs}/${i.wickets} (${Math.floor(i.legalBalls/i.ballsPerOver)}.${i.legalBalls%i.ballsPerOver})`:'—'}</span></div>})}<strong className="hx-green">{result(m)}</strong>{m.result?.manOfTheMatch&&<small>Man of the Match: {m.result.manOfTheMatch.name}</small>}<small>{m.archiveScores?"Match result":"Full scorecard"}</small></Link>}
export default function HistoricalAnalytics(){
 const seasons=useSeason().seasons.filter(s=>["active","archived"].includes(s.status)).sort((a,b)=>b.number-a.number), location=useLocation(),navigate=useNavigate(),params=new URLSearchParams(location.search);
 const season=Number(params.get('historySeason'))||seasons.find(s=>s.status==='archived')?.number||seasons[0]?.number;
 const tab=params.get('historyTab')||'Seasons',view=params.get('historyView')||'Summary',group=params.get('historyGroup')||'Batting',stage=params.get('historyStage')||'All',teamKey=params.get('historyTeam')||'';
 const change=values=>{const p=new URLSearchParams(location.search);Object.entries(values).forEach(([k,v])=>p.set(k,String(v)));navigate({pathname:location.pathname,search:p.toString()},{replace:true,preventScrollReset:true})};
 const [cache,setCache]=useState({}),[retry,setRetry]=useState(0);
 const wanted=tab==='Seasons'?[season]:seasons.map(s=>s.number),signature=wanted.join(',');
 useEffect(()=>{let active=true;(async()=>{for(const s of wanted){if(cache[s]||!active)continue;if(archives[s]){if(active)setCache(old=>({...old,[s]:{...archiveBucket(s),errors:[]}}));continue;}const matches=[],records=[],errors=[];let auction=null,rules=null;try{const res=await getDocsFromServer(query(collection(db,'matches'),where('tournamentId','==',seasonId(s))));for(const d of res.docs){const m={...d.data(),id:d.id,season:s};if(!eligibleHistory(m,'official'))continue;matches.push(m);if(m.status==='completed'&&m.scoringVersion>0){try{const score=await readAnalyticsDocument(doc(db,'scorecards',m.id));records.push(readAnalyticsScore(m,score.data()));}catch{errors.push(m.id)}}}}catch{errors.push('matches')}
 try{auction=(await readAnalyticsDocument(doc(db,'auction',seasonId(s)))).data();const tournament=(await readAnalyticsDocument(doc(db,'tournaments',seasonId(s)))).data();rules=tournament?.settings?.pointsRules??tournament?.pointsRules;}catch{ /* optional metadata */ }
 if(active)setCache(old=>({...old,[s]:{matches:resolveSeasonNames(matches,auction),records,errors,auction,rules}}));}})();return()=>{active=false}},[signature,retry]);
 const ready=wanted.every(s=>cache[s]), errors=wanted.flatMap(s=>cache[s]?.errors??[]),matches=wanted.flatMap(s=>cache[s]?.matches??[]),records=wanted.flatMap(s=>cache[s]?.records??[]);
 const data=useMemo(()=>{
  const history=historicalAnalytics(matches,records,wanted); const merged=legacyData(Object.fromEntries(wanted.filter(s=>cache[s]).map(s=>[s,cache[s]]))); history.players=merged.players; history.summaries=merged.summaries;
  const teams=new Map(history.teams.map(t=>[t.key,t]));
  for(const s of wanted)for(const t of cache[s]?.auction?.teams??[]){
   if(t.id==null||String(t.id).trim()==='')continue;
   const key=`${s}:${t.id}`;
   if(!teams.has(key))teams.set(key,{key,season:s,name:readableName(t.name)??'Team name unavailable',played:0,won:0,lost:0,tie:0,noResult:0,unknown:0});
  }
  return {...history,teams:[...teams.values()]};
 },[cache,signature]);
 const summary=data.summaries.find(s=>s.season===season), current=cache[season],final=confirmedFinal(matches.filter(m=>m.season===season));
 const selectedTeam=data.teams.find(t=>t.key===teamKey)??data.teams[0];
 const selectedMeta=cache[selectedTeam?.season]?.auction?.teams?.find(t=>`${selectedTeam.season}:${t.id}`===selectedTeam.key);
 const selectedFinal=matches.find(m=>m.season===selectedTeam?.season&&m.stage==='final'&&m.status==='completed'&&m.result?.type==='win');
 const selectedId=selectedTeam?.key.slice(String(selectedTeam.season).length+1);
 const achievement=selectedFinal&&String(selectedFinal.result.winnerTeamId)===selectedId?'Champion':selectedFinal&&[selectedFinal.teamAId,selectedFinal.teamBId].map(String).includes(selectedId)?'Runner-up':selectedTeam?.played?'Season matches recorded':'Yet to play' ;
 const standings=current?.rules&&Array.isArray(current.auction?.teams)?buildStandings(current.auction.teams,current.matches,current.records,current.rules):null;
 const metrics=group==='MVP'?[['mvp','Most MVP points']]:categories.filter(c=>c[2]===group);
 return <section className="approved-classic hx"><h1>Historical Analysis</h1><h2>SPL through the years</h2><small>Explore seasons, champions and all-time records.</small><Tabs items={['Seasons','Records','Teams']} value={tab} onChange={t=>change({historyTab:t})}/>
 {tab==='Seasons'&&<select aria-label="Season" value={season} onChange={e=>change({historySeason:e.target.value,historyView:'Summary',historyStage:'All'})}>{seasons.map(s=><option key={s.number} value={s.number}>SPL {s.number}{s.status==='active'?' · Current season':''}</option>)}</select>}
 {!ready?<p role="status">Loading historical records…</p>:errors.length?<div role="alert">Some historical records are unavailable. Totals withheld. <button className="approved-outline" onClick={()=>{setCache({});setRetry(n=>n+1)}}>Retry</button></div>:<>
 {tab==='Seasons'&&summary&&<><article className="approved-card"><div className="approved-row"><Trophy size={36} color="#B79543"/><div><small>{summary.champion?'Season champion':'Season status'}</small><h2>{summary.champion??(summary.matches?'Champion not confirmed':'No completed matches recorded')}</h2><small>SPL {season}</small></div></div><div className="approved-three hx-divider">{[['Teams',current?.auction?.teams?.length??'—'],['Matches',summary.matches],['Runs',summary.scored?summary.runs:'—']].map(([k,v])=><div key={k}><strong className="approved-number">{v}</strong><small>{k}</small></div>)}</div></article><Tabs items={['Summary','Matches','Standings']} value={view} onChange={v=>change({historyView:v})}/>
 {view==='Summary'&&<>{!summary.matches?<div className="approved-card"><CalendarDays/><strong>No completed matches recorded</strong><small>Historical statistics appear when official results are available.</small></div>:<><h2>{final?"Tournament awards":"Season leaders"}</h2>{[[Trophy,'MVP',summary.mvp,archives[season]?'historicalMvp':'mvp'],[Award,'Best batter',summary.bat,'runs'],[Target,'Best bowler',summary.bowl,'wickets']].map(([Icon,label,ps,k])=><div className="hx-award" key={label}><Icon size={24} color="#B79543"/><div><small>{label}</small>{ps.length?ps.map(p=><div key={p.id}>{player(p)} <small>{p[k]}</small></div>):'Not available'}</div></div>)}<small>{final?"Calculated from recorded official scorecards; verify before presenting awards.":"Provisional leaders — final awards pending."}</small>{final&&<><h2>The final</h2><MatchCard m={final} records={records}/></>}<button className="approved-outline" onClick={()=>change({historyView:'Matches'})}>Explore all season matches <ChevronRight size={16}/></button></>}</>}
 {view==='Matches'&&<><Tabs items={['All','League','Final']} value={stage} onChange={v=>change({historyStage:v})}/><small>Latest matches first</small>{matches.filter(m=>stage==='All'||m.stage===stage.toLowerCase()).sort((a,b)=>String(b.scheduledAt??'').localeCompare(String(a.scheduledAt??''))).map(m=><MatchCard key={m.id} m={m} records={records}/>)}{!matches.some(m=>stage==='All'||m.stage===stage.toLowerCase())&&<p>No recorded matches.</p>}</>}
 {view==='Standings'&&<><h2>League standings</h2>{archives[season]?<ArchiveStandings number={season}/>:standings?.complete?<table className="hx-table"><thead><tr>{['#','Team','P','W','Pts','NRR'].map(t=><th key={t}>{t}</th>)}</tr></thead><tbody>{standings.rows.map(t=><tr key={t.id}>{[t.rank,t.name,t.played,t.won,t.points,t.nrr==null?'—':t.nrr.toFixed(3)].map((v,i)=><td key={i}>{v}</td>)}</tr>)}</tbody></table>:<p>Verified standings unavailable.</p>}{final&&<MatchCard m={final} records={records}/>}</> }</>}
 {tab==='Records'&&<><small>All-time official SPL records</small><Tabs items={['Batting','Bowling','MVP','Fielding']} value={group} onChange={v=>change({historyGroup:v})}/>{metrics.map(([k,label])=>{const p=legacyRank(data.players,k)[0];return <article className="approved-card" key={k}><small>{label}</small>{p?<div className="hx-line"><strong>{player(p)}</strong><strong className="hx-green">{k==='best'?`${p.best.wickets}/${p.best.runs}`:Number.isInteger(p[k])?p[k]:Number(p[k]).toFixed(2)}</strong></div>:<small>No eligible record</small>}</article>})}</>}
 {tab==='Teams'&&<>{selectedTeam?<><select aria-label="Team and season" value={selectedTeam.key} onChange={e=>change({historyTeam:e.target.value})}>{data.teams.map(t=><option key={t.key} value={t.key}>{t.name} · SPL {t.season}</option>)}</select><article className="approved-card"><div className="hx-team-heading"><Shield size={32} color={selectedMeta?.color??"currentColor"}/><h2>{selectedTeam.name}</h2></div><div className="approved-three">{[['Matches played',selectedTeam.played],['Matches won',selectedTeam.won],['Matches lost',selectedTeam.lost]].map(([k,v])=><div key={k}><strong className="approved-number">{v}</strong><small>{k}</small></div>)}</div></article>{selectedMeta?.captain&&<p>Captain: {selectedMeta.captain}</p>}<h2>Season performance</h2><button className="approved-outline" onClick={()=>change({historyTab:'Seasons',historySeason:selectedTeam.season,historyView:'Summary'})}><span>SPL {selectedTeam.season}</span><span>{achievement}</span><ChevronRight size={16}/></button><h2>Head-to-head</h2>{!data.pairs.some(p=>JSON.parse(p.key).includes(selectedTeam.key))&&<p>No previous meetings recorded.</p>}{data.pairs.filter(p=>JSON.parse(p.key).includes(selectedTeam.key)).map(p=>{const first=JSON.parse(p.key)[0]===selectedTeam.key,w=first?p.aWins:p.bWins,l=first?p.bWins:p.aWins;return <article className="approved-card" key={p.key}><strong>{first?p.b:p.a}</strong><div className="hx-line"><small className="hx-win">{w} wins</small><small className="hx-loss">{l} losses</small></div><div className="hx-bar"><span style={{width:`${100*w/p.played}%`}}/><span style={{width:`${100*l/p.played}%`}}/></div>{(p.tie+p.noResult+p.unknown)>0&&<small>{p.tie} tied · {p.noResult} no result · {p.unknown} result unavailable</small>}</article>})}</>:<p>No recorded team history.</p>}</>}
 </>}</section>
}
