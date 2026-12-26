import assert from 'node:assert/strict';
import {leaderboardPlayers} from './src/utils/leaderboards.js';
import {readAnalyticsScore} from './src/utils/playerAnalytics.js';
const match={id:'test',status:'live',scoringVersion:1,stage:'league'};
function record(m,runs){return readAnalyticsScore(m,{matchId:m.id,status:m.status,version:m.scoringVersion,sessionJson:JSON.stringify({regularSession:{state:{matchId:m.id,innings:[{number:1,ballsPerOver:6,batting:{p:{playerId:'p',name:'Player',status:'not-out',runs,balls:runs/6,sixes:runs/6}},bowling:{},deliveries:[]}]}}})});}
const a=record(match,6),b=record({...match,scoringVersion:2},12),c=record({...match,status:'completed',scoringVersion:3},12);
assert.equal(leaderboardPlayers([a])[0].sixes,1);assert.equal(leaderboardPlayers([b])[0].runs,12);assert.equal(leaderboardPlayers([b,c])[0].runs,12);assert.equal(leaderboardPlayers([record({...match,scoringVersion:4},6)])[0].runs,6);console.log('PASS live sixes, runs, undo and completion deduplication');
