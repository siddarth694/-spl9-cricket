import assert from 'node:assert/strict';
import {makeBaseline,extendedAchievements} from './src/utils/achievementTotals.js';
const state=(runs,sixes=0)=>({innings:[{batting:{a:{playerId:'a',name:'A',runs,sixes}},bowling:{},fielding:{}}]});
const base=makeBaseline([[{id:'a',name:'A',runs:94,sixes:24,highest:40},{id:'b',name:'B',runs:100,sixes:24,highest:45}]],[],9,['a','b']);
const texts=extendedAchievements(state(0),state(6,1),base).map(x=>x.text).join(' ');
assert.match(texts,/100 recorded career runs/);assert.match(texts,/25 recorded career sixes/);assert.match(texts,/equals the recorded SPL runs/);assert.match(texts,/breaks the recorded SPL sixes/);assert.equal(extendedAchievements(state(6,1),state(6,1),base).length,0);assert.equal(extendedAchievements(state(6,1),state(0),base).length,0);assert.equal(extendedAchievements(state(0),state(6,1),null).length,0);assert.match(extendedAchievements(state(40),state(46),base).map(x=>x.text).join(' '),/personal batting best/);console.log('PASS career thresholds, equal/break records, personal best, undo, missing baseline');
