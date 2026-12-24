import stadium from '../assets/native-stadium.webp';
import crest from '../assets/native-crest-layer.webp';
import badge from '../assets/native-welcome.webp';
import '../styles/androidLaunch.css';
export const WELCOME_KEY = 'SPL_NATIVE_WELCOME_V1';
export function needsWelcome(storage) { try { return storage.getItem(WELCOME_KEY) !== '1'; } catch { return true; } }
export function startAndroidLaunch() {
 if (document.getElementById("spl-native-launch")) return;
 if (location.hash && !['#','#/'].includes(location.hash)) return;
 const old = document.getElementById('spl-launch'); if(old) old.hidden=true;
 const root = document.getElementById('root');
 const overlay=document.createElement('section'); overlay.id='spl-native-launch'; overlay.setAttribute('aria-label','SPL welcome');
 overlay.innerHTML=`<div class="native-intro"><img class="native-stadium" alt="" src="${stadium}"><div class="native-brand"><img class="native-crest" alt="Suraiahpalli Premier League" src="${crest}"><svg class="native-trail" viewBox="0 0 100 100" aria-hidden="true"><ellipse cx="50" cy="50" rx="47" ry="46" pathLength="100"/></svg></div><div class="native-tag">One Village • One Passion • One League</div></div>`;
 document.body.append(overlay); root.inert=true;
 let ready=false, animationDone=false, failed=false, timer, deadline;
 const close=()=>{clearTimeout(timer);clearTimeout(deadline);window.removeEventListener('spl:home-ready',onReady);window.removeEventListener('spl:startup-error',onError);overlay.remove();root.inert=false;};
 const onReady=()=>{ready=true;if(animationDone&&!failed)welcome();};
 const onError=()=>{failed=true;close();};
 window.addEventListener('spl:home-ready',onReady,{once:true});
 window.addEventListener('spl:startup-error',onError,{once:true});
 const welcome=()=>{
 if(!needsWelcome(localStorage)){close();return;}
 overlay.innerHTML=`<div class="native-welcome"><img src="${badge}" alt="SPL"><div class="native-kicker">ONE VILLAGE • ONE PASSION • ONE LEAGUE</div><h1>Welcome to Our Cricketing Family</h1><p class="native-gold">Dear Cricketers of Suraiahpalli,</p><p>What began as a shared love for cricket has grown into something truly special for our village.</p><p>We have come this far through our passion, dedication, commitment and unconditional love for the game.</p><p>Every boundary, every wicket, every victory and every defeat has brought us closer together.</p><p>This is more than a tournament. It is our pride, our unity and our shared identity.</p><p class="native-gold">Let us celebrate the spirit of cricket, cherish our journey and create memories for generations to come.</p><p>With warm regards,<br><strong>Management</strong><br>Suraiahpalli Premier League</p><button type="button">Let's Play Cricket!</button><small>Made for our village. Inspired by our passion.</small></div>`;
 overlay.querySelector('button').addEventListener('click',()=>{try{localStorage.setItem(WELCOME_KEY,'1');}catch{} close();},{once:true});
 };
 timer=setTimeout(()=>{animationDone=true;if(ready)welcome();}, matchMedia('(prefers-reduced-motion: reduce)').matches ? 100 : 1900);
 deadline=setTimeout(()=>{if(!ready){overlay.innerHTML='<div class="native-welcome"><p role="status">SPL is taking longer than expected. Check your connection.</p><button type="button">Retry loading</button></div>';overlay.querySelector('button').onclick=()=>location.reload();}},15000);
}
