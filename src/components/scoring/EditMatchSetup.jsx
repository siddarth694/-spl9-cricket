import {useState} from 'react';
import {correctSetup} from '../../utils/setupCorrection.js';
export default function EditMatchSetup({match,squads,onApply,onCancel}){
 const [draft,setDraft]=useState(()=>JSON.parse(JSON.stringify({playingXI:match.playingXI,toss:match.toss})));
 const [active,setActive]=useState('teamA');
 const [error,setError]=useState('');
 const keys=['teamA','teamB'];
 const team=draft.playingXI[active];
 const pool=squads[active];
 function update(key,patch){setError('');setDraft(d=>({...d,playingXI:{...d.playingXI,[key]:{...d.playingXI[key],...patch}}}));}
 function replace(i,id){const p=team.players[i];update(active,{players:team.players.map((x,j)=>j===i?{id}:x),captainId:team.captainId===p.id?id:team.captainId,wicketkeeperId:team.wicketkeeperId===p.id?id:team.wicketkeeperId});}
 function save(){try{const next=correctSetup(match,draft,squads);if(window.confirm('Confirm match setup correction?'))onApply(next);}catch(e){setError(e.message);}}
 return <section className="v3-step spl-setup-correction spl-setup-compact">
 <header><h2>Edit Match Setup</h2><button type="button" className="v3-secondary" onClick={onCancel}>Cancel</button></header>
 <div className="spl-setup-teams" role="group" aria-label="Select team">{keys.map(key=><button type="button" key={key} aria-pressed={active===key} className={active===key?'v3-primary':'v3-secondary'} onClick={()=>setActive(key)}>{draft.playingXI[key].teamName}</button>)}</div>
 <div className="spl-setup-body">
 <div className="spl-setup-heading"><strong>Playing XI</strong><span>{team.players.length} / {match.rulesSnapshot?.matchRules?.playingXI ?? team.players.length}</span></div>
 <div className="spl-setup-players">{team.players.map((p,i)=><label key={i} className="spl-setup-player"><span>{i+1}</span><select aria-label={`Player ${i+1}`} value={p.id} onChange={e=>replace(i,e.target.value)}>{pool.filter(x=>x.id===p.id||!team.players.some(y=>y.id===x.id)).map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select><span className="spl-setup-role">{[team.captainId===p.id?'C':'',team.wicketkeeperId===p.id?'WK':''].filter(Boolean).join('/')}</span></label>)}</div>
 <div className="spl-setup-pair">{['captainId','wicketkeeperId'].map(field=><label key={field}>{field==='captainId'?'Captain':'Wicketkeeper'}<select value={team[field]} onChange={e=>update(active,{[field]:e.target.value})}>{team.players.map(p=><option key={p.id} value={p.id}>{pool.find(x=>x.id===p.id)?.name||p.id}</option>)}</select></label>)}</div>
 <details className="spl-setup-toss"><summary>Edit Toss</summary><div className="spl-setup-pair"><label>Toss winner<select value={draft.toss.winnerTeamId} onChange={e=>setDraft(d=>({...d,toss:{...d.toss,winnerTeamId:Number(e.target.value)}}))}>{keys.map(k=><option key={k} value={match.playingXI[k].teamId}>{match.playingXI[k].teamName}</option>)}</select></label><label>Decision<select value={draft.toss.decision} onChange={e=>setDraft(d=>({...d,toss:{...d.toss,decision:e.target.value}}))}><option value="bat">Bat</option><option value="bowl">Bowl</option></select></label></div></details>
 </div>{error&&<p role="alert">{error}</p>}<footer><button type="button" className="v3-primary" onClick={save}>Save Changes</button></footer></section>;
}
