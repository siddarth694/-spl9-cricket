import {leaderboardPlayers,rankPlayers} from './leaderboards.js';
import {rankMvp} from './mvpRankings.js';
export const eligibleHistory=(m,scope)=>['completed','noResult','abandoned'].includes(m.status)&&(scope==='friendly'?m.stage==='friendly':['league','semifinal','final'].includes(m.stage));
export function historicalAnalytics(matches,records,seasons){
 const unique=[...new Map(matches.map(m=>[m.id,m])).values()];
 const ids=new Set(unique.map(m=>m.id)); const scores=[...new Map(records.filter(r=>ids.has(r.match.id)).map(r=>[r.match.id,r])).values()];
 const players=leaderboardPlayers(scores), teams=new Map(), pairs=new Map();
 for(const m of unique){const a=String(m.teamAId),b=String(m.teamBId);if(!m.teamAId||!m.teamBId||a===b)continue;
 const names=[m.teamAName??a,m.teamBName??b];const winner=m.result?.type==='win'?String(m.result.winnerTeamId):null;
 const outcome=winner===a||winner===b?'win':m.result?.type==='tie'?'tie':m.result?.type==='no-result'?'noResult':'unknown';
 // Team IDs are season-scoped: never merge unrelated teams by display name.
 const keys=[a,b].map(id=>`${m.season}:${id}`);keys.forEach((key,i)=>{const t=teams.get(key)??{key,season:m.season,name:names[i],played:0,won:0,lost:0,tie:0,noResult:0,unknown:0};t.played++;t[outcome==='win'?(winner===[a,b][i]?'won':'lost'):outcome]++;teams.set(key,t)});
 const order=keys[0]<keys[1]?[0,1]:[1,0],key=JSON.stringify(order.map(i=>keys[i]));const p=pairs.get(key)??{key,season:m.season,a:names[order[0]],b:names[order[1]],played:0,aWins:0,bWins:0,tie:0,noResult:0,unknown:0};p.played++;p[outcome==='win'?(winner===[a,b][order[0]]?'aWins':'bWins'):outcome]++;pairs.set(key,p);
 }
 const summaries=seasons.map(s=>{const ms=unique.filter(m=>m.season===s),rs=scores.filter(r=>r.match.season===s),ps=leaderboardPlayers(rs);const finals=ms.filter(m=>m.stage==='final');const f=finals.length===1?finals[0]:null;const w=f?.result?.type==='win'?String(f.result.winnerTeamId):null;return {season:s,matches:ms.length,scored:rs.length,runs:rs.reduce((n,r)=>n+r.innings.reduce((v,i)=>v+(i.runs??0),0),0),champion:w&&w===String(f.teamAId)?f.teamAName??w:w&&w===String(f.teamBId)?f.teamBName??w:null,bat:rankPlayers(ps,'runs').filter(p=>p.rank===1),bowl:rankPlayers(ps,'wickets').filter(p=>p.rank===1),mvp:rankMvp(ps).filter(p=>p.rank===1)}});
 return {matches:unique,players,teams:[...teams.values()],pairs:[...pairs.values()],summaries};
}
