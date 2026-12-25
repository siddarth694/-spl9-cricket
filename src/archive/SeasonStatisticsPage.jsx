import {useState} from 'react';
import {useSeason} from '../context/SeasonContext.jsx';
import {stats} from './data.js';
import SeasonStats from '../components/analytics/SeasonStats.jsx';
export default function SeasonStatisticsPage(){
 const {season,seasons}=useSeason();
 const [selected,setSelected]=useState(String(season.number));
 const numbers=seasons.filter(s=>['active','archived'].includes(s.status)).map(s=>s.number).sort((a,b)=>a-b);
 const chosen=selected==='all'?numbers:[Number(selected)];
 const historical=chosen.filter(n=>stats[n]);
 const cloud=chosen.filter(n=>!stats[n]);
 return <section><h1 className="text-2xl font-bold">Season Statistics</h1><div className="ax-filters"><select aria-label="Statistics season" value={selected} onChange={e=>setSelected(e.target.value)}><option value="all">All SPL Seasons</option>{numbers.map(n=><option key={n} value={n}>SPL {n}</option>)}</select></div><SeasonStats key={selected} historical={historical} cloud={cloud}/></section>;
}
