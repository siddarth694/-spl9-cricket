import assert from 'node:assert/strict';
import {watchVisibleScore, estimateTraffic} from './src/utils/spectatorTraffic.js';
const visibility = new EventTarget(); visibility.hidden = false;
let starts=0, stops=0, pauses=0, received=[], callbacks=[];
const cleanup=watchVisibleScore({visibility,subscribe:(data,error)=>{starts++;callbacks.push(data);return()=>stops++;},onData:d=>received.push(d),onError:()=>{},onPause:()=>pauses++});
assert.equal(starts,1); callbacks[0](1);
visibility.hidden=true;visibility.dispatchEvent(new Event('visibilitychange'));
assert.equal(stops,1);assert.equal(pauses,1);callbacks[0](2);assert.deepEqual(received,[1]);
visibility.hidden=false;visibility.dispatchEvent(new Event('visibilitychange'));assert.equal(starts,2);callbacks[1](3);assert.deepEqual(received,[1,3]);
cleanup();assert.equal(stops,2);callbacks[1](4);assert.deepEqual(received,[1,3]);
for(const updates of [0,5,10,20,50,100]) {const result=estimateTraffic({visits:4000,initialReads:16,updates,documentsPerUpdate:2,otherReads:5000,bytesPerUpdate:50000,seasonVisits:13000});console.log({updates,...result});}
console.log('Phase 22.1 visibility lifecycle and stale callback checks passed; traffic figures are simulated.');
