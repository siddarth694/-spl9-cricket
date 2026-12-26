// Keep one visual surface across bootstrap and React's initial route loading.
export function installStartupOverlay(){
 const root=document.getElementById('root');
 if(!root)return;
 const old=document.getElementById('spl-launch'); if(old)old.hidden=true;
 const panel=document.createElement('div'); panel.id='spl-unified-startup'; panel.setAttribute('role','status');
 panel.style.cssText='position:fixed;inset:0;z-index:9999;background:#084c36;color:white;display:grid;place-content:center;justify-items:center;gap:16px;text-align:center;padding:24px;font:16px system-ui';
 const img=document.createElement('img');img.src=import.meta.env.BASE_URL+'spl-icon-192.png';img.alt='SPL';img.width=96;img.height=96;
 const title=document.createElement('strong');title.textContent='Suraiahpalli Premier League';
 const status=document.createElement('span');status.textContent='Getting the game ready…';panel.append(img,title,status);document.body.append(panel);
 let frame=0;let finished=false;
 const close=()=>{if(finished)return;finished=true;cancelAnimationFrame(frame);clearTimeout(slow);observer.disconnect();window.removeEventListener('spl:startup-error',close);window.removeEventListener('spl:home-ready',close);panel.remove();};
 const check=()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>{if(root.childElementCount&&!root.querySelector('.spl-loading-screen')&&!root.textContent.trim().startsWith('Loading'))close();});};
 const observer=new MutationObserver(check);observer.observe(root,{childList:true,subtree:true,characterData:true});
 const slow=setTimeout(()=>{status.textContent='Still connecting…';},8000);
 window.addEventListener('spl:startup-error',close);window.addEventListener('spl:home-ready',close);
}
