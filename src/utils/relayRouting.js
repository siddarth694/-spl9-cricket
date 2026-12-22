import {createVersionGate} from "./reliability.js";
export function relayEligible({matchId,allowedIds,configured,configuredSeason,season,emulator}) {
 const ids=String(allowedIds??'').split(',').map(s=>s.trim()).filter(Boolean);
 return !emulator && /^[A-Za-z0-9_-]{1,128}$/.test(matchId) && (!ids.length||ids.includes(matchId)) && configuredSeason===season && /^https:\/\/[a-z0-9.-]+\.workers\.dev$/i.test(configured??'');
}
// One transport at a time. Fallback is sticky until the subscription is reopened.
export function subscribeWithFallback({relay,direct,onData,onError,threshold=2}) {
 let closed=false,fallback=false,failures=0,stopRelay,stopDirect;
 const accept=createVersionGate();
 const deliver=v=>{if(accept(v))onData(v);else onError(Error("Older score rejected; waiting for current score"));};
 const switchToDirect=()=>{if(closed||fallback)return;fallback=true;stopRelay?.();stopDirect=direct(v=>{if(!closed)deliver(v);},e=>{if(!closed)onError(e);});};
 stopRelay=relay(v=>{if(closed||fallback)return;if(v.live)failures=0;deliver(v);},e=>{if(closed||fallback)return;if(e?.offline){onError(e);return;}failures++;if(e?.status===404||failures>=threshold)switchToDirect();else onError(e);});
 if(fallback||closed)stopRelay?.();
 return ()=>{if(closed)return;closed=true;if(!fallback)stopRelay?.();stopDirect?.();};
}
