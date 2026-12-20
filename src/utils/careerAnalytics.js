import {buildPlayerAnalytics} from './playerAnalytics.js';
import {leaderboardPlayers} from './leaderboards.js';
export function careerProfile(records,id){
 id=String(id); const unique=[...new Map(records.map(r=>[r.match.id,r])).values()];
 const p=buildPlayerAnalytics(unique).find(p=>p.id===id);const l=leaderboardPlayers(unique).find(p=>p.id===id);
 const matches=unique.filter(r=>r.innings.some(i=>['batting','bowling','fielding'].some(k=>Object.values(i[k]??{}).some(p=>String(p.playerId)===id))));
 const deliveries=unique.flatMap(r=>r.innings.flatMap(i=>i.deliveries.filter(d=>String(d.strikerId)===id)));
 return {p,l,matches,deliveries,mvp:l?l.runs+20*l.wickets+10*(l.catches+l.stumpings+l.runOuts):0};
}
