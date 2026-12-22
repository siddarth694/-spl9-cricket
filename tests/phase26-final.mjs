import assert from 'node:assert/strict';
import {broadcastChanged,socketEligible} from '../relay/socket-score.mjs';
import {watchSocket} from '../src/utils/socketSpectator.js';
const pair={match:{id:'m',tournamentId:'season9',version:2,scoringVersion:1,status:'live'},score:{matchId:'m',version:1},fetchedAt:Date.now()};
let attachment={id:'m'},messages=[];const server={deserializeAttachment:()=>attachment,serializeAttachment:v=>attachment=v,send:v=>messages.push(JSON.parse(v))};
broadcastChanged([server],pair);broadcastChanged([server],pair);assert.equal(messages[0].match.id,'m');assert.equal(messages[1].heartbeat,true);
broadcastChanged([server],{...pair,match:{...pair.match,version:3}});assert.equal(messages[2].match.version,3);
assert.equal(socketEligible({SOCKET_PILOT:'true',SOCKET_AUTO:'true'},'m'),true);assert.equal(socketEligible({SOCKET_AUTO:'true'},'m'),false);assert.equal(socketEligible({SOCKET_PILOT:'true',SOCKET_MATCH_IDS:'x'},'m'),false);
let socket,received=0,errors=0;class Fake{constructor(){socket=this;}close(){}}
const stop=watchSocket({base:'https://test.workers.dev',matchId:'m',season:'season9',Socket:Fake,onData:()=>received++,onError:()=>errors++});
for(const m of messages)socket.onmessage({data:JSON.stringify(m)});assert.equal(received,2);assert.equal(errors,0);socket.onmessage({data:JSON.stringify({...messages[1],version:99})});assert.equal(errors,1);stop();
console.log('PASS: unchanged heartbeat, changed score, explicit auto eligibility, heartbeat scope and version rejection');
