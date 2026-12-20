import {watchRelay} from '../utils/relaySpectator.js';
import {readCompactLive} from '../utils/compactLive.js';
import {useEffect,useState,useMemo} from 'react';
import {Link} from 'react-router-dom';
import {doc,onSnapshot,getDocFromServer} from 'firebase/firestore';
import {db,USING_EMULATORS} from '../firebaseBase.js';
import {SEASON_ID,SEASON_NUMBER} from '../utils/season.js';
import {useTheme} from '../context/ThemeContext';
import SpectatorScorecard from '../components/scoring/SpectatorScorecard.jsx';
import {shareSpectator,createCompletedCache} from '../utils/sharedSpectator.js';
import {createSpectatorMetrics,coherentScore} from '../utils/spectatorMetrics.js';
import '../styles/layout.css';
import '../styles/pages.css';
const metrics=createSpectatorMetrics();
if(USING_EMULATORS) window.splSpectatorMetrics=()=>metrics.snapshot();
// Cache only the last coherent pair in memory; always revalidate on entry.
const completed=createCompletedCache();
export default function IsolatedSpectator({matchId}) {
    const key=db.app.options.projectId+'/'+SEASON_ID+'/'+matchId;
    const [pair,setPair]=useState(()=>completed.get(key)??null);
    const [live,setLive]=useState(false), [ready,setReady]=useState(false), [error,setError]=useState(''), [retry,setRetry]=useState(0);
    const [names,setNames]=useState({});
    const [detailWanted,setDetailWanted]=useState(false), [detail,setDetail]=useState(null), [detailError,setDetailError]=useState('');
    const {setTheme}=useTheme();
    useEffect(()=>{
        let active=true;
        const directSubscribe=(onData,onError)=>{
            let m,s,ml=false,sl=false,seenM=false,seenS=false,closed=false,lastPair;
            const publish=()=>{
                if(closed||!seenM)return;
                if(!m || m.tournamentId!==SEASON_ID){if(ml)onError(new Error('Match not found in selected season.'));return;}
                const compact=readCompactLive(m);
                if(!compact&&m.scoringVersion&&(!seenS||!coherentScore(m,s)))return;
                const score=compact||!m.scoringVersion?null:s;
                const confirmed=ml&&(!!compact||!m.scoringVersion||sl);
                const signature=JSON.stringify([m,score,confirmed]);
                if(signature===lastPair)return;lastPair=signature;
                onData({match:m,score,live:confirmed});
            };
            const watch=(collection,receive)=>{
                metrics.start(); let last='';
                return onSnapshot(doc(db,collection,matchId),{includeMetadataChanges:true},snap=>{
                    const data=snap.exists()?{...snap.data(),id:snap.id}:null;
                    const confirmed=!snap.metadata.fromCache&&!snap.metadata.hasPendingWrites;
                    const signature=JSON.stringify([data,confirmed]);
                    if(signature!==last){metrics.record(data,confirmed);last=signature;}
                    receive(data,confirmed);publish();
                },onError);
            };
            let b=null, generation=0;
            const a=watch('matches',(data,confirmed)=>{m=data;ml=confirmed;seenM=true;
                const legacy=!!m&&m.tournamentId===SEASON_ID&&!!m.scoringVersion&&!readCompactLive(m);
                if(legacy&&!b){const g=++generation;b=watch('scorecards',(data,confirmed)=>{if(g!==generation)return;s=data;sl=confirmed;seenS=true;});}
                if(!legacy&&b){generation++;b();b=null;s=null;seenS=false;sl=false;}
            });
            return ()=>{closed=true;generation++;a();b?.();};
        };
        const subscribe=(onData,onError)=>{
            const test=USING_EMULATORS && import.meta.env.VITE_SPL_RELAY_TEST==='true' && ['demo-spl-cricket','demo-spl-browser225'].includes(db.app.options.projectId);
            const configured=import.meta.env.VITE_SPL_RELAY_URL;
            const allowed=String(import.meta.env.VITE_SPL_RELAY_MATCH_IDS??'').split(',').includes(matchId);
            const publicRelay=!USING_EMULATORS && allowed && import.meta.env.VITE_SPL_RELAY_SEASON===SEASON_ID && /^https:\/\/[a-z0-9.-]+\.workers\.dev$/i.test(configured??'');
            if(!test&&!publicRelay)return directSubscribe(onData,onError);
            let direct,stopRelay,closed=false;
            stopRelay=watchRelay({base:test?'http://127.0.0.1:8296':configured,matchId,season:SEASON_ID,readCompact:readCompactLive,onData,onError:e=>{
                if(closed)return;
                if(test&&e.message.startsWith('Legacy match')){stopRelay?.();direct=directSubscribe(onData,onError);}else onError(e);
            }});
            return ()=>{closed=true;stopRelay?.();direct?.();};
        };
        const stop=shareSpectator({key,subscribe,onData:value=>{
            if(!active)return;
            setPair(value);setReady(true);setLive(value.live);setError('');
            if(value.live&&['completed','cancelled','noResult'].includes(value.match.status)){
                completed.set(key,value);
            }else if(value.live)completed.delete(key);
        },onError:e=>{if(active){setError(e.message);setLive(false);}}});
        return ()=>{active=false;stop();};
    },[key,matchId,retry]);
    const match=pair?.match;
    const compact=useMemo(()=>readCompactLive(match),[match]);
    const hasCompact=!!compact;
    useEffect(()=>{
        if(!detailWanted||!hasCompact)return;
        let active=true;setDetailError('');metrics.start();
        const stop=onSnapshot(doc(db,'scorecards',matchId),{includeMetadataChanges:true},snap=>{if(!active)return;const data=snap.exists()?snap.data():null;const confirmed=!snap.metadata.fromCache&&!snap.metadata.hasPendingWrites;metrics.record(data,confirmed);setDetail({data,confirmed});},e=>{if(active)setDetailError(e.message);});
        return ()=>{active=false;stop();setDetail(null);};
    },[detailWanted,hasCompact,matchId,retry]);
    const fullScore=hasCompact?(detail?.data&&coherentScore(match,detail.data)?detail.data:null):pair?.score;
    const needsNames=!!match&&(!match.playingXI?.teamA?.teamName&&!match.teamAName || !match.playingXI?.teamB?.teamName&&!match.teamBName);
    useEffect(()=>{
        if(!needsNames)return;let active=true;
        getDocFromServer(doc(db,'auction',SEASON_ID)).then(s=>{if(active){const data=s.data();metrics.record(data,true);setNames(Object.fromEntries((data?.teams??[]).map(t=>[String(t.id),t.name])));}}).catch(()=>{});
        return ()=>{active=false;};
    },[needsNames,retry]);
    const {payload,invalid}=useMemo(()=>{
        if(!fullScore)return {payload:null,invalid:''};
        try {const payload=JSON.parse(fullScore.sessionJson);if(payload?.regularSession?.state?.matchId!==matchId||!Array.isArray(payload.regularSession.events)||!Array.isArray(payload.regularSession.state.innings))throw Error('Invalid saved scorecard');return {payload,invalid:''};}
        catch(e){return {payload:null,invalid:e.message};}
    },[fullScore?.sessionJson,matchId]);
    return <div className="spl-app"><header className="spl-card p-3 flex flex-wrap items-center justify-between gap-3"><Link to="/">SPL · Season {SEASON_NUMBER}</Link><span>Spectator Mode</span><nav className="flex gap-3"><button onClick={()=>setTheme('light')}>Light</button><button onClick={()=>setTheme('dark')}>Dark</button><Link to="/matches">Matches</Link></nav></header>
    {match?<SpectatorScorecard payload={compact??payload} fullPayload={payload} compact={hasCompact} onDetailWanted={setDetailWanted} detailError={detailError} cloud={fullScore} live={live&&!invalid} match={{...match,teamAName:match.teamAName??names[String(match.teamAId)],teamBName:match.teamBName??names[String(match.teamBId)]}} ready={ready} error={error||invalid} onRetry={()=>{setLive(false);setRetry(n=>n+1);}}/>:<div className="spl-card p-6" role="status">{error||'Connecting to live match…'} {error&&<button onClick={()=>setRetry(n=>n+1)}>Retry</button>}</div>}</div>;
}
