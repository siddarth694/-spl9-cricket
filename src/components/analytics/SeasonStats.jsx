import {useEffect,useState} from 'react';
import {doc,collection,query,where,getDocsFromServer} from 'firebase/firestore';
import {db} from '../../firebase.js';
import {stats} from '../../archive/data.js';
import {SEASON_NUMBER} from '../../utils/season.js';
import {readAnalyticsDocument} from '../../utils/analyticsServerRead.js';
import {readAnalyticsScore} from '../../utils/playerAnalytics.js';
import {buildPartnerships} from '../../utils/scorecardHistory.js';
export default function SeasonStats({historical=[],cloud=[SEASON_NUMBER]}={}){
 const [data,setData]=useState(null),[retry,setRetry]=useState(0);
 const key=cloud.join(',');
 useEffect(()=>{let active=true;setData(null);(async()=>{try{const groups=await Promise.all(cloud.map(async n=>{const snap=await getDocsFromServer(query(collection(db,'matches'),where('tournamentId','==',`season${n}`)));return snap.docs.map(d=>({...d.data(),id:d.id})).filter(m=>m.status==='completed'&&m.stage!=='friendly'&&!m.result?.administrativeOutcome)}));const fixtures=groups.flat();const records=await Promise.all(fixtures.map(async m=>readAnalyticsScore(m,(await readAnalyticsDocument(doc(db,'scorecards',m.id))).data())));if(active)setData({key,records,fixtures});}catch{if(active)setData({key,error:true});}})();return()=>{active=false};},[key,retry]);
 const fixtures=data?.fixtures??[];
 const records=cloud.length===0?[]:data?.key===key?data.records:null, complete=records&&records.every(Boolean), innings=complete?records.flatMap(r=>r.innings):[], bat=innings.flatMap(i=>Object.values(i.batting)), bowl=innings.flatMap(i=>Object.values(i.bowling)), deliveries=innings.flatMap(i=>i.deliveries), sum=(a,k)=>a.reduce((n,x)=>n+(Number(x[k])||0),0), balls=sum(innings,'legalBalls'),runs=sum(innings,'runs'),fours=sum(bat,'fours'),sixes=sum(bat,'sixes'),dots=deliveries.filter(d=>d.legalBall&&d.totalRuns===0).length, partnerships=innings.flatMap(buildPartnerships), ratio=(a,b)=>b?(a/b).toFixed(2):'—';
 const metrics=[['Matches',fixtures.length],['Innings',innings.length],['Runs',runs],['Wickets',sum(innings,'wickets')],['Legal balls',balls],['Extras',innings.reduce((n,i)=>n+Object.values(i.extras??{}).reduce((a,b)=>a+(Number(b)||0),0),0)],['Fours',fours],['Sixes',sixes],['Fifties',bat.filter(p=>p.runs>=50&&p.runs<100).length],['Hundreds',bat.filter(p=>p.runs>=100).length],['50+ partnerships',partnerships.filter(p=>p.runs>=50).length],['100+ partnerships',partnerships.filter(p=>p.runs>=100).length],['Catches',sum(innings.flatMap(i=>Object.values(i.fielding??{})),'catches')],['Stumpings',sum(innings.flatMap(i=>Object.values(i.fielding??{})),'stumpings')],['Maidens',sum(bowl,'maidens')],['Dot balls',dots],['Boundary runs %',ratio(100*(4*fours+6*sixes),runs)],['Balls per boundary',ratio(balls,fours+sixes)],['Balls per dot',ratio(balls,dots)],['Dot ball %',ratio(100*dots,balls)]];
 const totals=metrics.slice(0,16).map(([label,value],i)=>[label,historical.reduce((sum,n)=>sum+stats[n][i],value)]);
 const [r,ball,four,six,dot]=[2,4,6,7,15].map(i=>totals[i][1]);
 totals.push(['Boundary runs %',ratio(100*(4*four+6*six),r)],['Balls per boundary',ratio(ball,four+six)],['Balls per dot',ratio(ball,dot)],['Dot ball %',ratio(100*dot,ball)]);
 return <section className="spl-card spl-season-stats"><p className="spl-muted">Recorded official statistics · {historical.length? 'Historical published totals; ball-count conventions may differ. ':''}Regular innings</p>{cloud.length>0&&data?.error?<p role="alert">Statistics unavailable. <button onClick={()=>setRetry(x=>x+1)}>Retry</button></p>:!records?<p role="status">Loading scorecards…</p>:!complete?<p>Some scorecards are unavailable. Statistics withheld.</p>:<div className="spl-stats-grid">{totals.map(([label,value])=><div key={label}><strong>{value}</strong><small>{label==='Legal balls'&&historical.length?'Recorded balls':label}</small></div>)}</div>}</section>;
}
