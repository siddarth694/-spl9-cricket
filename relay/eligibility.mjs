// One bounded season query, shared by a dedicated Durable Object across Worker isolates.
export function createEligibility(load,{now=Date.now,ttl=60000}={}) {
 let ids=null,expires=0,flight=null,retryAt=0;
 return async id=>{
  if(now()>=expires){
   if(!flight&&now()>=retryAt){
    flight=Promise.resolve().then(load).then(next=>{ids=new Set(next);expires=now()+ttl;}).catch(()=>{ids=null;retryAt=now()+15000;}).finally(()=>{flight=null;});
   }
   if(flight)await flight;
  }
  if(!ids||now()>=expires)throw Error('Eligibility unavailable');
  return ids.has(id);
 };
}
