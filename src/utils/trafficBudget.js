// Planning model, not billing telemetry. Counts document deliveries and poll requests.
export function trafficBudget({visits,minutes,updatesPerMinute,initialReads=1,documentsPerUpdate=1,otherReads=0,pollSeconds=15}) {
 const values=[visits,minutes,updatesPerMinute,initialReads,documentsPerUpdate,otherReads,pollSeconds];
 if(values.some(v=>!Number.isFinite(v)||v<0)||pollSeconds===0)throw Error('Invalid traffic assumptions');
 const updates=Math.ceil(minutes*updatesPerMinute);
 return {directReads:visits*(initialReads+updates*documentsPerUpdate)+otherReads,workerRequests:visits*(1+Math.ceil(minutes*60/pollSeconds))};
}
