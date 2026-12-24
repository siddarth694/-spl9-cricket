import {useSeason} from "../../context/SeasonContext.jsx";
import {ArchiveStandings} from "../../archive/ArchiveSections.jsx";
import {dlsResultSuffix} from "../../utils/dlsDisplay.js";
import {ChevronDown, ChevronUp} from "lucide-react";
import SmartNRR from "./SmartNRR.jsx";
import { readAnalyticsDocument } from "../../utils/analyticsServerRead.js";
import {useEffect,useMemo,useState} from 'react';
import {doc} from 'firebase/firestore';
import {db} from '../../firebase.js';
import {useMatches} from '../../context/MatchContext.jsx';
import {useTournament} from '../../context/TournamentContext.jsx';
import {SEASON_ID,SEASON_NUMBER} from '../../utils/season.js';
import {readAnalyticsScore} from '../../utils/playerAnalytics.js';
import {buildStandings} from '../../utils/standings.js';
import '../../styles/playerAnalytics.css';
export default function Standings(props){return useSeason().archive?<ArchiveStandings/>:<CurrentStandings {...props}/>;}
function CurrentStandings({teams,initiallyOpen=false}){
 const {matches,loading,isLive,syncError}=useMatches();const tournament=useTournament();const rules=tournament.tournament.pointsRules;
 const [expanded,setExpanded]=useState({});
 const [stage,setStage]=useState('league'),[open,setOpen]=useState(initiallyOpen),[retry,setRetry]=useState(0),[snapshot,setSnapshot]=useState(null),[zone,setZone]=useState(0);
 const fixtures=matches.filter(m=>m.tournamentId===SEASON_ID&&m.stage===stage&&['completed','noResult','abandoned'].includes(m.status));
 const signature=JSON.stringify(fixtures.map(m=>[m.id,m.version,m.scoringVersion,m.status,m.result]).sort((a,b)=>a[0].localeCompare(b[0])));
 const online=!loading&&isLive&&!syncError&&tournament.isLive&&!tournament.syncError;
 useEffect(()=>{if(!open||!online)return;let active=true;const load=async()=>{const records=[];if(rules.enableNRR)await Promise.all(fixtures.filter(m=>m.result&&m.result.nrrPolicy!=='exclude'&&(m.result.type!=='no-result'||m.result.nrrPolicy==='actual')).map(async m=>{try{const s=await readAnalyticsDocument(doc(db,'scorecards',m.id));records.push(readAnalyticsScore(m,s.data()));}catch{/* Missing scores are reported by standings engine. */}}));if(active)setSnapshot({signature,stage,records,nrr:rules.enableNRR,retry});};load();return()=>{active=false};},[open,online,signature,stage,retry,rules.enableNRR]);
 const current=snapshot?.signature===signature&&snapshot?.stage===stage&&snapshot?.nrr===rules.enableNRR&&snapshot?.retry===retry;
 const table=useMemo(()=>buildStandings(teams,fixtures,current?snapshot.records:[],rules,{stage,qualifiers:2}),[teams,signature,current,snapshot,rules,stage,zone]);
 const confirmed=online&&current&&table.complete;
 const remaining=matches.filter(m=>m.tournamentId===SEASON_ID&&m.stage==='league'&&['scheduled','live','interrupted'].includes(m.status));
 return <><section className="spl-card spl-standings"><div className="spl-standings-heading"><strong>Top 2 advance to the final</strong><button onClick={()=>setRetry(x=>x+1)} disabled={!online} aria-label="Refresh standings">↻</button></div>{!confirmed&&<p role="status">{!online?'Standings not confirmed':!current?'Loading official scorecards…':'Incomplete scorecards — NRR ranking withheld'}</p>}<table className="spl-fixed-standings"><colgroup>{["rank","team","played","won","lost","points","nrr","expand"].map(c=><col key={c} className={`spl-col-${c}`}/>)}</colgroup><thead><tr>{["#","Team","P","W","L","Pts","NRR", ""].map(h=><th scope="col" key={h}>{h}</th>)}</tr></thead><tbody>{table.rows.map(t=><TeamRows key={t.id} t={t} confirmed={confirmed} expanded={expanded[t.id]} toggle={()=>setExpanded(x=>({...x,[t.id]:!x[t.id]}))} matches={[...fixtures,...remaining]} teams={teams}/> )}</tbody></table><details><summary>Ranking rules &amp; full statistics</summary><p>Points first, then NRR. Identical points and NRR share rank. Top two are the qualification zone, not confirmed finalists. League only; Super Overs excluded.</p>{table.rows.map(t=><p key={t.id}>{t.name}: {t.tied} tied · {t.noResult} no result · {t.form.join(' ')}</p>)}</details></section><details className="spl-card spl-nrr-toggle"><summary>Smart NRR Calculator</summary><SmartNRR rows={table.rows} fixtures={remaining} rules={rules} ready={confirmed&&rules.enableNRR}/></details></>;
}
function TeamRows({t,confirmed,expanded,toggle,matches,teams}){return <><tr><td className={confirmed&&t.inZone?"spl-zone":""}>{confirmed?t.rank:"—"}</td><td className="spl-team-name">{t.name}</td><td>{t.played}</td><td>{t.won}</td><td>{t.lost}</td><td><strong>{t.points}</strong></td><td>{confirmed&&t.nrr!=null?`${t.nrr>=0?'+':''}${t.nrr.toFixed(3)}`:'—'}</td><td><button className="spl-expand-team" aria-label={`Match results for ${t.name}`} aria-expanded={!!expanded} onClick={toggle}>{expanded?<ChevronUp size={16} aria-hidden="true"/>:<ChevronDown size={16} aria-hidden="true"/>}</button></td></tr>{expanded&&<tr><td colSpan={8} className="spl-team-results">{matches.filter(m=>[m.teamAId,m.teamBId].map(String).includes(t.id)).map(m=>{const opponent=String(m.teamAId)===t.id?m.teamBId:m.teamAId;const r=m.result;const won=String(r?.winnerTeamId)===t.id;return <div className={`spl-result-row ${(r?.type==='win'?(won?'win':'loss'):r?.type==='tie'||m.status==='live'?'active':'neutral')}`} key={m.id}><span>vs {teams.find(x=>String(x.id)===String(opponent))?.name??opponent}</span><strong>{(r?.type==='win'?`${won?'Won':'Lost'}${r.margin!=null&&r.marginType?` by ${r.margin} ${r.marginType}`:''}`:r?.type==='tie'?'Tied':r?.type==='no-result'?'No result':m.status==='scheduled'?'Yet to play':m.status==='abandoned'?'Abandoned':m.status==='interrupted'?'Suspended':m.status==='completed'?'Result unavailable':'In progress') + dlsResultSuffix(r)}</strong></div>})}</td></tr>}</>;}
