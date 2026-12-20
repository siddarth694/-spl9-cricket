import assert from 'node:assert/strict';
export function estimate({visits=4000,updates=0,startup=1,detailReads=0,reconnectReads=0,reserve=5000,bytesPerObservation=0,seasonVisits=13000}={}) {
 for(const n of [visits,updates,startup,detailReads,reconnectReads,reserve,bytesPerObservation,seasonVisits]) assert(Number.isFinite(n)&&n>=0);
 const perVisit=startup+updates+detailReads+reconnectReads;
 return {updates,perVisit,dailyReads:Math.ceil(visits*perVisit+reserve),withinReadQuota:visits*perVisit+reserve<=50000,seasonJsonBytes:Math.ceil(seasonVisits*perVisit*bytesPerObservation)};
}
assert.equal(estimate({updates:10}).dailyReads,49000);
assert.equal(estimate({updates:11}).withinReadQuota,false);
assert.equal(estimate({updates:10,detailReads:1}).withinReadQuota,false);
assert.equal(estimate({updates:0,bytesPerObservation:1000}).seasonJsonBytes,13000000);
console.log('PASS traffic model arithmetic; scenarios are estimates, not billing');
for(const updates of [0,5,10,20,50,100]) console.log(estimate({updates}));
