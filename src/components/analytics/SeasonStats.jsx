import {useEffect,useState} from 'react';
import {doc} from 'firebase/firestore';
import {db} from '../../firebase.js';
import {useMatches} from '../../context/MatchContext.jsx';
import {SEASON_ID} from '../../utils/season.js';
import {readAnalyticsDocument} from '../../utils/analyticsServerRead.js';
import {readAnalyticsScore} from '../../utils/playerAnalytics.js';
import {buildPartnerships} from '../../utils/scorecardHistory.js';
export default function SeasonStats(){
 const {matches,isLive}=useMatches(),[open,setOpen]=useState(false),[data,setData]=useState(null);
 const fixtures=matches.filter(m=>m.tournamentId===SEASON_ID&&m.status==='completed'&&m.stage!=='friendly'&&!m.result?.administrativeOutcome),key=JSON.stringify(fixtures.map(m=>[m.id,m.scoringVersion]));
 useEffect(()=>{if(!open||!isLive)return;let active=true;Promise.all(fixtures.map(async m=>{try{return readAnalyticsScore(m,(await readAnalyticsDocument(doc(db,'scorecards',m.id))).data());}catch{return null;}})).then(records=>{if(active)setData({key,records});});return()=>{active=false};},[open,isLive,key]);
 const records=data?.key===key?data.records:null, complete=records&&records.every(Boolean), innings=complete?records.flatMap(r=>r.innings):[], bat=innings.flatMap(i=>Object.values(i.batting)), bowl=innings.flatMap(i=>Object.values(i.bowling)), deliveries=innings.flatMap(i=>i.deliveries), sum=(a,k)=>a.reduce((n,x)=>n+(Number(x[k])||0),0), balls=sum(innings,'legalBalls'),runs=sum(innings,'runs'),fours=sum(bat,'fours'),sixes=sum(bat,'sixes'),dots=deliveries.filter(d=>d.legalBall&&d.totalRuns===0).length, partnerships=innings.flatMap(buildPartnerships), ratio=(a,b)=>b?(a/b).toFixed(2):'—';
 const metrics=[['Matches',fixtures.length],['Innings',innings.length],['Runs',runs],['Wickets',sum(innings,'wickets')],['Legal balls',balls],['Extras',innings.reduce((n,i)=>n+Object.values(i.extras??{}).reduce((a,b)=>a+(Number(b)||0),0),0)],['Fours',fours],['Sixes',sixes],['Fifties',bat.filter(p=>p.runs>=50&&p.runs<100).length],['Hundreds',bat.filter(p=>p.runs>=100).length],['50+ partnerships',partnerships.filter(p=>p.runs>=50).length],['100+ partnerships',partnerships.filter(p=>p.runs>=100).length],['Catches',sum(innings.flatMap(i=>Object.values(i.fielding??{})),'catches')],['Stumpings',sum(innings.flatMap(i=>Object.values(i.fielding??{})),'stumpings')],['Maidens',sum(bowl,'maidens')],['Dot balls',dots],['Boundary runs %',ratio(100*(4*fours+6*sixes),runs)],['Balls per boundary',ratio(balls,fours+sixes)],['Balls per dot',ratio(balls,dots)],['Dot ball %',ratio(100*dots,balls)]];
 return <details className="spl-card spl-season-stats" onToggle={e=>setOpen(e.currentTarget.open)}><summary>Season Stats</summary><p className="spl-muted">Completed official matches · Regular innings</p>{!isLive?<p>Reconnect to confirm statistics.</p>:!records?<p>Loading scorecards…</p>:!complete?<p>Some scorecards are unavailable. Statistics withheld.</p>:<div className="spl-stats-grid">{metrics.map(([label,value])=><div key={label}><strong>{value}</strong><small>{label}</small></div>)}</div>}</details>;
}
