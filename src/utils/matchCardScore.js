import {readCompactLive} from './compactLive.js';
import {getInningsSummary} from './inningsEngine.js';
import {coherentScore} from './spectatorMetrics.js';
export function cardPayload(match,score){
 const compact=readCompactLive(match);if(compact)return compact;
 if(!score||!coherentScore(match,score))return null;
 try{const p=JSON.parse(score.sessionJson);return p.regularSession?.state?.matchId===match.id&&Array.isArray(p.regularSession.state.innings)?p:null;}catch{return null;}
}
export function matchCardScore(match,payload){
 if(match.archiveScores)return {scoreFor:id=>match.archiveScores[id],summary:null,situation:match.archiveNote};
 const innings=payload?.regularSession?.state?.innings??[];
 const same=(a,b)=>a!=null&&b!=null&&String(a)===String(b);
 const other=id=>same(id,match.teamAId)?match.teamBId:same(id,match.teamBId)?match.teamAId:null;
 const winner=match.toss?.winnerTeamId;
 const first=match.toss?.battingFirstTeamId??(match.toss?.decision==='bat'?winner:match.toss?.decision==='bowl'?other(winner):null),second=match.toss?.bowlingFirstTeamId??other(first);
 const idFor=i=>i.battingTeamId??(Number(i.number)===1?first:Number(i.number)===2?second:null)??[match.teamAId,match.teamBId].find(id=>{const side=String(id)===String(match.teamAId)?'teamA':'teamB';return match.playingXI?.[side]?.teamName===i.battingTeamName;});
 const scoreFor=id=>{const i=innings.find(i=>idFor(i)!=null&&String(idFor(i))===String(id));return i?getInningsSummary(i):null;};
 const current=innings[payload?.regularSession?.state?.currentInnings]??innings.at(-1);
 const summary=current?getInningsSummary(current):null;
 const active=['live','interrupted'].includes(match.status);
 let situation=null;
 if(active&&payload?.superOverSession)situation='Super Over in progress';
 else if(active&&summary?.target!=null&&summary.runsRequired>0&&summary.ballsRemaining>0&&current.status!=='completed')situation=`${current.dls?.kind === "revised" ? `DLS revised target ${summary.target} · ` : ""}${current.battingTeamName} need ${summary.runsRequired} runs in ${summary.ballsRemaining} balls`;
 else if(active&&current?.status==='completed'&&innings.length===1)situation=`Target ${current.runs+1}`;
 return {scoreFor,summary,situation};
}
