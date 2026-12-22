import assert from 'node:assert/strict';
import {validatePair,broadcast} from '../relay/socket-score.mjs';
import {watchSocket} from '../src/utils/socketSpectator.js';
const pair={match:{id:'m',tournamentId:'season9',version:2,scoringVersion:1},score:{matchId:'m',version:1},fetchedAt:Date.now()};
assert.equal(validatePair(pair,'m','season9'),pair);assert.throws(()=>validatePair(pair,'m','season10'));assert.throws(()=>validatePair({...pair,score:null},'m','season9'));
let count=0;broadcast(Array.from({length:1000},()=>({send(){count++;}})),pair);assert.equal(count,1000);
let socket,received=0,errors=0;class Fake{constructor(){socket=this;}close(){this.closed=true;}}
const stop=watchSocket({base:'https://test.workers.dev',matchId:'m',season:'season9',Socket:Fake,onData:()=>received++,onError:()=>errors++});
socket.onmessage({data:JSON.stringify(pair)});assert.equal(received,1);socket.onmessage({data:JSON.stringify({...pair,match:{...pair.match,version:1}})});assert.equal(errors,1);assert.equal(socket.closed,true);stop();
console.log('PASS: scope, coherent versions, 1000 simulated recipients, stale rejection and fallback signal');
