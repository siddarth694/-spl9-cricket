import assert from 'node:assert/strict';
import {correctSetup} from './src/utils/setupCorrection.js';
const p=id=>({id,name:id});const squads={teamA:['a','b','c'].map(p),teamB:['d','e','f'].map(p)};
const team=(id,players)=>({teamId:id,teamName:String(id),players,captainId:players[0].id,wicketkeeperId:players[1].id});
const match={teamAId:1,teamBId:2,rulesSnapshot:{matchRules:{playingXI:2}},playingXI:{teamA:team(1,squads.teamA.slice(0,2)),teamB:team(2,squads.teamB.slice(0,2))}};
const setup={playingXI:{...match.playingXI,teamA:team(1,[p('c'),p('b')])},toss:{winnerTeamId:2,decision:'bowl'}};
const result=correctSetup(match,setup,squads);assert.equal(result.playingXI.teamA.players[0].id,'c');assert.equal(result.playingXI.teamA.players[0].isCaptain,true);assert.equal(result.playingXI.teamA.players[1].isWicketkeeper,true);assert.equal(result.toss.battingFirstTeamId,1);assert.throws(()=>correctSetup(match,{...setup,toss:{winnerTeamId:3,decision:'bat'}},squads));assert.throws(()=>correctSetup(match,{...setup,playingXI:{...setup.playingXI,teamA:team(1,[p('d'),p('b')])}},squads));console.log('PASS XI replacement, captain, keeper, toss and invalid squad rejection');

assert.throws(()=>correctSetup(match,{...setup,playingXI:{...setup.playingXI,teamA:{...setup.playingXI.teamA,captainId:"missing"}}},squads),/captain/);
assert.throws(()=>correctSetup(match,{...setup,playingXI:{...setup.playingXI,teamA:{...setup.playingXI.teamA,players:[p("c")]}}},squads),/exactly 2/);
console.log("PASS actual nested match rules and specific validation errors");
