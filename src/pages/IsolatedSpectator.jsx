import { readSavedMatch, savePublicMatch } from "../utils/pwa.js";
import {watchSocket} from '../utils/socketSpectator.js';
import {liveTrace} from "../utils/liveLatencyTrace.js";
import {readMatchPreview,rememberMatchPreview} from "../utils/liveMatchPreview.js";
import {relayEligible,subscribeWithFallback} from '../utils/relayRouting.js';
import {watchVisibleScore} from '../utils/spectatorTraffic.js';
import ResultPoster from "../components/ResultPoster.jsx";
import UpcomingMatch from '../components/scoring/UpcomingMatch.jsx';
import '../styles/leaderboardsClassic.css';
import {Trophy, ChevronLeft, Moon, Sun, Share2} from 'lucide-react';
import {watchRelay} from '../utils/relaySpectator.js';
import {readCompactLive} from '../utils/compactLive.js';
import {useEffect,useState,useMemo,useCallback} from 'react';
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
if(USING_EMULATORS || new URLSearchParams(window.location.search).get("splMetrics")==="1" || new URLSearchParams(window.location.hash.split("?")[1]??"").get("splMetrics")==="1") window.splSpectatorMetrics=()=>metrics.snapshot();
// Cache only the last coherent pair in memory; always revalidate on entry.
const completed=createCompletedCache();
export default function IsolatedSpectator({matchId}) {
    const key=db.app.options.projectId+'/'+SEASON_ID+'/'+matchId;
    const [pair,setPair]=useState(()=>completed.get(key)??readMatchPreview(SEASON_ID,matchId)??((import.meta.env.MODE === "github" || import.meta.env.MODE === "android") ? readSavedMatch(SEASON_ID,matchId) : null));
    const [live,setLive]=useState(false), [ready,setReady]=useState(false), [error,setError]=useState(''), [retry,setRetry]=useState(0);
    const [names,setNames]=useState({});
    const [detailWanted,setDetailWanted]=useState(false), [detail,setDetail]=useState(null), [detailError,setDetailError]=useState('');
    const {setTheme,isDark}=useTheme();
    const [shareStatus,setShareStatus]=useState('');
    async function shareMatch(){try{if(navigator.share){await navigator.share({title:'SPL Match Centre',url:window.location.href});}else if(navigator.clipboard){await navigator.clipboard.writeText(window.location.href);setShareStatus('Match link copied');}else{setShareStatus(window.location.href);}}catch(e){if(e.name!=='AbortError')setShareStatus('Unable to share. Copy the address from your browser.');}}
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
                    liveTrace("snapshot", {collection, version:data?.scoringVersion??data?.version, confirmed, serverTime:data?.updatedAt?.toMillis?.()});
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
            const publicRelay=relayEligible({matchId,allowedIds:import.meta.env.VITE_SPL_RELAY_MATCH_IDS,configured,configuredSeason:import.meta.env.VITE_SPL_RELAY_SEASON,season:SEASON_ID,emulator:USING_EMULATORS});
            liveTrace("transport", {mode:test||publicRelay?"relay":"firebase"});
            if(!test&&!publicRelay)return directSubscribe(onData,onError);
            const socketPilot=!test&&import.meta.env.VITE_SPL_SOCKET_PILOT==='true'&&(import.meta.env.VITE_SPL_SOCKET_AUTO==='true'||String(import.meta.env.VITE_SPL_RELAY_MATCH_IDS??'').split(',').includes(matchId));
            return subscribeWithFallback({relay:(data,error)=>socketPilot?watchSocket({base:configured,matchId,season:SEASON_ID,onData:data,onError:error}):watchRelay({base:test?'http://127.0.0.1:8296':configured,matchId,season:SEASON_ID,readCompact:readCompactLive,onData:data,onError:error}),direct:directSubscribe,onData,onError});
        };
        const stop=watchVisibleScore({visibility:document,subscribe:(onData,onError)=>shareSpectator({key,subscribe,onData,onError}),onPause:()=>setLive(false),onData:value=>{
            if(!active)return;
            liveTrace("publish", {version:value.match.scoringVersion, relay:!!value.relay, live:value.live});
            if(value.live && (import.meta.env.MODE === "github" || import.meta.env.MODE === "android")) savePublicMatch(value.match);
            setPair(previous=>!value.live&&previous?.savedAt?previous:value);rememberMatchPreview(value.match);setReady(true);setLive(value.live);setError('');
            if(value.live&&['completed','cancelled','noResult'].includes(value.match.status)){
                completed.set(key,value);
            }else if(value.live)completed.delete(key);
        },onError:e=>{if(active){setError(e.message);setLive(false);}}});
        return ()=>{active=false;stop();};
    },[key,matchId,retry]);
    const match=pair?.match;
    useEffect(()=>{if(match)liveTrace("render committed", {version:match.scoringVersion});},[match]);
    const compact=useMemo(()=>readCompactLive(match),[match]);
    const hasCompact=!!compact;
    useEffect(()=>{
        if(pair?.relay||(!detailWanted&&match?.status!=='completed')||!hasCompact)return;
        let active=true;setDetailError('');
        const stop=watchVisibleScore({visibility:document,
            subscribe:(onData,onError)=>{
                metrics.start();let last;
                return onSnapshot(doc(db,'scorecards',matchId),{includeMetadataChanges:true},snap=>{
                    const data=snap.exists()?snap.data():null;
                    const confirmed=!snap.metadata.fromCache&&!snap.metadata.hasPendingWrites;
                    const signature=JSON.stringify([data,confirmed]);
                    if(signature===last)return;last=signature;
                    metrics.record(data,confirmed);onData({data,confirmed});
                },onError);
            },
            onData:value=>{if(active){setDetail(value);setDetailError('');}},
            onError:e=>{if(active)setDetailError(e.message);},
            onPause:()=>{if(active)setDetail(value=>value?{...value,confirmed:false}:null);}
        });
        return ()=>{active=false;stop();setDetail(null);};
    },[detailWanted,hasCompact,matchId,retry,match?.status,pair?.relay]);
    const fullScore=pair?.relay?(coherentScore(match,pair.score)?pair.score:null):hasCompact?(detail?.data&&coherentScore(match,detail.data)?detail.data:null):pair?.score;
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
    const displayMatch=useMemo(()=>match?({...match,teamAName:match.teamAName??names[String(match.teamAId)],teamBName:match.teamBName??names[String(match.teamBId)]}):null,[match,names]);
    const retryScore=useCallback(()=>{setLive(false);setRetry(n=>n+1);},[]);
    return <div className={`spl-app ${match?.status==='completed'?'cm-completed-shell':''}`}><header className="spl-match-header spl-branded-match"><Link to="/matches" aria-label="Back to matches"><ChevronLeft size={23}/></Link><Trophy size={25} aria-hidden="true"/><div className="spl-match-brand"><strong>SPL</strong><small>SEASON {String(SEASON_NUMBER).padStart(2,'0')}</small></div><button type="button" aria-label={isDark?'Switch to light theme':'Switch to dark theme'} onClick={()=>setTheme(isDark?'light':'dark')}>{isDark?<Sun size={21}/>:<Moon size={21}/>}</button><button type="button" aria-label="Share match" onClick={shareMatch}><Share2 size={21}/></button></header>{!live&&pair?.savedAt&&<p role="status" className="spl-share-status">Saved score · {new Date(pair.savedAt).toLocaleString()} · Not live</p>}{shareStatus&&<p className="spl-share-status" role="status">{shareStatus}</p>}

    {match?(['scheduled','postponed'].includes(match.status)?<UpcomingMatch match={match}/>:<SpectatorScorecard payload={compact??payload} fullPayload={payload} compact={hasCompact} onDetailWanted={setDetailWanted} detailError={detailError} cloud={fullScore} live={live&&!invalid} match={displayMatch} ready={ready} error={error||invalid} onRetry={retryScore}/>):<main className="spectator-page spl-live-redesign" aria-busy={!error}><header className="spectator-panel spl-live-hero"><div className="spectator-line"><strong>Match centre</strong><small role="status">{error?'Connection error':'—'}</small></div><div className="spectator-line spl-live-score"><span>—</span><strong>— / —</strong></div>{error&&<p role="alert">{error} <button onClick={()=>setRetry(n=>n+1)}>Retry</button></p>}</header></main>}</div>;
}
