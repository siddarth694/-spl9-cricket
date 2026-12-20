import { SEASON_NUMBER, SEASON_ID, assertSeason } from "../utils/season.js";
import {
    createContext,
    useContext,
    useEffect,
    useRef,
    useState
} from "react";

import {
    doc,
    onSnapshot,
    runTransaction,
    serverTimestamp
} from "firebase/firestore";

import {
    auth,
    db,
    ADMIN_UID
} from "../firebase.js";

import { useAuth } from "./AuthContext.jsx";

import {
    TOURNAMENT_ID,
    SCHEMA_VERSION,
    createDefaultTournament,
    normalizeTournament,
    validateTournament,
    createMatchRulesSnapshot
} from "../utils/tournamentRules.js";

const TournamentContext = createContext(null);

const tournamentRef = doc(
    db,
    "tournaments",
    TOURNAMENT_ID
);

export function TournamentProvider({ children }) {

    const {
        isAdmin,
        authLoading
    } = useAuth();

    const [tournament, setTournament] = useState(
        createDefaultTournament
    );

    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [initialized, setInitialized] = useState(false);
    const [isLive, setIsLive] = useState(false);
    const [syncError, setSyncError] = useState("");
    const [version, setVersion] = useState(null);

    const savingRef = useRef(false);

    // LIVE TOURNAMENT SYNCHRONIZATION

    useEffect(() => {

        const unsubscribe = onSnapshot(
            tournamentRef,

            { includeMetadataChanges: true },

            snapshot => {

                try {

                    setSyncError("");

                    setIsLive(
                        !snapshot.metadata.fromCache
                    );

                    if (snapshot.exists()) {

                        const cloudData = snapshot.data();

                        if (
                            !cloudData.settings ||
                            cloudData.schemaVersion !== SCHEMA_VERSION ||
                            !Number.isSafeInteger(cloudData.version) ||
                            cloudData.version < 1
                        ) {
                            throw new Error(
                                "Invalid tournament database structure."
                            );
                        }

                        assertSeason(cloudData.settings.season);
                        validateTournament(
                            cloudData.settings
                        );

                       const normalized =
    normalizeTournament(
        cloudData.settings
    );

validateTournament(normalized);

                        setTournament(normalized);
                        setVersion(cloudData.version);
                        setInitialized(true);

                    } else {

                        setTournament(
                            createDefaultTournament()
                        );

                        setVersion(null);
                        setInitialized(false);
                    }

                } catch (error) {

                    setSyncError(error.message);
                    setIsLive(false);

                } finally {

                    setLoading(false);
                }
            },

            error => {

                console.error(
                    "Tournament synchronization:",
                    error
                );

                setSyncError(
                    error.message ||
                    "Tournament synchronization failed."
                );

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

        if (loading) {
            throw new Error(
                "Tournament settings are loading."
            );
        }

        if (syncError) {
            throw new Error(syncError);
        }

        if (!isLive) {
            throw new Error(
                "Live Firebase connection required."
            );
        }

        if (savingRef.current) {
            throw new Error(
                "Another save is already in progress."
            );
        }
    }

    async function saveTournament(
        newSettings,
        expectedVersion
    ) {

        requireAdmin();

        assertSeason(newSettings.season);
        const prepared = normalizeTournament(
            newSettings
        );

        prepared.name = prepared.name.trim();

        prepared.shortName =
            prepared.shortName.trim().toUpperCase();

        validateTournament(prepared);

        if (expectedVersion !== version) {
            throw new Error(
                "Settings changed on another device. Reload the latest settings."
            );
        }

        savingRef.current = true;
        setSaving(true);

        try {

            const nextVersion = await runTransaction(
                db,

                async transaction => {

                    const snapshot =
                        await transaction.get(
                            tournamentRef
                        );

                    const exists = snapshot.exists();

                    const cloudVersion = exists
                        ? snapshot.data().version
                        : null;

                    if (
                        cloudVersion !== expectedVersion
                    ) {
                        throw new Error(
                            "Tournament settings changed on another device. Please reload."
                        );
                    }

                    const next = exists
                        ? cloudVersion + 1
                        : 1;

                    transaction.set(tournamentRef, {
                        settings: prepared,

                        version: next,

                        schemaVersion: SCHEMA_VERSION,

                        updatedAt: serverTimestamp(),

                        updatedBy: auth.currentUser.uid
                    });

                    return next;
                }
            );

            return nextVersion;

        } finally {

            savingRef.current = false;
            setSaving(false);
        }
    }

    function getMatchRules(overrides = {}) {

        if (
            !initialized ||
            loading ||
            syncError
        ) {
            throw new Error(
                "Valid tournament settings are required."
            );
        }

        return createMatchRulesSnapshot(
            tournament,
            overrides,
            version
        );
    }

    return (
        <TournamentContext.Provider
            value={{
                tournament,
                version,
                loading,
                saving,
                initialized,
                isLive,
                syncError,
                isAdmin,
                saveTournament,
                getMatchRules
            }}
        >
            {children}
        </TournamentContext.Provider>
    );
}

export function useTournament() {

    const context = useContext(
        TournamentContext
    );

    if (!context) {
        throw new Error(
            "useTournament must be used inside TournamentProvider."
        );
    }

    return context;
}

export default TournamentProvider;