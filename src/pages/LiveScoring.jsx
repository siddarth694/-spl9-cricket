import { persistentScoring } from "../firebaseBase.js";
import {watchVisibleScore} from "../utils/spectatorTraffic.js";
import {useAuction} from "../context/AuctionContext";
import SpectatorScorecard from "../components/scoring/SpectatorScorecard.jsx";

import {
    useEffect,
    useState,
    useRef
} from "react";

import {
    useParams,
    Link
} from "react-router-dom";

import {
    useMatches
} from "../context/MatchContext";

import {
    useAuth
} from "../context/AuthContext";

import {
    subscribeScorecard,
    saveScorecard
} from "../utils/firebaseScoring";

import { db } from "../firebase";

import OfflineScoringBoundary from "../components/scoring/OfflineScoringBoundary";

function isValidSession(session) {

    return Boolean(
        session?.state &&
        Array.isArray(session.state.innings) &&
        Array.isArray(session.events)
    );
}

function downloadScorecard(cloud, matchId) {

    const blob = new Blob(
        [JSON.stringify(cloud, null, 2)],
        {
            type: "application/json"
        }
    );

    const url = URL.createObjectURL(blob);

    const anchor =
        document.createElement("a");

    anchor.href = url;

    anchor.download =
        `scorecard-backup-${matchId}.json`;

    document.body.appendChild(anchor);

    anchor.click();

    anchor.remove();

    setTimeout(
        () => URL.revokeObjectURL(url),
        1000
    );
}

function RecoveryScreen({
    cloud,
    matchId,
    message
}) {

    return (
        <div className="spl-card p-6 space-y-5">

            <div className="space-y-2">

                <h1 className="text-2xl font-bold text-red-500">
                    Scorecard Recovery Required
                </h1>

                <p className="text-sm opacity-70">
                    Match ID: {matchId}
                </p>

            </div>

            <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-4">

                <p className="font-semibold">
                    {message}
                </p>

                <p className="mt-2 text-sm">
                    This scorecard cannot be safely restored.
                    Your existing match data has not been deleted
                    or modified.
                </p>

            </div>

            <p>
                Download a backup before attempting recovery.
            </p>

            <div className="flex flex-wrap gap-3">

                {cloud && (
                    <button
                        type="button"
                        onClick={() =>
                            downloadScorecard(
                                cloud,
                                matchId
                            )
                        }
                        className="rounded-xl bg-blue-600 px-5 py-3 font-semibold text-white"
                    >
                        Download Scorecard Backup
                    </button>
                )}

                <Link
                    to="/matches"
                    className="rounded-xl border px-5 py-3 font-semibold"
                >
                    Back to Matches
                </Link>

            </div>

        </div>
    );
}

function LiveScoringPage({ matchId, spectator = false }) {

    const {
    matches,
    loading,
    isLive: matchesLive
} = useMatches();

const {
    canScore,
    authLoading,
    user
} = useAuth();

    const {data: auctionData} = useAuction();
    const match = matches.find(
        item => item.id === matchId
    );

    const [cloud, setCloud] =
        useState(null);

    const [live, setLive] =
        useState(false);

    const [ready, setReady] =
        useState(false);

    const [saving, setSaving] =
        useState(false);

    const [error, setError] =
        useState("");

    const [offlineCacheStatus, setOfflineCacheStatus] = useState("");
    useEffect(() => {
        if (import.meta.env.MODE !== "github" || spectator || !canScore || !persistentScoring || !navigator.onLine || !("serviceWorker" in navigator)) return;
        let active = true;
        navigator.serviceWorker.register(`${import.meta.env.BASE_URL}spl-scoring-sw.js`)
            .then(() => navigator.serviceWorker.ready)
            .then(() => { if(active) setOfflineCacheStatus("Offline application cached. Test recovery before relying on it."); })
            .catch(() => { if(active) setOfflineCacheStatus("Offline application cache failed. Stay online."); });
        return () => { active = false; };
    }, [spectator, canScore]);
    const savingRef =
        useRef(false);
    const [retry, setRetry] = useState(0);

    useEffect(() => {

        setReady(false);
        setLive(false);
        setError("");

        const onData = snapshot => {
            setCloud(snapshot.data);
            setLive(snapshot.live);
            setReady(true);
            setError("");
        };
        const onError = subscriptionError => {
            setError(subscriptionError.message);
            setLive(false);
        };
        const subscribe = (data, error) => subscribeScorecard(matchId, data, error);
        if (spectator) {
            return watchVisibleScore({visibility: document, subscribe, onData, onError,
                onPause: () => setLive(false)});
        }
        return subscribe(onData, onError);

    }, [matchId, retry, spectator]);

  async function persist(
    payload,
    expectedVersion,
    expectedMatchVersion
) {

      if (
    !canScore ||
    !live ||
    !matchesLive ||
    savingRef.current
) {

            throw new Error(
                "Scoring unavailable. Check authorization and connection."
            );

        }

        savingRef.current = true;

        setSaving(true);

        setError("");

        try {

          return await saveScorecard({
    matchId,
    expectedVersion,
    expectedMatchVersion,
    payload
});

        } catch (saveError) {

            setError(saveError.message);

            throw saveError;

        } finally {

            savingRef.current = false;

            setSaving(false);

        }
    }

    if (
        loading ||
        authLoading ||
        (!ready && !spectator && canScore)
    ) {

        return (
            <div className="spl-card space-y-3 p-6">

                <p>
                    {error || "Loading live scoring..."}
                </p>

                {error && (
                    <Link to="/matches">
                        Back to Matches
                    </Link>
                )}

            </div>
        );

    }

    if (!match) {

        return (
            <div className="spl-card space-y-3 p-6">

                <h2 className="font-bold">
                    Match Not Found
                </h2>

                <Link to="/matches">
                    Back to Matches
                </Link>

            </div>
        );

    }

    if (
        (!spectator && canScore) && (!match.playingXI ||
        !match.toss ||
        !match.rulesSnapshot)
    ) {

        return (
            <div className="spl-card space-y-3 p-6">

                <h2 className="font-bold">
                    Match Setup Incomplete
                </h2>

                <p>
                    Complete Playing XI, toss and match rules
                    before opening scoring.
                </p>

                <Link to="/matches">
                    Back to Matches
                </Link>

            </div>
        );

    }

    let payload = null;

    if (cloud) {

        try {

            payload = JSON.parse(
                cloud.sessionJson
            );

        } catch {

            return (
                <RecoveryScreen
                    cloud={cloud}
                    matchId={matchId}
                    message="Saved scorecard JSON is invalid."
                />
            );

        }

        if (
            !payload ||
            !isValidSession(
                payload.regularSession
            )
        ) {

            return (
                <RecoveryScreen
                    cloud={cloud}
                    matchId={matchId}
                    message="Regular match event history is missing or invalid."
                />
            );

        }

        if (
            payload.regularSession.state.matchId !==
                matchId
        ) {

            return (
                <RecoveryScreen
                    cloud={cloud}
                    matchId={matchId}
                    message="Saved scorecard belongs to another match."
                />
            );

        }

        if (
            payload.superOverSession &&
            !isValidSession(
                payload.superOverSession
            )
        ) {

            return (
                <RecoveryScreen
                    cloud={cloud}
                    matchId={matchId}
                    message="Super Over event history is missing or invalid."
                />
            );

        }

        if (
            payload.superOverRounds != null &&
            !Array.isArray(
                payload.superOverRounds
            )
        ) {

            return (
                <RecoveryScreen
                    cloud={cloud}
                    matchId={matchId}
                    message="Super Over round history is invalid."
                />
            );

        }

    }

    if (spectator || !canScore) {

        return (
            <SpectatorScorecard
                payload={payload}
                cloud={cloud}
                live={live}
                match={{...match, teamAName: match.teamAName ?? auctionData?.teams?.find(t=>String(t.id)===String(match.teamAId))?.name, teamBName: match.teamBName ?? auctionData?.teams?.find(t=>String(t.id)===String(match.teamBId))?.name}}
                ready={ready}
                error={error}
                onRetry={()=>setRetry(n=>n+1)}
            />
        );

    }

    const offlineScope = {
    projectId: db.app.options.projectId,
    season: match.season,
    matchId,
    adminUid: user.uid
};

return (<>
    {(import.meta.env.MODE === "github" || import.meta.env.MODE === "android") && !persistentScoring && navigator.onLine && <button type="button" className="rounded-xl border px-3 py-2" onClick={() => { if(window.confirm("Reload to prepare offline scoring? Save any pending delivery first.")) window.location.reload(); }}>Prepare offline recovery (reload)</button>}
    {offlineCacheStatus && <p className="text-xs opacity-70" role="status">{offlineCacheStatus}</p>}
    <OfflineScoringBoundary
        key={JSON.stringify([
            offlineScope.projectId,
            offlineScope.season,
            offlineScope.matchId,
            offlineScope.adminUid
        ])}
        scope={offlineScope}
        match={match}
        cloudPayload={payload}
        cloudVersion={cloud?.version ?? 0}
        serverConfirmed={live && matchesLive}
        cloudEnabled={live && matchesLive && canScore}
        onPersist={persist}
    />
</>);
}

export default function LiveScoring({ spectator = false }) {

    const { matchId } = useParams();

    return (
        <LiveScoringPage
            key={matchId}
            matchId={matchId}
            spectator={spectator}
        />
    );
}
