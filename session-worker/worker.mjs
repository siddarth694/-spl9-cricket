const roles = {'6h5ZiMue4zdydzkH9QBCBsBOqN53':'admin','ohDLxJazCadlJSXXhP4Pf8NRX5d2':'manager'};
const enc = new TextEncoder();
const b64 = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/=/g,'').replace(/\+/g,'-').replace(/\//g,'_');
const part = value => b64(enc.encode(JSON.stringify(value)));
const decode = value => JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(value.replace(/-/g,'+').replace(/_/g,'/')), c=>c.charCodeAt(0))));
const cors = {'Access-Control-Allow-Origin':'*','Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'Authorization, Content-Type','Cache-Control':'no-store'};
const reply = (data,status=200) => Response.json(data,{status,headers:cors});
async function jwt(key,email,claims){
  const input = `${part({alg:'RS256',typ:'JWT'})}.${part(claims)}`;
  const sig = await crypto.subtle.sign('RSASSA-PKCS1-v1_5',key,enc.encode(input));
  return `${input}.${b64(sig)}`;
}
async function json(url, options){
  const r=await fetch(url,options); if(!r.ok) throw new Error('upstream'); return r.json();
}
export function validateClaims(c,uid,role,project,now){
  return roles[uid]===role && c.sub===uid && c.aud===project && c.iss===`https://securetoken.google.com/${project}` && c.firebase?.sign_in_provider==='password' && Number.isSafeInteger(c.auth_time) && c.auth_time<=now+5 && now-c.auth_time<=120 && c.exp>now;
}
export default {async fetch(request,env){
  if(request.method==='OPTIONS') return new Response(null,{status:204,headers:cors});
  if(request.method!=='POST'||new URL(request.url).pathname!=='/session') return reply({error:'Not found'},404);
  try {
    const idToken=request.headers.get('Authorization')?.match(/^Bearer ([\w.\-]+)$/)?.[1];
    if(!idToken||idToken.length>10000) return reply({error:'Sign in again'},401);
    const {role}=await request.json();
    const project=env.FIREBASE_PROJECT;
    // Identity Toolkit validates the supplied Firebase ID token before claims are used.
    const account=await json(`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(env.FIREBASE_WEB_API_KEY)}`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({idToken})});
    const uid=account.users?.[0]?.localId;
    const claims=decode(idToken.split('.')[1]);
    const now=Math.floor(Date.now()/1000);
    if(!uid||account.users[0].disabled||!validateClaims(claims,uid,role,project,now)) return reply({error:'Access denied'},403);
    const sa=JSON.parse(env.FIREBASE_SERVICE_ACCOUNT);
    if(sa.project_id!==project) throw new Error('project mismatch');
    const key=await crypto.subtle.importKey('pkcs8',Uint8Array.from(atob(sa.private_key.replace(/-----[^-]+-----|\s/g,'')),c=>c.charCodeAt(0)),{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['sign']);
    const assertion=await jwt(key,sa.client_email,{iss:sa.client_email,scope:'https://www.googleapis.com/auth/datastore',aud:'https://oauth2.googleapis.com/token',iat:now,exp:now+3600});
    const oauth=await json('https://oauth2.googleapis.com/token',{method:'POST',body:new URLSearchParams({grant_type:'urn:ietf:params:oauth:grant-type:jwt-bearer',assertion})});
    const headers={Authorization:`Bearer ${oauth.access_token}`,'Content-Type':'application/json'};
    const base=`https://firestore.googleapis.com/v1/projects/${project}/databases/(default)/documents`;
    const path=`accountSessions/${uid}`;
    const old=await fetch(`${base}/${path}`,{headers});
    if(!old.ok&&old.status!==404) throw new Error('read failed');
    const previous=old.ok?await old.json():null;
    if(previous&&Number(previous.fields?.authTime?.integerValue)>=claims.auth_time) return reply({error:'Wait one second and sign in again'},409);
    const sessionId=crypto.randomUUID();
    const customToken=await jwt(key,sa.client_email,{iss:sa.client_email,sub:sa.client_email,aud:'https://identitytoolkit.googleapis.com/google.identity.identitytoolkit.v1.IdentityToolkit',iat:now,exp:now+3600,uid,claims:{splSessionId:sessionId}});
    // Compare-and-set: concurrent exchanges cannot both replace the same record.
    const pre=previous?`currentDocument.updateTime=${encodeURIComponent(previous.updateTime)}`:'currentDocument.exists=false';
    const result=await fetch(`${base}/${path}?${pre}`,{method:'PATCH',headers,body:JSON.stringify({fields:{sessionId:{stringValue:sessionId},authTime:{integerValue:String(claims.auth_time)},active:{booleanValue:true},updatedAt:{timestampValue:new Date().toISOString()}}})});
    if(!result.ok) return reply({error:'Session changed or unavailable. Sign in again.'},409);
    return reply({customToken});
  } catch {return reply({error:'Session verification unavailable. Sign in again.'},503);}
}};
