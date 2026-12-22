import {INTERVAL,validatePair,broadcastChanged,socketEligible,scoreSignature} from './socket-score.mjs';
import {createEligibility} from './eligibility.mjs';
import {createScoreLoader,deltaResponse} from './shared-score.mjs';
// Read-only relay. Explicit match allowlist bounds upstream reads and object creation.
const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store','Access-Control-Allow-Origin':'*'}});
export function decode(v){if('nullValue'in v)return null;if('integerValue'in v)return Number(v.integerValue);if('doubleValue'in v)return v.doubleValue;if('booleanValue'in v)return v.booleanValue;if('stringValue'in v)return v.stringValue;if('timestampValue'in v)return v.timestampValue;if('arrayValue'in v)return (v.arrayValue.values??[]).map(decode);if('mapValue'in v)return fields(v.mapValue.fields??{});throw Error('Unsupported field');}
const fields=f=>Object.fromEntries(Object.entries(f).map(([k,v])=>[k,decode(v)]));
export function createCache(load,now=Date.now,ttl=15000){let value,at=0,flight,retryAt=0;return async()=>{const t=now();if(value&&t-at<ttl)return {match:value,fetchedAt:at,stale:false};if(!flight&&t>=retryAt){flight=(async()=>{try{value=await load();at=now();}catch{retryAt=now()+15000;}finally{flight=null;}})();}if(flight)await flight;if(value&&now()-at<=120000)return {match:value,fetchedAt:at,stale:now()-at>=ttl};throw Error('Unavailable');};}
export class MatchRelay {constructor(ctx,env){this.env=env;this.ctx=ctx;this.cache=null;this.scoreLoader=null;} async fetch(request){const url=new URL(request.url);const id=url.pathname.split('/').pop();if(request.headers.get('Upgrade')?.toLowerCase()==='websocket')return this.connect(request,id);return this.read(request,id);}
 async connect(request,id){
 if(!socketEligible(this.env,id))return json({error:'Pilot disabled'},404);
 if(this.ctx.getWebSockets().length>=1000)return json({error:'Capacity'},503);
 const pair=await this.read(new Request(request.url),id);if(!pair.ok)return pair;
 let data;try{data=validatePair(await pair.json(),id,this.env.SEASON_ID);}catch{return json({error:'Unavailable'},503);}
 if(data.match.status!=='live')return json({error:'Match not live'},404);
 if(this.ctx.getWebSockets().length>=1000)return json({error:'Capacity'},503);
 const [client,server]=Object.values(new WebSocketPair());this.ctx.acceptWebSocket(server);server.serializeAttachment({id,signature:scoreSignature(data)});
 try{server.send(JSON.stringify(data));if(await this.ctx.storage.getAlarm()===null)await this.ctx.storage.setAlarm(Date.now()+INTERVAL);}catch{server.close(1011,'Unavailable');}
 return new Response(null,{status:101,webSocket:client});
 }
 async alarm(){const sockets=this.ctx.getWebSockets();if(!sockets.length)return;const id=sockets[0].deserializeAttachment()?.id;try{const r=await this.read(new Request('https://internal/match/'+id),id);if(!r.ok)throw Error('Unavailable');const data=validatePair(await r.json(),id,this.env.SEASON_ID);broadcastChanged(sockets,data);if(['completed','cancelled','noResult'].includes(data.match.status)){for(const ws of sockets)ws.close(1000,'Match ended');return;}}catch{for(const ws of sockets){try{ws.close(1011,'Upstream unavailable');}catch{}}return;}if(this.ctx.getWebSockets().length)await this.ctx.storage.setAlarm(Date.now()+INTERVAL);}
 webSocketMessage(ws){ws.close(1008,'Read only');}
 async webSocketClose(ws){if(!this.ctx.getWebSockets().some(s=>s!==ws&&s.readyState===1))await this.ctx.storage.deleteAlarm();} webSocketError(ws){try{ws.close(1011,'Connection error');}catch{}}
 async read(request,id){const url=new URL(request.url);if(!this.cache)this.cache=createCache(async()=>{const p=this.env.FIREBASE_PROJECT;if(!/^[a-z0-9-]+$/.test(p))throw Error('Project not configured');const local=this.env.LOCAL_TEST==='true'&&p==='demo-spl-browser225';const root=local?'http://127.0.0.1:8285':'https://firestore.googleapis.com';const read=async collection=>{const r=await fetch(`${root}/v1/projects/${p}/databases/(default)/documents/${collection}/${id}`,{signal:AbortSignal.timeout(5000)});if(!r.ok)throw Error('Upstream');const d=await r.json();return fields(d.fields??{});};const [matchData,stored]=await Promise.all([read("matches"),this.scoreLoader?null:this.ctx.storage.get(['cached','previous'])]);const match={...matchData,id};if(match.tournamentId!==this.env.SEASON_ID)throw Error('Season');if(!this.scoreLoader)this.scoreLoader=createScoreLoader(()=>read('scorecards'),Object.fromEntries(stored));const before=this.scoreLoader.snapshot().cached;const score=await this.scoreLoader(match);if(score&&score!==before)await this.ctx.storage.put(this.scoreLoader.snapshot());return {match,score};},Date.now,socketEligible(this.env,id)?INTERVAL:15000);try{const envelope=await this.cache();return json(deltaResponse({...envelope.match,fetchedAt:envelope.fetchedAt,stale:envelope.stale},url.searchParams.get('scoreVersion'),url.searchParams.get('delta')==='1'?this.scoreLoader?.previous():null));}catch{return json({error:'Score unavailable'},503);}}}
// Dedicated catalog object prevents arbitrary IDs from creating match objects.
export class SeasonCatalog {
 constructor(ctx,env){this.env=env;this.eligible=createEligibility(async()=>{
  const p=env.FIREBASE_PROJECT,season=env.SEASON_ID;
  if(!/^[a-z0-9-]+$/.test(p)||!/^season[0-9]+$/.test(season))throw Error('Configuration');
  const r=await fetch(`https://firestore.googleapis.com/v1/projects/${p}/databases/(default)/documents:runQuery`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({structuredQuery:{from:[{collectionId:'matches'}],select:{fields:[{fieldPath:'tournamentId'}]},where:{fieldFilter:{field:{fieldPath:'tournamentId'},op:'EQUAL',value:{stringValue:season}}},limit:201}}),signal:AbortSignal.timeout(5000)});
  if(!r.ok)throw Error('Catalog upstream');
  const rows=await r.json();if(!Array.isArray(rows)||rows.some(row=>row.error))throw Error('Catalog response');
  const docs=rows.filter(row=>row.document).map(row=>row.document);
  if(docs.length>200)throw Error('Catalog limit');
  return docs.map(d=>d.name.split('/').pop());
 });}
 async fetch(request){const id=new URL(request.url).pathname.split('/').pop();try{return json({eligible:await this.eligible(id)});}catch{return json({error:'Catalog unavailable'},503);}}
}
export default {async fetch(request,env){
 const m=/^\/match\/([A-Za-z0-9_-]{1,128})$/.exec(new URL(request.url).pathname);
 if(request.method!=='GET'||!m)return json({error:'Not found'},404);
 if(request.headers.get('Upgrade')?.toLowerCase()==='websocket'&&!socketEligible(env,m[1]))return json({error:'Pilot disabled'},404);
 const ids=String(env.MATCH_IDS??'').split(',').map(id=>id.trim()).filter(Boolean);
 if(ids.length){if(!ids.includes(m[1]))return json({error:'Not found'},404);}
 else {
  if(env.AUTO_MATCHES!=='true'||!env.SEASON_CATALOG||!/^season[0-9]+$/.test(env.SEASON_ID))return json({error:'Not found'},404);
  try{const catalog=env.SEASON_CATALOG.get(env.SEASON_CATALOG.idFromName(env.SEASON_ID));const r=await catalog.fetch(request);if(!r.ok)return json({error:'Catalog unavailable'},503);if((await r.json()).eligible!==true)return json({error:'Not found'},404);}catch{return json({error:'Catalog unavailable'},503);}
 }
 return env.MATCH_RELAY.get(env.MATCH_RELAY.idFromName(env.SEASON_ID+'/'+m[1])).fetch(request);
}};
