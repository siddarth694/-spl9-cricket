import {buildPlayerAnalytics} from './playerAnalytics.js';
const sum=(rows,k)=>rows.reduce((s,r)=>s+(Number.isFinite(r[k])?r[k]:0),0);
export const categories=[
 ['runs','Most runs','Batting'],['highest','Highest score','Batting'],['batAvg','Batting average','Batting'],['batSR','Batting strike rate','Batting'],['fours','Most fours','Batting'],['sixes','Most sixes','Batting'],['fifties','Most fifties','Batting'],['hundreds','Most hundreds','Batting'],['wickets','Most wickets','Bowling'],['best','Best bowling figures','Bowling'],['bowlAvg','Bowling average','Bowling'],['economy','Economy rate','Bowling'],['bowlSR','Bowling strike rate','Bowling'],['dots','Most dot balls','Bowling'],['maidens','Most maidens','Bowling'],['three','Three-wicket hauls','Bowling'],['catches','Most catches','Fielding'],['stumpings','Most stumpings','Fielding'],['runOuts','Run-out involvements','Fielding'],['allround','All-rounder points','All-rounder']];
export function leaderboardPlayers(records){
 const unique=[...new Map(records.map(r=>[r.match.id,r])).values()];const meta=new Map();
 const get=(p,id,name)=>{const key=String(p.playerId);if(!meta.has(key))meta.set(key,{id:key,name:p.name,teams:new Map(),catches:0,stumpings:0,runOuts:0});const x=meta.get(key);if(id!=null)x.teams.set(String(id),name??String(id));return x};
 for(const {innings} of unique)for(const i of innings){for(const p of Object.values(i.batting??{}))if(p.playerId!=null)get(p,i.battingTeamId,i.battingTeamName);for(const p of Object.values(i.bowling??{}))if(p.playerId!=null)get(p,i.bowlingTeamId,i.bowlingTeamName);for(const p of Object.values(i.fielding??{}))if(p.playerId!=null){const x=get(p,i.bowlingTeamId,i.bowlingTeamName);for(const k of ['catches','stumpings','runOuts'])x[k]+=Number.isFinite(p[k])?p[k]:0;}}
 const players=new Map(buildPlayerAnalytics(unique).map(p=>[p.id,p]));
 return [...new Set([...players.keys(),...meta.keys()])].map(id=>{const p=players.get(id),m=meta.get(id),a=p?.bat??{},b=p?.bowl??{},bowling=p?.bowling??[];const best=[...bowling].sort((x,y)=>y.wickets-x.wickets||x.runs-y.runs)[0];return {id,name:p?.name??m?.name??id,teams:[...(m?.teams??[])],batBalls:a.balls??0,outs:a.outs??0,bowlBalls:b.balls??0,runs:a.runs??0,highest:a.highest??null,batAvg:a.average??null,batSR:a.strikeRate??null,fours:a.fours??0,sixes:a.sixes??0,fifties:a.fifties??0,hundreds:a.hundreds??0,wickets:b.wickets??0,best:best?{wickets:best.wickets,runs:best.runs}:null,bowlAvg:b.average??null,economy:b.economy??null,bowlSR:b.strikeRate??null,dots:sum(bowling,'dots'),maidens:b.maidens??0,three:bowling.filter(r=>r.wickets>=3).length,catches:m?.catches??0,stumpings:m?.stumpings??0,runOuts:m?.runOuts??0,allround:(a.runs??0)+20*(b.wickets??0)};});
}
export function rankPlayers(players,key,{team='',minBat=12,minBowl=12}={}){
 if(!categories.some(c=>c[0]===key))return [];
 const lower=['bowlAvg','economy','bowlSR'].includes(key);
 const primary=(a,b)=>key==='best'?b.best.wickets-a.best.wickets||a.best.runs-b.best.runs:lower?a[key]-b[key]:b[key]-a[key];
 const award=key==='runs'||key==='wickets';
 const compare=(a,b)=>primary(a,b)||(key==='runs'?compareBat(a,b):key==='wickets'?compareBowl(a,b):0);
 const eligible=players.filter(p=>(!team||p.teams.some(([id])=>id===team))&&p[key]!=null&&(key==='best'?p.best.wickets>0:lower?p[key]>=0:p[key]>0)&&(!['batAvg','batSR'].includes(key)||p.batBalls>=minBat)&&(!lower||p.bowlBalls>=minBowl)&&(key!=='allround'||p.runs>0&&p.wickets>0));
 return eligible.sort((a,b)=>compare(a,b)||a.name.localeCompare(b.name)||a.id.localeCompare(b.id)).map((p,i,arr)=>({...p,rank:award?i+1:i===0?1:compare(arr[i-1],p)===0?arr.findIndex(x=>compare(x,p)===0)+1:i+1}));
}

const higher=(a,b)=>a===b?0:a==null?1:b==null?-1:a>b?-1:1;
const lower=(a,b)=>higher(b,a)*(a==null||b==null?-1:1);
const battingAverage=p=>p.outs===0&&p.runs>0?Infinity:p.batAvg;
export const compareBat=(a,b)=>higher(battingAverage(a),battingAverage(b))||higher(a.batSR,b.batSR);
export const compareBowl=(a,b)=>lower(a.economy,b.economy)||lower(a.bowlAvg,b.bowlAvg);
