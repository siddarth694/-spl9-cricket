// One public subscription per origin/project/season/match where Web Locks are supported.
// Followers never write data. Unsupported browsers retain independent subscriptions.
export function shareSpectator({key,subscribe,onData,onError,locks=globalThis.navigator?.locks,Channel=globalThis.BroadcastChannel}) {
    if (!locks?.request || !Channel) return subscribe(onData,onError);
    let channel;
    try { channel=new Channel('spl-public-v1:'+key); } catch { return subscribe(onData,onError); }
    let closed=false, leader=false, stop, release, latest, fallback;
    const abort=new AbortController();
    const deliver=value=>{if(!closed)onData(value);};
    channel.onmessage=({data})=>{
        if(closed||!data)return;
        if(data.type==='request'&&leader&&latest)channel.postMessage({type:latest.live?'confirmed':'value',value:latest});
        if(data.type==='value'&&!leader)deliver({...data.value,live:false,shared:true});
        if(data.type==='confirmed'&&!leader)deliver({...data.value,shared:true});
        if(data.type==='error'&&!leader)onError(new Error(data.message));
    };
    channel.postMessage({type:'request'});
    locks.request('spl-public-v1:'+key,{signal:abort.signal},async()=>{
        if(closed)return;
        leader=true;
        try {
            stop=subscribe(value=>{if(closed)return;latest=value;deliver(value);channel.postMessage({type:value.live?'confirmed':'value',value});},error=>{if(closed)return;if(latest)latest={...latest,live:false};onError(error);channel.postMessage({type:'error',message:error.message});});
            await new Promise(resolve=>{release=resolve;});
        } finally {stop?.();stop=null;leader=false;}
    }).catch(error=>{if(!closed){channel.close();fallback=subscribe(deliver,onError);}});
    return ()=>{closed=true;abort.abort();release?.();stop?.();stop=null;fallback?.();channel.close();};
}
// Bounded, version-revalidated memory cache. Cached results are never marked live.
export function createCompletedCache(limit=12,maxBytes=4*1024*1024) {
    const entries=new Map();let bytes=0;
    return {get(key){const entry=entries.get(key);if(!entry)return null;entries.delete(key);entries.set(key,entry);return {...entry.value,live:false};},delete(key){const entry=entries.get(key);if(entry){bytes-=entry.bytes;entries.delete(key);}},set(key,value){this.delete(key);const size=new TextEncoder().encode(JSON.stringify(value)).length;if(size>maxBytes)return;entries.set(key,{value,bytes:size});bytes+=size;while(entries.size>limit||bytes>maxBytes)this.delete(entries.keys().next().value);}};
}
