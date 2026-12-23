import {readCompactLive} from './compactLive.js';
const KEY='SPL_PUBLIC_OFFLINE_V1';
export function publicLiveEntry(loc){return /^\/matches\/[^/]+\/live\/?$/.test(loc.hash?.slice(1).split('?')[0]||'');}
function entries(storage){try{const v=JSON.parse(storage.getItem(KEY)||'[]');return Array.isArray(v)?v:[];}catch{return [];}}
export function savePublicMatch(match,storage=globalThis.localStorage,now=Date.now()){
 if(!match?.id||!/^season\d+$/.test(match.tournamentId)||!readCompactLive(match))return;
 const keys=['id','tournamentId','version','scoringVersion','compactLive','status','teamAId','teamBId','teamAName','teamBName','playingXI','result','venue','matchNumber'];
 const safe=Object.fromEntries(keys.filter(k=>match[k]!==undefined).map(k=>[k,match[k]]));
 try{const list=entries(storage).filter(x=>x?.match?.id!==safe.id||x.match.tournamentId!==safe.tournamentId);list.unshift({match:safe,savedAt:now});storage.setItem(KEY,JSON.stringify(list.slice(0,8)));}catch{}
}
export function readSavedMatch(season,id,storage=globalThis.localStorage){const e=entries(storage).find(x=>x?.match?.id===id&&x.match.tournamentId===season&&Number.isFinite(x.savedAt)&&readCompactLive(x.match));return e?{...e,score:null,live:false}:null;}
export function offlineLanding(){
 window.dispatchEvent(new Event('spl:startup-error'));
 const root=document.getElementById('root');root.replaceChildren();
 const main=document.createElement('main');main.style.cssText='padding:24px;font:16px system-ui;background:#084c36;color:white;min-height:100vh';
 const h=document.createElement('h1');h.textContent='SPL Cricket · Offline';main.append(h);
 const p=document.createElement('p');p.textContent='Saved scores are not live. Reconnect for all other features.';main.append(p);
 for(const e of entries(localStorage)){if(!e?.match?.id||!/^season\d+$/.test(e.match.tournamentId)||!readCompactLive(e.match))continue;const a=document.createElement('a');a.style.cssText='display:block;color:white;padding:12px 0';a.textContent=`${e.match.teamAName||'Match'} ${e.match.teamBName?'vs '+e.match.teamBName:''} · ${new Date(e.savedAt).toLocaleString()}`;a.href=`?season=${Number(e.match.tournamentId.slice(6))}#/matches/${encodeURIComponent(e.match.id)}/live`;a.onclick=event=>{event.preventDefault();location.href=a.href;location.reload();};main.append(a);}
 const b=document.createElement('button');b.textContent='Retry connection';b.onclick=()=>location.reload();main.append(b);root.append(main);
}
export function startPwa(){
 if(!('serviceWorker' in navigator))return;
 let prompt=null,waiting=false;
 const standalone=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
 const panel=document.createElement('aside');panel.style.cssText='position:fixed;right:12px;bottom:max(16px,env(safe-area-inset-bottom));z-index:1000;background:#084c36;color:white;padding:10px;border-radius:8px;max-width:240px;font:13px system-ui;box-shadow:0 2px 10px #0004';panel.hidden=true;
 const render=()=>{const home=!location.hash||location.hash==='#/'||location.hash==='#';panel.replaceChildren();panel.hidden=!home||(!waiting&&standalone());if(panel.hidden)return;
 if(waiting){const p=document.createElement('p');p.textContent='Update ready. After scoring is finished, close all SPL tabs and app windows, then reopen.';panel.append(p);}
 if(!standalone()){const b=document.createElement('button');b.textContent='Install SPL';b.onclick=async()=>{if(prompt){const current=prompt;prompt=null;try{await current.prompt();await current.userChoice;}catch{}render();}else{alert('Android: Chrome menu → Install app or Add to Home screen. iPhone: Safari Share → Add to Home Screen.');}};panel.append(b);}
 const close=document.createElement('button');close.textContent='Dismiss';close.style.marginLeft='8px';close.onclick=()=>panel.hidden=true;panel.append(close);};
 window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();prompt=e;render();});window.addEventListener('appinstalled',()=>{prompt=null;render();});window.addEventListener('hashchange',render);
 window.addEventListener('load',()=>{document.body.append(panel);render();navigator.serviceWorker.register(new URL('spl-scoring-sw.js',location.origin+import.meta.env.BASE_URL)).then(reg=>{const check=()=>{waiting=!!reg.waiting;render();};check();reg.addEventListener('updatefound',()=>{reg.installing?.addEventListener('statechange',check);});document.addEventListener('visibilitychange',()=>{if(!document.hidden&&navigator.onLine)reg.update().catch(()=>{});});}).catch(e=>console.warn('SPL offline cache unavailable',e));},{once:true});
}
