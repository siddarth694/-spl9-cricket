import assert from 'node:assert/strict';
import {watchRelay,relayDelay} from '../src/utils/relaySpectator.js';
assert.equal(relayDelay({status:'live',unchanged:100}),15000);
let calls=0;const versions=[1,1,1,2,3];const seen=[];const errors=[];
const stop=watchRelay({matchId:'m',season:'season9',interval:15,network:new EventTarget(),online:()=>true,fetcher:async()=>new Response(JSON.stringify({match:{id:'m',tournamentId:'season9',status:'live',version:versions[Math.min(calls++,4)]},fetchedAt:Date.now()})),onData:v=>seen.push(v.match.version),onError:e=>errors.push(e)});
try {const deadline=Date.now()+2000;while(seen.length<5&&Date.now()<deadline)await new Promise(r=>setTimeout(r,10));assert.deepEqual(seen.slice(0,5),versions);assert.equal(errors.length,0);}finally{stop();}
const n=calls;await new Promise(r=>setTimeout(r,50));assert.equal(calls,n);
console.log('PASS: scheduled live updates after unchanged scores, no manual refresh, cleanup');
