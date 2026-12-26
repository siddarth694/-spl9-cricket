import { scoringIdentity, writeScoringLock } from "./scoringLock.js";
import { assertScoreVersions } from "./reliability.js";
import {automaticAwardResult} from './matchAward.js';
import { makeCompactLive } from './compactLive.js';
import { liveAdministrativeResult } from "./liveAdministrativeResult.js";
import { SEASON_ID, SEASON_WRITABLE, assertSeason } from "./season.js";

import {
    doc,
    onSnapshot,
    runTransaction,
    serverTimestamp
} from "firebase/firestore";

import {
    auth,
    db,
    ADMIN_UID, MANAGER_UID
} from "../firebase";

import {
    replayValidatedEvents
} from "./scoringValidation";

function requireAdmin(scoring = false) {
    if (!SEASON_WRITABLE || !(scoring ? [ADMIN_UID, MANAGER_UID] : [ADMIN_UID]).includes(auth.currentUser?.uid)) {
        throw new Error("Administrator access required.");
    }
}

function scoreRef(matchId) {
    return doc(db, "scorecards", matchId);
}

export function subscribeScorecard(
    matchId,
    onData,
    onError
) {
    return onSnapshot(
        scoreRef(matchId),
        { includeMetadataChanges: true },

        snapshot => {
            onData({
                data: snapshot.exists()
                    ? snapshot.data()
                    : null,

                live:
                    !snapshot.metadata.fromCache &&
                    !snapshot.metadata.hasPendingWrites
            });
        },

        onError
    );
}

function validateSession(match, session) {

    if (
        !session?.state ||
        !Array.isArray(session.events)
    ) {
        throw new Error(
            "Invalid scoring session. Event history is missing."
        );
    }

    if (session.state.matchId !== match.id) {
        throw new Error(
            "Scoring session belongs to another match."
        );
    }

    const ids = session.events.map(
        event => event.id
    );

    if (
        ids.some(
            id => typeof id !== "string" || !id
        ) ||
        new Set(ids).size !== ids.length
    ) {
        throw new Error(
            "Missing or duplicate event IDs."
        );
    }

    const replay = replayValidatedEvents(
        match,
        session.events
    );

    if (!replay.success) {
        throw new Error(
            replay.message ||
            "Invalid scoring history."
        );
    }

    // Support the successful replay response.
    const validatedEvents = Array.isArray(replay.events)
        ? replay.events
        : replay.validatedEvents;

    if (
        !replay.state ||
        !Array.isArray(validatedEvents)
    ) {
        throw new Error(
            "Replay did not return a valid scoring session."
        );
    }

    if (
        validatedEvents.length !== session.events.length ||
        validatedEvents.some(
            (event, index) =>
                event.id !== session.events[index].id
        )
    ) {
        throw new Error(
            "Replay returned inconsistent event history."
        );
    }

    return {
        state: replay.state,
        events: validatedEvents
    };
}

export async function saveScorecard({
    matchId,
    expectedVersion,
    expectedMatchVersion,
    payload
}) {

    requireAdmin(true);

    if (!payload?.regularSession) {
        throw new Error("Scoring payload is missing.");
    }

    const identity = await scoringIdentity();
    const reference = scoreRef(matchId);

    const matchReference = doc(
        db,
        "matches",
        matchId
    );

    return runTransaction(
        db,

        async transaction => {

            requireAdmin(true);

            const matchSnapshot =
                await transaction.get(matchReference);

            const scoreSnapshot =
                await transaction.get(reference);

            if (!matchSnapshot.exists()) {
                throw new Error("Match not found.");
            }

            const match = {
                ...matchSnapshot.data(),
                id: matchId
            };

            assertSeason(match.season);
            if (match.tournamentId !== SEASON_ID) throw new Error("Match belongs to another season");
            const currentVersion =
                scoreSnapshot.exists()
                    ? scoreSnapshot.data().version
                    : 0;

            assertScoreVersions(match, currentVersion, expectedVersion, expectedMatchVersion);

            if (
                ![
                    "live",
                    "interrupted"
                ].includes(match.status)
            ) {
                throw new Error(
                    "Match is not available for scoring."
                );
            }

            if (
                !match.playingXI ||
                !match.toss ||
                !match.rulesSnapshot
            ) {
                throw new Error(
                    "Match setup is incomplete."
                );
            }

            if (scoreSnapshot.exists()) {

                const previousPayload = JSON.parse(
                    scoreSnapshot.data().sessionJson
                );

                if (previousPayload.finalization?.confirmed) {
                    throw new Error(
                        "Match is officially ended and locked."
                    );
                }
            }

            const setup=payload.setupCorrection;
            const canonical=v=>JSON.stringify(v,(_k,x)=>x && typeof x==="object" && !Array.isArray(x)?Object.fromEntries(Object.keys(x).sort().map(k=>[k,x[k]])):x);
            const changed=setup && (canonical(setup.playingXI)!==canonical(match.playingXI)||canonical(setup.toss)!==canonical(match.toss));
            if(changed && (!['not-initialized','awaiting-openers'].includes(match.scoringStatus)||payload.regularSession.events.length||payload.superOverSession|| (scoreSnapshot.exists() && JSON.parse(scoreSnapshot.data().sessionJson).regularSession.events.length))) throw Error('Setup correction requires an empty scoring history.');
            const correctedMatch=changed?{...match,playingXI:setup.playingXI,toss:setup.toss}:match;
            const regularSession = validateSession(
                correctedMatch,
                payload.regularSession
            );

            const cleanPayload = {
                ...payload,
                regularSession
            };

            const superSession =
                cleanPayload.superOverSession;

            if (superSession) {

                if (
                    superSession.parentMatchId !== matchId ||
                    regularSession.state.status !== "tied"
                ) {
                    throw new Error(
                        "Invalid Super Over parent."
                    );
                }

                const validated = validateSession(
                    superSession.match,
                    superSession
                );

                cleanPayload.superOverSession = {
                    ...superSession,
                    ...validated
                };
            }

            const regularState =
                regularSession.state;

            const superState =
                cleanPayload.superOverSession?.state;

            let result = null;

            if (superState?.status === "completed") {

                if (!superState.result) {
                    throw new Error(
                        "Super Over result is missing."
                    );
                }

                result = {
                    ...superState.result,
                    ...(regularState.result?.dls ? {dls: regularState.result.dls} : {}),
                    decidedBy: "super-over",
                    round: superSession.round
                };

            } else if (
                cleanPayload.tieDecision?.action ===
                    "declare-tie"
            ) {

                result = {
                    type: "tie",
                    ...(regularState.result?.dls ? {dls: regularState.result.dls} : {}),
                    decidedBy: "super-over"
                };

            } else if (
                regularState.status === "completed"
            ) {

                result = regularState.result;

            } else if (
                regularState.status === "tied" &&
                match.rulesSnapshot.pointsRules
                    .tieResolution === "shared"
            ) {

                result = regularState.result;
            }

            if (cleanPayload.finalization?.administrative) {
                if (!cleanPayload.finalization.confirmed || superSession || cleanPayload.tieDecision) throw new Error("Invalid administrative finalization.");
                result = liveAdministrativeResult(regularState, cleanPayload.finalization.administrative);
            }
            const provisionalResult = result;

            if (cleanPayload.finalization?.confirmed) {

                if (!provisionalResult) {
                    throw new Error(
                        "Cannot finalize an unresolved match."
                    );
                }

                result = automaticAwardResult(regularSession, provisionalResult);
                cleanPayload.finalization = {
                    confirmed: true,
                    confirmedAt: new Date().toISOString(),
                    confirmedBy: auth.currentUser.uid,
                    result
                };

            } else {

                cleanPayload.finalization = null;

                // Match remains live until End Match.
                result = null;
            }

            const activeState =
                superState || regularState;

            const status = result
                ? result.type === "no-result"
                    ? "noResult"
                    : "completed"
                : activeState.status === "suspended"
                    ? "interrupted"
                    : "live";

            const sessionJson =
                JSON.stringify(cleanPayload);

            // Verify the serialized data before writing.
            const verification =
                JSON.parse(sessionJson);

            if (
                !verification.regularSession?.state ||
                !Array.isArray(
                    verification.regularSession.events
                )
            ) {
                throw new Error(
                    "Serialization failed. Score was not saved."
                );
            }

            if (
                verification.superOverSession &&
                !Array.isArray(
                    verification.superOverSession.events
                )
            ) {
                throw new Error(
                    "Super Over serialization failed."
                );
            }

            const bytes = new TextEncoder()
                .encode(sessionJson).length;

            if (bytes > 750000) {
                throw new Error(
                    "Scorecard storage limit reached. Archive required."
                );
            }

            const version =
                currentVersion + 1;

            const adminUid =
                auth.currentUser.uid;

            writeScoringLock(transaction, matchId, identity);
            transaction.set(reference, {
                schemaVersion: 1,
                matchId,
                version,
                sessionJson,
                status,
                result,
                updatedBy: adminUid,
                updatedAt: serverTimestamp()
            });

            transaction.update(
                matchReference,
                {
                    ...(changed ? {playingXI:correctedMatch.playingXI,toss:correctedMatch.toss} : {}),
                    status,
                    scoringStatus:
                        activeState.status,
                    scoringVersion: version,
                    compactLive: makeCompactLive(cleanPayload, version),
                    result,
                    version: match.version + 1,
                    updatedBy: adminUid,
                    updatedAt: serverTimestamp()
                }
            );

            if (result) {

                transaction.set(
                    doc(
                        db,
                        "matches",
                        matchId,
                        "lifecycle",
                        String(version)
                    ),
                    {
                        schemaVersion: 1,
                        matchId,
                        version,
                        action: "finalize",
                        reason: result.administrativeOutcome ? result.reason : "Official match finalization",
                        result,
                        sessionJson,
                        recordedBy: adminUid,
                        recordedAt: serverTimestamp()
                    }
                );
            }

            return version;
        }
    );
}


// MATCH_REOPENING_786

export async function reopenFinalizedMatch({
    matchId,
    expectedVersion,
    reason
}) {

    requireAdmin();

    const cleanReason = String(reason ?? "").trim();

    if (
        cleanReason.length < 3 ||
        cleanReason.length > 500
    ) {
        throw new Error("Invalid reopening reason.");
    }

    const identity = await scoringIdentity();
    const reference = scoreRef(matchId);

    const matchReference = doc(
        db,
        "matches",
        matchId
    );

    return runTransaction(db, async transaction => {

        requireAdmin();

        const matchSnapshot =
            await transaction.get(matchReference);

        const scoreSnapshot =
            await transaction.get(reference);

        if (
            !matchSnapshot.exists() ||
            !scoreSnapshot.exists()
        ) {
            throw new Error("Match or scorecard not found.");
        }

        const match = matchSnapshot.data();
        assertSeason(match.season);
        if (match.tournamentId !== SEASON_ID) throw new Error("Match belongs to another season");
        const score = scoreSnapshot.data();

        if (
            score.version !== expectedVersion ||
            match.scoringVersion !== expectedVersion
        ) {
            throw new Error(
                "Match changed on another device. Reload first."
            );
        }

        if (
            !["completed", "noResult"].includes(match.status) ||
            score.status !== match.status ||
            !match.result ||
            JSON.stringify(score.result) !==
                JSON.stringify(match.result)
        ) {
            throw new Error(
                "Match is not consistently finalized."
            );
        }

        const payload = JSON.parse(score.sessionJson);

        if (
            !payload.regularSession?.state ||
            !Array.isArray(payload.regularSession.events)
        ) {
            throw new Error("Invalid saved scoring history.");
        }

        validateSession(
            { ...match, id: matchId },
            payload.regularSession
        );

        if (payload.superOverSession) {
            validateSession(
                payload.superOverSession.match,
                payload.superOverSession
            );
        }

        const version = score.version + 1;
        const adminUid = auth.currentUser.uid;

        const auditReference = doc(
            db,
            "matches",
            matchId,
            "lifecycle",
            String(version)
        );

        // Preserve the original official scorecard.
        transaction.set(auditReference, {
            schemaVersion: 1,
            matchId,
            version,
            action: "reopen",
            reason: cleanReason,
            result: score.result,
            sessionJson: score.sessionJson,
            recordedBy: adminUid,
            recordedAt: serverTimestamp()
        });

        // Preserve all deliveries and Super Over rounds.
        // Remove only the official finalization flag.
        const reopenedPayload = {
            ...payload,
            finalization: null
        };

        writeScoringLock(transaction, matchId, identity);
            transaction.set(reference, {
            ...score,
            version,
            sessionJson: JSON.stringify(reopenedPayload),
            status: "live",
            result: null,
            updatedBy: adminUid,
            updatedAt: serverTimestamp()
        });

        transaction.update(matchReference, {
            status: "live",
            result: null,
            scoringVersion: version,
            compactLive: makeCompactLive(reopenedPayload, version),
            version: match.version + 1,
            updatedBy: adminUid,
            updatedAt: serverTimestamp()
        });

        return version;
    });
}
