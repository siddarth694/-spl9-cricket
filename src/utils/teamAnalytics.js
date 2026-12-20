// Derived, read-only regular match analytics; no Firestore writes.
const ratio=(n,d)=>d>0?n/d:null;
const sum=(a,k)=>a.reduce((n,r)=>n+(r[k]??0),0);
const phases=()=>Object.fromEntries(['Powerplay','Middle','Death'].map(k=>[k,{runs:0,balls:0,wickets:0}]));
export function buildTeamAnalytics(records){
 const teams=new Map(),seen=new Set();
 const get=(id,name)=>{id=String(id);if(!teams.has(id))teams.set(id,{id,name,history:[],bat:[],bowl:[],head:new Map(),players:new Map(),deliveries:[],batPhases:phases(),bowlPhases:phases()});return teams.get(id)};
 for(const {match,innings} of [...records].sort((a,b)=>String(a.match.scheduledAt??'').localeCompare(String(b.match.scheduledAt??''))||a.match.id.localeCompare(b.match.id))){
  if(seen.has(match.id)||innings.length!==2||match.status!=='completed')continue;seen.add(match.id);
  const first=innings[0],second=innings[1],a=get(first.battingTeamId,first.battingTeamName),b=get(second.battingTeamId,second.battingTeamName);
  if(a.id===b.id)continue;
  for(const [t,o,i] of [[a,b,first],[b,a,second]]){
   const result=match.result?.type==='tie'?'Tie':match.result?.type==='win'?(String(match.result.winnerTeamId)===t.id?'Win':String(match.result.winnerTeamId)===o.id?'Loss':'Other'):'Other';
   const row={matchId:match.id,date:match.scheduledAt,opponent:o.name,result,mode:i===first?'Bat first':'Chase',runs:i.runs,wickets:i.wickets};t.history.push(row);
   const h=t.head.get(o.id)??{name:o.name,played:0,Win:0,Loss:0,Tie:0,Other:0};h.played++;h[result]++;t.head.set(o.id,h);
  }
  for(const i of innings){
   const t=get(i.battingTeamId,i.battingTeamName),o=get(i.bowlingTeamId,i.bowlingTeamName),bpo=i.ballsPerOver;
   const row={runs:i.runs,wickets:i.wickets,balls:i.legalBalls,overs:i.legalBalls/bpo,batRuns:sum(Object.values(i.batting),'runs'),boundaryRuns:4*sum(Object.values(i.batting),'fours')+6*sum(Object.values(i.batting),'sixes'),dots:0};
   let legal=0, wickets=0;const pp=match.rulesSnapshot?.powerplayRules;const totalOvers=Math.ceil(i.maxBalls/bpo),deathStart=Math.floor(totalOvers*0.8)+1;
   for(const d of i.deliveries){if(d.type==='dead-ball')continue;const over=Math.floor(legal/bpo)+1;const phase=pp?.enabled&&pp.phases?.some(p=>over>=p.startOver&&over<=p.endOver)?'Powerplay':over>=deathStart?'Death':'Middle';const w=Math.max(0,(d.wickets??wickets)-wickets);wickets=d.wickets??wickets;for(const bucket of [t.batPhases[phase],o.bowlPhases[phase]]){bucket.runs+=d.totalRuns??0;bucket.balls+=d.legalBall?1:0;bucket.wickets+=w;}if(d.legalBall){legal++;if(d.totalRuns===0)row.dots++;}t.deliveries.push(d);}
   t.bat.push(row);o.bowl.push(row);
   for(const [team,rows] of [[t,Object.values(i.batting)],[o,Object.values(i.bowling)]])for(const p of rows){if(p.playerId==null)continue;const id=String(p.playerId),r=team.players.get(id)??{id,name:p.name,runs:0,wickets:0};if(team===t)r.runs+=p.runs??0;else r.wickets+=p.wickets??0;team.players.set(id,r);}
  }
 }
 return [...teams.values()].map(t=>{const played=t.history.length,wins=t.history.filter(r=>r.result==='Win').length;const split=mode=>{const rows=t.history.filter(r=>r.mode===mode);return `${rows.filter(r=>r.result==='Win').length}/${rows.length}`};const stats={played,wins,losses:t.history.filter(r=>r.result==='Loss').length,ties:t.history.filter(r=>r.result==='Tie').length,other:t.history.filter(r=>r.result==='Other').length,winPct:ratio(100*wins,played),highest:t.bat.length?Math.max(...t.bat.map(r=>r.runs)):null,lowest:t.bat.length?Math.min(...t.bat.map(r=>r.runs)):null,average:ratio(sum(t.bat,'runs'),t.bat.length),runs:sum(t.bat,'runs'),wicketsLost:sum(t.bat,'wickets'),runRate:ratio(sum(t.bat,'runs'),sum(t.bat,'overs')),runsConceded:sum(t.bowl,'runs'),wicketsTaken:sum(t.bowl,'wickets'),concededRate:ratio(sum(t.bowl,'runs'),sum(t.bowl,'overs')),boundaryPct:ratio(100*sum(t.bat,'boundaryRuns'),sum(t.bat,'batRuns')),dotPct:ratio(100*sum(t.bat,'dots'),sum(t.bat,'balls')),bowlingDotPct:ratio(100*sum(t.bowl,'dots'),sum(t.bowl,'balls')),batFirstWins:split('Bat first'),chaseWins:split('Chase')};return {...t,stats,head:[...t.head.values()],players:[...t.players.values()]};}).sort((a,b)=>a.name.localeCompare(b.name));
}
