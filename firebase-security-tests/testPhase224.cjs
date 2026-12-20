const {initializeTestEnvironment,assertSucceeds,assertFails}=require('@firebase/rules-unit-testing');
const {doc,setDoc,getDoc,writeBatch,serverTimestamp}=require('firebase/firestore');
const fs=require('node:fs');
const ADMIN='p382LEeJy8SgxorPsSeiluGmrWr2';
(async()=>{
 const env=await initializeTestEnvironment({projectId:'demo-spl-security21',firestore:{host:'127.0.0.1',port:8180,rules:fs.readFileSync(__dirname+'/firestore.rules','utf8')}});
 const id='phase224-match';const m=db=>doc(db,'matches',id),s=db=>doc(db,'scorecards',id);
 const base={id,tournamentId:'season9',season:9,schemaVersion:1,teamAId:1,teamBId:2,matchNumber:1,scheduledAt:'2027-01-01T09:00:00Z',venue:'Demo',stage:'league',history:[],status:'live',rulesSnapshot:{},playingXI:{},toss:{},result:null,version:1,scoringVersion:0,scoringStatus:'scoring',createdAt:new Date(),updatedAt:new Date(),updatedBy:ADMIN};
 const admin=env.authenticatedContext(ADMIN).firestore(),guest=env.unauthenticatedContext().firestore();
 const projection=v=>({version:v,json:JSON.stringify({regularSession:{state:{matchId:id,innings:[]},events:[]}})});
 const batch=(db,v,compact,withScore=true)=>{const b=writeBatch(db);b.update(m(db),{version:v+1,scoringVersion:v,scoringStatus:'scoring',status:'live',result:null,updatedAt:serverTimestamp(),updatedBy:ADMIN,...(compact===undefined?{}:{compactLive:compact})});if(withScore)b.set(s(db),{schemaVersion:1,matchId:id,version:v,sessionJson:'{}',status:'live',result:null,updatedAt:serverTimestamp(),updatedBy:ADMIN});return b.commit();};
 let count=0;const check=async(label,p,allowed)=>{await (allowed?assertSucceeds:assertFails)(p);console.log('PASS '+label);count++;};
 try{await env.withSecurityRulesDisabled(async c=>{await setDoc(m(c.firestore()),base);});
 await check('guest atomic write denied',batch(guest,1,projection(1)),false);
 await check('unpaired projection denied',batch(admin,1,projection(1),false),false);
 await check('stale projection version denied',batch(admin,1,projection(0)),false);
 await check('oversized projection denied',batch(admin,1,{version:1,json:'x'.repeat(24001)}),false);
 await check('unexpected projection field denied',batch(admin,1,{...projection(1),extra:true}),false);
 await check('valid atomic score and projection',batch(admin,1,projection(1)),true);
 await check('public projection read',getDoc(m(guest)),true);
 await check('legacy writer remains compatible',batch(admin,2,undefined),true);
 await check('projection restored by next save',batch(admin,3,projection(3)),true);
 await check('oversize fallback null allowed',batch(admin,4,null),true);
 console.log(`${count} Phase 22.4 emulator security assertions passed`);
 }finally{await env.cleanup();}
})().catch(e=>{console.error(e);process.exitCode=1});
