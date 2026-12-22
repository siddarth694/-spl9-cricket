// One bounded, read-only startup request. Never used as authorization or a persistent cache.
import {relayEligible} from './relayRouting.js';
let pending;
export function liveRouteId(location){
 const path=location.hash?.startsWith('#/')?location.hash.slice(1).split('?')[0]:location.pathname.replace(/^\/-spl9-cricket(?=\/)/,'');
 return /^\/matches\/([A-Za-z0-9_-]{1,128})\/live\/?$/.exec(path)?.[1];
}
export function prefetchRelay({location,configured,configuredSeason,allowedIds,emulator,fetcher=fetch,now=Date.now}){
 const matchId=liveRouteId(location);
 if(!matchId||!/^season[1-9]\d*$/.test(configuredSeason??'')||!relayEligible({matchId,configured,configuredSeason,allowedIds,emulator,season:configuredSeason}))return;
 const key=`${configured}/match/${matchId}`;
 if(pending?.key===key&&pending.season===configuredSeason&&now()-pending.at<8000)return;
 const controller=new AbortController();
 const timer=setTimeout(()=>controller.abort(),6000);
 const promise=Promise.resolve().then(()=>fetcher(key,{signal:controller.signal,cache:'no-store'})).then(async r=>({status:r.status,ok:r.ok,body:r.ok?await r.json():null})).catch(()=>null).finally(()=>clearTimeout(timer));
 pending={key,season:configuredSeason,at:now(),promise};
}
export function takeRelayPrefetch(key,season,now=Date.now){
 if(!pending||pending.key!==key||pending.season!==season||now()-pending.at>8000)return null;
 // StrictMode may mount twice; reuse the same bounded startup result.
 return pending.promise;
}
