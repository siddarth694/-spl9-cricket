import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {startupPreloadPaths} from '../src/utils/startupPreload.js';
const chunk=(fileName,facadeModuleId,imports=[])=>({type:'chunk',fileName,facadeModuleId,imports});
const bundle={main:chunk('main','/src/main.jsx',['shared']),shared:chunk('shared',null),shell:chunk('shell','/src/ApplicationShell.jsx',['shared']),dash:chunk('dash','/src/pages/Dashboard.jsx'),live:chunk('live','/src/pages/IsolatedSpectator.jsx')};
const paths=startupPreloadPaths(bundle,'/base/');
assert.deepEqual(paths.live,['/base/main','/base/shared','/base/live']);assert.deepEqual(paths.home,['/base/main','/base/shared','/base/shell','/base/dash']);
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const script=html.match(/<script>\s*\(\(\) => \{\s*const splash[\s\S]*?<\/script>/)[0].replace(/^<script>|<\/script>$/g,'');
for(const event of ['spl:home-ready','spl:startup-error','timeout','hashchange']){
 const splash={hidden:true},root={inert:false},listeners=new Map();let timer,cleared=false;
 const location={pathname:'/',hash:''};
 vm.runInNewContext(script.replace('%BASE_URL%','/'),{document:{getElementById:id=>id==='root'?root:splash},location,window:{addEventListener:(k,v)=>listeners.set(k,v),removeEventListener:k=>listeners.delete(k)},setTimeout:(fn,ms)=>{assert.equal(ms,10000);timer=fn;return 1;},clearTimeout:()=>{cleared=true;}});
 assert.equal(root.inert,true);if(event==='timeout')timer();else{if(event==='hashchange')location.hash='#/matches';listeners.get(event)();}assert.equal(root.inert,false);assert.equal(splash.hidden,true);assert.equal(cleared,true);assert.equal(listeners.size,0);
}
console.log('PASS: route preload isolation, dependency deduplication, readiness, startup error, timeout, navigation cleanup');
