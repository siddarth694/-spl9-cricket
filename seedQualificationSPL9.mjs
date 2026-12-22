// Local emulator fixture generator. Never uses production configuration.
import {createInitialScore,getCurrentInnings,getEligibleBatters,getEligibleBowlers} from './src/utils/inningsEngine.js';
import {applyValidatedEvent,replayValidatedEvents} from './src/utils/scoringValidation.js';
import {createDefaultTournament,createMatchRulesSnapshot} from './src/utils/tournamentRules.js';
import {readAnalyticsScore,buildPlayerAnalytics} from './src/utils/playerAnalytics.js';
import {randomUUID} from 'node:crypto';
import assert from 'node:assert/strict';
import {buildStandings} from './src/utils/standings.js';
const pairs=[[1,2],[1,3],[0,3],[2,0]];
const targets=[[[150,60,5],[130,60,7]],[[150,60,5],[140,60,6]],[[150,60,5],[124,60,6]],[[150,60,5],[140,60,6]]];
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
   const [target,balls,wickets]=targets[index][i.number-1];
   const n=i.legalBalls, left=balls-n, remaining=target-i.runs;
   const wicket=i.wickets<wickets && (wickets===10 ? (left===1 || (i.wickets<9 && n%4===3)) : n%5===2);
   const futureWickets=wickets-i.wickets-(wicket?1:0);
   const runs=wicket?0:Math.min(6,Math.max(0,remaining- Math.max(0,left-1-futureWickets)*2),remaining);
   const actual=wicket?0:(i.number===2&&index!==0&&index!==3&&left>1?Math.min(runs,Math.max(0,remaining-1)):runs);
   add({type:'delivery',deliveryType:'normal',runs:actual,boundary:[4,6].includes(actual)?actual:null,...(wicket?{wicket:{type:'bowled',playerId:i.strikerId}}:{})});
  }else throw Error('Unexpected state '+state.status);
 }
 assert.equal(state.status,'completed'); for(const [j,i] of state.innings.entries()) assert.deepEqual([i.runs,i.legalBalls,i.wickets],targets[index][j]);const replay=replayValidatedEvents(match,events);assert.equal(replay.success,true);assert.deepEqual(replay.state,state);
 return {state,events};
}
function fixtures(teams,season,tournament,startNumber){
 const rulesSnapshot=createMatchRulesSnapshot(tournament), sid=`season${season}`;
 return pairs.map(([a,b],index)=>{
  const id=`nrr_demo_${sid}_${index+1}`, x=teams[a],y=teams[b];
  const xi=t=>({teamId:t.id,teamName:t.name,captainId:t.players[0].id,wicketkeeperId:t.players[1].id,players:t.players.slice(0,rulesSnapshot.matchRules.playingXI).map((p,i)=>({id:p.id,name:p.name,role:p.role??'',isCaptain:i===0,isWicketkeeper:i===1}))});
  const match={id,season,tournamentId:sid,schemaVersion:1,source:'manual',matchNumber:startNumber+index,title:`NRR Demo ${index+1}`,teamAId:x.id,teamBId:y.id,stage:'league',scheduledAt:new Date(Date.UTC(2026,0,1+index)).toISOString(),venue:'Demo Ground',durationMinutes:90,notes:'Synthetic local emulator fixture',status:'completed',version:2,scoringVersion:1,scoringStatus:'completed',rulesSnapshot,playingXI:{teamA:xi(x),teamB:xi(y)},toss:{winnerTeamId:x.id,decision:'bat',battingFirstTeamId:x.id,bowlingFirstTeamId:y.id},interruption:null,history:[]};
  const regularSession=generate(match,index);match.result=regularSession.state.result;
  const score={schemaVersion:1,matchId:id,version:1,status:'completed',result:match.result,sessionJson:JSON.stringify({regularSession,superOverSession:null,superOverHistory:[],tieDecision:null,finalization:{confirmed:true,confirmedAt:match.scheduledAt,confirmedBy:'p382LEeJy8SgxorPsSeiluGmrWr2',result:match.result}})};
  readAnalyticsScore(match,score);return {match,score};
 });
}
import {readFileSync,writeFileSync} from 'node:fs';
const auction=JSON.parse(readFileSync(new URL('./SPL9-realistic-auction.json',import.meta.url),'utf8'));
const teams=auction.teams.map(t=>({...t,players:auction.players.filter(p=>auction.transactions.some(x=>x.playerId===p.id&&x.teamId===t.id&&['Sold','Retained'].includes(x.type)))}));
assert.equal(teams.length,4);assert(teams.every(t=>t.players.length>=11));
const tournament=createDefaultTournament(9);const rows=fixtures(teams,9,tournament,1);
const standings=buildStandings(teams,rows.map(r=>r.match),rows.map(r=>readAnalyticsScore(r.match,r.score)),tournament.pointsRules).rows;
assert.deepEqual(standings.map(r=>[r.name,r.points,r.nrr.toFixed(3)]),[["Manthani Brothers",4,"1.500"],["Arelli Brothers",2,"0.800"],["Akula Brothers",2,"-0.500"],["Sukari Brothers",0,"-1.800"]]);
console.log(standings.map(r=>`${r.name}: ${r.points} pts, ${r.nrr.toFixed(3)}`).join(' | '));
if(process.argv.includes('--self-test')){console.log('PASS: actual roster, four replay-validated matches and exact qualification standings');process.exit(0);}
const root='http://127.0.0.1:8080/v1/projects/demo-spl-cricket/databases/(default)/documents';
const prefix='projects/demo-spl-cricket/databases/(default)/documents/';
const headers={Authorization:'Bearer owner','Content-Type':'application/json'};
async function req(url,body){const r=await fetch(url,{headers,method:body?'POST':'GET',...(body?{body:JSON.stringify(body)}:{})});if(!r.ok)throw Error(`${r.status}: ${await r.text()}`);return r.json();}
async function list(path){let docs=[],token;do{const r=await req(root+'/'+path+'?pageSize=100'+(token?'&pageToken='+encodeURIComponent(token):''));docs.push(...(r.documents??[]));token=r.nextPageToken;}while(token);return docs;}
const encode=v=>v===null?{nullValue:null}:Array.isArray(v)?{arrayValue:{values:v.map(encode)}}:typeof v==='object'?{mapValue:{fields:fields(v)}}:typeof v==='boolean'?{booleanValue:v}:typeof v==='number'?Number.isInteger(v)?{integerValue:String(v)}:{doubleValue:v}:{stringValue:String(v)};
const fields=o=>Object.fromEntries(Object.entries(o).filter(([,v])=>v!==undefined).map(([k,v])=>[k,encode(v)]));
const uid='p382LEeJy8SgxorPsSeiluGmrWr2';
const seasons=await list('seasons');const active=seasons.filter(d=>d.fields?.status?.stringValue==='active');if(active.some(d=>!d.name.endsWith('/season9')))throw Error('SPL 9 is not active; refusing reset');
const oldMatches=(await list('matches')).filter(d=>d.fields?.tournamentId?.stringValue==='season9');
const ids=new Set(oldMatches.map(d=>d.name.split('/').at(-1)));
const oldScores=(await list('scorecards')).filter(d=>ids.has(d.name.split('/').at(-1))||d.fields?.tournamentId?.stringValue==='season9');
const old=[...oldMatches,...oldScores,...(await list('auction')).filter(d=>d.name===prefix+'auction/season9'),...(await list('tournaments')).filter(d=>d.name===prefix+'tournaments/season9')];
for(const m of oldMatches)old.push(...await list(m.name.slice(prefix.length)+'/lifecycle'));
const desired=new Map();const put=(path,data)=>desired.set(prefix+path,data);
const av=old.find(d=>d.name===prefix+'auction/season9');const tv=old.find(d=>d.name===prefix+'tournaments/season9');
put('auction/season9',{...auction,version:Number(av?.fields?.version?.integerValue??0)+1});
put('tournaments/season9',{settings:tournament,version:Number(tv?.fields?.version?.integerValue??0)+1,schemaVersion:1,updatedBy:uid});
for(const {match,score} of rows){put('matches/'+match.id,{...match,updatedBy:uid});put('scorecards/'+match.id,{...score,updatedBy:uid});put('matches/'+match.id+'/lifecycle/1',{schemaVersion:1,matchId:match.id,version:1,action:'finalize',reason:'Synthetic local fixture',result:match.result,sessionJson:score.sessionJson,recordedBy:uid});}
for(const [i,[a,b]] of [[0,1],[2,3]].entries()){const id=`nrr_demo_season9_upcoming_${i+1}`;put('matches/'+id,{...rows[0].match,id,matchNumber:5+i,title:`SPL 9 Test Match ${5+i}`,teamAId:teams[a].id,teamBId:teams[b].id,scheduledAt:new Date(Date.now()+(i+1)*86400000).toISOString(),status:'scheduled',version:1,scoringVersion:0,scoringStatus:null,playingXI:null,toss:null,result:null,updatedBy:uid});}
const existing=new Map(old.map(d=>[d.name,d]));const writes=[];
for(const [name,d] of existing)if(!desired.has(name))writes.push({delete:name,currentDocument:{updateTime:d.updateTime}});
for(const [name,data] of desired)writes.push({update:{name,fields:fields(data)},currentDocument:existing.has(name)?{updateTime:existing.get(name).updateTime}:{exists:false},updateTransforms:[{fieldPath:name.includes('/lifecycle/')?'recordedAt':'updatedAt',setToServerValue:'REQUEST_TIME'}]});
console.log(`Local emulator only: ${oldMatches.length} old matches, ${oldScores.length} scorecards; ${writes.length} atomic writes planned.`);
if(!process.argv.includes('--apply')){console.log('Preview only. Run with --apply to replace SPL 9 emulator data.');process.exit(0);}
if(writes.length>500)throw Error('Too many writes; no changes made');
const backup='SPL9-emulator-before-reset-'+new Date().toISOString().replace(/[:.]/g,'-')+'.json';writeFileSync(backup,JSON.stringify({project:'demo-spl-cricket',documents:old},null,2),{flag:'wx'});console.log('Backup:',backup);
await req(root+':commit',{writes});console.log('PASS: actual auction roster and six fixtures installed. Auth and other seasons unchanged.');
