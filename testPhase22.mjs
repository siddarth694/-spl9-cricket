import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createInFlightReads} from './src/utils/inFlightReads.js';
let calls=0, resolve;
const read=createInFlightReads(()=>{calls++;return new Promise(r=>resolve=r)});
const a=read('a',{}), b=read('a',{}); assert.equal(a,b);
await Promise.resolve(); assert.equal(calls,1); resolve(42); assert.equal(await a,42);
const c=read('a',{}); assert.notEqual(c,a); await Promise.resolve(); assert.equal(calls,2); resolve(43); assert.equal(await c,43);
const fail=createInFlightReads(()=>Promise.reject(new Error('offline'))); const f=fail('a',{}); await assert.rejects(f,/offline/); const g=fail('a',{}); assert.notEqual(f,g); await assert.rejects(g,/offline/);
const distinct=createInFlightReads(x=>x); assert.notEqual(distinct('uid1',1),distinct('uid2',2));
const app=readFileSync('src/App.jsx','utf8'); assert.equal((app.match(/= lazy\(/g)||[]).length,18); assert.match(app,/<Suspense fallback=/);
for(const page of ['Players','Teams']) {const s=readFileSync(`src/pages/${page}.jsx`,'utf8'); assert.doesNotMatch(s,/from "\.\.\/utils\/pdfExport\.js"/); assert.match(s,/await import\("\.\.\/utils\/pdfExport\.js"\)/);}
console.log('Phase 22: in-flight reads, retry, route splitting and PDF import checks passed');
