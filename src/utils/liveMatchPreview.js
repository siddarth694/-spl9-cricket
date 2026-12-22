// Navigation-only, read-only preview. Never marks cached data server-confirmed.
const previews=new Map();
export function rememberMatchPreview(match,now=Date.now()){
 if(!match?.id||!match.tournamentId)return;
 const key=match.tournamentId+'/'+match.id;
 previews.delete(key);previews.set(key,{match,at:now});
 while(previews.size>12)previews.delete(previews.keys().next().value);
}
export function readMatchPreview(season,id,now=Date.now()){
 const entry=previews.get(season+'/'+id);
 return entry&&now-entry.at<=60000?{match:entry.match,score:null,live:false}:null;
}
