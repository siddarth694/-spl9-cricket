import assert from 'node:assert/strict';
import {careerProfile} from './src/utils/careerAnalytics.js';
const record=(id,runs)=>({match:{id},innings:[{number:1,ballsPerOver:6,battingTeamId:'t',batting:{a:{playerId:'a',name:'A',status:'out',runs,balls:10}},bowling:{},fielding:{a:{playerId:'a',name:'A',catches:1}},deliveries:[]}]});
const a=record('1',20),b=record('2',30),c=careerProfile([a,b,a],'a');assert.equal(c.p.bat.runs,50);assert.equal(c.p.bat.average,25);assert.equal(c.matches.length,2);assert.equal(c.l.catches,2);assert.equal(c.mvp,70);assert.equal(careerProfile([a],'missing').matches.length,0);console.log('6/6 Phase 17 assertions passed');
