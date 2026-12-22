import {useState} from 'react';
import ShotAnalytics from './ShotAnalytics.jsx';
export default function MatchStats({entries}){
 const [selected,setSelected]=useState(null);
 const entry=entries.find(e=>e.id===selected)??entries.at(-1);
 if(!entry)return <p>No innings available.</p>;
 const i=entry.innings;
 const batting=Object.values(i.batting??{}).filter(p=>p.balls||p.runs).sort((a,b)=>b.runs-a.runs), bowling=Object.values(i.bowling??{}).filter(p=>p.balls||p.runs||p.wickets||p.wides||p.noBalls).sort((a,b)=>b.wickets-a.wickets||a.runs-b.runs);
 return <div className="spl-match-stats"><h2>Top performers</h2><label>Innings <select value={entry.id} onChange={e=>setSelected(e.target.value)}>{entries.map(e=><option key={e.id} value={e.id}>{e.label}</option>)}</select></label><h3>Batting</h3>{batting.length?batting.slice(0,3).map((p,n)=><div className="spectator-line" key={p.playerId??n}><span>{p.name}</span><strong>{p.runs} ({p.balls})</strong></div>):<p>No batting figures recorded.</p>}<h3>Bowling</h3>{bowling.length?bowling.slice(0,3).map((p,n)=><div className="spectator-line" key={p.playerId??n}><span>{p.name}</span><strong>{p.wickets}/{p.runs}</strong></div>):<p>No bowling figures recorded.</p>}<ShotAnalytics key={entry.id} innings={i}/></div>;
}
