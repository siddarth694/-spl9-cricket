// Read-only analytics over the current replayed innings, never persisted separately.
export const shotColors = {0:'#94a3b8',1:'#ca8a04',2:'#2563eb',3:'#9333ea',4:'#16a34a',6:'#dc2626',other:'#64748b'};
export function shotAnalytics(innings, {mode='team',playerId='',runType='all'}={}) {
 const deliveries=(innings?.deliveries??[]).filter(d=>mode==='team'||String(mode==='batter'?d.strikerId:d.bowlerId)===String(playerId));
 const shots=[]; let missing=0; const zones=new Map(), distribution=new Map();
 for(const d of deliveries){
  const runs=d.batterRuns??0, s=d.shot;
  const type=d.isSix||d.boundary===6&&runs===6?'6':d.isFour||d.boundary===4&&runs===4?'4':runs===0?'0':runs===1?'1':runs===2?'2':runs===3?'3':'other';
  if(runType!=='all'&&type!==runType)continue;
  if(!s||!Number.isFinite(s.x)||!Number.isFinite(s.y)||Math.abs(s.x)>1.5||Math.abs(s.y)>1.5){missing++;continue;}
  const region=typeof s.region==='string'&&s.region?s.region:'Unclassified';
  shots.push({x:s.x,y:s.y,region,runs,type, batter:d.strikerName,bowler:d.bowlerName});
  for(const [map,key] of [[zones,region],[distribution,type]]){const row=map.get(key)??{key,shots:0,runs:0};row.shots++;row.runs+=runs;map.set(key,row);}
 }
 const runs=shots.reduce((n,s)=>n+s.runs,0);
 return {shots,missing,runs, zones:[...zones.values()].sort((a,b)=>b.runs-a.runs),distribution:[...distribution.values()].sort((a,b)=>Number(a.key)-Number(b.key)), totalBatterRuns:deliveries.reduce((n,d)=>n+(d.batterRuns??0),0)};
}
export function shotPlayers(innings,mode){const map=new Map();for(const d of innings?.deliveries??[]){const id=mode==='bowler'?d.bowlerId:d.strikerId;const name=mode==='bowler'?d.bowlerName:d.strikerName;if(id!=null)map.set(String(id),name??String(id));}return [...map].map(([id,name])=>({id,name}));}
