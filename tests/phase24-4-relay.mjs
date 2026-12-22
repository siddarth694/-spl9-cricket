import assert from 'node:assert/strict';
import {relayEligible,subscribeWithFallback} from '../src/utils/relayRouting.js';
import worker from '../relay/worker.mjs';
const config={matchId:'m1',configured:'https://spl-score-relay.spl-cricket.workers.dev',configuredSeason:'season9',season:'season9',emulator:false};
assert.equal(relayEligible(config),true);assert.equal(relayEligible({...config,allowedIds:' m2, m1 '}),true);assert.equal(relayEligible({...config,allowedIds:'m2'}),false);assert.equal(relayEligible({...config,season:'season10'}),false);assert.equal(relayEligible({...config,emulator:true}),false);
for(const immediate of [true,false]){
 let r,d,stops=0,directStops=0,starts=0,values=[];
 const stop=subscribeWithFallback({relay:(data,error)=>{r={data,error};return ()=>stops++;},direct:(data,error)=>{starts++;d={data,error};return ()=>directStops++;},onData:v=>values.push(v),onError:()=>{}});
 r.data({live:true});r.error(immediate?{status:404}:Error('network'));if(!immediate){assert.equal(starts,0);r.error(Error('network'));}assert.equal(starts,1);assert.equal(stops,1);r.data({live:true});d.data({live:true});assert.equal(values.length,2);stop();assert.equal(directStops,1);d.data({live:true});assert.equal(values.length,2);
}
let calls=0;const env={MATCH_IDS:' m1 ',SEASON_ID:'season9',MATCH_RELAY:{idFromName:x=>x,get:()=>({fetch:()=>{calls++;return new Response('ok');}})}};
assert.equal((await worker.fetch(new Request('https://example.com/match/unknown'),env)).status,404);assert.equal(calls,0);assert.equal((await worker.fetch(new Request('https://example.com/match/m1'),env)).status,200);assert.equal(calls,1);
console.log('PASS: routing, season isolation, allowlist, immediate 404 fallback, repeated failure fallback, cleanup');
