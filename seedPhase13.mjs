// Local emulator fixture generator. Never uses production configuration.
import {createInitialScore,getCurrentInnings,getEligibleBatters,getEligibleBowlers} from './src/utils/inningsEngine.js';
import {applyValidatedEvent,replayValidatedEvents} from './src/utils/scoringValidation.js';
import {createDefaultTournament,createMatchRulesSnapshot} from './src/utils/tournamentRules.js';
import {readAnalyticsScore,buildPlayerAnalytics} from './src/utils/playerAnalytics.js';
import {randomUUID} from 'node:crypto';
import assert from 'node:assert/strict';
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
if(process.argv.includes('--self-test')){
 const teams=Array.from({length:4},(_,i)=>({id:i+1,name:`Team ${i+1}`,players:Array.from({length:15},(_,j)=>({id:`p${i}_${j}`,name:`Player ${i}_${j}`}))}));
 const rows=fixtures(teams,9,createDefaultTournament(9),1);const analytics=buildPlayerAnalytics(rows.map(r=>readAnalyticsScore(r.match,r.score)));assert.equal(rows.length,6);assert(analytics.some(p=>p.bowl.wickets>0));assert(analytics.some(p=>Object.keys(p.zones).length));console.log(`PASS: six replay-validated completed matches, ${analytics.length} players with analytics`);
}else{
 const {initializeApp,deleteApp}=await import('firebase/app');const {getAuth,connectAuthEmulator,signInWithEmailAndPassword}=await import('firebase/auth');const {getFirestore,connectFirestoreEmulator,collection,doc,getDocsFromServer,getDocFromServer,query,where,terminate}=await import('firebase/firestore');
 const app=initializeApp({projectId:'demo-spl-cricket',apiKey:'demo-spl-cricket',authDomain:'localhost'},'phase13-seed');const auth=getAuth(app),db=getFirestore(app);connectAuthEmulator(auth,'http://127.0.0.1:9099',{disableWarnings:true});connectFirestoreEmulator(db,'127.0.0.1',8080);
 try{
 const {user}=await signInWithEmailAndPassword(auth,'admin@spl-demo.test','DemoOnly123!');assert.equal(user.uid,'p382LEeJy8SgxorPsSeiluGmrWr2');
 const registry=await getDocsFromServer(collection(db,'seasons'));const season=registry.docs.map(d=>d.data()).find(d=>d.status==='active')?.number??9,sid=`season${season}`;
 const ar=doc(db,'auction',sid),tr=doc(db,'tournaments',sid);const a=(await getDocFromServer(ar)).data(),t=(await getDocFromServer(tr)).data();if(!a||!t)throw Error('Run the Phase 10 demo seed first');
 const teams=a.teams.map(team=>({...team,players:a.players.filter(p=>a.transactions.some(x=>x.playerId===p.id&&x.teamId===team.id&&['Sold','Retained'].includes(x.type)))}));assert.equal(teams.length,4);assert(teams.every(t0=>t0.players.length>=t.settings.matchRules.playingXI),'Insufficient allocated players; run Phase 10 demo seed first');
 const existing=await getDocsFromServer(query(collection(db,'matches'),where('tournamentId','==',sid)));const rows=fixtures(teams,season,t.settings,Math.max(0,...existing.docs.map(d=>d.data().matchNumber??0))+1);
 // Emulator owner REST commit allows synthetic completed fixtures without changing security rules. Atomic create-only preconditions prevent overwrites.
 const base='http://127.0.0.1:8080/v1/projects/demo-spl-cricket/databases/(default)/documents';
 const encode=v=>v===null?{nullValue:null}:Array.isArray(v)?{arrayValue:{values:v.map(encode)}}:typeof v==='object'?{mapValue:{fields:fields(v)}}:typeof v==='boolean'?{booleanValue:v}:typeof v==='number'?Number.isInteger(v)?{integerValue:String(v)}:{doubleValue:v}:{stringValue:String(v)};
 const fields=o=>Object.fromEntries(Object.entries(o).filter(([,v])=>v!==undefined).map(([k,v])=>[k,encode(v)]));
 const writes=[];for(const {match,score} of rows){const m=await getDocFromServer(doc(db,'matches',match.id)),s=await getDocFromServer(doc(db,'scorecards',match.id));if(m.exists()&&s.exists()){readAnalyticsScore({...m.data(),id:m.id},s.data());continue;}if(m.exists()||s.exists())throw Error('Partial existing fixture; refusing overwrite');for(const [path,data] of [[`matches/${match.id}`,match],[`scorecards/${match.id}`,score],[`matches/${match.id}/lifecycle/1`,{schemaVersion:1,matchId:match.id,version:1,action:'finalize',reason:'Synthetic demo fixture',result:match.result,sessionJson:score.sessionJson,recordedBy:user.uid}]]){writes.push({update:{name:`projects/demo-spl-cricket/databases/(default)/documents/${path}`,fields:fields({...data,updatedBy:user.uid})},currentDocument:{exists:false},updateTransforms:[{fieldPath:path.includes('/lifecycle/')?'recordedAt':'updatedAt',setToServerValue:'REQUEST_TIME'}]});}}
 if(writes.length){const res=await fetch(base+':commit',{method:'POST',headers:{Authorization:'Bearer owner','Content-Type':'application/json'},body:JSON.stringify({writes})});if(!res.ok)throw Error(await res.text());}
 console.log(`PASS: ${rows.length} completed demo matches available in ${sid}; ${writes.length/3} newly created. Existing data preserved.`);
 }catch(e){console.error('Seed stopped:',e.message);process.exitCode=1;}finally{await terminate(db);await deleteApp(app);}
}
