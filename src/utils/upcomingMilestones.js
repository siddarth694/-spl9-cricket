import {totals} from './achievementTotals.js';
const steps={season:{runs:100,fours:25,sixes:25,wickets:5,catches:5,runOuts:5,stumpings:5,dots:50,maidens:5},career:{runs:100,fours:25,sixes:25,wickets:10,catches:10,runOuts:5,stumpings:5,dots:100,maidens:10,three:5,five:5}};
const names={runs:'runs',fours:'fours',sixes:'sixes',wickets:'wickets',catches:'catches',runOuts:'run-outs',stumpings:'stumpings',dots:'dot balls',maidens:'maiden overs',three:'three-wicket hauls',five:'five-wicket hauls',fifties:'fifties',hundreds:'hundreds',highest:'individual score'};
const unit=(k,d)=>d===1?({runs:'run',fours:'four',sixes:'six',wickets:'wicket',catches:'catch',runOuts:'run-out',stumpings:'stumping',dots:'dot ball',maidens:'maiden over',three:'three-wicket haul',five:'five-wicket haul',fifties:'fifty',hundreds:'hundred'}[k]??names[k]):names[k];
const near={runs:20,fours:3,sixes:3,wickets:2,catches:2,runOuts:1,stumpings:1,dots:10,maidens:1,three:1,five:1,fifties:1,hundreds:1,highest:10};
export function upcomingMilestones(state,innings,baseline,{includeFielding=true,scorer=false,players=null}={}){
 if(!baseline||!innings)return [];
 const current=totals(state.innings),out=[],unknown=new Set(baseline.unknown??[]);
 const bat=new Set([innings.strikerId,...(scorer?[innings.nonStrikerId]:[])].filter(x=>x!=null).map(String));
 const bowl=new Set(innings.bowlerId==null?[]:[String(innings.bowlerId)]);
 const wicket=innings.deliveries?.at(-1)?.wicket;
 const fieldMetric=({caught:'catches','caught-behind':'catches','caught-and-bowled':'catches',stumped:'stumpings','run-out':'runOuts'})[wicket?.type];
 const field=new Set(includeFielding&&fieldMetric?(wicket.fielderIds?.length?wicket.fielderIds:[wicket.fielderId]).filter(x=>x!=null).map(String):[]);
 if(players){for(const p of players){const id=String(p.playerId??p.id);bat.add(id);bowl.add(id);field.add(id);current[id]??={name:p.name??p.playerName??id};}}
 const eligible=new Set([...bat,...bowl,...field]);
 const allowed=(id,k)=>['runs','fours','sixes','highest','fifties','hundreds'].includes(k)?bat.has(id):['catches','runOuts','stumpings'].includes(k)?field.has(id)&&(players||k===fieldMetric):bowl.has(id);
 const value=(id,k)=>k==='highest'?Math.max(baseline.career[id]?.highest??0,current[id]?.highest??0):(baseline.career[id]?.[k]??0)+(current[id]?.[k]??0);
 for(const id of eligible){const p=current[id];if(!p)continue;let role;const add=(priority,category,text,distance)=>out.push({id,name:p.name,priority,category,text,distance,role});
 for(const scope of ['season','career'])for(const [k,step] of Object.entries(steps[scope])){if(!allowed(id,k)||(scope==='career'&&unknown.has(k)))continue;role=['runs','fours','sixes'].includes(k)?'Batting':['catches','runOuts','stumpings'].includes(k)?'Fielding':'Bowling';const n=(baseline[scope][id]?.[k]??0)+(p[k]??0),target=(Math.floor(n/step)+1)*step,d=target-n;if(d<=(scope==='season'&&k==='runs'?15:near[k]))add(scope==='career'?1:3,scope==='career'?'Career milestone':'Season milestone',`${d} ${unit(k,d)} away from completing ${target} ${scope==='career'?'recorded career':'season'} ${names[k]} in SPL.`,d);}
 const prior=baseline.career[id];const batting=innings.batting?.[id];if(bat.has(id)&&prior?.highest>0&&batting&&batting.runs<=prior.highest){const d=prior.highest+1-batting.runs;role='Batting';if(d<=10)add(2,'Personal best',`${d} ${d===1?'run':'runs'} away from a new personal highest score (${prior.highest+1}).`,d);}
 const bowling=innings.bowling?.[id];if(bowl.has(id)&&prior?.best&&!unknown.has('best')&&bowling){const target=prior.best.wickets+(bowling.runs<prior.best.runs?0:1),d=target-bowling.wickets;role='Bowling';if(d>0&&d<=2)add(2,'Personal best',`${d} ${d===1?'wicket':'wickets'} away from improving personal best bowling figures (${prior.best.wickets}/${prior.best.runs}).`,d);}
 for(const [k,r] of Object.entries(baseline.leaders??{})){if(unknown.has(k)||!allowed(id,k)||!near[k])continue;const own=value(id,k);const others=Math.max(r.value,...Object.keys(current).filter(x=>x!==id).map(x=>value(x,k)));if(own>others||(r.ids?.length===1&&r.ids[0]===id))continue;role=['runs','fours','sixes','highest','fifties','hundreds'].includes(k)?'Batting':['catches','runOuts','stumpings'].includes(k)?'Fielding':'Bowling';let d=others+1-own;if(k==='highest'){d=others+1-(batting?.runs??0);if((batting?.runs??0)>others)continue;}if(d>0&&d<=near[k])add(0,'SPL legacy record',`${d} ${k==='highest'?unit('runs',d):unit(k,d)} away from breaking the record for ${k==='highest'?'highest individual score':'most '+names[k]} in SPL history (recorded statistics).`,d);}
 }
 return out.sort((a,b)=>a.priority-b.priority||a.distance-b.distance||a.name.localeCompare(b.name));
}

export function compactScorerMilestones(rows){const seen=new Set();return rows.filter(r=>r.role!=="Fielding"&&!seen.has(r.id)&&seen.add(r.id));}
export function compactMilestones(rows){return ['Batting','Bowling','Fielding'].flatMap(role=>{const seen=new Set();return rows.filter(r=>r.role===role&&!seen.has(r.id)&&seen.add(r.id)).slice(0,role==='Fielding'?2:1);});}
