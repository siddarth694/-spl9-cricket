// Run from the SPL project root. Local emulator only; no production configuration.
import { initializeApp, deleteApp } from 'firebase/app';
import { getAuth, connectAuthEmulator, signInWithEmailAndPassword } from 'firebase/auth';
import { getFirestore, connectFirestoreEmulator, collection, doc, getDocsFromServer, query, where, runTransaction, serverTimestamp, terminate } from 'firebase/firestore';
import { configureSeasons } from './src/utils/season.js';
import { createDefaultTournament, validateTournament } from './src/utils/tournamentRules.js';
import { createMatchRecord, validateMatchDraft, validateScheduleConflict, toLocalDateTime } from './src/utils/matchUtils.js';
const app=initializeApp({projectId:'demo-spl-cricket',apiKey:'demo-spl-cricket',authDomain:'localhost'},'phase10-seed');
const auth=getAuth(app), db=getFirestore(app);
connectAuthEmulator(auth,'http://127.0.0.1:9099',{disableWarnings:true});
connectFirestoreEmulator(db,'127.0.0.1',8080);
try {
 const {user}=await signInWithEmailAndPassword(auth,'admin@spl-demo.test','DemoOnly123!');
 if(user.uid!=='p382LEeJy8SgxorPsSeiluGmrWr2') throw Error('Unexpected emulator admin UID');
 const registry=await getDocsFromServer(collection(db,'seasons'));
 const records=registry.docs.map(d=>({...d.data(),id:d.id}));
 configureSeasons(records,null);
 const season=records.find(r=>r.status==='active')?.number??9, sid=`season${season}`;
 const ar=doc(db,'auction',sid), tr=doc(db,'tournaments',sid);
 const existing=(await getDocsFromServer(query(collection(db,'matches'),where('tournamentId','==',sid)))).docs.map(d=>({...d.data(),id:d.id}));
 const pairs=[[0,1],[2,3],[0,2],[1,3],[0,3],[1,2]];
 const refs=pairs.map((_,i)=>doc(db,'matches',`phase10_demo_${sid}_${i+1}`));
 const result=await runTransaction(db,async tx=>{
  const a=await tx.get(ar), t=await tx.get(tr), snapshots=await Promise.all(refs.map(r=>tx.get(r)));
  const old=a.exists()?a.data():null;
  const settings=old?.settings??{season,minSquadSize:15,maxSquadSize:22,basePrices:{Batsman:1,Bowler:1,'All Rounder':1,'Next Gen':1}};
  if(settings.season!==season) throw Error('Season mismatch');
  let teams=old?.teams??[], players=old?.players??[], transactions=old?.transactions??[];
  if(!Array.isArray(teams)||!Array.isArray(players)||!Array.isArray(transactions)) throw Error('Invalid auction data');
  const prefix=`phase10_${sid}_`;
  let rosterChanged=false;
  if(teams.length>4) throw Error('More than four existing teams; refusing to modify');
  teams=[...teams]; players=[...players]; transactions=[...transactions];
  const names=['Demo Falcons','Demo Tigers','Demo Warriors','Demo Kings'];
  const colors=['#2563eb','#dc2626','#16a34a','#d97706'];
  while(teams.length<4){const i=teams.length;teams.push({id:Math.max(0,...teams.map(t=>t.id))+1,name:names[i],budget:3000,color:colors[i]});rosterChanged=true;}
  const target=Math.max(15,settings.minSquadSize);
  if(settings.maxSquadSize<target) throw Error('Existing squad rules incompatible with demo squads');
  for(let i=0;i<4;i++){
   const team=teams[i];
   const allocated=new Set(transactions.filter(x=>x.teamId===team.id&&['Sold','Retained'].includes(x.type)).map(x=>x.playerId));
   let j=0;
   while(allocated.size<target){
    j++; const id=`${prefix}${i+1}_${j}`;
    if(players.some(p=>p.id===id)||transactions.some(x=>x.id===`${id}_allocation`))continue;
    const role=j%3===1?'Batsman':j%3===2?'Bowler':'All Rounder';
    const points=Math.max(1,settings.basePrices?.[role]??settings.basePrice??1);
    players.push({id,name:`${team.name} Test Player ${j}`,role,status:'Sold'});
    transactions.push({id:`${id}_allocation`,playerId:id,teamId:team.id,points,type:'Sold',date:new Date().toISOString()});
    allocated.add(id);rosterChanged=true;
   }
   if(transactions.filter(x=>x.teamId===team.id).reduce((s,x)=>s+(x.points??0),0)>team.budget)throw Error('Demo allocations exceed team budget');
  }
  if(teams.length!==4)throw Error('Expected four teams');
  const tournament=t.exists()?t.data().settings:createDefaultTournament(season);
  validateTournament(tournament);
  if(tournament.matchRules.playingXI>target)throw Error('Playing XI exceeds demo squad size');
  const planned=[...existing]; let next=Math.max(0,...existing.map(m=>m.matchNumber))+1, added=0;
  const start=Math.max(Date.now(),...existing.map(m=>Date.parse(m.dateTime)||0))+86400000;
  for(let i=0;i<pairs.length;i++){
   if(snapshots[i].exists())continue;
   const [x,y]=pairs[i];
   const prepared=validateMatchDraft({matchNumber:next++,title:`Phase 10 Test ${i+1}`,teamAId:teams[x].id,teamBId:teams[y].id,stage:'friendly',dateTime:toLocalDateTime(new Date(start+i*86400000).toISOString()),venue:'Demo Ground',durationMinutes:90,notes:'Local emulator scorecard testing'},teams);
   validateScheduleConflict(prepared,planned);
   const record=createMatchRecord(refs[i].id,prepared,'manual',season);planned.push(record);
   tx.set(refs[i],{...record,createdAt:serverTimestamp(),updatedAt:serverTimestamp(),updatedBy:user.uid});added++;
  }
  if(rosterChanged)tx.set(ar,{...old,settings,teams,players,transactions,version:(old?.version??0)+1,updatedAt:serverTimestamp()});
  if(!t.exists())tx.set(tr,{settings:tournament,version:1,schemaVersion:1,updatedAt:serverTimestamp(),updatedBy:user.uid});
  return {season,teams:teams.length,players:players.length,added};
 });
 console.log(`PASS SPL ${result.season}: ${result.teams} teams, ${result.players} players, ${result.added} new scheduled matches. Existing demo matches preserved.`);
} catch(e){console.error('Seed stopped:',e.message);process.exitCode=1;} finally {await terminate(db);await deleteApp(app);}
