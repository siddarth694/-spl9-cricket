import {useSeason} from "./SeasonContext.jsx";
import {archiveData} from "../archive/data.js";
import { SEASON_NUMBER, SEASON_ID, assertSeason } from "../utils/season.js";
import {
    createContext,
    useContext,
    useEffect,
    useRef,
    useState
} from "react";

import {
    onSnapshot,
    runTransaction,
    serverTimestamp
} from "firebase/firestore";

import { auth, db, auctionRef, ADMIN_UID } from "../firebase.js";

import { useAuth } from "./AuthContext.jsx";

import {
    initialData,
    normalizeData,
    roles,
    MAX_RETENTIONS,
    getCategoryBasePrice,
    getMinimumBasePrice
} from "../utils/storage.js";

const AuctionContext = createContext(null);

export function AuctionProvider({ children }) {

    const { isAdmin, authLoading } = useAuth();

    const [data, setData] = useState(() =>
        normalizeData(
            JSON.parse(JSON.stringify(initialData))
        )
    );

    const [version, setVersion] = useState(null);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [syncError, setSyncError] = useState("");
    const [databaseReady, setDatabaseReady] = useState(false);
    const [isLive, setIsLive] = useState(false);

    const savingRef = useRef(false);

    // ==========================================
    // LIVE FIRESTORE SYNCHRONIZATION
    // ==========================================

    useEffect(() => {

        const unsubscribe = onSnapshot(
            auctionRef,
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
                            !Array.isArray(cloudData.teams) ||
                            !Array.isArray(cloudData.players) ||
                            !Array.isArray(cloudData.transactions) ||
                            !Number.isSafeInteger(cloudData.version)
                        ) {
                            throw new Error(
                                "Invalid cloud auction data"
                            );
                        }

                        assertSeason(cloudData.settings.season);
                        setData(
                            normalizeData({
                                settings: cloudData.settings,
                                teams: cloudData.teams,
                                players: cloudData.players,
                                transactions: cloudData.transactions
                            })
                        );

                        setVersion(cloudData.version);
                        setDatabaseReady(true);

                    } else {

                        setDatabaseReady(false);
                        setVersion(null);

                        setData(
                            normalizeData(
                                JSON.parse(
                                    JSON.stringify(initialData)
                                )
                            )
                        );
                    }

                } catch (error) {

                    setSyncError(error.message);
                    setDatabaseReady(false);
                    setIsLive(false);

                } finally {

                    setLoading(false);
                }
            },

            error => {

                console.error("Firestore error:", error);

                setSyncError(
                    error.message || "Unable to connect to Firebase"
                );

                setIsLive(false);
                setLoading(false);
            }
        );

        return unsubscribe;

    }, []);

    // ==========================================
    // ADMIN PERMISSION CHECK
    // ==========================================

    function requireAdmin() {

        if (
            authLoading ||
            !isAdmin ||
            auth.currentUser?.uid !== ADMIN_UID
        ) {
            throw new Error(
                "Access denied. Administrator login required."
            );
        }
    }

    // ==========================================
    // PREPARE CLOUD DATA
    // ==========================================

    function prepareCloudData(newData) {

        assertSeason(newData.settings.season);
        const normalized = normalizeData(newData);

        return JSON.parse(
            JSON.stringify({
                settings: normalized.settings,
                teams: normalized.teams,
                players: normalized.players,
                transactions: normalized.transactions
            })
        );
    }

    // ==========================================
    // INITIAL DATABASE CREATION
    // Used only during explicit admin migration
    // ==========================================

    async function initializeDatabase(backupData) {

        requireAdmin();

        if (savingRef.current) {
            throw new Error("Another operation is in progress");
        }

        if (!backupData) {
            throw new Error("Select valid initial auction data");
        }

        const prepared = prepareCloudData(backupData);

        savingRef.current = true;
        setSaving(true);

        try {

            await runTransaction(db, async transaction => {

                const snapshot = await transaction.get(
                    auctionRef
                );

                if (snapshot.exists()) {
                    throw new Error(
                        "Database already exists. Initialization blocked."
                    );
                }

                transaction.set(auctionRef, {
                    ...prepared,
                    version: 1,
                    updatedAt: serverTimestamp()
                });
            });

        } finally {

            savingRef.current = false;
            setSaving(false);
        }
    }

    // ==========================================
    // SAFE CLOUD UPDATE
    // ==========================================

    async function updateData(newData) {

        requireAdmin();

        if (!databaseReady || version === null) {
            throw new Error(
                "Cloud database has not been initialized"
            );
        }

        if (!isLive) {
            throw new Error(
                "Live connection unavailable. Check your internet."
            );
        }

        if (savingRef.current) {
            throw new Error(
                "Another operation is in progress. Please wait."
            );
        }

        const prepared = prepareCloudData(newData);

        const expectedVersion = version;

        savingRef.current = true;
        setSaving(true);

        try {

            await runTransaction(db, async transaction => {

                const snapshot = await transaction.get(
                    auctionRef
                );

                if (!snapshot.exists()) {
                    throw new Error(
                        "Auction database not found"
                    );
                }

                const cloudVersion = snapshot.data().version;

                if (cloudVersion !== expectedVersion) {

                    throw new Error(
                        "Auction data was updated on another device. " +
                        "Wait for synchronization and try again."
                    );
                }

                transaction.set(auctionRef, {
                    ...prepared,
                    version: cloudVersion + 1,
                    updatedAt: serverTimestamp()
                });
            });

        } finally {

            savingRef.current = false;
            setSaving(false);
        }
    }

    // ==========================================
    // CATEGORY BASE PRICES
    // ==========================================

    function getBasePrice(role) {

        return getCategoryBasePrice(
            data.settings,
            role
        );
    }

    function getLowestBasePrice() {

        return getMinimumBasePrice(
            data.settings
        );
    }

    // ==========================================
    // ADD PLAYER
    // ==========================================

    async function addPlayer(name, role) {

        requireAdmin();

        if (!name || !name.trim()) {
            throw new Error("Enter player name");
        }

        if (!roles.includes(role)) {
            throw new Error("Select a valid player category");
        }

        const newPlayer = {
            id: crypto.randomUUID(),
            name: name.trim(),
            role,
            status: "Available"
        };

        await updateData({
            ...data,
            players: [...data.players, newPlayer]
        });

        return newPlayer;
    }

    // ==========================================
    // EDIT PLAYER
    // ==========================================

    async function editPlayer(playerId, updatedPlayer) {

        requireAdmin();

        const player = data.players.find(
            p => p.id === playerId
        );

        if (!player) {
            throw new Error("Player not found");
        }

        const name = updatedPlayer.name?.trim();
        const role = updatedPlayer.role;

        if (!name) {
            throw new Error("Enter player name");
        }

        if (!roles.includes(role)) {
            throw new Error("Select a valid player category");
        }

        const transaction = data.transactions.find(
            t => t.playerId === playerId
        );

        if (
            transaction &&
            transaction.type !== "Retained" &&
            role !== player.role &&
            transaction.points < getBasePrice(role)
        ) {
            throw new Error(
                "Sold points are below the new category base price"
            );
        }

        await updateData({
            ...data,

            players: data.players.map(p =>
                p.id === playerId
                    ? { ...p, name, role }
                    : p
            )
        });
    }

    // ==========================================
    // DELETE PLAYER
    // ==========================================

    async function deletePlayer(playerId) {

        requireAdmin();

        const player = data.players.find(
            p => p.id === playerId
        );

        if (!player) {
            throw new Error("Player not found");
        }

        const transaction = data.transactions.find(
            t => t.playerId === playerId
        );

        if (
            player.status === "Sold" ||
            player.status === "Retained" ||
            transaction
        ) {
            throw new Error(
                "Undo the sale or retention before deleting this player"
            );
        }

        await updateData({
            ...data,

            players: data.players.filter(
                p => p.id !== playerId
            )
        });
    }

    // ==========================================
    // GET TEAM PLAYERS
    // ==========================================

    function getTeamPlayers(teamId) {

        teamId = Number(teamId);

        return data.transactions

            .filter(t => t.teamId === teamId)

            .map(transaction => {

                const player = data.players.find(
                    p => p.id === transaction.playerId
                );

                if (!player) {
                    return null;
                }

                return {
                    ...player,
                    soldPoints: transaction.points,
                    transactionId: transaction.id,
                    type: transaction.type ?? "Sold"
                };
            })

            .filter(Boolean);
    }

    // ==========================================
    // TEAM BUDGET CALCULATIONS
    // ==========================================

    function getSpentPoints(teamId) {

        return data.transactions

            .filter(t => t.teamId === Number(teamId))

            .reduce(
                (sum, transaction) =>
                    sum + transaction.points,
                0
            );
    }

    function getRemainingPoints(teamId) {

        const team = data.teams.find(
            t => t.id === Number(teamId)
        );

        if (!team) {
            return 0;
        }

        return team.budget - getSpentPoints(teamId);
    }

    // ==========================================
    // RETENTION CALCULATIONS
    // ==========================================

    function getRetainedCount(teamId) {

        return data.transactions.filter(
            t =>
                t.teamId === Number(teamId) &&
                t.type === "Retained"
        ).length;
    }

    function getRetentionSlots(teamId) {

        return Math.max(
            0,
            MAX_RETENTIONS - getRetainedCount(teamId)
        );
    }

    // ==========================================
    // SQUAD CALCULATIONS
    // ==========================================

    function getMinimumRequiredPlayers(teamId) {

        return Math.max(
            0,
            data.settings.minSquadSize -
            getTeamPlayers(teamId).length
        );
    }

    function getAvailableSlots(teamId) {

        return Math.max(
            0,
            data.settings.maxSquadSize -
            getTeamPlayers(teamId).length
        );
    }

    function getReservedPoints(teamId) {

        return (
            getMinimumRequiredPlayers(teamId) *
            getLowestBasePrice()
        );
    }

    // ==========================================
    // MINIMUM SQUAD RESERVE VALIDATION
    // ==========================================

    function validateTeamReserve(teamId, transactions) {

        const team = data.teams.find(
            t => t.id === Number(teamId)
        );

        if (!team) {
            throw new Error("Team not found");
        }

        const teamTransactions = transactions.filter(
            t => t.teamId === team.id
        );

        const spent = teamTransactions.reduce(
            (sum, t) => sum + t.points,
            0
        );

        const remaining = team.budget - spent;

        const squadSize = teamTransactions.length;

        const requiredPlayers = Math.max(
            0,
            data.settings.minSquadSize - squadSize
        );

        const requiredPoints =
            requiredPlayers * getLowestBasePrice();

        if (remaining < 0) {

            throw new Error(
                `${team.name} does not have sufficient points`
            );
        }

        if (remaining < requiredPoints) {

            throw new Error(
                `${team.name} needs ${requiredPoints} points ` +
                `to complete its minimum squad but would ` +
                `have only ${remaining} points`
            );
        }
    }

    // ==========================================
    // MAXIMUM BID CALCULATION
    // ==========================================

    function getMaxBid(teamId) {

        teamId = Number(teamId);

        const team = data.teams.find(
            t => t.id === teamId
        );

        if (!team) {
            return 0;
        }

        const squadSize =
            getTeamPlayers(teamId).length;

        if (
            squadSize >= data.settings.maxSquadSize
        ) {
            return 0;
        }

        const remaining =
            getRemainingPoints(teamId);

        const requiredAfterPurchase = Math.max(
            0,
            data.settings.minSquadSize -
            squadSize -
            1
        );

        const reservedPoints =
            requiredAfterPurchase *
            getLowestBasePrice();

        return Math.max(
            0,
            remaining - reservedPoints
        );
    }

    // ==========================================
    // CHECK PURCHASE ELIGIBILITY
    // ==========================================

    function canBuyPlayer(teamId, playerId) {

        teamId = Number(teamId);

        const team = data.teams.find(
            t => t.id === teamId
        );

        const player = data.players.find(
            p => p.id === playerId
        );

        if (!team || !player) {
            return false;
        }

        if (player.status !== "Available") {
            return false;
        }

        if (!roles.includes(player.role)) {
            return false;
        }

        if (
            data.transactions.some(
                t => t.playerId === playerId
            )
        ) {
            return false;
        }

        if (getAvailableSlots(teamId) === 0) {
            return false;
        }

        return (
            getMaxBid(teamId) >=
            getBasePrice(player.role)
        );
    }

    // ==========================================
    // CHECK RETENTION ELIGIBILITY
    // ==========================================

    function canRetainPlayer(teamId, playerId) {

        teamId = Number(teamId);

        const team = data.teams.find(
            t => t.id === teamId
        );

        const player = data.players.find(
            p => p.id === playerId
        );

        if (!team || !player) {
            return false;
        }

        if (player.status !== "Available") {
            return false;
        }

        if (!roles.includes(player.role)) {
            return false;
        }

        if (
            data.transactions.some(
                t => t.playerId === playerId
            )
        ) {
            return false;
        }

        if (getRetentionSlots(teamId) === 0) {
            return false;
        }

        if (getAvailableSlots(teamId) === 0) {
            return false;
        }

        const squadSize =
            getTeamPlayers(teamId).length;

        const requiredAfterRetention = Math.max(
            0,
            data.settings.minSquadSize -
            squadSize -
            1
        );

        const reservedPoints =
            requiredAfterRetention *
            getLowestBasePrice();

        return (
            getRemainingPoints(teamId) >=
            reservedPoints
        );
    }

    // ==========================================
    // VALIDATE ALLOCATION
    // ==========================================

    function validateAssignment(
        playerId,
        teamId,
        points,
        type
    ) {

        const player = data.players.find(
            p => p.id === playerId
        );

        const team = data.teams.find(
            t => t.id === teamId
        );

        if (!player) {
            throw new Error("Player not found");
        }

        if (!team) {
            throw new Error("Team not found");
        }

        if (player.status !== "Available") {

            throw new Error(
                "Player is not available for allocation"
            );
        }

        if (
            data.transactions.some(
                t => t.playerId === playerId
            )
        ) {

            throw new Error(
                "Player is already allocated to a team"
            );
        }

        if (!roles.includes(player.role)) {

            throw new Error(
                "Update the player to a valid category first"
            );
        }

        if (
            type !== "Sold" &&
            type !== "Retained"
        ) {
            throw new Error("Invalid allocation type");
        }

        if (
            !Number.isSafeInteger(points) ||
            points < 0
        ) {

            throw new Error(
                "Points must be a non-negative whole number"
            );
        }

        if (
            getTeamPlayers(teamId).length >=
            data.settings.maxSquadSize
        ) {

            throw new Error(
                `${team.name} has reached the maximum squad size`
            );
        }

        if (
            type === "Retained" &&
            getRetainedCount(teamId) >= MAX_RETENTIONS
        ) {

            throw new Error(
                `${team.name} can retain only ` +
                `${MAX_RETENTIONS} players`
            );
        }

        if (
            type === "Sold" &&
            points < getBasePrice(player.role)
        ) {

            throw new Error(
                `Minimum base price for ${player.role} ` +
                `is ${getBasePrice(player.role)} points`
            );
        }

        if (points > getRemainingPoints(teamId)) {

            throw new Error(
                `${team.name} has only ` +
                `${getRemainingPoints(teamId)} remaining points`
            );
        }

        if (points > getMaxBid(teamId)) {

            throw new Error(
                `Maximum allowed points for ${team.name} ` +
                `is ${getMaxBid(teamId)}`
            );
        }

        return { player, team };
    }

    // ==========================================
    // COMMON PLAYER ALLOCATION
    // ==========================================

    async function assignPlayer(
        playerId,
        teamId,
        points,
        type
    ) {

        requireAdmin();

        if (
            points === "" ||
            points === null ||
            points === undefined ||
            (
                typeof points === "string" &&
                !points.trim()
            )
        ) {
            throw new Error("Enter allocation points");
        }

        teamId = Number(teamId);
        points = Number(points);

        validateAssignment(
            playerId,
            teamId,
            points,
            type
        );

        const transaction = {
            id: crypto.randomUUID(),
            playerId,
            teamId,
            points,
            type,
            date: new Date().toISOString()
        };

        const updatedTransactions = [
            ...data.transactions,
            transaction
        ];

        validateTeamReserve(
            teamId,
            updatedTransactions
        );

        await updateData({
            ...data,

            transactions: updatedTransactions,

            players: data.players.map(player =>
                player.id === playerId
                    ? { ...player, status: type }
                    : player
            )
        });

        return transaction;
    }

    // ==========================================
    // SELL PLAYER
    // ==========================================

    async function sellPlayer(
        playerId,
        teamId,
        points
    ) {

        return assignPlayer(
            playerId,
            teamId,
            points,
            "Sold"
        );
    }

    // ==========================================
    // RETAIN PLAYER
    // 0 = Direct Retention
    // Above 0 = Paid Retention
    // ==========================================

    async function retainPlayer(
        playerId,
        teamId,
        points = 0
    ) {

        return assignPlayer(
            playerId,
            teamId,
            points,
            "Retained"
        );
    }

    // ==========================================
    // EDIT SALE OR RETENTION
    // ==========================================

    async function editSale(
        transactionId,
        newTeamId,
        newPoints
    ) {

        requireAdmin();

        if (
            newPoints === "" ||
            newPoints === null ||
            newPoints === undefined ||
            (
                typeof newPoints === "string" &&
                !newPoints.trim()
            )
        ) {
            throw new Error("Enter valid points");
        }

        newTeamId = Number(newTeamId);
        newPoints = Number(newPoints);

        const transaction = data.transactions.find(
            t => t.id === transactionId
        );

        if (!transaction) {
            throw new Error("Transaction not found");
        }

        const player = data.players.find(
            p => p.id === transaction.playerId
        );

        if (!player) {
            throw new Error("Player not found");
        }

        const newTeam = data.teams.find(
            t => t.id === newTeamId
        );

        if (!newTeam) {
            throw new Error("Team not found");
        }

        if (
            !Number.isSafeInteger(newPoints) ||
            newPoints < 0
        ) {

            throw new Error(
                "Points must be a non-negative whole number"
            );
        }

        const type = transaction.type ?? "Sold";

        const isRetained = type === "Retained";

        if (
            !isRetained &&
            newPoints < getBasePrice(player.role)
        ) {

            throw new Error(
                `Minimum base price is ` +
                `${getBasePrice(player.role)} points`
            );
        }

        const otherTransactions =
            data.transactions.filter(
                t => t.id !== transactionId
            );

        const newTeamTransactions =
            otherTransactions.filter(
                t => t.teamId === newTeamId
            );

        if (
            newTeamTransactions.length + 1 >
            data.settings.maxSquadSize
        ) {

            throw new Error(
                `${newTeam.name} has reached its maximum squad size`
            );
        }

        if (isRetained) {

            const retainedCount =
                newTeamTransactions.filter(
                    t => t.type === "Retained"
                ).length;

            if (retainedCount >= MAX_RETENTIONS) {

                throw new Error(
                    `${newTeam.name} already has ` +
                    `${MAX_RETENTIONS} retained players`
                );
            }
        }

        const updatedTransactions =
            data.transactions.map(t =>
                t.id === transactionId

                    ? {
                        ...t,
                        teamId: newTeamId,
                        points: newPoints,
                        type
                    }

                    : t
            );

        validateTeamReserve(
            newTeamId,
            updatedTransactions
        );

        if (transaction.teamId !== newTeamId) {

            validateTeamReserve(
                transaction.teamId,
                updatedTransactions
            );
        }

        await updateData({
            ...data,
            transactions: updatedTransactions
        });
    }

    // ==========================================
    // UNDO SALE OR RETENTION
    // ==========================================

    async function undoSale(transactionId) {

        requireAdmin();

        const transaction = data.transactions.find(
            t => t.id === transactionId
        );

        if (!transaction) {
            throw new Error("Transaction not found");
        }

        const team = data.teams.find(
            t => t.id === transaction.teamId
        );

        if (!team) {
            throw new Error("Team not found");
        }

        const remainingTransactions =
            data.transactions.filter(
                t => t.id !== transactionId
            );

        validateTeamReserve(
            team.id,
            remainingTransactions
        );

        await updateData({
            ...data,

            transactions: remainingTransactions,

            players: data.players.map(player =>
                player.id === transaction.playerId

                    ? {
                        ...player,
                        status: "Available"
                    }

                    : player
            )
        });
    }

    // ==========================================
    // MARK PLAYER UNSOLD
    // ==========================================

    async function markUnsold(playerId) {

        requireAdmin();

        const player = data.players.find(
            p => p.id === playerId
        );

        if (!player) {
            throw new Error("Player not found");
        }

        if (player.status !== "Available") {

            throw new Error(
                "Only available players can be marked unsold"
            );
        }

        if (
            data.transactions.some(
                t => t.playerId === playerId
            )
        ) {
            throw new Error("Player is already allocated");
        }

        await updateData({
            ...data,

            players: data.players.map(player =>
                player.id === playerId

                    ? {
                        ...player,
                        status: "Unsold"
                    }

                    : player
            )
        });
    }

    // ==========================================
    // MAKE UNSOLD PLAYER AVAILABLE
    // ==========================================

    async function makeAvailable(playerId) {

        requireAdmin();

        const player = data.players.find(
            p => p.id === playerId
        );

        if (!player) {
            throw new Error("Player not found");
        }

        if (player.status !== "Unsold") {

            throw new Error(
                "Only unsold players can be re-auctioned"
            );
        }

        if (
            data.transactions.some(
                t => t.playerId === playerId
            )
        ) {
            throw new Error("Player is already allocated");
        }

        await updateData({
            ...data,

            players: data.players.map(player =>
                player.id === playerId

                    ? {
                        ...player,
                        status: "Available"
                    }

                    : player
            )
        });
    }

    // ==========================================
    // RE-AUCTION ALL UNSOLD PLAYERS
    // ==========================================

    async function reAuctionAll() {

        requireAdmin();

        const assignedIds = new Set(
            data.transactions.map(
                t => t.playerId
            )
        );

        await updateData({
            ...data,

            players: data.players.map(player =>

                player.status === "Unsold" &&
                !assignedIds.has(player.id)

                    ? {
                        ...player,
                        status: "Available"
                    }

                    : player
            )
        });
    }

    // ==========================================
    // CONTEXT VALUES
    // ==========================================

    const value = {

        // DATA
        data,
        updateData,

        // FIREBASE STATUS
        loading,
        saving,
        syncError,
        databaseReady,
        isLive,
        version,
        initializeDatabase,

        // ADMIN PERMISSIONS
        isAdmin,

        // PLAYER MANAGEMENT
        addPlayer,
        editPlayer,
        deletePlayer,

        // CATEGORY PRICES
        getBasePrice,
        getLowestBasePrice,

        // TEAM MANAGEMENT
        getTeamPlayers,
        getSpentPoints,
        getRemainingPoints,
        getMaxBid,
        getMinimumRequiredPlayers,
        getAvailableSlots,
        getReservedPoints,

        // RETENTION MANAGEMENT
        getRetainedCount,
        getRetentionSlots,
        canRetainPlayer,
        retainPlayer,

        // AUCTION MANAGEMENT
        canBuyPlayer,
        sellPlayer,
        editSale,
        undoSale,

        // UNSOLD MANAGEMENT
        markUnsold,
        makeAvailable,
        reAuctionAll
    };

    return (

        <AuctionContext.Provider value={value}>

            {children}

        </AuctionContext.Provider>
    );
}

// ==========================================
// CUSTOM HOOK
// ==========================================

export function useAuction() {

    const {archive,season}=useSeason();
    const context = useContext(AuctionContext);

    if (!context) {

        throw new Error(
            "useAuction must be used inside AuctionProvider"
        );
    }

    if(archive){const d=archiveData(season.number);return {...context,data:d,loading:false,saving:false,isLive:true,syncError:"",databaseReady:true,isAdmin:false,getTeamPlayers:id=>d.players.filter(p=>String(p.teamId)===String(id))};}
    return context;
}

export default AuctionProvider;