export function rankMvp(players,team='') {
 const rows=players.filter(p=>!team||p.teams.some(([id])=>id===team)).map(p=>({...p,mvp:p.runs+20*p.wickets+10*(p.catches+p.stumpings+p.runOuts)})).filter(p=>p.mvp>0).sort((a,b)=>b.mvp-a.mvp||a.name.localeCompare(b.name)||a.id.localeCompare(b.id));
 return rows.map((p,i)=>({...p,rank:rows.findIndex(x=>x.mvp===p.mvp)+1}));
}
