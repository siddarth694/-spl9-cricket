import {takeRelayPrefetch} from './relayPrefetch.js';
export function restoreScoreDelta(base,d,match){
 if(!base||base.version!==d?.baseVersion||base.matchId!==match.id||d.meta?.matchId!==match.id||d.meta?.version!==match.scoringVersion)throw Error('Delta base mismatch');
 const a=base.sessionJson,{prefix,suffix,insert}=d;
 if(typeof a!=="string"||typeof insert!=="string"||!Number.isSafeInteger(prefix)||!Number.isSafeInteger(suffix)||prefix<0||suffix<0||prefix+suffix>a.length)throw Error('Invalid delta');
 const sessionJson=a.slice(0,prefix)+insert+a.slice(a.length-suffix);
 JSON.parse(sessionJson);
 return {...d.meta,sessionJson};
}
// Polling is driven by official status and inactivity, never elapsed match duration.
export function relayDelay({status,unchanged=0,failures=0,interval=15000}) {
 if(failures) return Math.min(240000,interval*2**Math.min(failures,2));
 if(['completed','cancelled','noResult'].includes(status)) return Math.max(interval,300000);
 if(status==='live') return interval;
 if(status==='interrupted'||unchanged>=3) return Math.max(interval,180000);
 if(unchanged>=1) return Math.max(interval,120000);
 return interval;
}
export function watchRelay({matchId,season,onData,onError,readCompact,fetcher=fetch,interval=15000,base='http://127.0.0.1:8296',now=Date.now,network=globalThis.window,online=()=>globalThis.navigator?.onLine!==false}){
 let epoch=0,stopped=false,timer,controller,failures=0,lastVersion=-1,cachedScore=null,status,unchanged=0,running=false,first=true,reconnect=false;
 async function poll(){if(stopped||running||!online())return;running=true;const token=epoch;controller=new AbortController();const timeout=setTimeout(()=>controller.abort(),6000);try{const url=`${base}/match/${encodeURIComponent(matchId)}`;const prefetched=first?takeRelayPrefetch(url,season,now):null;first=false;const early=prefetched?await prefetched:null;if(stopped||token!==epoch||!online())return;const r=early?{ok:early.ok,status:early.status,json:async()=>early.body}:await fetcher(`${base}/match/${encodeURIComponent(matchId)}${cachedScore?`?delta=1&scoreVersion=${encodeURIComponent(cachedScore.version)}`:""}`,{signal:controller.signal,cache:'no-store'});if(!r.ok)throw Object.assign(Error('Shared score unavailable'),{status:r.status});const {match,fetchedAt,stale,score,scoreUnchanged,scoreDelta}=await r.json();if(match?.id!==matchId||match.tournamentId!==season)throw Error('Match not found in selected season');if(token!==epoch||stopped)return;if(!Number.isSafeInteger(match.version)||match.version<lastVersion)throw Error('Older shared score rejected');if(scoreDelta){try{cachedScore=restoreScoreDelta(cachedScore,scoreDelta,match);}catch(e){cachedScore=null;throw e;}}else if(score&&score.matchId===matchId&&score.version===match.scoringVersion)cachedScore=score;else if(!scoreUnchanged||cachedScore?.version!==match.scoringVersion)cachedScore=null;if(match.scoringVersion&&!cachedScore)throw Error('Shared scorecard unavailable or outdated');if(!Number.isFinite(fetchedAt)||now()-fetchedAt>120000||fetchedAt-now()>30000)throw Error('Shared score expired');if(token!==epoch)return;if(!Number.isSafeInteger(match.version)||match.version<lastVersion)throw Error('Older shared score rejected');unchanged=match.version===lastVersion?unchanged+1:0;status=match.status;lastVersion=match.version;failures=0;if(!stopped&&online()&&token===epoch){onData({match,score:cachedScore,relay:true,live:!stale&&now()-fetchedAt<=75000});if(stale)onError(Error('Shared score delayed; retrying'));}}catch(e){if(!stopped&&online()&&token===epoch){failures++;onError(e);}}finally{clearTimeout(timeout);running=false;if(!stopped&&online()){const delay=reconnect?0:relayDelay({status,unchanged,failures,interval});reconnect=false;timer=setTimeout(poll,delay);}}}
 const offline=()=>{epoch++;clearTimeout(timer);controller?.abort();if(!stopped)onDataOffline();};
 const onDataOffline=()=>{onError(Object.assign(Error('Connection lost; waiting to reconnect'),{offline:true}));};
 const resume=()=>{if(stopped)return;clearTimeout(timer);if(running){if(controller?.signal.aborted)reconnect=true;return;}poll();};
 network?.addEventListener('offline',offline);network?.addEventListener('online',resume);
 if(online())poll();else onDataOffline();return ()=>{stopped=true;clearTimeout(timer);controller?.abort();network?.removeEventListener('offline',offline);network?.removeEventListener('online',resume);};
}
