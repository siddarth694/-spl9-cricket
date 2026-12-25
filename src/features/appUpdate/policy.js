export const manifestUrl = 'https://siddarth694.github.io/-spl9-cricket/app-update.json';
export const releaseRoot = 'https://github.com/siddarth694/-spl9-cricket/releases/download/';
export function validateManifest(m) {
 if (!m || m.schema !== 1 || !Number.isSafeInteger(m.versionCode) || m.versionCode < 1 || !Number.isSafeInteger(m.minimumVersionCode) || m.minimumVersionCode < 1 || m.minimumVersionCode > m.versionCode || typeof m.versionName !== 'string' || !/^\d+(\.\d+){1,3}$/.test(m.versionName) || typeof m.sha256 !== 'string' || !/^[a-f0-9]{64}$/i.test(m.sha256) || !Number.isSafeInteger(m.bytes) || m.bytes < 1 || m.bytes > 150*1024*1024 || m.url !== `${releaseRoot}spl-v${m.versionName}/SPL.apk` || !Array.isArray(m.notes) || m.notes.length > 20 || m.notes.some(n=>typeof n !== 'string' || n.length > 300)) throw new Error('Invalid update manifest');
 return m;
}
export const scoringRoute = path => /(?:\/scoring(?:\/|$)|\/scoring-demo(?:\/|$)|\/setup(?:\/|$))/.test(path);
export function pendingDrafts() {
 return new Promise((resolve,reject)=>{
  let req; try { req = indexedDB.open('SPL_CRICKET_OFFLINE_DRAFTS',1); } catch(e){reject(e);return;}
  let settled=false; const finish=(error,value)=>{if(settled)return;settled=true;clearTimeout(timer);error?reject(error):resolve(value);};
  const timer=setTimeout(()=>finish(new Error('Draft check timed out')),5000);
  req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains('drafts'))req.result.createObjectStore('drafts',{keyPath:'key'});};
  req.onerror=()=>finish(req.error||new Error('Draft storage unavailable'));
  req.onblocked=()=>finish(new Error('Draft storage blocked'));
  req.onsuccess=()=>{const db=req.result;if(settled){db.close();return;}try{const tx=db.transaction('drafts','readonly');const count=tx.objectStore('drafts').count();tx.oncomplete=()=>{db.close();finish(null,count.result>0);};tx.onerror=tx.onabort=()=>{db.close();finish(new Error('Draft check failed'));};}catch(e){db.close();finish(e);}};
 });
}
