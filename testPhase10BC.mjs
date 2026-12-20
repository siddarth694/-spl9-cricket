import assert from 'node:assert/strict';
import {buildPartnerships,scorecardInnings} from './src/utils/scorecardHistory.js';
const ball=(strikerId,nonStrikerId,totalRuns,batterRuns,legalBall=true,ballFaced=true)=>({strikerId,nonStrikerId,totalRuns,batterRuns,legalBall,ballFaced});
const innings={battingTeamName:'A',deliveries:[ball('a','b',1,1),ball('b','a',2,2),ball('a','b',1,0,false,false),ball('a','c',4,4)]};
const before=JSON.stringify(innings);const p=buildPartnerships(innings);
assert.equal(p.length,2);assert.equal(p[0].runs,4);assert.equal(p[0].balls,2);assert.equal(p[0].extras,1);assert.equal(p[0].players[0].runs,1);assert.equal(p[0].players[1].runs,2);assert.equal(p[1].runs,4);assert.equal(JSON.stringify(innings),before);assert.deepEqual(buildPartnerships({}),[]);
const session={state:{innings:[innings,{battingTeamName:'B'}]}};const round={...session,round:1};const entries=scorecardInnings(session,[round],round);assert.equal(entries.length,4);assert.equal(entries[2].id,'super-1-0');assert.equal(entries[1].innings.battingTeamName,'B');assert.equal(scorecardInnings(null).length,0);
console.log('13 Phase 10BC assertions passed');
