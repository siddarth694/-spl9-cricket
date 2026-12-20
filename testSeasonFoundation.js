import assert from 'node:assert/strict';
import {seasonId, resolveSeason, assertSeason, prepareNextAuction, SEASON_ID} from './src/utils/season.js';
import {createDefaultTournament, normalizeTournament, validateTournament, createMatchRulesSnapshot} from './src/utils/tournamentRules.js';
import {createMatchRecord, generateRoundRobin} from './src/utils/matchUtils.js';
import {initialData} from './src/utils/storage.js';
assert.equal(SEASON_ID,'season9');
assert.equal(seasonId(10),'season10');
assert.throws(()=>seasonId(-1));
assert.equal(resolveSeason('10').number,9);
assert.equal(resolveSeason('9',[{number:9,status:'archived'},{number:10,status:'active'}]).status,'archived');
assert.throws(()=>assertSeason(10,9));
const old = {...initialData,players:[{id:'p1',name:'Player',role:'Bowler',status:'Sold',teamId:1,points:50}],transactions:[{playerId:'p1'}]};
const next = prepareNextAuction(old,10);
assert.equal(next.players[0].id,'p1'); assert.equal(next.players[0].status,'Available'); assert.equal(next.transactions.length,0); assert.equal(next.teams.length,0); assert.equal(next.players[0].teamId,undefined); assert.equal(next.players[0].points,undefined); assert.equal(old.players[0].status,'Sold'); assert.equal(old.transactions.length,1);
assert.throws(()=>prepareNextAuction(old,9));
for(const n of [9,10,11,25]) {const t=createDefaultTournament(n); validateTournament(t); assert.equal(normalizeTournament(t).id,seasonId(n)); assert.equal(createMatchRulesSnapshot(t).season,n); assert.equal(createMatchRecord('test',{},'manual',n).tournamentId,seasonId(n));}
assert.throws(()=>validateTournament({...createDefaultTournament(10),id:'season9'}));
console.log('Season foundation assertions passed');

const options={legs:1,gapMinutes:60,matchesPerDay:2,venue:'Village ground',dateTime:'2027-01-01T09:00'};
const a=generateRoundRobin(initialData.teams,options,[],9);
const b=generateRoundRobin(initialData.teams,options,[],10);
assert.equal(a.length,6); assert.equal(b.length,6); assert.ok(a.every(m=>m.id.startsWith('season9_rr_'))); assert.ok(b.every(m=>m.id.startsWith('season10_rr_'))); assert.ok(b.every(m=>m.season===10 && m.tournamentId==='season10')); assert.ok(!a.some(m=>b.some(n=>n.id===m.id)));
console.log('Round-robin season isolation passed');
