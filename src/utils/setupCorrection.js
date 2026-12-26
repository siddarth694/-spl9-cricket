export function correctSetup(match, setup, squads) {
 const required=match.rulesSnapshot?.matchRules?.playingXI;
 if(!Number.isInteger(required)||required<2) throw Error("Invalid match playing XI configuration.");
 const playingXI={};
 for(const key of ['teamA','teamB']) {
  const old=match.playingXI[key], next=setup.playingXI[key];
  const ids=next.players.map(p=>p.id);
  if(ids.length!==required) throw Error(`${old.teamName}: Select exactly ${required} players.`);
  if(new Set(ids).size!==ids.length) throw Error(`${old.teamName}: Duplicate players are not allowed.`);
  if(!ids.includes(next.captainId)) throw Error(`${old.teamName}: Select a captain from the playing XI.`);
  if(!ids.includes(next.wicketkeeperId)) throw Error(`${old.teamName}: Select a wicketkeeper from the playing XI.`);
  const pool=squads[key];
  playingXI[key]={...old,captainId:next.captainId,wicketkeeperId:next.wicketkeeperId,players:ids.map(id=>{const p=pool.find(p=>p.id===id);if(!p)throw Error('Player is not in team squad.');return {id,name:p.name,role:p.role||'',isCaptain:id===next.captainId,isWicketkeeper:id===next.wicketkeeperId};})};
 }
 const allIds=Object.values(playingXI).flatMap(team=>team.players.map(p=>p.id));
 if(new Set(allIds).size!==allIds.length) throw Error('A player cannot represent both teams.');
 const {winnerTeamId,decision}=setup.toss;
 if(![match.teamAId,match.teamBId].includes(winnerTeamId)||!['bat','bowl'].includes(decision))throw Error('Invalid toss.');
 const other=winnerTeamId===match.teamAId?match.teamBId:match.teamAId;
 return {playingXI,toss:{winnerTeamId,decision,battingFirstTeamId:decision==='bat'?winnerTeamId:other,bowlingFirstTeamId:decision==='bowl'?winnerTeamId:other}};
}
