import assert from 'node:assert/strict';
import {rankMvp} from './src/utils/mvpRankings.js';
const base={runs:0,wickets:0,catches:0,stumpings:0,runOuts:0,teams:[['1','A']]};
const p=[{...base,id:'a',name:'A',runs:50},{...base,id:'b',name:'B',wickets:2,catches:1},{...base,id:'c',name:'C',stumpings:1,runOuts:1,teams:[['2','B']]},{...base,id:'d',name:'D'}];
const before=JSON.stringify(p);
assert.deepEqual(rankMvp(p).map(x=>[x.id,x.mvp,x.rank]),[['a',50,1],['b',50,2],['c',20,3]]);
assert.deepEqual(rankMvp(p,'2').map(x=>x.id),['c']);assert.deepEqual(rankMvp([]),[]);assert.equal(JSON.stringify(p),before);console.log('PASS: 4 MVP ranking assertions');
