import {useEffect,useRef,useState} from 'react';
import {useLocation} from 'react-router-dom';
import {Capacitor,registerPlugin} from '@capacitor/core';
import {App as NativeApp} from '@capacitor/app';
import {manifestUrl,validateManifest,scoringRoute,pendingDrafts} from './policy.js';
import './update.css';
const updater=registerPlugin('SplUpdater');
export const nativeUpdates=()=>Capacitor.getPlatform()==='android';
export function UpdateCenter(){
 const location=useLocation(); const path=useRef(location.pathname);path.current=location.pathname;
 const [open,setOpen]=useState(false),[busy,setBusy]=useState(false),[info,setInfo]=useState(null),[manifest,setManifest]=useState(null),[message,setMessage]=useState('');
 const running=useRef(false),lastCheck=useRef(0),dismissed=useRef(0);
 const required=manifest&&info&&Number(info.build)<manifest.minimumVersionCode;
 async function check(manual=false){
  if(!nativeUpdates()||running.current)return;
  if(scoringRoute(path.current)){if(manual)alert('Finish scoring before checking for updates.');return;}
  running.current=true;lastCheck.current=Date.now();if(manual){setOpen(true);setBusy(true);setMessage('Checking for updates…');}
  try{const installed=await NativeApp.getInfo();setInfo(installed);const response=await fetch(manifestUrl,{cache:'no-store',signal:AbortSignal.timeout(12000)});if(!response.ok)throw new Error('Update service unavailable');const m=validateManifest(await response.json());if(m.versionCode>Number(installed.build)){setManifest(m);setMessage('');if(!scoringRoute(path.current)&&(manual||dismissed.current!==m.versionCode))setOpen(true);}else{setManifest(null);setMessage('You are using the latest version.');}}catch(e){if(manual)setMessage('Unable to check for updates. Check your connection and retry.');}finally{running.current=false;setBusy(false);}
 }
 useEffect(()=>{if(!nativeUpdates())return;let disposed=false,handle;const timer=setTimeout(()=>check(),3500);NativeApp.addListener('appStateChange',({isActive})=>{if(isActive&&Date.now()-lastCheck.current>300000)check();}).then(h=>{if(disposed)h.remove();else handle=h;});const manual=()=>check(true);window.addEventListener('spl-check-update',manual);return()=>{disposed=true;clearTimeout(timer);handle?.remove();window.removeEventListener('spl-check-update',manual);};},[]);
 useEffect(()=>{if(scoringRoute(location.pathname)&&!busy)setOpen(false);},[location.pathname,busy]);
 async function safe(){if(scoringRoute(path.current))throw new Error('Finish scoring before updating.');if(await pendingDrafts())throw new Error('Unresolved offline scoring drafts exist. Synchronize or resolve them before updating.');if(scoringRoute(path.current)||!window.dispatchEvent(new Event('beforeunload',{cancelable:true})))throw new Error('Scoring changes are pending.');}
 async function install(){if(running.current||!manifest)return;running.current=true;setBusy(true);try{await safe();const m=validateManifest(manifest);await NativeApp.getInfo().then(installed=>{if(m.versionCode<=Number(installed.build))throw new Error('You are using the latest version.');});await safe();await updater.openRelease({url:m.url});setMessage('Download the APK from GitHub and open it in your browser or file manager. Android will verify the signing identity.');}catch(e){setMessage(e.message||'Update failed. Please retry.');}finally{running.current=false;setBusy(false);}}

 if(!nativeUpdates()||!open||scoringRoute(location.pathname))return null;
 return <div className="spl-update-overlay"><section className="spl-update-card" role="dialog" aria-modal="true" aria-label="SPL application update"><h2>SPL application update</h2>{info&&<p>Installed version: {info.version} ({info.build})</p>}{manifest&&<><h3>Version {manifest.versionName} available</h3>{required&&<strong>Important update — install before your next match.</strong>}<p>{(manifest.bytes/1048576).toFixed(1)} MB</p><ul>{manifest.notes.map((n,i)=><li key={i}>{n}</li>)}</ul></>}{message&&<p role="status">{message}</p>}<div className="spl-update-actions">{manifest&&<button disabled={busy} onClick={install}>Download from GitHub</button>}{!manifest&&<button disabled={busy} onClick={()=>check(true)}>Check again</button>}<button disabled={busy} onClick={()=>{dismissed.current=manifest?.versionCode||0;setOpen(false);}}>{manifest?'Later':'Close'}</button></div></section></div>;
}
