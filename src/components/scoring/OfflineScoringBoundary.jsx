
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import ScoringDemo from "../../pages/ScoringDemo";

import {
    createOfflineDraftStore,
    draftToken
} from "../../utils/offlineScoringDrafts";

import {
    classifyOfflineDraft
} from "../../utils/offlineScoreJournal";

function downloadDraft(draft) {
    const blob = new Blob(
        [JSON.stringify(draft, null, 2)],
        { type: "application/json" }
    );

    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");

    anchor.href = url;
    anchor.download =
        `offline-draft-spl${draft.scope.season}-${draft.scope.matchId}.json`;

    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();

    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function OfflineScoringBoundary({
    scope,
    match,
    cloudPayload,
    cloudVersion,
    serverConfirmed,
    cloudEnabled,
    onPersist
}) {
    const [store] = useState(
        () => createOfflineDraftStore()
    );

    const [loadState, setLoadState] = useState({
        loading: true,
        draft: null,
        error: ""
    });

    const [startup, setStartup] = useState(null);
    const [discarding, setDiscarding] = useState(false);

    const scopeKey = JSON.stringify([
        scope.projectId,
        scope.season,
        scope.matchId,
        scope.adminUid
    ]);

    useEffect(() => {
        let cancelled = false;

        store.load(scope)
            .then(draft => {
                if (!cancelled) {
                    setLoadState({
                        loading: false,
                        draft,
                        error: ""
                    });
                }
            })
            .catch(error => {
                if (!cancelled) {
                    setLoadState({
                        loading: false,
                        draft: null,
                        error: error.message
                    });
                }
            });

        return () => {
            cancelled = true;
        };
    }, [store, scopeKey]);

    const matchScoringVersion =
        match.scoringVersion ?? 0;

    const versionsAligned =
        serverConfirmed &&
        Number.isSafeInteger(match.version) &&
        cloudVersion === matchScoringVersion;

    // Cached versions are provisional; never authorize cloud writes from them.
    const [browserOffline, setBrowserOffline] = useState(() => !navigator.onLine);
    useEffect(() => {
        const update = () => setBrowserOffline(!navigator.onLine);
        window.addEventListener("online", update);
        window.addEventListener("offline", update);
        return () => {
            window.removeEventListener("online", update);
            window.removeEventListener("offline", update);
        };
    }, []);
    const offlineRecovery = import.meta.env.MODE === "offline-test" &&
        browserOffline && !serverConfirmed && Boolean(loadState.draft) &&
        Number.isSafeInteger(match.version) &&
        cloudVersion === matchScoringVersion &&
        loadState.draft.baseCloudVersion === cloudVersion &&
        loadState.draft.baseMatchVersion === match.version &&
        ["live", "interrupted"].includes(match.status);

    const recovery = classifyOfflineDraft(
        loadState.draft,
        {
            cloudVersion,
            matchVersion: match.version,
            matchScoringVersion,
            matchStatus: match.status,
            serverConfirmed: versionsAligned
        }
    );

    useEffect(() => {
        if (
            !startup &&
            !loadState.loading &&
            !loadState.error &&
            !loadState.draft &&
            versionsAligned
        ) {
            setStartup({ draft: null });
        }
    }, [startup, loadState, versionsAligned]);

    async function discardLocalDraft() {
        if (
            !loadState.draft ||
            discarding ||
            recovery !== "conflict" ||
            !versionsAligned
        ) return;

        if (!window.confirm(
            "Permanently discard this unsynchronized local draft? " +
            "Download a backup first. The cloud score will not be changed."
        )) return;

        setDiscarding(true);

        try {
            await store.remove(
                scope,
                draftToken(loadState.draft)
            );

            setLoadState({
                loading: false,
                draft: null,
                error: ""
            });
        } catch (error) {
            setLoadState(previous => ({
                ...previous,
                error: error.message
            }));
        } finally {
            setDiscarding(false);
        }
    }

    if (startup) {
        return (
            <ScoringDemo
                key={scopeKey}
                liveMatch={match}
                cloudPayload={cloudPayload}
                cloudVersion={cloudVersion}
                cloudEnabled={cloudEnabled}
                onPersist={onPersist}
                offlineScope={scope}
                initialOfflineDraft={startup.draft}
            />
        );
    }

    if (loadState.error) {
        return (
            <div className="spl-card p-5 space-y-3">

                <h2 className="text-xl font-bold text-red-500">
                    Local scoring recovery required
                </h2>

                <p role="alert">{loadState.error}</p>

                <p>
                    No local draft or official score was overwritten.
                </p>

                {loadState.draft && (
                    <button
                        type="button"
                        className="rounded-xl border px-4 py-2"
                        onClick={() => downloadDraft(loadState.draft)}
                    >
                        Download local draft
                    </button>
                )}

                <div className="flex flex-wrap gap-3">
                    <button
                        type="button"
                        className="rounded-xl border px-4 py-2"
                        onClick={() => window.location.reload()}
                    >
                        Retry
                    </button>

                    <Link
                        to="/matches"
                        className="rounded-xl border px-4 py-2"
                    >
                        Back to Matches
                    </Link>
                </div>

            </div>
        );
    }

    if (offlineRecovery && !loadState.loading && !loadState.error) {
        return (
            <div className="spl-card p-5 space-y-3">
                <h2 className="font-bold text-amber-500">Offline draft available</h2>
                <p>Cached match versions are not verified online. Continue locally only; synchronization requires official version checks.</p>
                <button type="button" className="rounded-xl bg-green-600 px-4 py-2 text-white"
                    onClick={() => setStartup({draft: loadState.draft})}>Resume offline scoring</button>
                <button type="button" className="rounded-xl border px-4 py-2"
                    onClick={() => downloadDraft(loadState.draft)}>Download local draft</button>
            </div>
        );
    }

    if (
        loadState.loading ||
        !versionsAligned ||
        recovery === "waiting" ||
        !loadState.draft
    ) {
        return (
            <div className="spl-card p-5 space-y-3">

                <h2 className="font-bold">
                    {loadState.loading
                        ? "Checking local scoring storage..."
                        : "Waiting for the official match and scorecard versions..."}
                </h2>

                {loadState.draft && (
                    <button
                        type="button"
                        className="rounded-xl border px-4 py-2"
                        onClick={() => downloadDraft(loadState.draft)}
                    >
                        Download pending local draft
                    </button>
                )}

                <Link to="/matches">
                    Back to Matches
                </Link>

            </div>
        );
    }

    return (
        <div className="spl-card p-5 space-y-4">

            <h2 className="text-xl font-bold text-amber-500">
                {recovery === "recoverable"
                    ? "Unsynchronized local score found"
                    : "Local score conflicts with the official match"}
            </h2>

            <p>
                {recovery === "recoverable"
                    ? "The official versions match the saved draft. You can resume it for synchronization."
                    : "The official match changed after this draft was saved, or it is no longer editable. No automatic merge will be attempted."}
            </p>

            <p className="text-sm">
                Draft cloud version: {loadState.draft.baseCloudVersion}
                {" · "}
                Current cloud version: {cloudVersion}
            </p>

            <p className="text-sm">
                Saved locally: {loadState.draft.updatedAt}
            </p>

            <div className="flex flex-wrap gap-3">

                <button
                    type="button"
                    className="rounded-xl border px-4 py-2"
                    onClick={() => downloadDraft(loadState.draft)}
                >
                    Download local draft
                </button>

                {recovery === "recoverable" && (
                    <button
                        type="button"
                        className="rounded-xl bg-green-600 px-4 py-2 text-white"
                        onClick={() => setStartup({
                            draft: loadState.draft
                        })}
                    >
                        Resume saved draft
                    </button>
                )}

                {recovery === "conflict" && (
                    <button
                        type="button"
                        className="rounded-xl border border-red-500 px-4 py-2 text-red-500"
                        disabled={discarding}
                        onClick={discardLocalDraft}
                    >
                        {discarding
                            ? "Discarding..."
                            : "Discard local draft"}
                    </button>
                )}

                <Link
                    to="/matches"
                    className="rounded-xl border px-4 py-2"
                >
                    Back to Matches
                </Link>

            </div>

        </div>
    );
}
