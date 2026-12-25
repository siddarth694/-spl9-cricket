import assert from 'node:assert/strict';
import {archives,archiveData,boards,archiveNumbers,stats} from '../src/archive/data.js';
import {historicalPlayers,idFor,confirmedTeamHistory,archiveBucket} from '../src/archive/legacy.js';
const d=archiveData(5),a=archives[5];
assert.deepEqual(archiveNumbers,[5,6,7,8]);assert.equal(d.matches.length,13);assert.equal(d.players.length,48);assert.equal(d.teams.length,4);assert.equal(d.transactions.length,0);
assert.deepEqual(Object.fromEntries(Object.entries(boards[5]).map(([k,v])=>[k,v.length])),{Mvp:48,Batting:42,Bowling:24,Fielding:38});
assert.equal(d.matches.reduce((s,m)=>s+Object.values(m.archiveScores).reduce((x,i)=>x+i.runs,0),0),2109);
assert.equal(d.matches.reduce((s,m)=>s+Object.values(m.archiveScores).reduce((x,i)=>x+i.wickets,0),0),142);
assert.equal(d.matches[1].archiveScores[2].overs,'8.2');assert.equal(d.matches.at(-1).result.winnerTeamName,'Boddula Ravinder XI');
for(const [i,p,w,l] of a.points){const ms=d.matches.filter(m=>m.stage==='league'&&[m.teamAId,m.teamBId].includes(i+1));assert.equal(ms.length,p);assert.equal(ms.filter(m=>m.result.winnerTeamId===i+1).length,w);assert.equal(p-w,l);}
assert.equal(idFor('Siddarthagoud Arelli',5),idFor('Siddu Arelli',9));assert.equal(idFor('Raju',5),idFor('Raju Nagul',9));assert.equal(idFor('Ramakrishna Dubbaka',5),idFor('Ramakrishna Rk',9));assert.notEqual(idFor('Srikanth',5),idFor('Srikanth S',9));assert.notEqual(idFor('Srinivas',5),idFor('Alludu srinu',9));assert.notEqual(idFor('Sai Jamboju',5),idFor('Sai Kiran Jamboju',9));assert.notEqual(idFor('Raghu',8),idFor('Thundla Raghu Kumar',8));
assert.equal(historicalPlayers(5).length,48);assert.equal(confirmedTeamHistory['Siddu Arelli'][9],'Arelli Brothers');assert.equal(archiveBucket(5).records.length,0);
assert.deepEqual([0,2,3].map(i=>archiveNumbers.reduce((s,n)=>s+stats[n][i],0)),[50,8465,547]);
console.log('SPL 5 archive assertions passed');
