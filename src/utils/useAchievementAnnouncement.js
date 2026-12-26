import {extendedAchievements} from "./achievementTotals.js";
import {useEffect,useRef,useState} from 'react';
import {getCurrentInnings} from './inningsEngine.js';
import {deliveryMilestones} from './commentaryMilestones.js';
export function useAchievementAnnouncement(scope,state,events){
 const previous=useRef(null), timer=useRef(null), source=useRef(null);
 const [message,setMessage]=useState([]);
 useEffect(()=>{
  const old=previous.current; previous.current={scope,state,events};
  const clear=()=>{clearTimeout(timer.current);source.current=null;setMessage([]);};
  if(!old||old.scope!==scope){clear();return;}
  if(source.current&&!events.includes(source.current))clear();
  if(events.length!==old.events.length+1||events.at(-1)?.type!=='delivery'||!old.events.every((e,i)=>e===events[i]))return;
  try{
   const items=[...deliveryMilestones(getCurrentInnings(old.state),getCurrentInnings(state)),...extendedAchievements(old.state,state,events.find(e=>e.achievementBaseline)?.achievementBaseline)];
   if(!items.length)return;
   clearTimeout(timer.current);source.current=events.at(-1);setMessage(items.map(x=>x.text));
   timer.current=setTimeout(clear,45000);
  }catch{/* Announcements must not interrupt scoring. */}
 },[scope,state,events]);
 useEffect(()=>()=>clearTimeout(timer.current),[]);
 return message;
}
