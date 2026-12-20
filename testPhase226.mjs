import assert from 'node:assert/strict';import {createRelay,traffic} from './relay/cache.mjs';
let t=0,calls=0;const cache=createRelay(async id=>{calls++;return {id,version:calls}},{now:()=>t});
const results=await Promise.all(Array.from({length:1000},()=>cache.get('match1')));assert.equal(calls,1);assert(results.every(r=>r.version===1));console.log('PASS 1000 concurrent requests coalesced');
await cache.get('match1');assert.equal(calls,1);t=15000;await cache.get('match1');assert.equal(calls,2);console.log('PASS TTL and refresh');await cache.get('match2');assert.equal(calls,3);console.log('PASS match isolation');
const bad=createRelay(async()=>{throw Error('offline')});await assert.rejects(bad.get('a'));await assert.rejects(bad.get('a'));assert.equal(bad.stats().reads,2);console.log('PASS failure retry');
const bounded=createRelay(async id=>id,{max:2});for(const id of ['a','b','c'])await bounded.get(id);assert.equal(bounded.stats().entries,2);console.log('PASS bounded cache');
const model=traffic();assert.equal(model.relay,6444);assert.equal(model.direct,49000);console.log('PASS traffic arithmetic',model);
