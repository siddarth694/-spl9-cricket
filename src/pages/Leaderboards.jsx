import {useSeason} from "../context/SeasonContext.jsx";
import {ArchiveBoards} from "../archive/ArchiveSections.jsx";
import {useTabSwipe} from '../utils/tabSwipe.js';
import { readAnalyticsDocument } from "../utils/analyticsServerRead.js";
import {Link} from "react-router-dom";
import {useEffect,useMemo,useState} from 'react';
import {doc} from 'firebase/firestore';
import {db} from '../firebase.js';
import {useMatches} from '../context/MatchContext.jsx';
import {SEASON_ID,SEASON_NUMBER} from '../utils/season.js';
import {readAnalyticsScore} from '../utils/playerAnalytics.js';
import {categories,leaderboardPlayers,rankPlayers} from '../utils/leaderboards.js';
import '../styles/playerAnalytics.css';
import '../styles/leaderboardsClassic.css';
import '../styles/leaderboardFullStats.css';
import {rankMvp} from '../utils/mvpRankings.js';
const rate=v=>v==null?"—":Number(v).toFixed(2);
const fmt=(v)=>v==null?"—":typeof v==='object'?`${v.wickets}/${v.runs}`:Number.isInteger(v)?v:v.toFixed(2);
export default function Leaderboards(){return useSeason().archive?<ArchiveBoards/>:<CurrentLeaderboards/>;}
function CurrentLeaderboards(){
 const {matches,loading,isLive,syncError}=useMatches();
 const [scope,setScope]=useState('competitive'),[category,setCategory]=useState('runs'),[tab,setTab]=useState('MVP'),[team,setTeam]=useState(''),[minBat,setMinBat]=useState(12),[minBowl,setMinBowl]=useState(12),[retry,setRetry]=useState(0),[snapshot,setSnapshot]=useState(null);
 const [metrics,setMetrics]=useState({Batting:'runs',Bowling:'wickets'});
 const chooseTab=t=>{setTab(t);setCategory(metrics[t]??'runs');};
 const swipe=useTabSwipe(['MVP','Batting','Bowling'],tab,chooseTab);
 const fixtures=matches.filter(m=>m.tournamentId===SEASON_ID&&['completed','live','interrupted'].includes(m.status)&&m.scoringVersion>0&&(scope==='friendly'?m.stage==='friendly':['league','semifinal','final'].includes(m.stage)));
 const signature=JSON.stringify(fixtures.map(m=>[m.id,m.status,m.scoringVersion]).sort());const online=!loading&&isLive&&!syncError;
 useEffect(()=>{if(!online)return;let active=true;async function load(){const records=[],failed=[];for(const m of fixtures){if(!active)return;try{const s=await readAnalyticsDocument(doc(db,'scorecards',m.id));records.push(readAnalyticsScore(m,s.data()));}catch{failed.push(m.id);}}if(active)setSnapshot({signature,scope,retry,records,failed});}load();return()=>{active=false};},[online,signature,scope,retry]);
 const current=online&&snapshot?.signature===signature&&snapshot?.scope===scope&&snapshot?.retry===retry;
 const players=useMemo(()=>current?leaderboardPlayers(snapshot.records):[],[current,snapshot]);
 const teams=[...new Map(players.flatMap(p=>p.teams))].sort((a,b)=>String(a[1]).localeCompare(String(b[1])));
 const rows=tab==='MVP'?rankMvp(players,team):rankPlayers(players,category,{team,minBat,minBowl}); const metric=tab==='MVP'?'mvp':category; const title=tab==='MVP'?'MVP points':categories.find(c=>c[0]===category)?.[1];const complete=current&&!snapshot.failed.length;
 const core=tab==='Batting'?[['runs','R'],['batAvg','Avg'],['batSR','SR'],['fours','4s'],['sixes','6s']]:tab==='Bowling'?[['wickets','W'],['bowlBalls','O'],['economy','Econ'],['bowlAvg','Avg'],['dots','Dots'],['maidens','M']]:[['runs','R'],['wickets','W'],['fielding','Fld'],['mvp','Pts']];
 const columns=core.some(([key])=>key===metric)?core:[...core,[metric,title]];
 const value=(p,key)=>key==='bowlBalls'?`${Math.floor(p.bowlBalls/6)}.${p.bowlBalls%6}`:key==='fielding'?p.catches+p.stumpings+p.runOuts:key==='batAvg'&&p.outs===0&&p.runs>0?'∞':['batAvg','batSR','economy','bowlAvg','bowlSR'].includes(key)?rate(p[key]):fmt(p[key]);
 return <section className="lb-classic min-w-0" {...swipe}><h1 className="text-2xl font-bold">Leaderboards</h1><p className="spl-muted text-sm">SPL Season {SEASON_NUMBER}</p>
 <div className="spl-card pa-panel"><div className="lb-tabs" aria-label="Leaderboard category">{['MVP','Batting','Bowling'].map(t=><button key={t} type="button" aria-pressed={tab===t} onClick={()=>chooseTab(t)}>{t}</button>)}</div>
 {tab!=='MVP'&&<select aria-label="Statistic" value={category} onChange={e=>{const v=e.target.value;setCategory(v);setMetrics(old=>({...old,[tab]:v}));}}>{categories.filter(c=>c[2]===tab).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select>}
 <div className="lb-toolbar"><div className="lb-chips" aria-label="Match scope">{[['competitive','Official']].map(([key,label])=><button key={key} type="button" aria-pressed={scope===key} onClick={()=>{setScope(key);setTeam('')}}>{label}</button>)}</div><button type="button" disabled={!online} onClick={()=>setRetry(n=>n+1)}>Refresh</button></div>
 <details className="lb-filters"><summary>Filters &amp; ranking rules</summary><div className="pa-select"><label>Team<select value={team} onChange={e=>setTeam(e.target.value)}><option value="">All teams</option>{teams.map(([id,name])=><option key={id} value={id}>{name}</option>)}</select></label><label>Minimum batting balls<select value={minBat} onChange={e=>setMinBat(+e.target.value)}>{[1,6,12,24,48].map(n=><option key={n}>{n}</option>)}</select></label><label>Minimum bowling balls<select value={minBowl} onChange={e=>setMinBowl(+e.target.value)}>{[1,6,12,24,48].map(n=><option key={n}>{n}</option>)}</select></label></div><p>Change season using the existing season selector. Team filters select recorded membership; totals remain season-wide. Rate thresholds apply only to rate rankings. Competitive fixtures include league, semifinal and final. Super Overs excluded. Runs awards: average then strike rate. Wickets awards: economy then bowling average. MVP ties: runs, wickets, batting average, batting strike rate, economy, bowling average. Remaining award ties use name then player ID; other metrics may share rank.</p><p>MVP = runs + 20 × wickets + 10 × catches, stumpings and credited run-out involvements. This is a custom SPL formula, not an official cricket rating.</p></details>
 <p role="status">{!online?'Reconnect to confirm rankings.':!current?'Loading scorecards…':`${snapshot.records.length} matches loaded; ${snapshot.failed.length} unavailable.`}</p>{scope==='friendly'&&<p className="lb-preview">Friendly preview — not official rankings</p>}{current&&snapshot.failed.length>0&&<p role="alert">Incomplete scorecards — rankings withheld. Refresh to retry.</p>}
 {complete&&<><h3>{title}</h3>{rows.length?<><div className="lb-hero"><span className="lb-award">{tab==='MVP'?'MVP leader':category==='runs'?'Orange Cap':category==='wickets'?'Purple Cap':'Category leader'}</span><strong>{rows.filter(p=>p.rank===1).map(p=>p.name).join(', ')}</strong><span>{rows[0].teams.map(t=>t[1]).join(', ')}</span><b>{fmt(rows[0][metric])}</b><small>{title}</small></div><div className="pa-scroll lb-full-stats"><table><thead><tr><th>#</th><th>Player / Team</th>{columns.map(([key,label])=><th key={key} aria-sort={key===metric?(['economy','bowlAvg','bowlSR'].includes(key)?'ascending':'descending'):undefined}>{label}</th>)}</tr></thead><tbody>{rows.map(p=><tr key={p.id}><td>{p.rank}</td><td><strong><Link to={`/players/${encodeURIComponent(p.id)}`}>{p.name}</Link></strong><small className="lb-team">{p.teams.map(t=>t[1]).join(', ')||'—'}</small></td>{columns.map(([key,label])=><td key={key} data-stat={label} className={key===metric?'lb-active-stat':undefined}>{value(p,key)}</td>)}</tr>)}</tbody></table></div></>:<p>No qualifying recorded performances.</p>}</>}
 </div></section>;
}
