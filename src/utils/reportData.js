import {careerAwardCount} from './matchAward.js';
import {historicalAnalytics,eligibleHistory} from './historicalAnalytics.js';
import {rankPlayers} from './leaderboards.js';
import {rankMvp} from './mvpRankings.js';
import {buildStandings} from './standings.js';
import {buildProfessionalScorecard} from './professionalScorecard.js';
import {spectatorInnings} from './spectatorView.js';
export const section=(title,headers,rows)=>({title,headers,rows});
export function csvCell(v){let s=String(v??'');if(typeof v==='string'&&/^[\s\uFEFF]*[=+@-]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"';}
export const toCSV=s=>[s.headers,...s.rows].map(r=>r.map(csvCell).join(',')).join('\r\n');
// Resolve legacy ID-only fixtures against the selected season's team registry.
export function reportTeamName(teams,id,snapshot) {
 const saved=typeof snapshot==='string'?snapshot.trim():'';
 if(saved && saved!==String(id) && !/^\d+$/.test(saved)) return saved;
 const name=teams.find(t=>String(t.id)===String(id))?.name;
 return name && !/^\d+$/.test(String(name).trim()) ? name : 'Unknown team';
}
export function makeReports({season,scope,auction,matches,records,payloads={},rules}){
 const ms=matches.filter(m=>eligibleHistory(m,scope)).map(m=>({...m,teamAName:reportTeamName(auction.teams,m.teamAId,[m.playingXI?.teamA?.teamName,m.teamAName].find(n=>typeof n==='string'&&n.trim()&&!/^\d+$/.test(n.trim()))),teamBName:reportTeamName(auction.teams,m.teamBId,[m.playingXI?.teamB?.teamName,m.teamBName].find(n=>typeof n==='string'&&n.trim()&&!/^\d+$/.test(n.trim())))}));const ids=new Set(ms.map(m=>m.id));const rs=records.filter(r=>ids.has(r.match.id));
 const h=historicalAnalytics(ms,rs,[season]);const teams=auction.teams,players=auction.players,tx=auction.transactions;
 const name=(list,id)=>list.find(p=>String(p.id)===String(id))?.name??String(id??'');
 const result=m=>m.result?.type==='win'?`${String(m.result.winnerTeamId)===String(m.teamAId)?m.teamAName??m.teamAId:m.teamBName??m.teamBId} won`:m.result?.type??m.status;
 const overview=section('Tournament summary',['Season','Results','Scorecards','Regular runs','Champion'],h.summaries.map(s=>[s.season,s.matches,s.scored,s.runs,s.champion]));
 const fixtures=section('Match results',['Match ID','Team A','Team B','Stage','Date','Result'],ms.map(m=>[m.id,m.teamAName??m.teamAId,m.teamBName??m.teamBId,m.stage,String(m.scheduledAt??''),result(m)]));
 const standings=buildStandings(teams,ms,rs,rules,{stage:scope==='friendly'?'friendly':'league'});
 if(!standings.complete)throw Error('Standings incomplete; export withheld.');
 const points=section('Points table',['Rank','Team','P','W','L','T','NR','NRR','Points'],standings.rows.map(t=>[t.rank,t.name,t.played,t.won,t.lost,t.tied,t.noResult,t.nrr?.toFixed(3),t.points]));
 const squad=section('Squads and registrations',['Player','Role','Status','Team'],players.map(p=>[p.name,p.role,p.status,name(teams,tx.find(t=>String(t.playerId)===String(p.id))?.teamId)]));
 const budgets=section('Auction budgets (points)',['Team','Budget','Spent','Remaining'],teams.map(t=>{const spent=tx.filter(x=>String(x.teamId)===String(t.id)).reduce((n,x)=>n+Number(x.points??0),0);return [t.name,t.budget,spent,t.budget-spent]}));
 const transactions=section('Auction transactions',['Player','Team','Type','Points'],tx.map(t=>[name(players,t.playerId),name(teams,t.teamId),t.type??'Sold',t.points]));
 const stats=section('Season player statistics',['Player ID','Player','Runs','Wickets','Bat avg','Bat SR','Economy','Catches','Stumpings','Run outs','MVP','MOTM'],h.players.map(p=>[p.id,p.name,p.runs,p.wickets,p.batAvg,p.batSR,p.economy,p.catches,p.stumpings,p.runOuts,p.runs+20*p.wickets+10*(p.catches+p.stumpings+p.runOuts),careerAwardCount(ms,p.id)]));
 const ranks=[['Runs',rankPlayers(h.players,'runs'),'runs'],['Wickets',rankPlayers(h.players,'wickets'),'wickets'],['MVP',rankMvp(h.players),'mvp']].map(([title,rows,key])=>section(title+' leaderboard',['Rank','Player','Value'],rows.map(p=>[p.rank,p.name,p[key]])));
 const awards=section('Man of the Match awards',['Match ID','Player','Team','Impact'],ms.filter(m=>m.status==='completed'&&m.result?.manOfTheMatch?.playerId!=null).map(m=>[m.id,m.result.manOfTheMatch.name,m.result.manOfTheMatch.team,m.result.manOfTheMatch.impact]));
 const scorecards=ms.map(m=>{const sections=[section('Match result',['Match','Result'],[[`${m.teamAName??m.teamAId} vs ${m.teamBName??m.teamBId}`,result(m)]])];if(m.status==='completed'&&m.result?.manOfTheMatch)sections.push(section('Man of the Match',['Player','Team','Impact'],[[m.result.manOfTheMatch.name,m.result.manOfTheMatch.team,m.result.manOfTheMatch.impact]]));for(const {label,innings} of spectatorInnings(payloads[m.id])){const c=buildProfessionalScorecard(innings);sections.push(section(label+' batting',['Player','Dismissal','R','B','4s','6s','SR'],c.batting.map(p=>[p.name,p.dismissalDescription,p.runs,p.balls,p.fours,p.sixes,p.strikeRate])),section(label+' bowling',['Player','O','M','R','W','Economy'],c.bowling.map(p=>[p.name,p.overs,p.maidens,p.runs,p.wickets,p.economy])),section(label+' totals',['Runs','Wickets','Overs','Extras'],[[c.summary.runs,c.summary.wickets,c.summary.overs,c.extras.map(e=>`${e.key}: ${e.runs}`).join(', ')]]));}if(sections.length===1)sections.push(section('Scorecard availability',['Note'],[['No recorded scorecard']]));return {id:m.id,title:`${m.teamAName??m.teamAId} vs ${m.teamBName??m.teamBId}`,sections};});
 return {season,scope,generatedAt:new Date().toISOString(),reports:[{id:'council',title:'Council submission - tournament report',sections:[overview,fixtures,points,squad,stats,awards,...ranks]},{id:'squads',title:'Team squads',sections:[squad]},{id:'auction',title:'Auction and budgets',sections:[budgets,transactions]},{id:'players',title:'Season player statistics',sections:[stats,awards]},{id:'points',title:'Points table',sections:[points]},{id:'leaders',title:'Leaderboards',sections:ranks},...scorecards.map(s=>({...s,id:'match-'+s.id}))]};
}
