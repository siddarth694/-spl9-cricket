import {createInitialScore,getCurrentInnings} from './inningsEngine.js';
import {applyValidatedEvent,replayValidatedEvents} from './scoringValidation.js';
// Correct selection and replay recorded delivery identities without changing outcomes.
export function selectionOptions(match,events,role){
 const key={striker:'strikerId',nonStriker:'nonStrikerId',bowler:'bowlerId'}[role];
 if(!key) return [];
 let state=createInitialScore(match), selections=[];
 for(let i=0;i<events.length;i++){
  const e=events[i], before=getCurrentInnings(state);
  const next=applyValidatedEvent(match,state,e).state, after=getCurrentInnings(next);
  if(before.number!==after.number) selections=[];
  if(e.type==='select-openers') for(const k of ['strikerId','nonStrikerId','bowlerId']) selections.push({i,k,field:k,id:e[k]});
  if(e.type==='select-batter') selections.push({i,k:'batter',field:'playerId',id:e.playerId});
  if(e.type==='select-bowler') selections.push({i,k:'bowlerId',field:'playerId',id:e.playerId});
  state=next;
 }
 const innings=getCurrentInnings(state), id=innings[key];
 if(!id || !['scoring','awaiting-batter','awaiting-bowler'].includes(state.status)) return [];
 const s=selections.findLast(x=>x.id===id&&(key==='bowlerId'?x.k==='bowlerId':x.k!=='bowlerId'));
 if(!s) return [];
 // Replay the selected appearance/spell, retaining every delivery outcome.
 const pool=Object.values(key==='bowlerId'?innings.bowling:innings.batting);
 return pool.filter(p=>p.playerId!==id && (key==='bowlerId'||p.status==='yet-to-bat')).flatMap(p=>{
  const edited=events.map((e,i)=>{
   if(i===s.i) return {...e,[s.field]:p.playerId};
   if(i<s.i || e.type!=='delivery') return e;
   const participants={...e.participants};
   for(const k of key==='bowlerId'?['bowlerId']:['strikerId','nonStrikerId']) if(participants[k]===id) participants[k]=p.playerId;
   const wicket=e.wicket && key!=='bowlerId' && e.wicket.playerId===id ? {...e.wicket,playerId:p.playerId}:e.wicket;
   return {...e,participants,...(wicket?{wicket}:{})};
  });
  const result=replayValidatedEvents(match,edited);
  if(!result.success) return [];
  const updated=getCurrentInnings(result.state);
  if(updated[key]!==p.playerId || updated.runs!==innings.runs || updated.wickets!==innings.wickets || updated.legalBalls!==innings.legalBalls) return [];
  return [{id:p.playerId,name:p.name,result}];
 });
}
