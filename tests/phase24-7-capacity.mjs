import assert from 'node:assert/strict';
import {createCache} from '../relay/worker.mjs';
import {relayDelay} from '../src/utils/relaySpectator.js';
const interval=relayDelay({status:'live'})/1000;
assert.equal(interval,15);
for(const minutes of [5,10,20,30]) {
 const requests=4000*Math.ceil(minutes*60/interval);
 console.log(`${minutes} min average: ${requests} Worker requests (${requests/1000}% of 100k), before overhead`);
}
let now=100000,reads=0,fail=false;
const cache=createCache(async()=>{reads++;if(fail)throw Error('simulated outage');return {version:reads};},()=>now);
for(let i=0;i<4;i++){
 now+=15000;
 const batch=await Promise.all(Array.from({length:1000},()=>cache()));
 assert.equal(reads,i+1);assert.ok(batch.every(x=>x.match.version===i+1&&!x.stale));
}
fail=true;now+=15000;
const stale=await Promise.all(Array.from({length:1000},()=>cache()));
assert.equal(reads,5);assert.ok(stale.every(x=>x.stale));
now+=1000;await cache();assert.equal(reads,5);
now+=121000;await assert.rejects(cache());
fail=false;now+=15000;assert.equal((await cache()).stale,false);
console.log('PASS: 4 x 1000 concurrent in-process calls, shared cache, outage deduplication, retry backoff, stale expiry, recovery. No network requests.');
