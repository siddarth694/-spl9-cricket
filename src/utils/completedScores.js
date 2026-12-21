// Resolve only recorded innings; never infer scores or assign an unidentified innings to a named team.
export function completedScores(match,...payloads){
 const innings=payloads.map(p=>p?.regularSession?.state?.innings).filter(Array.isArray).sort((a,b)=>b.length-a.length)[0]??[];
 const used=new Set();
 const norm=v=>typeof v==='string'?v.trim().toLowerCase():'';
 const rows=['A','B'].map(k=>{
  const team=match.playingXI?.[`team${k}`];
  const id=match[`team${k}Id`]??team?.teamId;
  const name=team?.teamName??match[`team${k}Name`];
  const i=innings.find(x=>!used.has(x)&&id!=null&&x.battingTeamId!=null&&String(x.battingTeamId)===String(id))??innings.find(x=>!used.has(x)&&norm(name)&&norm(x.battingTeamName)===norm(name));
  if(i)used.add(i);
  return {name:name??i?.battingTeamName??`Team ${k}`,innings:i};
 });
 const unmatched=innings.filter(i=>!used.has(i));
 if(!unmatched.length)return rows;
 // Keep resolved rows and display unmatched innings under their recorded identity.
 return [...rows.filter(r=>r.innings),...unmatched.map(i=>({name:i.battingTeamName??'Batting team (identity unavailable)',innings:i})),...rows.filter(r=>!r.innings)].slice(0,2);
}
