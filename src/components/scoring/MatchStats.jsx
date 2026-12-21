import {automaticDls,dlsMinimumOvers} from "../../utils/automaticDls.js";
import {useState} from 'react';
import {getInningsSummary} from '../../utils/inningsEngine.js';
import {buildPartnerships} from '../../utils/scorecardHistory.js';
import ShotAnalytics from './ShotAnalytics.jsx';
export default function MatchStats({entries}){
 const [selected,setSelected]=useState(null);
 const entry=entries.find(e=>e.id===selected)??entries.at(-1);
 if(!entry)return <p>No innings available.</p>;
 const first=entries.find(e=>e.id==="0-1")?.innings, chase=entries.find(e=>e.id==="0-2")?.innings;
 let dls,error; try{dls=automaticDls(first,chase);}catch(e){error=e.message;}
 const i=entry.innings, deliveries=i.deliveries??[], bpo=i.ballsPerOver||6;
 let legal=0,total=0;const overs=[],worm=[0];let dots=0;
 for(const d of deliveries){const index=Math.floor(legal/bpo);overs[index]=(overs[index]??0)+(d.totalRuns??0);total+=d.totalRuns??0;if(d.legalBall){legal++;if(!d.totalRuns)dots++;if(legal%bpo===0)worm.push(total);}}
 if(legal%bpo||worm.at(-1)!==total)worm.push(total);
 const batting=Object.values(i.batting??{}).sort((a,b)=>b.runs-a.runs), bowling=Object.values(i.bowling??{}).sort((a,b)=>b.wickets-a.wickets||a.runs-b.runs);
 const partnerships=buildPartnerships(i);const max=Math.max(1,...overs), maxRun=Math.max(1,...worm);
 return <div className="spl-match-stats"><h2>Match statistics</h2><details><summary>DLS calculator</summary><p>ICC Standard Edition</p>{dls?<><p>Minimum overs: {dlsMinimumOvers(chase)}</p><p>Par score: <strong>{dls.par}</strong></p><p>{chase.runs}/{chase.wickets} · {dls.margin===0?"Level":`${Math.abs(dls.margin)} runs ${dls.margin>0?"ahead":"behind"}`}</p>{!dls.eligible&&<p>Not eligible for a new DLS result.</p>}</>:<p>{error}</p>}</details><label>Innings <select value={entry.id} onChange={e=>setSelected(e.target.value)}>{entries.map(e=><option key={e.id} value={e.id}>{e.label}</option>)}</select></label><h3>Run rate comparison</h3>{entries.map(e=><div className="spectator-line" key={e.id}><span>{e.label}</span><strong>{getInningsSummary(e.innings).runRate.toFixed(2)}</strong></div>)}<div className="spl-stats-grid">{[['Fours',batting.reduce((n,p)=>n+(p.fours??0),0)],['Sixes',batting.reduce((n,p)=>n+(p.sixes??0),0)],['Dot balls',legal?`${(dots*100/legal).toFixed(1)}%`:'—']].map(([label,value])=><div key={label}><strong>{value}</strong><small>{label}</small></div>)}</div><h3>Manhattan · runs per over</h3>{overs.length?<div className="spl-over-chart" role="img" aria-label="Runs per over">{overs.map((r,n)=><div key={n}><small>{r}</small><span style={{height:`${Math.max(2,r/max*85)}px`}}/><small>{n+1}</small></div>)}</div>:<p>No deliveries recorded.</p>}<h3>Worm · cumulative runs</h3><svg viewBox="0 0 300 100" role="img" aria-label={`Cumulative runs ending at ${total}`}><polyline fill="none" stroke="currentColor" strokeWidth="2" points={worm.map((r,n)=>`${8+n/Math.max(1,worm.length-1)*284},${90-r/maxRun*80}`).join(' ')}/></svg><h3>Top performers</h3>{batting.slice(0,3).map(p=><div className="spectator-line" key={p.playerId}><span>{p.name}</span><strong>{p.runs} ({p.balls})</strong></div>)}{bowling.slice(0,3).map(p=><div className="spectator-line" key={p.playerId}><span>{p.name}</span><strong>{p.wickets}/{p.runs}</strong></div>)}<h3>Partnerships</h3>{partnerships.map((p,n)=><div className="spectator-line" key={n}><span>{p.players.map(x=>x.name).join(' & ')}</span><strong>{p.runs} ({p.balls})</strong></div>)}<details><summary>Wagon wheel &amp; shot analytics</summary><ShotAnalytics key={entry.id} innings={i}/></details></div>;
}
