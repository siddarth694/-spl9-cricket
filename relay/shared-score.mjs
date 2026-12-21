// Cache one coherent public scorecard per official scoring version.
export function createScoreLoader(load,initial={}){
 let cached=initial.cached??null,previous=initial.previous??null,flight=null,version=null;
 const get=async match=>{
  const v=match.scoringVersion;
  if(!v)return null;
  if(cached?.version===v&&cached.matchId===match.id)return cached;
  if(flight&&version===v)return flight;
  version=v;
  const pending=Promise.resolve().then(()=>load(match.id)).then(score=>{
   if(score?.matchId!==match.id||score.version!==v)throw Error('Score version mismatch');
   if(version===v){previous=cached;cached=score;}
   return score;
  });
  flight=pending;
  try{return await pending;}finally{if(flight===pending)flight=null;}
 };
 get.previous=()=>previous;
 get.snapshot=()=>({cached,previous});
 return get;
}
export function relayResponse(pair,known){return {...pair,score:pair.score&&String(pair.score.version)===known?null:pair.score,scoreUnchanged:!!pair.score&&String(pair.score.version)===known};}

// A bounded single-version delta; full response remains the compatibility fallback.
export function deltaResponse(pair,known,previous){
 const full=relayResponse(pair,known), next=full.score;
 if(!next||!previous||String(previous.version)!==known||previous.matchId!==next.matchId)return full;
 const a=previous.sessionJson,b=next.sessionJson;
 if(typeof a!=="string"||typeof b!=="string")return full;
 let prefix=0,suffix=0;
 while(prefix<Math.min(a.length,b.length)&&a[prefix]===b[prefix])prefix++;
 while(suffix<Math.min(a.length,b.length)-prefix&&a[a.length-1-suffix]===b[b.length-1-suffix])suffix++;
 const {sessionJson,...meta}=next;
 const delta={baseVersion:previous.version,prefix,suffix,insert:b.slice(prefix,b.length-suffix),meta};
 const candidate={...full,score:null,scoreDelta:delta};
 return JSON.stringify(candidate).length<JSON.stringify(full).length?candidate:full;
}
