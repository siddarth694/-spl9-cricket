import {execFileSync} from 'node:child_process';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {resolve,dirname} from 'node:path';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const PROD='spl-cricket-dev', DEMO='demo-spl-restore231', HOST='http://127.0.0.1:8381';
const canonical=x=>Array.isArray(x)?x.map(canonical):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])])):x;
const digest=x=>createHash('sha256').update(JSON.stringify(canonical(x))).digest('hex');
const base=p=>`/v1/projects/${p}/databases/(default)/documents`;
const pathEncode=p=>p.split('/').map(encodeURIComponent).join('/');
function client(origin,project,token){return async(path='',method='GET',body,query={})=>{const u=new URL(base(project)+path,origin);for(const [k,v] of Object.entries(query))u.searchParams.set(k,v);const r=await fetch(u,{method,headers:{Authorization:`Bearer ${token}`,'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(30000)});if(!r.ok)throw Error(`${method} ${u.pathname}: HTTP ${r.status}`);return r.json();};}
async function scan(call,project,readTime){const out=[];let operations=0;const guard=()=>{if(++operations>2000)throw Error('Scan safety limit exceeded');};async function walk(parent=''){let pageToken;do{guard();const r=await call((parent?'/'+pathEncode(parent):'')+':listCollectionIds','POST',{pageSize:100,...(pageToken?{pageToken}:{}),...(readTime?{readTime}:{})});for(const col of r.collectionIds??[]){let next;do{guard();const prefix=parent?parent+'/'+col:col;const list=await call('/'+pathEncode(prefix),'GET',undefined,{pageSize:100,showMissing:true,...(next?{pageToken:next}:{}),...(readTime?{readTime}:{})});for(const d of list.documents??[]){const prefixName=base(project).slice(4)+'/';assert(d.name.startsWith(prefixName),'Unexpected document resource name');const path=d.name.slice(prefixName.length);assert.equal(path.split('/').slice(0,-1).join('/'),prefix,'Unexpected collection path');if(d.createTime||d.updateTime){out.push({path,fields:d.fields??{},updateTime:d.updateTime});if(out.length>5000)throw Error('Document safety limit exceeded');}await walk(path);}next=list.nextPageToken;}while(next);}pageToken=r.nextPageToken;}while(pageToken);}await walk();return out.sort((a,b)=>a.path.localeCompare(b.path));}
function validate(b){assert.equal(b.project,PROD);assert.equal(b.format,2);assert.equal(digest(b.documents),b.sha256);assert.equal(b.count,b.documents.length);assert.equal(new Set(b.documents.map(d=>d.path)).size,b.count);for(const d of b.documents){assert(d.path.split('/').length%2===0);assert(d.path.split('/').every(s=>s&&s!=='.'&&s!=='..'));}assert(b.count>0,'Empty backup rejected');}
function plan(backup,docs){
 const ids=new Set(backup.documents.filter(d=>/^matches\/[^/]+$/.test(d.path)&&d.fields.tournamentId?.stringValue==='season9'&&String(d.fields.season?.integerValue)==='9'&&d.fields.status?.stringValue==='scheduled').map(d=>d.path.split('/')[1]));
 assert.equal(ids.size,12,'Expected 12 original scheduled fixtures');
 const selected=[],protectedDocs=[];
 for(const d of docs){const [col,id,...rest]=d.path.split('/');
  if(col==='matches'&&ids.has(id)){if(!rest.length){assert.equal(d.fields.tournamentId?.stringValue,'season9');assert.equal(String(d.fields.season?.integerValue),'9');} selected.push(d);}
  else if(['scorecards','scoringLocks'].includes(col)&&ids.has(id))selected.push(d);
  else {if(col==='matches'&&d.fields.tournamentId?.stringValue==='season9')throw Error('Unexpected SPL9 fixture: '+d.path);protectedDocs.push(d);}
 }
 assert.equal(selected.filter(d=>/^matches\/[^/]+$/.test(d.path)).length,12,'Original fixtures missing');
 assert(selected.length<=450,'Atomic commit limit guard');
 for(const d of selected)assert(d.updateTime,'Missing write precondition');
 for(const p of ['auction/season9','tournaments/season9']){const old=backup.documents.find(d=>d.path===p),current=protectedDocs.find(d=>d.path===p);assert(old&&current&&digest(old.fields)===digest(current.fields),'Protected data changed: '+p);}
 return {selected,protectedDocs};
}
async function run(){const [mode,file,confirmation]=process.argv.slice(2);assert(['preview-local','reset-local','preview','reset'].includes(mode),'Invalid mode');assert(file,'Backup path required');const local=mode.endsWith('-local'),reset=mode.startsWith('reset');const b=JSON.parse(await readFile(resolve(file),'utf8'));validate(b);
 if(local){assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:8381');assert.equal(process.env.GCLOUD_PROJECT,DEMO);}else{assert(!process.env.FIRESTORE_EMULATOR_HOST,'Unset emulator host');}
 const project=local?DEMO:PROD;const token=local?'owner':execFileSync(process.platform==='win32'?'cmd.exe':'gcloud',process.platform==='win32'?['/d','/c','gcloud auth print-access-token']:['auth','print-access-token'],{encoding:'utf8'}).trim();const call=client(local?HOST:'https://firestore.googleapis.com',project,token);
 const docs=await scan(call,project);const {selected,protectedDocs}=plan(b,docs);console.log(project,selected.length,'documents to delete:');for(const d of selected)console.log(d.path);console.log('Protected:',protectedDocs.length);
 if(!reset)return;assert.equal(confirmation,local?'DELETE-LOCAL-SPL9':'DELETE-PRODUCTION-SPL9','Explicit confirmation required');
 const snapshot={format:2,project:PROD,readTime:new Date().toISOString(),count:docs.length,documents:docs.map(({path,fields})=>({path,fields}))};snapshot.sha256=digest(snapshot.documents);const dest=resolve(file+'.'+(local?'local':'production')+'-pre-delete-'+Date.now()+'.json');await writeFile(dest,JSON.stringify(snapshot,null,2),{flag:'wx'});validate(JSON.parse(await readFile(dest,'utf8')));console.log('Pre-delete backup:',dest);
 await call(':commit','POST',{writes:selected.map(d=>({delete:base(project).slice(4)+'/'+d.path,currentDocument:{updateTime:d.updateTime}}))});
 const after=await scan(call,project);assert.equal(digest(after),digest(protectedDocs),'Post-reset verification differs; inspect before further writes');console.log('PASS: all selected records removed; all other documents unchanged');
}
if(process.argv[2]==='self-test'){const ids=Array.from({length:12},(_,i)=>'m'+i);const docs=ids.map(id=>({path:'matches/'+id,fields:{season:{integerValue:'9'},tournamentId:{stringValue:'season9'},status:{stringValue:'scheduled'}},updateTime:'t'}));for(const path of ['auction/season9','tournaments/season9','accountSessions/a'])docs.push({path,fields:{},updateTime:'t'});const b={documents:docs};const extra={path:'scorecards/m0',fields:{},updateTime:'t'};assert.equal(plan(b,[...docs,extra]).selected.length,13);assert.throws(()=>plan(b,docs.slice(1)));assert.throws(()=>plan(b,[...docs,{...docs[0],path:'matches/unknown'}]));assert.equal(plan(b,docs).protectedDocs.length,3);console.log('PASS: scope, protected documents, missing and unexpected fixtures');}else run().catch(e=>{console.error(e.message);process.exitCode=1;});
