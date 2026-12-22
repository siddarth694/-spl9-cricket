import assert from 'node:assert/strict';
import {relayDelay} from '../src/utils/relaySpectator.js';
import {createCache} from '../relay/worker.mjs';
import {createScoreLoader,relayResponse} from '../relay/shared-score.mjs';
assert.equal(relayDelay({status:'live'}),60000);
assert.equal(relayDelay({status:'live',unchanged:1}),120000);
assert.equal(relayDelay({status:'live',unchanged:3}),180000);
assert.equal(relayDelay({status:'interrupted'}),180000);
assert.equal(relayDelay({status:'completed'}),300000);
assert.equal(relayDelay({status:'live',failures:5}),240000);
let t=100000,v=1,mReads=0,sReads=0;
const loader=createScoreLoader(async()=>{sReads++;return {matchId:'m',version:v,sessionJson:'{}'};});
const cache=createCache(async()=>{mReads++;const match={id:'m',scoringVersion:v,status:'live'};return {match,score:await loader(match)};},()=>t);
const batch=await Promise.all(Array.from({length:2000},()=>cache()));
assert.equal(mReads,1);assert.equal(sReads,1);assert.equal(batch[1999].match.score.version,1);
for(let i=0;i<1200;i++){t+=15000;if(i%20===0)v++;const x=await cache();assert.equal(x.match.score.version,v);}
assert.equal(mReads,1201);assert.equal(sReads,61);
const x=await cache();assert.equal(relayResponse(x.match,String(v)).score,null);
console.log('Extended relay tests passed: 2000 concurrent calls, 5 simulated hours, 1201 match reads, 61 scorecard reads.');
