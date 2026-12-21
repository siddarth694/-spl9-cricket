import {dlsNrrInputs} from './dlsNrr.js';
// Read-only standings. Aggregate overs as fractions, never cricket decimal notation.
export function inningsRateInput(i, actual=false){
 if(!Number.isFinite(i.runs)||i.runs<0||!Number.isInteger(i.legalBalls)||i.legalBalls<0||!Number.isInteger(i.maxBalls)||i.maxBalls<=0||i.legalBalls>i.maxBalls||!Number.isInteger(i.ballsPerOver)||i.ballsPerOver<=0)throw Error('Invalid innings');
 const balls=!actual&&i.endReason==='all-out'?i.maxBalls:i.legalBalls;
 if(!balls)throw Error('Zero overs');return {runs:i.runs,overs:balls/i.ballsPerOver};
}
export function buildStandings(teams,matches,records,rules,{stage='league',qualifiers=0}={}){
 const rows=new Map(teams.map(t=>[String(t.id),{id:String(t.id),name:t.name,played:0,won:0,lost:0,tied:0,noResult:0,points:0,runsFor:0,oversFor:0,runsAgainst:0,oversAgainst:0,form:[],nrr:null}]));
 const scores=new Map(records.map(r=>[r.match.id,r]));const seen=new Set(),missing=[],invalid=[];
 for(const m of [...matches].sort((a,b)=>String(a.scheduledAt??'').localeCompare(String(b.scheduledAt??''))||String(a.id).localeCompare(String(b.id)))){
 if(m.stage!==stage||!['completed','noResult','abandoned'].includes(m.status)||seen.has(m.id))continue;seen.add(m.id);
 const a=rows.get(String(m.teamAId)),b=rows.get(String(m.teamBId)),r=m.result;if(!a||!b||a===b||!r){invalid.push(m.id);continue;}
 const p=m.rulesSnapshot?.pointsRules??rules;let outcomes,points;
 if(r.type==='win'&&[a.id,b.id].includes(String(r.winnerTeamId))){outcomes=String(r.winnerTeamId)===a.id?['won','lost']:['lost','won'];points=outcomes.map(x=>x==='won'?p.win:p.loss);}
 else if(r.type==='tie'){outcomes=['tied','tied'];points=[p.tie,p.tie];}
 else if(r.type==='no-result'){outcomes=['noResult','noResult'];points=[p.noResult,p.noResult];}
 else {invalid.push(m.id);continue;}
 if(r.administrativeOutcome)points=[r.teamAPoints,r.teamBPoints];
 if(points.some(x=>!Number.isFinite(x)||x<0)){invalid.push(m.id);continue;}
 [a,b].forEach((t,j)=>{t.played++;t[outcomes[j]]++;t.points+=points[j];t.form.push({won:'W',lost:'L',tied:'T',noResult:'NR'}[outcomes[j]]);});
 if(!rules.enableNRR||r.nrrPolicy==='exclude'||r.type==='no-result')continue;
 const rec=scores.get(m.id);try{
 if(!rec||rec.match.scoringVersion!==m.scoringVersion||rec.innings.length!==2)throw Error('Missing score');
 const ia=rec.innings.find(i=>String(i.battingTeamId)===a.id),ib=rec.innings.find(i=>String(i.battingTeamId)===b.id);
 if(!ia||!ib||String(ia.bowlingTeamId)!==b.id||String(ib.bowlingTeamId)!==a.id)throw Error('Team mismatch');
 let x,y;
 if(r.dls){const [first,second]=rec.innings;const adjusted=dlsNrrInputs(first,second,r.dls,inningsRateInput);[x,y]=String(first.battingTeamId)===a.id?adjusted:[adjusted[1],adjusted[0]];}else{x=inningsRateInput(ia);y=inningsRateInput(ib);}
 for(const [t,f,g] of [[a,x,y],[b,y,x]]){t.runsFor+=f.runs;t.oversFor+=f.overs;t.runsAgainst+=g.runs;t.oversAgainst+=g.overs;}
 }catch{missing.push(m.id);}
 }
 const complete=!missing.length&&!invalid.length;
 for(const t of rows.values())if(rules.enableNRR&&complete&&t.oversFor>0&&t.oversAgainst>0)t.nrr=t.runsFor/t.oversFor-t.runsAgainst/t.oversAgainst;
 const sorted=[...rows.values()].sort((a,b)=>b.points-a.points||(complete&&rules.enableNRR?(b.nrr??0)-(a.nrr??0):0)||a.name.localeCompare(b.name));
 const equal=(a,b)=>a.points===b.points&&(!rules.enableNRR||!complete||Math.abs((a.nrr??0)-(b.nrr??0))<1e-10);
 sorted.forEach((t,i)=>{t.rank=i&&equal(t,sorted[i-1])?sorted[i-1].rank:i+1;t.inZone=complete&&qualifiers>0&&t.played>0&&t.rank<=qualifiers&&!(sorted[qualifiers]&&sorted[qualifiers-1]&&equal(sorted[qualifiers],sorted[qualifiers-1]));});
 return {rows:sorted,missing,invalid,complete};
}
