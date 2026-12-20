import assert from 'node:assert/strict';
import {watchRelay} from './src/utils/relaySpectator.js';
const match={id:'m',tournamentId:'season9',version:1,scoringVersion:1};
async function check(body,expected){let stop;const result=await new Promise(resolve=>{stop=watchRelay({matchId:'m',season:'season9',readCompact:()=>true,now:()=>200000,fetcher:async()=>({ok:true,json:async()=>body}),onData:v=>resolve(v.live),onError:e=>resolve(e.message)});});stop();assert.equal(result,expected);}
await check({match,fetchedAt:190000,stale:false},true);
await check({match,fetchedAt:190000,stale:true},false);
await check({match,fetchedAt:1,stale:true},'Shared score expired');
await check({match:{...match,tournamentId:'season10'},fetchedAt:190000},'Match not found in selected season');
console.log('PASS relay freshness, stale status, expiry and season isolation');
