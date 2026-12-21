import {leaderboardPlayers} from './leaderboards.js';
// SPL v1, not the proprietary CricHeroes formula. Match-only regular innings.
export function matchAwardRanking(session,result){
 const state=session?.state; if(!state?.innings?.length||!['win','tie'].includes(result?.type)||result.administrativeOutcome)return [];
 const innings=state.innings; if(!innings.some(i=>i.deliveries?.some(d=>d.type!=='dead-ball')))return [];
 const rows=leaderboardPlayers([{match:{id:state.matchId},innings}]);
 const rate=innings.reduce((s,i)=>s+i.runs,0)/Math.max(1,innings.reduce((s,i)=>s+i.legalBalls,0));
 return rows.filter(p=>p.batBalls||p.bowlBalls||p.best?.runs||p.runs||p.wickets||p.catches||p.stumpings||p.runOuts).map(p=>({...p,impact:p.runs+0.35*(p.runs-rate*p.batBalls)+20*p.wickets+0.5*(rate*p.bowlBalls-(p.best?.runs??0))+10*(p.catches+p.stumpings+p.runOuts)})).sort((a,b)=>b.impact-a.impact||b.wickets-a.wickets||b.runs-a.runs||(b.catches+b.stumpings+b.runOuts)-(a.catches+a.stumpings+a.runOuts)||(a.id<b.id?-1:a.id>b.id?1:0));
}
export function recommendedAward(rows){return rows[0];}
export function awardRecord(p,reason=''){return {playerId:p.id,name:p.name,team:p.teams[0]?.[1]??'',runs:p.runs,balls:p.batBalls,wickets:p.wickets,bowlingRuns:p.best?.runs??0,bowlingBalls:p.bowlBalls,catches:p.catches,stumpings:p.stumpings,runOuts:p.runOuts,impact:Math.round(p.impact*100)/100,method:'SPL-impact-auto-v2',reason};}

export function automaticAwardResult(session,result){
 if(!result)return result;
 const {manOfTheMatch:ignored,...official}=result;
 const winner=recommendedAward(matchAwardRanking(session,official));
 return winner?{...official,manOfTheMatch:awardRecord(winner)}:official;
}

// Count only persisted official awards, once per season and match.
export function careerAwardCount(matches,playerId){
 const ids=new Set();
 for(const m of matches) if(m.status==='completed' && m.id!=null && m.result?.manOfTheMatch?.playerId!=null && String(m.result.manOfTheMatch.playerId)===String(playerId)) ids.add(JSON.stringify([m.tournamentId??m.season??'',m.id]));
 return ids.size;
}
