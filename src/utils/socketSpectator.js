export function watchSocket({base,matchId,season,onData,onError,Socket=globalThis.WebSocket,timeout=8000}){
 let stopped=false,timer,ws,last=-1;
 const stop=()=>{stopped=true;clearTimeout(timer);if(ws){ws.onmessage=ws.onclose=ws.onerror=null;ws.close();}};
 const fail=()=>{if(stopped)return;stop();onError(Object.assign(Error('Shared connection unavailable'),{status:404}));};
 const arm=()=>{clearTimeout(timer);timer=setTimeout(fail,timeout);};
 try{ws=new Socket(base.replace(/^https:/,'wss:')+'/match/'+encodeURIComponent(matchId));arm();ws.onerror=ws.onclose=fail;ws.onmessage=e=>{if(stopped)return;try{const p=JSON.parse(e.data);if(p.heartbeat===true){if(last<0||p.id!==matchId||p.season!==season||p.version!==last||!Number.isFinite(p.fetchedAt)||Date.now()-p.fetchedAt>10000||p.fetchedAt-Date.now()>30000)throw Error('Invalid heartbeat');arm();return;}const m=p.match;if(m?.id!==matchId||m.tournamentId!==season||!Number.isSafeInteger(m.version)||m.version<last||p.stale||!Number.isFinite(p.fetchedAt)||Date.now()-p.fetchedAt>10000||p.fetchedAt-Date.now()>30000||m.scoringVersion&&(p.score?.matchId!==matchId||p.score?.version!==m.scoringVersion))throw Error('Invalid score');arm();last=m.version;onData({match:m,score:p.score,relay:true,live:true});}catch{fail();}};}catch{fail();}
 return stop;
}
