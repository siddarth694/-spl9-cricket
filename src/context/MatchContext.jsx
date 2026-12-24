import {useSeason} from "./SeasonContext.jsx";
import {archiveData} from "../archive/data.js";
import { replacementId, assertReplacementEligible } from "../utils/replacementMatch.js";
import { administrativeResult } from "../utils/administrativeResult.js";
import { SEASON_NUMBER, SEASON_ID, assertSeason } from "../utils/season.js";
import {
    createContext,
    useContext,
    useEffect,
    useRef,
    useState
} from "react";

import {
    collection,
    doc,
    query,
    where,
    onSnapshot,
    runTransaction,
    serverTimestamp
} from "firebase/firestore";

import {
    auth,
    db,
    ADMIN_UID
} from "../firebase";

import { useAuth } from "./AuthContext";
import { useAuction } from "./AuctionContext";
import { useTournament } from "./TournamentContext";

import {
    MATCH_TOURNAMENT_ID,
    createMatchRecord,
    validateMatchDraft,
    validateScheduleConflict,
    validateReason,
    generateRoundRobin,
    sortMatches
} from "../utils/matchUtils";

const MatchContext = createContext(null);

const matchesCollection = collection(
    db,
    "matches"
);

export function MatchProvider({ children }) {

    const {
        isAdmin,
        authLoading
    } = useAuth();

    const {
        data,
        databaseReady
    } = useAuction();

    const {
        initialized,
        tournament,
        syncError: tournamentError,
        isLive: tournamentLive
    } = useTournament();

    const teams = data?.teams || [];

    const [matches, setMatches] = useState([]);

    const [loading, setLoading] = useState(true);

    const [saving, setSaving] = useState(false);

    const [isLive, setIsLive] = useState(false);

    const [syncError, setSyncError] = useState("");

    const savingRef = useRef(false);

    useEffect(() => {

        const matchesQuery = query(
            matchesCollection,
            where(
                "tournamentId",
                "==",
                MATCH_TOURNAMENT_ID
            )
        );

        const unsubscribe = onSnapshot(
            matchesQuery,

            {
                includeMetadataChanges: true
            },

            snapshot => {

                const records = snapshot.docs.map(
                    item => ({
                        ...item.data(),
                        id: item.id
                    })
                );

                setMatches(
                    sortMatches(records)
                );

             setIsLive(
    !snapshot.metadata.fromCache &&
    !snapshot.metadata.hasPendingWrites
);
                setSyncError("");
                setLoading(false);
            },

            error => {

                console.error(
                    "Match synchronization failed:",
                    error
                );

                setSyncError(error.message);
                setIsLive(false);
                setLoading(false);
            }
        );

        return unsubscribe;

    }, []);

    function requireAdmin() {

        if (
            authLoading ||
            !isAdmin ||
            auth.currentUser?.uid !== ADMIN_UID
        ) {
            throw new Error(
                "Administrator access required."
            );
        }

        if (
            loading ||
            syncError ||
            !isLive
        ) {
            throw new Error(
                "A live match database connection is required."
            );
        }

        if (
            !initialized ||
            tournamentError ||
            !tournamentLive
        ) {
            throw new Error(
                "Tournament settings must be initialized and synchronized."
            );
        }

        if (!databaseReady) {
            throw new Error(
                "Auction team data is unavailable."
            );
        }

        if (savingRef.current) {
            throw new Error(
                "Another operation is in progress."
            );
        }
    }

    async function executeWrite(operation) {

        requireAdmin();

        savingRef.current = true;

        setSaving(true);

        try {

            return await operation();

        } finally {

            savingRef.current = false;

            setSaving(false);
        }
    }

    async function createMatch(draft) {

        return executeWrite(async () => {

            const prepared = validateMatchDraft(
                draft,
                teams
            );

            validateScheduleConflict(
                prepared,
                matches
            );

            const id = crypto.randomUUID();

            const reference = doc(
                matchesCollection,
                id
            );

            const record = createMatchRecord(
                id,
                prepared
            );

            await runTransaction(
                db,
                async transaction => {

                    const snapshot =
                        await transaction.get(reference);

                    if (snapshot.exists()) {
                        throw new Error(
                            "Match already exists."
                        );
                    }

                    transaction.set(reference, {
                        ...record,

                        createdAt: serverTimestamp(),

                        updatedAt: serverTimestamp(),

                        updatedBy: auth.currentUser.uid
                    });
                }
            );

            return id;
        });
    }

    async function updateExistingMatch(
        id,
        expectedVersion,
        action,
        prepareChanges
    ) {

        return executeWrite(async () => {

            const reference = doc(
                matchesCollection,
                id
            );

            await runTransaction(
                db,
                async transaction => {

                    const snapshot =
                        await transaction.get(reference);

                    if (!snapshot.exists()) {
                        throw new Error(
                            "Match no longer exists."
                        );
                    }

                    const current = snapshot.data();
                    assertSeason(current.season);
                    if (current.tournamentId !== SEASON_ID) throw new Error("Match belongs to another season");

                    if (
                        current.version !== expectedVersion
                    ) {
                        throw new Error(
                            "This match was updated on another device. Reload and try again."
                        );
                    }

                    if (
                        ![
                            "scheduled",
                            "postponed"
                        ].includes(current.status)
                    ) {
                        throw new Error(
                            "This match cannot be modified."
                        );
                    }

                    if (
                        current.history.length >= 200
                    ) {
                        throw new Error(
                            "Match history limit reached."
                        );
                    }

                    const {
                        changes,
                        reason
                    } = prepareChanges(current);

                    const next = {
                        ...current,
                        ...changes
                    };

                    const historyEntry = {

                        id: crypto.randomUUID(),

                        action,

                        reason,

                        date: new Date().toISOString(),

                        updatedBy: auth.currentUser.uid,

                        previous: {
                            matchNumber: current.matchNumber,
                            title: current.title,
                            teamAId: current.teamAId,
                            teamBId: current.teamBId,
                            stage: current.stage,
                            status: current.status,
                            scheduledAt: current.scheduledAt,
                            durationMinutes: current.durationMinutes ?? 90,
                            venue: current.venue,
                            notes: current.notes
                        },

                        next: {
                            matchNumber: next.matchNumber,
                            title: next.title,
                            teamAId: next.teamAId,
                            teamBId: next.teamBId,
                            stage: next.stage,
                            status: next.status,
                            scheduledAt: next.scheduledAt,
                            durationMinutes: next.durationMinutes ?? 90,
                            venue: next.venue,
                            result: next.result ?? null,
                            notes: next.notes
                        }
                    };

                    transaction.update(reference, {

                        ...changes,

                        version: current.version + 1,

                        history: [
                            ...current.history,
                            historyEntry
                        ],

                        updatedAt: serverTimestamp(),

                        updatedBy: auth.currentUser.uid
                    });
                }
            );
        });
    }

    async function editMatch(
        id,
        expectedVersion,
        draft,
        reason
    ) {

        return updateExistingMatch(
            id,
            expectedVersion,
            "edited",

            current => {

                if (current.status !== "scheduled") {
                    throw new Error(
                        "Reschedule postponed matches instead."
                    );
                }

                const prepared = validateMatchDraft(
                    draft,
                    teams
                );

                if (
                    prepared.scheduledAt !== current.scheduledAt ||
                    prepared.venue !== current.venue
                ) {
                    throw new Error(
                        "Use Reschedule to change the date, time or venue."
                    );
                }

                validateScheduleConflict(
                    prepared,
                    matches,
                    id
                );

                return {
                    changes: prepared,
                    reason: validateReason(reason)
                };
            }
        );
    }

    async function postponeMatch(
        id,
        expectedVersion,
        reason
    ) {

        return updateExistingMatch(
            id,
            expectedVersion,
            "postponed",

            current => {

                if (
                    !tournament.interruptionRules.allowReschedule
                ) {
                    throw new Error(
                        "Rescheduling is disabled in tournament rules."
                    );
                }

                if (current.status !== "scheduled") {
                    throw new Error(
                        "Only scheduled matches can be postponed."
                    );
                }

                return {

                    changes: {
                        status: "postponed"
                    },

                    reason: validateReason(reason)
                };
            }
        );
    }

    async function rescheduleMatch(
        id,
        expectedVersion,
        draft,
        reason
    ) {

        return updateExistingMatch(
            id,
            expectedVersion,
            "rescheduled",

            current => {

                if (
                    !tournament.interruptionRules.allowReschedule
                ) {
                    throw new Error(
                        "Rescheduling is disabled in tournament rules."
                    );
                }

                const prepared = validateMatchDraft(
                    {
                        ...draft,

                        matchNumber: current.matchNumber,

                        teamAId: current.teamAId,

                        teamBId: current.teamBId,

                        stage: current.stage,

                        title: current.title,

                        notes: current.notes
                    },
                    teams
                );

                validateScheduleConflict(
                    prepared,
                    matches,
                    id
                );

                return {

                    changes: {
                        scheduledAt: prepared.scheduledAt,
                        durationMinutes: prepared.durationMinutes,
                        venue: prepared.venue,
                        status: "scheduled"
                    },

                    reason: validateReason(reason)
                };
            }
        );
    }

    async function cancelMatch(
        id,
        expectedVersion,
        reason
    ) {

        return updateExistingMatch(
            id,
            expectedVersion,
            "cancelled",

            () => ({

                changes: {
                    status: "cancelled"
                },

                reason: validateReason(reason)
            })
        );
    }

    async function createReplacementMatch(originalId, expectedVersion, draft) {
        return executeWrite(async () => {
            const id = replacementId(originalId);
            const originalRef = doc(matchesCollection, originalId);
            const replacementRef = doc(matchesCollection, id);
            await runTransaction(db, async transaction => {
                const originalSnapshot = await transaction.get(originalRef);
                const replacementSnapshot = await transaction.get(replacementRef);
                if (!originalSnapshot.exists() || replacementSnapshot.exists()) throw new Error("Original missing or replacement already exists.");
                const original = originalSnapshot.data();
                assertSeason(original.season);
                if (original.tournamentId !== SEASON_ID) throw new Error("Wrong season.");
                assertReplacementEligible(original, expectedVersion);
                const prepared = validateMatchDraft({...draft, teamAId: original.teamAId, teamBId: original.teamBId, stage: original.stage}, teams);
                validateScheduleConflict(prepared, matches);
                transaction.set(replacementRef, {...createMatchRecord(id, prepared, "replacement"), replacementOf: originalId, createdAt: serverTimestamp(), updatedAt: serverTimestamp(), updatedBy: auth.currentUser.uid});
            });
            return id;
        });
    }

    async function finalizeAdministrativeMatch(id, expectedVersion, input, reason) {
        return updateExistingMatch(id, expectedVersion, "administrative-result", current => {
            const result = administrativeResult(current, input, reason);
            return {changes: {status: result.type === "win" ? "completed" : "noResult", result}, reason: result.reason};
        });
    }

    function previewRoundRobin(options) {

        return generateRoundRobin(
            teams,
            options,
            matches
        );
    }

    async function createRoundRobin(options) {

        return executeWrite(async () => {

            const fixtures = generateRoundRobin(
                teams,
                options,
                matches
            );

            if (fixtures.length > 100) {
                throw new Error(
                    "Maximum 100 fixtures per generation."
                );
            }

            await runTransaction(
                db,
                async transaction => {

                    const references = fixtures.map(
                        fixture => doc(
                            matchesCollection,
                            fixture.id
                        )
                    );

                    // All transaction reads happen
                    // before any writes.

                    const snapshots = await Promise.all(
                        references.map(
                            reference =>
                                transaction.get(reference)
                        )
                    );

                    if (
                        snapshots.some(
                            snapshot => snapshot.exists()
                        )
                    ) {
                        throw new Error(
                            "Round-robin fixtures already exist. Duplicate generation blocked."
                        );
                    }

                    fixtures.forEach(
                        (fixture, index) => {

                            transaction.set(
                                references[index],
                                {
                                    ...fixture,

                                    createdAt:
                                        serverTimestamp(),

                                    updatedAt:
                                        serverTimestamp(),

                                    updatedBy:
                                        auth.currentUser.uid
                                }
                            );
                        }
                    );
                }
            );

            return fixtures.length;
        });
    }

    return (

        <MatchContext.Provider
            value={{

                matches,
                teams,
                loading,
                saving,
                isLive,
                syncError,
                isAdmin,

                tournamentReady: initialized,

                createMatch,
                editMatch,
                postponeMatch,
                rescheduleMatch,
                cancelMatch,
                finalizeAdministrativeMatch,
                createReplacementMatch,

                previewRoundRobin,
                createRoundRobin
            }}
        >

            {children}

        </MatchContext.Provider>
    );
}

export function useMatches() {

    const {archive,season}=useSeason();
    const context = useContext(MatchContext);

    if (!context) {
        throw new Error(
            "useMatches must be used inside MatchProvider."
        );
    }

    if(archive){const d=archiveData(season.number);return {...context,matches:d.matches,teams:d.teams,loading:false,saving:false,isLive:true,syncError:"",isAdmin:false,tournamentReady:false};}
    return context;
}

export default MatchProvider;