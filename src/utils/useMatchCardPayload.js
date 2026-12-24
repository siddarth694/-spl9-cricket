import {useEffect,useState} from 'react';
import {doc,onSnapshot} from 'firebase/firestore';
import {db} from '../firebase.js';
import {readCompactLive} from './compactLive.js';
import {cardPayload} from './matchCardScore.js';
export function useMatchCardPayload(match){
 const compact=readCompactLive(match);
 const legacy=!match.archiveScores&&!compact&&['live','interrupted','completed'].includes(match.status);
 const [saved,setSaved]=useState(null);
 useEffect(()=>{
  if(!legacy)return;
  return onSnapshot(doc(db,'scorecards',match.id),snap=>setSaved(snap.exists()?snap.data():null),()=>setSaved(null));
 },[legacy,match.id]);
 return compact??cardPayload(match,saved);
}
