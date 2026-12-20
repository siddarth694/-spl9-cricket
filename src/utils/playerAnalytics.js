// Read-only regular-innings statistics. No writes or cached derived totals.
const ratio=(n,d)=>d>0?n/d:null;
const num=n=>Number.isFinite(n)?n:0;
export function readAnalyticsScore(match,score){
 if(score?.matchId!==match.id||score.status!==match.status||score.version!==match.scoringVersion) throw Error('Scorecard version mismatch');
 const state=JSON.parse(score.sessionJson).regularSession?.state;
 if(state?.matchId!==match.id||!Array.isArray(state.innings)||!state.innings.length) throw Error('Invalid scorecard');
 for(const i of state.innings) if(!i.batting||!i.bowling||!Array.isArray(i.deliveries)||!(i.ballsPerOver>0)) throw Error('Incomplete innings');
 return {match,innings:state.innings};
}
export function buildPlayerAnalytics(records){
 const players=new Map(), seen=new Set();
 const get=(id,name)=>{id=String(id);if(!players.has(id))players.set(id,{id,name,batting:[],bowling:[],zones:Object.create(null),matchups:Object.create(null),matches:new Set()});return players.get(id)};
 for(const {match,innings} of [...records].sort((a,b)=>String(a.match.scheduledAt??'').localeCompare(String(b.match.scheduledAt??''))||String(a.match.id).localeCompare(String(b.match.id)))){
  if(seen.has(match.id))continue;seen.add(match.id);
  for(const i of innings){
   const meta={matchId:match.id,date:match.scheduledAt,innings:i.number,team:i.battingTeamName};
   for(const p of Object.values(i.batting))if(p.playerId!=null&&p.status!=='yet-to-bat'){
    const a=get(p.playerId,p.name);a.matches.add(match.id);a.batting.push({...meta,runs:num(p.runs),balls:num(p.balls),fours:num(p.fours),sixes:num(p.sixes),out:p.status==='out',status:p.status});
   }
   for(const p of Object.values(i.bowling))if(p.playerId!=null&&[p.balls,p.runs,p.wickets,p.wides,p.noBalls].some(n=>n>0)){
    const a=get(p.playerId,p.name);a.matches.add(match.id);a.bowling.push({...meta,runs:num(p.runs),balls:num(p.balls),wickets:num(p.wickets),dots:num(p.dots),maidens:num(p.maidens),overs:num(p.balls)/i.ballsPerOver});
   }
   for(const d of i.deliveries){
    if(d.strikerId==null||d.bowlerId==null||d.type==='dead-ball')continue;
    const a=get(d.strikerId,d.strikerName), b=get(d.bowlerId,d.bowlerName);
    if(d.shot?.region&&Number.isFinite(d.shot.x)&&Number.isFinite(d.shot.y)&&Math.abs(d.shot.x)<=1.5&&Math.abs(d.shot.y)<=1.5){const z=a.zones[d.shot.region]??={shots:0,runs:0};z.shots++;z.runs+=num(d.batterRuns)}
    for(const [p,other,role] of [[a,b,'batting'],[b,a,'bowling']]){const key=role+':'+other.id;const m=p.matchups[key]??={role,id:other.id,name:other.name,runs:0,balls:0,legalBalls:0};m.runs+=num(d.batterRuns);m.balls+=d.ballFaced?1:0;m.legalBalls+=d.legalBall?1:0;}
   }
  }
 }
 const sum=(rows,k)=>rows.reduce((n,r)=>n+num(r[k]),0);
 return [...players.values()].map(p=>{
  const a=p.batting,b=p.bowling,runs=sum(a,'runs'),balls=sum(a,'balls'),outs=a.filter(r=>r.out).length,wickets=sum(b,'wickets'),conceded=sum(b,'runs'),bowled=sum(b,'balls'),fours=sum(a,'fours'),sixes=sum(a,'sixes');
  const best=[...b].sort((x,y)=>y.wickets-x.wickets||x.runs-y.runs)[0];
  return {...p,matches:p.matches.size,bat:{runs,balls,outs,innings:a.length,average:ratio(runs,outs),strikeRate:ratio(100*runs,balls),highest:a.length?Math.max(...a.map(r=>r.runs)):null,fours,sixes,boundaryPct:ratio(100*(4*fours+6*sixes),runs),thirties:a.filter(r=>r.runs>=30&&r.runs<50).length,fifties:a.filter(r=>r.runs>=50&&r.runs<100).length,hundreds:a.filter(r=>r.runs>=100).length},bowl:{wickets,conceded,balls:bowled,average:ratio(conceded,wickets),economy:ratio(conceded,sum(b,'overs')),strikeRate:ratio(bowled,wickets),dotPct:ratio(100*sum(b,'dots'),bowled),maidens:sum(b,'maidens'),best:best?`${best.wickets}/${best.runs}`:null}};
 }).sort((a,b)=>String(a.name).localeCompare(String(b.name))||a.id.localeCompare(b.id));
}
