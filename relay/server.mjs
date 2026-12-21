import {createScoreLoader,deltaResponse} from './shared-score.mjs';
import http from 'node:http';
import {createRelay} from './cache.mjs';
const project='demo-spl-cricket';
const host='127.0.0.1';
const port=8296;
function decode(v){if('nullValue'in v)return null;if('integerValue'in v)return Number(v.integerValue);if('doubleValue'in v)return v.doubleValue;if('booleanValue'in v)return v.booleanValue;if('stringValue'in v)return v.stringValue;if('timestampValue'in v)return v.timestampValue;if('arrayValue'in v)return (v.arrayValue.values??[]).map(decode);if('mapValue'in v)return fields(v.mapValue.fields??{});throw Error('Unsupported Firestore value');}
const fields=f=>Object.fromEntries(Object.entries(f).map(([k,v])=>[k,decode(v)]));
const read=async(id,collection)=>{const r=await fetch(`http://${host}:8080/v1/projects/${project}/databases/(default)/documents/${collection}/${encodeURIComponent(id)}`,{signal:AbortSignal.timeout(5000)});if(!r.ok)throw Error('Match unavailable');const d=await r.json();return fields(d.fields??{});};
const loaders=new Map();
const cache=createRelay(async id=>{const match={...await read(id,"matches"),id};if(match.tournamentId!=="season9")throw Error("Season mismatch");if(!loaders.has(id)){if(loaders.size>=32)loaders.delete(loaders.keys().next().value);loaders.set(id,createScoreLoader(()=>read(id,"scorecards")));}const score=await loaders.get(id)(match);return {match,score,fetchedAt:Date.now(),stale:false};});
http.createServer(async(req,res)=>{const origin=req.headers.origin;if(origin&&!/^http:\/\/(localhost|127\.0\.0\.1):517[0-9]$/.test(origin)){res.writeHead(403).end();return;}if(origin)res.setHeader('Access-Control-Allow-Origin',origin);res.setHeader('Vary','Origin');res.setHeader('Cache-Control','no-store');res.setHeader('Content-Type','application/json');const m=/^\/match\/([A-Za-z0-9_-]{1,128})$/.exec(new URL(req.url,"http://localhost").pathname);if(req.method!=='GET'||!m){res.writeHead(404).end('{}');return;}try{const match=await cache.get(m[1]);res.end(JSON.stringify(deltaResponse(match,new URL(req.url,"http://localhost").searchParams.get("scoreVersion"),new URL(req.url,"http://localhost").searchParams.get("delta")==="1"?loaders.get(m[1])?.previous():null)));}catch{res.writeHead(503).end('{"error":"Match unavailable"}');}}).listen(port,host,()=>console.log(`Local demo relay http://${host}:${port}; no production access`));
