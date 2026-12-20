export function createRelay(load,{ttl=15000,max=32,now=Date.now}={}) {
 const entries=new Map();let reads=0;
 return {async get(id){let e=entries.get(id);if(e?.pending)return e.pending;if(e&&now()<e.expires)return e.value;
 if(!e){if(entries.size>=max){const victim=[...entries].find(([,v])=>!v.pending);if(!victim)throw Error('Relay busy');entries.delete(victim[0]);}e={};entries.set(id,e);}
 e.pending=Promise.resolve().then(()=>{reads++;return load(id)}).then(value=>{e.value=value;e.expires=now()+ttl;return value;}).catch(err=>{entries.delete(id);throw err;}).finally(()=>{e.pending=null;});return e.pending;},stats:()=>({reads,entries:entries.size})};
}
export function traffic({matches=4,minutes=90,interval=15,visits=4000,updates=10,reserve=5000,detailReads=0}={}){return {direct:reserve+visits*(1+updates),relay:reserve+matches*(Math.ceil(minutes*60/interval)+1)+detailReads,requests:visits*(1+updates)};}
