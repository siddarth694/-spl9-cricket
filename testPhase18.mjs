import assert from 'node:assert/strict';
import {eligibleHistory,historicalAnalytics} from './src/utils/historicalAnalytics.js';
const m={id:'a',season:9,stage:'final',status:'completed',teamAId:'a',teamBId:'b',teamAName:'A',teamBName:'B',result:{type:'win',winnerTeamId:'a'}};
const n={...m,id:'b',season:10,result:{type:'tie'}};
const record={match:m,innings:[{number:1,ballsPerOver:6,runs:20,battingTeamId:'a',batting:{p:{playerId:'p',name:'P',status:'out',runs:20,balls:10}},bowling:{},deliveries:[]}]};
const h=historicalAnalytics([m,m,n],[record,record],[9,10]);
assert.equal(h.matches.length,2);assert.equal(h.teams.length,4);assert.equal(h.pairs.length,2);assert.equal(h.summaries[0].champion,'A');assert.equal(h.summaries[1].champion,null);assert.equal(h.summaries[0].runs,20);assert.equal(h.players[0].runs,20);assert.equal(h.pairs[0].aWins,1);assert.equal(h.pairs[1].tie,1);assert.equal(eligibleHistory(m,'friendly'),false);assert.equal(eligibleHistory({...m,stage:'friendly'},'friendly'),true);assert.equal(eligibleHistory({...m,status:'live'},'official'),false);console.log('12 Phase 18 assertions passed');
