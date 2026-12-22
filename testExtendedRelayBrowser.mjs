import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {spawn} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import {setTimeout as delay} from 'node:timers/promises';
import {chromium} from 'playwright';
import {createDefaultTournament,createMatchRulesSnapshot} from './src/utils/tournamentRules.js';
const require=createRequire(new URL('./firebase-security-tests/package.json',import.meta.url));
const {initializeTestEnvironment}=require('@firebase/rules-unit-testing');
const {doc,setDoc,getDoc}=require('firebase/firestore');
const project='demo-spl-browser225', uid='p382LEeJy8SgxorPsSeiluGmrWr2', origin='http://127.0.0.1:5185';
assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:8285','Run only through isolated emulators:exec');
assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST,'127.0.0.1:9195','Wrong auth emulator');
assert.equal(process.env.GCLOUD_PROJECT,project,'Wrong emulator project');
const id='phase225_'+randomUUID(), email=`${id}@spl-demo.test`, password='DemoOnly123!';
const report={project,id,checks:[],measurements:{},limitations:['Scoring uses actual authenticated saveScorecard service, not scoring UI clicks.','JSON observations are not wire bytes or billable reads.','Offline draft UI, finalization/MOTM, hidden-tab behavior and real billed usage are not covered by this suite.']};
const pass=(label)=>{report.checks.push(label);console.log('PASS '+label);};
let env,server,browser,relay;
const wait=async(fn,label,timeout=30000)=>{const end=Date.now()+timeout;let last;while(Date.now()<end){try{if(await fn())return;}catch(e){last=e;}await delay(250);}throw Error('Timeout: '+label+(last?' '+last.message:''));};
try {
 const r=await fetch(`http://127.0.0.1:9195/identitytoolkit.googleapis.com/v1/projects/${project}/accounts`,{method:'POST',headers:{Authorization:'Bearer owner','Content-Type':'application/json'},body:JSON.stringify({localId:uid,email,password,emailVerified:true})});
 const a=await r.json();assert(r.ok&&a.localId===uid,JSON.stringify(a));
 env=await initializeTestEnvironment({projectId:project,firestore:{host:'127.0.0.1',port:8285,rules:readFileSync(new URL('./firebase-security-tests/firestore.rules',import.meta.url),'utf8')}});
 const tournament=createDefaultTournament(9), rulesSnapshot=createMatchRulesSnapshot(tournament);
 const xi=n=>({teamId:n,teamName:`Test Team ${n}`,captainId:`p${n}_0`,wicketkeeperId:`p${n}_1`,players:Array.from({length:rulesSnapshot.matchRules.playingXI},(_,j)=>({id:`p${n}_${j}`,name:`Player ${n}-${j}`,role:'All Rounder',isCaptain:j===0,isWicketkeeper:j===1}))});
 const match={id,season:9,tournamentId:'season9',schemaVersion:1,source:'manual',matchNumber:1,title:'Browser test',teamAId:1,teamBId:2,stage:'friendly',scheduledAt:'2027-01-01T09:00:00Z',venue:'Demo Ground',durationMinutes:180,notes:'Isolated browser fixture',status:'live',version:1,scoringVersion:0,scoringStatus:'scoring',rulesSnapshot,playingXI:{teamA:xi(1),teamB:xi(2)},toss:{winnerTeamId:1,decision:'bat',battingFirstTeamId:1,bowlingFirstTeamId:2},interruption:null,history:[],result:null,createdAt:new Date(),updatedAt:new Date(),updatedBy:uid};
 await env.withSecurityRulesDisabled(async c=>{await setDoc(doc(c.firestore(),'matches',id),match);});pass('isolated fixture prepared');
 let occupied=false;try{await fetch(origin,{signal:AbortSignal.timeout(1000)});occupied=true;}catch{}assert(!occupied,'Port 5185 already in use');
 relay=spawn(process.execPath,['node_modules/wrangler/bin/wrangler.js','dev','--local','--config','relay/wrangler.toml','--ip','127.0.0.1','--port','8296','--var','LOCAL_TEST:true','--var','FIREBASE_PROJECT:demo-spl-browser225','--var','MATCH_IDS:'+id],{stdio:'inherit'});
 await wait(async()=>{if(relay.exitCode!==null)throw Error('Wrangler exited');return (await fetch('http://127.0.0.1:8296/match/'+id)).ok;},'Worker ready',60000);
 server=spawn(process.execPath,['node_modules/vite/bin/vite.js','--mode','phase225-test','--config','vite.phase225.config.mjs','--host','127.0.0.1','--port','5185','--strictPort','--bypass-lock'],{stdio:'inherit',env:{...process.env,VITE_SPL_EMULATOR:'true',VITE_SPL_RELAY_TEST:'true'}});
 await wait(async()=>{if(server.exitCode!==null)throw Error('Vite exited');return (await fetch(origin)).ok;},'Vite ready');
 browser=await chromium.launch({headless:true,args:['--disable-features=LocalNetworkAccessChecks,LocalNetworkAccessPermission,LocalNetworkAccessChecksWebRTC']});
 const context=await browser.newContext();
 context.on('requestfailed',r=>console.error('BROWSER REQUEST FAILED',r.method(),r.url().split('?')[0],r.failure()?.errorText));
 context.on('response',r=>{if(r.status()>=400)console.error('BROWSER HTTP',r.status(),r.url().split('?')[0]);});
 await context.route('**/*',route=>{const u=new URL(route.request().url());return ['localhost','127.0.0.1'].includes(u.hostname)&&['5185','8285','9195','8296'].includes(u.port)?route.continue():route.abort();});
 const admin=await context.newPage();await context.route(origin+'/phase225-admin',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><html><body>Isolated scoring service test</body></html>'}));await admin.goto(origin+'/phase225-admin');
 admin.on('console',m=>{if(m.type()==='error')console.error('BROWSER CONSOLE',m.text());});
 await admin.evaluate(async ()=>{const r=await fetch('http://127.0.0.1:9195/');console.log('Auth emulator HTTP status',r.status);});
 await admin.evaluate(async ({email,password,uid,project,match})=>{
  const base=await import('/src/firebaseBase.js');if(!base.USING_EMULATORS||base.db.app.options.projectId!==project)throw Error('Unsafe Firebase configuration');
  const {signInForBrowserTest}=await import('/src/phase225Auth.js');
  const cred=await signInForBrowserTest(email,password);if(cred.user.uid!==uid)throw Error('Wrong UID');
  const {saveScorecard}=await import('/src/utils/firebaseScoring.js');
  const {createOfflineDraftStore}=await import('/src/utils/offlineScoringDrafts.js');const {createOfflineScoreJournal,classifyOfflineDraft}=await import('/src/utils/offlineScoreJournal.js');
  const engine=await import('/src/utils/inningsEngine.js');const {applyValidatedEvent,replayValidatedEvents}=await import('/src/utils/scoringValidation.js');
  let state=engine.createInitialScore(match),events=[],version=0;
  const add=e=>{const r=applyValidatedEvent(match,state,{id:crypto.randomUUID(),...e});state=r.state;events.push(r.event);};
  const i=engine.getCurrentInnings(state),b=engine.getEligibleBatters(i),w=engine.getEligibleBowlers(match,i);
  add({type:'select-openers',strikerId:b[0].playerId,nonStrikerId:b[1].playerId,bowlerId:w[0].playerId});
  const save=async()=>{version=await saveScorecard({matchId:match.id,expectedVersion:version,expectedMatchVersion:version+1,payload:{regularSession:{state,events},superOverSession:null,superOverHistory:[],tieDecision:null,finalization:null}});return version;};
  window.phase225={save,offline:async()=>{const scope={projectId:project,season:9,matchId:match.id,adminUid:uid};const store=createOfflineDraftStore();const journal=createOfflineScoreJournal({scope,store});const record=await journal.stage({payload:{regularSession:{state,events}},baseCloudVersion:version,baseMatchVersion:version+1});const restored=await store.load(scope);if(restored.draftId!==record.draftId||classifyOfflineDraft(restored,{cloudVersion:version,matchVersion:version+1,matchScoringVersion:version,matchStatus:'live',serverConfirmed:true})!=='recoverable')throw Error('Draft recovery failed');await journal.discard();return true;},ball:async runs=>{add({type:'delivery',deliveryType:'normal',runs,boundary:null});return save();},undo:async()=>{events.pop();const r=replayValidatedEvents(match,events);if(!r.success)throw Error(r.message);state=r.state;return save();}};
  await save();
 },{email,password,uid,project,match});pass('authenticated official writer saved initial compact score');
 // The readiness probe may have cached the pre-scoring fixture. Wait for the
 // official version to reach the relay before opening spectator browsers.
 await wait(async()=>{const r=await fetch('http://127.0.0.1:8296/match/'+id);if(!r.ok)return false;const j=await r.json();return j.match?.scoringVersion===1&&j.score?.version===1&&j.score?.matchId===id;},'initial official relay version',90000);
 pass('Initial official score available through relay');
 // Separate anonymous spectator context; no administrator credentials shared.
 const viewers=await browser.newContext();const responses=[];const pending=[];viewers.on('response',r=>{if(r.url().startsWith('http://127.0.0.1:8296/match/'))pending.push((async()=>{try{const b=await r.body();const j=JSON.parse(b.toString());responses.push({bytes:b.length,status:r.status(),delta:!!j.scoreDelta,full:!!j.score,unchanged:!!j.scoreUnchanged});}catch{}})());});await viewers.route('**/*',route=>{const u=new URL(route.request().url());return ['localhost','127.0.0.1'].includes(u.hostname)&&['5185','8285','9195','8296'].includes(u.port)?route.continue():route.abort();});
 const open=async()=>{const p=await viewers.newPage();p.on('pageerror',e=>console.error('SPECTATOR ERROR',e.message));await p.goto(origin+'/matches/'+id+'/live?season=9');await p.getByText('Server confirmed',{exact:true}).waitFor();return p;};
 const metrics=p=>p.evaluate(()=>window.splSpectatorMetrics());
 const score=async(p,runs)=>{try{await wait(async()=> (await p.locator('.spectator-panel').first().innerText({timeout:2000})).includes(`${runs}/0`),'score '+runs,190000);}catch(e){console.error('SPECTATOR PAGE',await p.locator('body').innerText());throw e;}};
 const leader=await open();await score(leader,0);assert.equal((await metrics(leader)).subscriptions,0);pass('Worker-backed spectator without Firestore live subscription');
 const follower=await open();await score(follower,0);assert.equal((await metrics(follower)).subscriptions,0);pass('Second spectator uses relay');
 await admin.evaluate(()=>window.phase225.ball(1));await wait(async()=> (await follower.locator('.spectator-panel').first().innerText()).includes('1/0'),'relay update',190000);pass('Official delivery reaches relay spectator');
 await follower.locator('.spl-live-commentary .mc-delivery').first().waitFor();assert.equal((await metrics(follower)).subscriptions,0);pass('Automatic Live commentary without direct scorecard listener');
 await follower.getByRole('button',{name:'Scorecard',exact:true}).click();await follower.getByRole('heading',{name:'Batting',exact:true}).first().waitFor();assert.equal((await metrics(follower)).subscriptions,0);pass('Full scorecard remains available');
 await follower.getByRole('button',{name:'Live',exact:true}).click();await admin.evaluate(()=>window.phase225.undo());await wait(async()=> (await follower.locator('.spectator-panel').first().innerText()).includes('0/0'),'undo update',190000);await wait(async()=>await follower.locator('.spl-live-commentary .mc-delivery').count()===0,'undo commentary',30000);pass('Undo reaches score and commentary');
 await Promise.allSettled(pending);report.measurements.relayResponses=responses;report.measurements.relayDecodedBytes=responses.reduce((n,r)=>n+r.bytes,0);assert(responses.some(r=>r.full));pass('Browser relay response bodies measured');
 await context.setOffline(true);try{assert(await admin.evaluate(()=>window.phase225.offline()));pass('Offline IndexedDB draft stage and recovery classification');}finally{await context.setOffline(false);}
 await env.withSecurityRulesDisabled(async c=>{const db=c.firestore();const m=(await getDoc(doc(db,'matches',id))).data(),s=(await getDoc(doc(db,'scorecards',id))).data();assert.equal(m.scoringVersion,s.version);assert.equal(m.compactLive.version,s.version);const bytes=v=>Buffer.byteLength(JSON.stringify(v));report.measurements.documentJsonBytes={match:bytes(m),fullScorecard:bytes(s),compactProjection:Buffer.byteLength(m.compactLive.json)};});pass('stored match, projection and scorecard versions agree');

 console.log(JSON.stringify(report,null,2));
} catch(e){report.error=e.stack;throw e;} finally {writeFileSync('ExtendedRelayBrowserReport.json',JSON.stringify(report,null,2));await browser?.close();server?.kill();relay?.kill();await env?.cleanup();}
