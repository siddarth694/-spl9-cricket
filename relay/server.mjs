import http from 'node:http';
import {createRelay} from './cache.mjs';
const project='demo-spl-cricket';
const host='127.0.0.1';
const port=8296;
function decode(v){if('nullValue'in v)return null;if('integerValue'in v)return Number(v.integerValue);if('doubleValue'in v)return v.doubleValue;if('booleanValue'in v)return v.booleanValue;if('stringValue'in v)return v.stringValue;if('timestampValue'in v)return v.timestampValue;if('arrayValue'in v)return (v.arrayValue.values??[]).map(decode);if('mapValue'in v)return fields(v.mapValue.fields??{});throw Error('Unsupported Firestore value');}
const fields=f=>Object.fromEntries(Object.entries(f).map(([k,v])=>[k,decode(v)]));
const cache=createRelay(async id=>{const r=await fetch(`http://${host}:8080/v1/projects/${project}/databases/(default)/documents/matches/${encodeURIComponent(id)}`,{signal:AbortSignal.timeout(5000)});if(!r.ok)throw Error('Match unavailable');const d=await r.json();return {match:{...fields(d.fields??{}),id},fetchedAt:Date.now(),stale:false};});
http.createServer(async(req,res)=>{const origin=req.headers.origin;if(origin&&!/^http:\/\/(localhost|127\.0\.0\.1):517[0-9]$/.test(origin)){res.writeHead(403).end();return;}if(origin)res.setHeader('Access-Control-Allow-Origin',origin);res.setHeader('Vary','Origin');res.setHeader('Cache-Control','no-store');res.setHeader('Content-Type','application/json');const m=/^\/match\/([A-Za-z0-9_-]{1,128})$/.exec(req.url);if(req.method!=='GET'||!m){res.writeHead(404).end('{}');return;}try{const match=await cache.get(m[1]);res.end(JSON.stringify(match));}catch{res.writeHead(503).end('{"error":"Match unavailable"}');}}).listen(port,host,()=>console.log(`Local demo relay http://${host}:${port}; no production access`));
