import {buildStandings,inningsRateInput} from "./src/utils/standings.js";
// Local emulator fixture generator. Never uses production configuration.
import {createInitialScore,getCurrentInnings,getEligibleBatters,getEligibleBowlers} from './src/utils/inningsEngine.js';
import {applyValidatedEvent,replayValidatedEvents} from './src/utils/scoringValidation.js';
import {createDefaultTournament,createMatchRulesSnapshot} from './src/utils/tournamentRules.js';
import {readAnalyticsScore,buildPlayerAnalytics} from './src/utils/playerAnalytics.js';
import {randomUUID} from 'node:crypto';
import assert from 'node:assert/strict';
import {buildTeamAnalytics} from './src/utils/teamAnalytics.js';
const pairs=[[0,1],[2,3],[0,2],[1,3],[0,3],[1,2]];
function generate(match,index){
 let state=createInitialScore(match),events=[];
 const add=e=>{const r=applyValidatedEvent(match,state,{id:randomUUID(),...e});state=r.state;events.push(r.event)};
 for(let step=0;step<3000&&!['completed','tied'].includes(state.status);step++){
  const i=getCurrentInnings(state), bats=getEligibleBatters(i), bowls=getEligibleBowlers(match,i);
  if(state.status==='innings-break')add({type:'start-second-innings'});
  else if(i.status==='awaiting-openers')add({type:'select-openers',strikerId:bats[0].playerId,nonStrikerId:bats[1].playerId,bowlerId:bowls[0].playerId});
  else if(i.status==='awaiting-batter')add({type:'select-batter',playerId:bats[0].playerId});
  else if(i.status==='awaiting-bowler')add({type:'select-bowler',playerId:bowls[0].playerId,bowlerId:bowls[0].playerId});
  else if(i.status==='scoring'){
   const n=i.legalBalls, strong=(i.number===1)===(index%2===0), pattern=strong?[4,1,6,0,2,4,1,0]:[1,0,2,1,4,0,1,0];
   const wicket=n%13===12, runs=wicket?0:pattern[(n+index)%pattern.length];
   const a=(n%8)*Math.PI/4, regions=['Straight','Long On','Square Leg','Fine Leg','Third Man','Backward Point','Point','Long Off'];
   add({type:'delivery',deliveryType:'normal',runs,boundary:[4,6].includes(runs)?runs:null,shot:{x:Math.sin(a)*.85,y:-Math.cos(a)*.85,region:regions[n%8]},...(wicket?{wicket:{type:'bowled',playerId:i.strikerId}}:{})});
  }else throw Error('Unexpected state '+state.status);
 }
 assert.equal(state.status,'completed');const replay=replayValidatedEvents(match,events);assert.equal(replay.success,true);assert.deepEqual(replay.state,state);
 return {state,events};
}
function fixtures(teams,season,tournament,startNumber){
 const rulesSnapshot=createMatchRulesSnapshot(tournament), sid=`season${season}`;
 return pairs.map(([a,b],index)=>{
  const id=`phase13_demo_${sid}_${index+1}`, x=teams[a],y=teams[b];
  const xi=t=>({teamId:t.id,teamName:t.name,captainId:t.players[0].id,wicketkeeperId:t.players[1].id,players:t.players.slice(0,rulesSnapshot.matchRules.playingXI).map((p,i)=>({id:p.id,name:p.name,role:p.role??'',isCaptain:i===0,isWicketkeeper:i===1}))});
  const match={id,season,tournamentId:sid,schemaVersion:1,source:'manual',matchNumber:startNumber+index,title:`Phase 13 Demo ${index+1}`,teamAId:x.id,teamBId:y.id,stage:'friendly',scheduledAt:new Date(Date.UTC(2026,0,1+index)).toISOString(),venue:'Demo Ground',durationMinutes:90,notes:'Synthetic local emulator fixture',status:'completed',version:2,scoringVersion:1,scoringStatus:'completed',rulesSnapshot,playingXI:{teamA:xi(x),teamB:xi(y)},toss:{winnerTeamId:x.id,decision:'bat',battingFirstTeamId:x.id,bowlingFirstTeamId:y.id},interruption:null,history:[]};
  const regularSession=generate(match,index);match.result=regularSession.state.result;
  const score={schemaVersion:1,matchId:id,version:1,status:'completed',result:match.result,sessionJson:JSON.stringify({regularSession,superOverSession:null,superOverHistory:[],tieDecision:null,finalization:{confirmed:true,confirmedAt:match.scheduledAt,confirmedBy:'p382LEeJy8SgxorPsSeiluGmrWr2',result:match.result}})};
  readAnalyticsScore(match,score);return {match,score};
 });
}
{
 const teams=Array.from({length:4},(_,i)=>({id:i+1,name:`Team ${i+1}`,players:Array.from({length:15},(_,j)=>({id:`p${i}_${j}`,name:`Player ${i}_${j}`}))}));
 const rows=fixtures(teams,9,createDefaultTournament(9),1);const t=buildTeamAnalytics(rows.map(r=>readAnalyticsScore(r.match,r.score)));assert.equal(t.length,4);assert(t.every(x=>x.stats.played===3));assert.equal(t.reduce((n,x)=>n+x.stats.wins,0),6);assert.equal(t.reduce((n,x)=>n+x.stats.losses,0),6);assert(t.every(x=>x.deliveries.length>0));assert(t.every(x=>x.head.length===3));assert(t.every(x=>x.stats.runs===Object.values(x.batPhases).reduce((n,p)=>n+p.runs,0)));console.log("PASS: 7 team analytics checks against six replayed fixtures");const analytics=buildPlayerAnalytics(rows.map(r=>readAnalyticsScore(r.match,r.score)));assert.equal(rows.length,6);assert(analytics.some(p=>p.bowl.wickets>0));assert(analytics.some(p=>Object.keys(p.zones).length));console.log(`PASS: six replay-validated completed matches, ${analytics.length} players with analytics`);
}
const teams=[{id:1,name:'A'},{id:2,name:'B'}], rules={win:2,loss:0,tie:1,noResult:1,enableNRR:true};
const match={id:'m',stage:'league',status:'completed',teamAId:1,teamBId:2,scoringVersion:1,result:{type:'win',winnerTeamId:2}};
const inn=(a,b,r,balls,endReason)=>({battingTeamId:a,bowlingTeamId:b,runs:r,legalBalls:balls,maxBalls:60,ballsPerOver:6,endReason});
const innings=[inn(1,2,60,30,'all-out'),inn(2,1,61,31,'target-reached')];
const calc=(m=match,i=innings,r=rules)=>buildStandings(teams,[m],[{match:m,innings:i}],r);
assert.equal(inningsRateInput(innings[0]).overs,10);
assert.equal(inningsRateInput(innings[0],true).overs,5);
assert.equal(inningsRateInput(innings[1]).overs,31/6);
assert.equal(calc().rows[0].id,'2');assert.equal(calc().rows[0].points,2);
assert(Math.abs(calc().rows[0].nrr-(61/(31/6)-6))<1e-9);
assert.equal(calc({...match,result:{type:'tie'}}).rows.reduce((s,t)=>s+t.points,0),2);
const walk={...match,result:{type:'win',winnerTeamId:1,administrativeOutcome:'walkover',teamAPoints:3,teamBPoints:0,nrrPolicy:'exclude'}};
assert.equal(calc(walk,[]).rows[0].points,3);assert.equal(calc(walk,[]).rows[0].nrr,null);assert(calc(walk,[]).complete);
const nr={...match,status:'abandoned',result:{type:'no-result',administrativeOutcome:'abandoned',teamAPoints:1,teamBPoints:1,nrrPolicy:'actual'}};
assert.equal(calc(nr).rows[0].noResult,1);assert.equal(calc(nr).rows.find(t=>t.id==='1').oversFor,5);
assert(!calc(match,[]).complete);assert.equal(calc(match,[]).rows[0].nrr,null);
assert.equal(calc({...match,stage:'friendly'}).rows[0].played,0);
assert.equal(calc(match,innings,{...rules,enableNRR:false}).rows[0].nrr,null);
assert.equal(calc({...match,rulesSnapshot:{pointsRules:{...rules,win:4}}}).rows[0].points,4);
assert.equal(buildStandings(teams,[match,match],[{match,innings}],rules).rows[0].played,1);
assert.equal(calc({...match,result:{type:'win',winnerTeamId:1}}).rows[0].id,'1');
assert.throws(()=>inningsRateInput(inn(1,2,0,0,'target-reached')));
const demoTeams=Array.from({length:4},(_,i)=>({id:i+1,name:`Team ${i+1}`,players:Array.from({length:15},(_,j)=>({id:`p${i}_${j}`,name:`Player ${i}_${j}`}))}));
const demo=fixtures(demoTeams,9,createDefaultTournament(9),1);const standings=buildStandings(demoTeams,demo.map(r=>r.match),demo.map(r=>readAnalyticsScore(r.match,r.score)),rules,{stage:'friendly'});
assert(standings.complete);assert(standings.rows.every(t=>t.played===3));assert.equal(standings.rows.reduce((s,t)=>s+t.points,0),12);
console.log('PASS: 23 standings assertions including six replayed demo matches');
