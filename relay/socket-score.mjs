// Read-only shared polling pilot. No client-provided score is accepted.
export const INTERVAL=1000;
export function validatePair(pair,id,season){
 const m=pair?.match;
 if(!m||m.id!==id||m.tournamentId!==season||!Number.isSafeInteger(m.version)||m.version<0||pair.stale||!Number.isFinite(pair.fetchedAt)||Date.now()-pair.fetchedAt>10000||pair.fetchedAt-Date.now()>30000)throw Error('Invalid shared score');
 if(m.scoringVersion&&(pair.score?.matchId!==id||pair.score?.version!==m.scoringVersion))throw Error('Incoherent score');
 return pair;
}
export function broadcast(sockets,pair){const body=JSON.stringify(pair);for(const socket of sockets){try{socket.send(body);}catch{try{socket.close(1011,'Delivery failed');}catch{}}}}

export function socketEligible(env,id){
 return env.SOCKET_PILOT==='true'&&(env.SOCKET_AUTO==='true'||String(env.SOCKET_MATCH_IDS??'').split(',').map(s=>s.trim()).includes(id));
}
export function scoreSignature(pair){return JSON.stringify([pair.match.version,pair.match.scoringVersion??null,pair.match.status]);}
export function broadcastChanged(sockets,pair){
 const signature=scoreSignature(pair),body=JSON.stringify(pair);
 for(const socket of sockets){try{
  const previous=socket.deserializeAttachment();
  const unchanged=previous?.signature===signature;
  socket.send(unchanged?JSON.stringify({heartbeat:true,id:pair.match.id,season:pair.match.tournamentId,version:pair.match.version,fetchedAt:pair.fetchedAt}):body);
  if(!unchanged)socket.serializeAttachment({id:pair.match.id,signature});
 }catch{try{socket.close(1011,'Delivery failed');}catch{}}}
}
