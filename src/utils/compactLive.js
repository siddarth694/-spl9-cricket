import {spectatorSessions} from './spectatorView.js';
const pick=(obj,keys)=>Object.fromEntries(keys.filter(k=>obj?.[k]!==undefined).map(k=>[k,obj[k]]));
const playerKeys=['playerId','name','runs','balls','fours','sixes','wickets','maidens','legalBalls','wides','noBalls'];
function compactInnings(i){
 const batting=Object.fromEntries([i.strikerId,i.nonStrikerId].filter(id=>id!=null&&i.batting?.[id]).map(id=>[id,pick(i.batting[id],playerKeys)]));
 const bowling=i.bowlerId!=null&&i.bowling?.[i.bowlerId]?{[i.bowlerId]:pick(i.bowling[i.bowlerId],playerKeys)}:{};
 return {...pick(i,['number','battingTeamId','battingTeamName','runs','wickets','maxBalls','dlsMinimumOvers','dls','legalBalls','ballsPerOver','target','extras','freeHit','status','strikerId','nonStrikerId','bowlerId']),batting,bowling,deliveryCount:(i.deliveries??[]).length,deliveries:(i.deliveries??[]).slice(-6).map(d=>({...pick(d,['id','type','totalRuns','overs','bowlerName','strikerName','boundary','isFour','isSix']),wicket:!!d.wicket}))};
}
export function makeCompactLive(payload,version){
 try {
 const sessions=spectatorSessions(payload).map(s=>({round:s.round??null,events:[],state:{matchId:s.state.matchId,currentInnings:s.state.currentInnings,result:s.state.result??null,innings:s.state.innings.map(compactInnings)}}));
 const regularSession=sessions.shift();
 const superOverSession=payload.superOverSession?sessions.pop():null;
 const json=JSON.stringify({regularSession,superOverRounds:sessions,superOverSession});
 // A pathological projection must not prevent official scoring. Legacy fallback remains available.
 return new TextEncoder().encode(json).length<=24000?{version,json}:null;
 } catch {return null;}
}
export function readCompactLive(match){
 const p=match?.compactLive;
 if(!p||p.version!==match.scoringVersion||typeof p.json!=='string')return null;
 try{const data=JSON.parse(p.json);if(data.regularSession?.state?.matchId!==match.id||!Array.isArray(data.regularSession.state.innings))return null;
 const sessions=spectatorSessions(data);if(!sessions.length||sessions.some(s=>s.state.innings.some(i=>!i.extras||!Array.isArray(i.deliveries)||!i.batting||!i.bowling)))return null;return data;}catch{return null;}
}
