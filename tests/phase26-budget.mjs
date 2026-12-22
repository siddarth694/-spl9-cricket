import assert from 'node:assert/strict';
import {trafficBudget} from '../src/utils/trafficBudget.js';
assert.deepEqual(trafficBudget({visits:4000,minutes:10,updatesPerMinute:2}),{directReads:84000,workerRequests:164000});
assert.throws(()=>trafficBudget({visits:4000,minutes:10,updatesPerMinute:2,pollSeconds:0}));
for(const minutes of [5,10,20,30]) console.log(minutes+' min',trafficBudget({visits:4000,minutes,updatesPerMinute:2,initialReads:2,otherReads:2000}));
console.log('PASS: traffic model arithmetic and input validation; no network calls');
