import {collection,query,where,getDocsFromServer,doc,limit} from 'firebase/firestore';
import {db} from '../firebase.js';
import {historicalPlayers} from '../archive/legacy.js';
import {archiveNumbers} from '../archive/data.js';
import {SEASON_CATALOG} from './season.js';
import {readAnalyticsDocument} from './analyticsServerRead.js';
import {readAnalyticsScore} from './playerAnalytics.js';
import {makeBaseline} from './achievementTotals.js';
const cache=new Map();
export function loadAchievementBaseline(match){const key=JSON.stringify([match.id,match.playingXI]);if(cache.has(key))return cache.get(key);const task=(async()=>{const records=[];for(const s of SEASON_CATALOG){if(s.status==='draft'||archiveNumbers.includes(s.number))continue;const snap=await getDocsFromServer(query(collection(db,'matches'),where('tournamentId','==',`season${s.number}`),where('status','==','completed'),limit(101)));if(snap.size>100)throw Error('Achievement baseline query cap');for(const d of snap.docs){const m={...d.data(),id:d.id};if(m.id===match.id||!['league','semifinal','final'].includes(m.stage))continue;if(records.length>=100)throw Error('Achievement baseline read cap');const score=await readAnalyticsDocument(doc(db,'scorecards',m.id));records.push(readAnalyticsScore(m,score.data()));}}const ids=['teamA','teamB'].flatMap(k=>(match.playingXI?.[k]?.players??[]).map(p=>String(p.playerId??p.id)));return makeBaseline(archiveNumbers.map(historicalPlayers),records,match.season??9,ids);})();cache.set(key,task);task.catch(()=>{if(cache.get(key)===task)cache.delete(key);});return task;}
