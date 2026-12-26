import assert from 'node:assert/strict';
import {createDefaultTournament,createMatchRulesSnapshot} from './src/utils/tournamentRules.js';
import {createInitialScore,getCurrentInnings} from './src/utils/inningsEngine.js';
import {applyValidatedEvent} from './src/utils/scoringValidation.js';
import {selectionOptions} from './src/utils/playerSelectionCorrection.js';
const xi=(id)=>({teamId:id,teamName:id,captainId:id+'0',wicketkeeperId:id+'1',players:Array.from({length:11},(_,i)=>({id:id+i,name:id+i}))});
const match={id:'test',teamAId:'a',teamBId:'b',rulesSnapshot:createMatchRulesSnapshot(createDefaultTournament(9)),playingXI:{teamA:xi('a'),teamB:xi('b')},toss:{battingFirstTeamId:'a',bowlingFirstTeamId:'b',winnerTeamId:'a',decision:'bat'}};
let state=createInitialScore(match),events=[];
function add(e){const r=applyValidatedEvent(match,state,{id:String(events.length),...e});state=r.state;events.push(r.event)}
add({type:'select-openers',strikerId:'a0',nonStrikerId:'a1',bowlerId:'b0'});
for(const role of ['striker','nonStriker','bowler']) assert(selectionOptions(match,events,role).length);
add({type:'delivery',deliveryType:'normal',runs:0});
for(const role of ['striker','bowler']) assert(selectionOptions(match,events,role).length);
assert(selectionOptions(match,events,'nonStriker').length);
for(let i=0;i<5;i++)add({type:'delivery',deliveryType:'normal',runs:0});
add({type:'select-bowler',playerId:'b1'});
const replacement=selectionOptions(match,events,'bowler').find(x=>x.id==='b2');assert(replacement);assert.deepEqual(replacement.result.events.slice(0,-1),events.slice(0,-1));assert.equal(getCurrentInnings(replacement.result.state).bowlerId,'b2');
add({type:'delivery',deliveryType:'normal',runs:0,wicket:{type:'bowled',playerId:getCurrentInnings(state).strikerId}});
add({type:'select-batter',playerId:'a2'});
const batter=selectionOptions(match,events,'striker').find(x=>x.id==='a3');assert(batter);assert.deepEqual(batter.result.events.slice(0,-1),events.slice(0,-1));
console.log('PASS opening selections, recorded participation corrections, new over bowler, incoming batter and preserved deliveries');

state=createInitialScore(match);events=[];
add({type:'select-openers',strikerId:'a0',nonStrikerId:'a1',bowlerId:'b0'});
add({type:'delivery',deliveryType:'normal',runs:1});
const passive=selectionOptions(match,events,'striker').find(x=>x.id==='a2');assert(passive);assert.equal(getCurrentInnings(passive.result.state).runs,1);assert.equal(passive.result.events[1].participants.nonStrikerId,'a2');assert.equal(passive.result.events[1].participants.strikerId,'a0');
add({type:'delivery',deliveryType:'normal',runs:0});assert(selectionOptions(match,events,'striker').length);
console.log('PASS passive non-striker correction after single, score preserved, correction after facing');

const {createSuperOverRulesSnapshot}=await import('./src/utils/superOverRules.js');
const superMatch={...match,id:'test::super-over::1',rulesSnapshot:createSuperOverRulesSnapshot(match),superOver:{nominations:[{teamId:'a',batterIds:['a0','a1','a2'],bowlerId:'a3'},{teamId:'b',batterIds:['b0','b1','b2'],bowlerId:'b3'}]}};
const initial=createInitialScore(superMatch);
const opening=applyValidatedEvent(superMatch,initial,{id:'super-open',type:'select-openers',strikerId:'a0',nonStrikerId:'a1',bowlerId:'b3'});
assert.deepEqual(selectionOptions(superMatch,[opening.event],'striker').map(x=>x.id),['a2']);
assert.equal(selectionOptions(superMatch,[opening.event],'bowler').length,0);
const delivery=applyValidatedEvent(superMatch,opening.state,{id:'super-ball',type:'delivery',deliveryType:'normal',runs:1});
assert(selectionOptions(superMatch,[opening.event,delivery.event],'striker').some(x=>x.id==='a2'));
console.log('PASS Super Over nominated batter replacement and nominated bowler restriction');

state=createInitialScore(match);events=[];
add({type:'select-openers',strikerId:'a0',nonStrikerId:'a1',bowlerId:'b0'});
for(let i=0;i<5;i++)add({type:'delivery',deliveryType:'normal',runs:4});
let corrected=selectionOptions(match,events,'striker').find(x=>x.id==='a2');assert(corrected);let inn=getCurrentInnings(corrected.result.state);assert.equal(inn.batting.a2.runs,20);assert.equal(inn.batting.a0.runs,0);assert.equal(inn.runs,20);
corrected=selectionOptions(match,events,'bowler').find(x=>x.id==='b2');assert(corrected);inn=getCurrentInnings(corrected.result.state);assert.equal(inn.bowling.b2.runs,20);assert.equal(inn.bowling.b0.runs,0);assert.equal(inn.runs,20);
console.log('PASS transfer 20 recorded runs and bowling figures');
