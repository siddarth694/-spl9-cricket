import { scoringIdentity, writeScoringLock } from "../utils/scoringLock.js";
import { SEASON_NUMBER, SEASON_ID, assertSeason } from "../utils/season.js";
import {
    createContext,
    useContext,
    useState,
    useRef
} from "react";

import {
    doc,
    runTransaction,
    serverTimestamp
} from "firebase/firestore";

import {
    auth,
    db,
    ADMIN_UID, MANAGER_UID,
    auctionRef
} from "../firebase";

import { useAuth } from "./AuthContext";
import { useAuction } from "./AuctionContext";
import { useTournament } from "./TournamentContext";
import { useMatches } from "./MatchContext";

import {
    buildMatchSetup
} from "../utils/matchSetup";

const MatchSetupContext = createContext(null);

function getCloudSquad(auction, teamId) {

    const players = auction.players || [];
    const transactions = auction.transactions || [];

    return transactions

        .filter(transaction =>
            Number(transaction.teamId) === Number(teamId) &&
            ["Sold", "Retained"].includes(
                transaction.type || "Sold"
            )
        )

        .map(transaction =>
            players.find(
                player => player.id === transaction.playerId
            )
        )

        .filter(Boolean);
}

export function MatchSetupProvider({ children }) {

    const {
        canScore,
        authLoading
    } = useAuth();

    const auction = useAuction();

    const tournamentContext = useTournament();

    const matchesContext = useMatches();

    const [starting, setStarting] = useState(false);

    const startingRef = useRef(false);

    function requireAdmin() {

        if (
            authLoading ||
            !canScore ||
            ![ADMIN_UID, MANAGER_UID].includes(auth.currentUser?.uid)
        ) {
            throw new Error(
                "Administrator access is required."
            );
        }

        if (
            !auction.databaseReady ||
            !auction.isLive ||
            auction.syncError ||
            auction.saving
        ) {
            throw new Error(
                "The auction database is not ready."
            );
        }

        if (
            !tournamentContext.initialized ||
            !tournamentContext.isLive ||
            tournamentContext.syncError ||
            tournamentContext.saving
        ) {
            throw new Error(
                "Tournament settings are unavailable."
            );
        }

        if (
            !matchesContext.isLive ||
            matchesContext.syncError ||
            matchesContext.saving
        ) {
            throw new Error(
                "Match database is unavailable."
            );
        }

        if (startingRef.current) {
            throw new Error(
                "A match is already being started."
            );
        }
    }

    async function startMatch({
        matchId,
        expectedMatchVersion,
        expectedTournamentVersion,
        expectedAuctionVersion,
        draft
    }) {

        requireAdmin();

        startingRef.current = true;
        setStarting(true);

        try {

            const matchRef = doc(
                db,
                "matches",
                matchId
            );

            const tournamentRef = doc(
                db,
                "tournaments",
                SEASON_ID
            );

            const identity = await scoringIdentity();
            await runTransaction(
                db,
                async transaction => {

                    const matchDocument =
                        await transaction.get(matchRef);

                    const tournamentDocument =
                        await transaction.get(tournamentRef);

                    const auctionDocument =
                        await transaction.get(auctionRef);

                    if (
                        !matchDocument.exists() ||
                        !tournamentDocument.exists() ||
                        !auctionDocument.exists()
                    ) {
                        throw new Error(
                            "Required match data is missing."
                        );
                    }

                    const match = matchDocument.data();

                    const tournamentData =
                        tournamentDocument.data();

                    const auctionData =
                        auctionDocument.data();
                    assertSeason(match.season);
                    assertSeason(tournamentData.settings.season);
                    assertSeason(auctionData.settings.season);
                    if (match.tournamentId !== SEASON_ID) throw new Error("Match belongs to another season");

                    if (
                        match.version !== expectedMatchVersion
                    ) {
                        throw new Error(
                            "Match details changed. Reload the setup."
                        );
                    }

                    if (
                        tournamentData.version !==
                        expectedTournamentVersion
                    ) {
                        throw new Error(
                            "Tournament rules changed. Reload the setup."
                        );
                    }

                    if (
                        auctionData.version !==
                        expectedAuctionVersion
                    ) {
                        throw new Error(
                            "Auction squads changed. Reload the setup."
                        );
                    }

                    if (match.status !== "scheduled") {
                        throw new Error(
                            "This match is no longer scheduled."
                        );
                    }

                    if (
                        match.rulesSnapshot !== null ||
                        match.playingXI !== null ||
                        match.toss !== null
                    ) {
                        throw new Error(
                            "This match already contains setup data."
                        );
                    }

                    if ((match.history || []).length >= 200) {
                        throw new Error(
                            "Match history limit reached."
                        );
                    }

                    const teamA = auctionData.teams.find(
                        team => team.id === match.teamAId
                    );

                    const teamB = auctionData.teams.find(
                        team => team.id === match.teamBId
                    );

                    const squadA = getCloudSquad(
                        auctionData,
                        match.teamAId
                    );

                    const squadB = getCloudSquad(
                        auctionData,
                        match.teamBId
                    );

                    const setup = buildMatchSetup({
                        match,
                        tournament: tournamentData.settings,
                        tournamentVersion:
                            tournamentData.version,
                        draft,
                        teamA,
                        teamB,
                        squadA,
                        squadB
                    });

                    const historyEntry = {
                        id: crypto.randomUUID(),
                        action: "started",
                        reason: "Pre-match setup completed",
                        date: new Date().toISOString(),
                        updatedBy: auth.currentUser.uid,

                        previous: {
                            status: match.status,
                            scheduledAt: match.scheduledAt,
                            venue: match.venue
                        },

                        next: {
                            status: "live",
                            scheduledAt: match.scheduledAt,
                            venue: match.venue
                        }
                    };

                    writeScoringLock(transaction, matchRef.id, identity);
                    transaction.update(matchRef, {

                        ...setup,

                        status: "live",

                        version: match.version + 1,

                        setupVersion: 1,

                        startedAt: serverTimestamp(),

                        startedBy: auth.currentUser.uid,

                        scoringStatus: "not-initialized",

                        history: [
                            ...(match.history || []),
                            historyEntry
                        ],

                        updatedAt: serverTimestamp(),

                        updatedBy: auth.currentUser.uid
                    });
                }
            );

            return true;

        } finally {

            startingRef.current = false;
            setStarting(false);
        }
    }

    return (

        <MatchSetupContext.Provider
            value={{
                starting,
                startMatch
            }}
        >

            {children}

        </MatchSetupContext.Provider>
    );
}

export function useMatchSetup() {

    const context = useContext(
        MatchSetupContext
    );

    if (!context) {
        throw new Error(
            "useMatchSetup must be used inside MatchSetupProvider."
        );
    }

    return context;
}

export default MatchSetupProvider;