import '../styles/fivePages.css';
import { SEASON_NUMBER } from "../utils/season.js";
import { useState, useEffect } from "react";

import { useAuction } from "../context/AuctionContext.jsx";

import {
    roleIcons,
    MAX_RETENTIONS
} from "../utils/storage.js";

import TeamCard from "../components/TeamCard.jsx";

import {
    Gavel,
    Search,
    CheckCircle,
    XCircle,
    RotateCcw,
    ShieldCheck,
    Users,
    Eye,
    Radio,
    WifiOff,
    LoaderCircle,
    Trophy,
    Clock
} from "lucide-react";

function Auction() {

    const {
        data,
        getBasePrice,
        getMaxBid,
        getTeamPlayers,
        getRemainingPoints,
        getRetainedCount,
        canRetainPlayer,
        canBuyPlayer,
        sellPlayer,
        retainPlayer,
        markUnsold,
        reAuctionAll,

        // FIREBASE STATES
        isAdmin,
        loading,
        saving,
        syncError,
        databaseReady,
        isLive

    } = useAuction();

    const [search, setSearch] = useState("");
    const [playerId, setPlayerId] = useState("");
    const [teamId, setTeamId] = useState("");
    const [points, setPoints] = useState("");
    const [mode, setMode] = useState("Sold");

    const [message, setMessage] = useState("");
    const [error, setError] = useState("");

    const [resultFilter, setResultFilter] = useState("All");
    const [resultSearch, setResultSearch] = useState("");

    const canModify =
        isAdmin &&
        databaseReady &&
        isLive &&
        !loading &&
        !saving &&
        !syncError;

    // ==========================================
    // SELECTED PLAYER AND TEAM
    // ==========================================

    const selectedPlayer = data.players.find(
        p =>
            p.id === playerId &&
            p.status === "Available"
    );

    const selectedTeam = data.teams.find(
        t => t.id === Number(teamId)
    );

    const availablePlayers = data.players.filter(
        p =>
            p.status === "Available" &&
            p.name.toLowerCase().includes(
                search.trim().toLowerCase()
            )
    );

    // ==========================================
    // AUCTION STATISTICS
    // ==========================================

    const availableCount = data.players.filter(
        p => p.status === "Available"
    ).length;

    const soldCount = data.players.filter(
        p => p.status === "Sold"
    ).length;

    const retainedCount = data.players.filter(
        p => p.status === "Retained"
    ).length;

    const unsoldCount = data.players.filter(
        p => p.status === "Unsold"
    ).length;

    const totalSpent = data.transactions.reduce(
        (sum, t) => sum + t.points,
        0
    );

    const basePrice = selectedPlayer
        ? getBasePrice(selectedPlayer.role)
        : 0;

    const maxBid = selectedTeam
        ? getMaxBid(selectedTeam.id)
        : 0;

    const isRetention = mode !== "Sold";

    const finalPoints = mode === "Direct"
        ? 0
        : Number(points);

    const minimumPoints = mode === "Sold"
        ? basePrice
        : mode === "Paid" ? 1 : 0;

    // ==========================================
    // CLEAR SELECTION AFTER ADMIN LOGOUT
    // ==========================================

    useEffect(() => {

        if (!isAdmin) {

            setPlayerId("");
            setTeamId("");
            setPoints("");
            setMode("Sold");
            setMessage("");
            setError("");
        }

    }, [isAdmin]);

    // ==========================================
    // HANDLE REMOTE PLAYER ALLOCATION
    // ==========================================

    useEffect(() => {

        if (
            playerId &&
            !selectedPlayer &&
            !saving
        ) {

            setPlayerId("");
            setTeamId("");
            setPoints("");
            setMode("Sold");
        }

    }, [playerId, selectedPlayer, saving]);

    // ==========================================
    // ADMIN VALIDATION
    // ==========================================

    function requireModificationAccess() {

        if (!isAdmin) {
            throw new Error(
                "Administrator login required"
            );
        }

        if (loading) {
            throw new Error(
                "Auction data is loading"
            );
        }

        if (syncError) {
            throw new Error(syncError);
        }

        if (!databaseReady) {
            throw new Error(
                "Cloud database has not been initialized"
            );
        }

        if (!isLive) {
            throw new Error(
                "Live connection unavailable"
            );
        }

        if (saving) {
            throw new Error(
                "Another operation is in progress"
            );
        }
    }

    // ==========================================
    // SELECT PLAYER
    // ==========================================

    function selectPlayer(player) {

        if (!canModify) return;

        setPlayerId(player.id);
        setTeamId("");
        setMode("Sold");
        setPoints(
            String(getBasePrice(player.role))
        );

        setMessage("");
        setError("");
    }

    // ==========================================
    // CHANGE ALLOCATION MODE
    // ==========================================

    function changeMode(newMode) {

        if (!canModify) return;

        setMode(newMode);
        setTeamId("");
        setError("");

        setPoints(
            newMode === "Sold"
                ? String(basePrice)
                : newMode === "Direct"
                    ? "0"
                    : ""
        );
    }

    function resetSelection() {

        setPlayerId("");
        setTeamId("");
        setPoints("");
        setMode("Sold");
    }

    // ==========================================
    // VALID BID CHECK
    // ==========================================

    const validBid = Boolean(

        selectedPlayer &&
        selectedTeam &&

        (mode === "Direct" || points.trim() !== "") &&

        Number.isSafeInteger(finalPoints) &&

        finalPoints >= minimumPoints &&

        finalPoints <= maxBid &&

        finalPoints <= getRemainingPoints(
            selectedTeam.id
        ) &&

        (
            isRetention

                ? canRetainPlayer(
                    selectedTeam.id,
                    selectedPlayer.id
                )

                : canBuyPlayer(
                    selectedTeam.id,
                    selectedPlayer.id
                )
        )
    );

    // ==========================================
    // CONFIRM SALE OR RETENTION
    // ==========================================

    async function handleConfirm() {

        setError("");
        setMessage("");

        try {

            requireModificationAccess();

            if (!selectedPlayer || !selectedTeam) {
                throw new Error(
                    "Select player and team"
                );
            }

            if (
                mode !== "Direct" &&
                points.trim() === ""
            ) {
                throw new Error("Enter points");
            }

            if (
                !Number.isSafeInteger(finalPoints) ||
                finalPoints < minimumPoints
            ) {
                throw new Error(
                    `Minimum allowed points: ${minimumPoints}`
                );
            }

            if (!validBid) {
                throw new Error(
                    "Invalid allocation. Check team budget, squad size and retention limits."
                );
            }

            const confirmed = window.confirm(
                `${isRetention ? "Retain" : "Sell"} ` +
                `${selectedPlayer.name} to ${selectedTeam.name} ` +
                `for ${finalPoints} points?`
            );

            if (!confirmed) return;

            // WAIT FOR FIREBASE CONFIRMATION

            if (isRetention) {

                await retainPlayer(
                    selectedPlayer.id,
                    selectedTeam.id,
                    finalPoints
                );

            } else {

                await sellPlayer(
                    selectedPlayer.id,
                    selectedTeam.id,
                    finalPoints
                );
            }

            // SUCCESS ONLY AFTER DATABASE WRITE

            setMessage(
                `${selectedPlayer.name} ${
                    isRetention ? "RETAINED" : "SOLD"
                } by ${selectedTeam.name} ` +
                `for ${finalPoints} points`
            );

            resetSelection();

        } catch (err) {

            setError(err.message);
        }
    }

    // ==========================================
    // MARK UNSOLD
    // ==========================================

    async function handleUnsold() {

        setMessage("");
        setError("");

        try {

            requireModificationAccess();

            if (!selectedPlayer) {
                throw new Error(
                    "Select an available player"
                );
            }

            if (!window.confirm(
                `Mark ${selectedPlayer.name} as Unsold?`
            )) return;

            await markUnsold(
                selectedPlayer.id
            );

            setMessage(
                `${selectedPlayer.name} marked as UNSOLD`
            );

            resetSelection();

        } catch (err) {

            setError(err.message);
        }
    }

    // ==========================================
    // RE-AUCTION ALL UNSOLD PLAYERS
    // ==========================================

    async function handleReAuction() {

        setMessage("");
        setError("");

        try {

            requireModificationAccess();

            if (unsoldCount === 0) {
                throw new Error(
                    "No unsold players available"
                );
            }

            if (!window.confirm(
                "Bring all unsold players back to auction?"
            )) return;

            await reAuctionAll();

            setMessage(
                "Unsold players are available again"
            );

        } catch (err) {

            setError(err.message);
        }
    }

    // ==========================================
    // LIVE AUCTION RESULTS
    // ==========================================

    const auctionResults = [...data.transactions]

        .sort(
            (a, b) =>
                new Date(b.date) -
                new Date(a.date)
        )

        .map(transaction => {

            const player = data.players.find(
                p => p.id === transaction.playerId
            );

            const team = data.teams.find(
                t => t.id === transaction.teamId
            );

            return {
                ...transaction,
                player,
                team
            };
        })

        .filter(result => {

            if (!result.player || !result.team) {
                return false;
            }

            const matchesFilter =
                resultFilter === "All" ||
                result.type === resultFilter;

            const searchableText = `
                ${result.player.name}
                ${result.player.role}
                ${result.team.name}
                ${result.type}
            `.toLowerCase();

            return (
                matchesFilter &&
                searchableText.includes(
                    resultSearch.trim().toLowerCase()
                )
            );
        });

    // ==========================================
    // HIGHEST AUCTION PURCHASE
    // ==========================================

    const highestSale = data.transactions

        .filter(t => t.type === "Sold")

        .reduce(
            (highest, transaction) =>

                !highest ||
                transaction.points > highest.points

                    ? transaction

                    : highest,

            null
        );

    const highestPlayer = data.players.find(
        p => p.id === highestSale?.playerId
    );

    const highestTeam = data.teams.find(
        t => t.id === highestSale?.teamId
    );

    // ==========================================
    // LOADING SCREEN
    // ==========================================

    if (loading) {

        return (

            <div className="min-h-[60vh] flex flex-col items-center justify-center">

                <LoaderCircle
                    size={45}
                    className="animate-spin text-yellow-400"
                />

                <p className="text-slate-400 mt-4">
                    Loading live auction...
                </p>

            </div>
        );
    }

    return (

        <div className="spl-auction-five p-2 sm:p-6 max-w-[1600px] mx-auto min-w-0">

            {/* PAGE HEADER */}

            <h1 className="text-xl sm:text-3xl font-bold flex items-center gap-2">

                <Gavel className="text-yellow-400" />

                SPL Season {SEASON_NUMBER} Auction

            </h1>

            <p className="text-slate-400 mt-2">

                {isAdmin

                    ? "Manage auction sales and player retentions"

                    : "Follow live auction results and team updates"}

            </p>

            {/* ADMIN / SPECTATOR STATUS */}

            <div className="flex flex-wrap items-center gap-3 mt-4">

                

                {isLive && databaseReady && !syncError && (

                    <span className="flex items-center gap-2 text-green-400 text-sm">

                        <Radio size={18} />

                        Live Auction

                    </span>

                )}

            </div>

            {/* FIREBASE ERROR */}

            {syncError && (

                <div className="mt-5 p-4 bg-red-500/10 border border-red-500/40 rounded-xl text-red-400">

                    <p className="font-bold">
                        Synchronization Error
                    </p>

                    <p className="text-sm mt-2">
                        {syncError}
                    </p>

                </div>

            )}

            {/* OFFLINE WARNING */}

            {!isLive && !syncError && (

                <div className="mt-5 p-4 bg-orange-500/10 border border-orange-500/40 rounded-xl text-orange-400 flex items-center gap-3">

                    <WifiOff size={24} />

                    <div>

                        <p className="font-bold">
                            Live connection unavailable
                        </p>

                        <p className="text-sm mt-1">
                            Displayed auction data may be outdated.
                            Modifications are disabled.
                        </p>

                    </div>

                </div>

            )}

            {/* DATABASE INITIALIZATION */}

            {!databaseReady && isLive && !syncError && (

                <div className="mt-5 p-4 bg-yellow-500/10 border border-yellow-500/40 rounded-xl text-yellow-400">

                    <p className="font-bold">
                        Auction database not initialized
                    </p>

                    <p className="text-sm mt-1">

                        {isAdmin

                            ? "Initialize the cloud database from Settings when migration is ready."

                            : "Live auction results will appear once the administrator initializes the auction."}

                    </p>

                </div>

            )}

            {/* SAVING INDICATOR */}

            {saving && isAdmin && (

                <div className="mt-5 p-4 bg-blue-500/10 border border-blue-500/40 rounded-xl text-blue-400 flex items-center gap-3">

                    <LoaderCircle
                        size={22}
                        className="animate-spin"
                    />

                    Saving auction changes to Firebase...

                </div>

            )}

            {/* NOTIFICATIONS */}

            {message && (

                <div className="mt-5 p-4 bg-green-500/10 border border-green-500 rounded-xl text-green-400 font-bold">

                    {message}

                </div>

            )}

            {error && (

                <div className="mt-5 p-4 bg-red-500/10 border border-red-500 rounded-xl text-red-400">

                    {error}

                </div>

            )}

            {/* AUCTION STATISTICS */}

            <div className="grid grid-cols-2 lg:grid-cols-5 gap-4 mt-6">

                {[
                    ["Available", availableCount, "text-blue-400"],
                    ["Sold", soldCount, "text-green-400"],
                    ["Retained", retainedCount, "text-purple-400"],
                    ["Unsold", unsoldCount, "text-red-400"],
                    ["Total Points Spent", totalSpent, "text-yellow-400"]

                ].map(([label, value, color]) => (

                    <div
                        key={label}
                        className="bg-slate-900 border border-slate-700 rounded-xl p-5"
                    >

                        <p className="text-slate-400 text-sm">
                            {label}
                        </p>

                        <h2 className={`text-3xl font-bold mt-2 ${color}`}>

                            {value.toLocaleString("en-IN")}

                        </h2>

                    </div>

                ))}

            </div>

            {/* HIGHEST AUCTION PURCHASE */}

            {highestSale && highestPlayer && highestTeam && (

                <div className="mt-4 bg-yellow-500/5 border border-yellow-500/40 rounded-xl p-3 sm:p-5">

                    <div className="flex items-center gap-3">

                        <Trophy
                            size={32}
                            className="text-yellow-400"
                        />

                        <div>

                            <p className="text-yellow-400 font-bold">
                                Highest Bid
                            </p>

                            <h2 className="text-lg sm:text-2xl font-bold mt-2">
                                {highestPlayer.name}
                            </h2>

                            <p className="text-slate-400 mt-1">

                                {highestTeam.name} — {highestSale.points.toLocaleString("en-IN")} points

                            </p>

                        </div>

                    </div>

                </div>

            )}

            {/* RETENTION OVERVIEW */}

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mt-6">

                {data.teams.map(team => {

                    const count = getRetainedCount(
                        team.id
                    );

                    return (

                        <div
                            key={team.id}
                            className="bg-slate-900 border border-slate-700 rounded-xl p-5"
                        >

                            <h3
                                className="font-bold"
                                style={{ color: team.color }}
                            >

                                {team.name}

                            </h3>

                            <p className="text-slate-400 mt-2">
                                Retained Players
                            </p>

                            <h2 className="text-3xl font-bold text-purple-400">

                                {count}/{MAX_RETENTIONS}

                            </h2>

                            <div className="flex gap-2 mt-3">

                                {Array.from(
                                    { length: MAX_RETENTIONS },
                                    (_, slot) => (

                                        <div
                                            key={slot}
                                            className={`h-2 flex-1 rounded-full ${
                                                slot < count

                                                    ? "bg-purple-500"

                                                    : "bg-slate-700"
                                            }`}
                                        />

                                    )
                                )}

                            </div>

                            <p className={`text-sm mt-3 ${
                                count >= MAX_RETENTIONS

                                    ? "text-red-400"

                                    : "text-green-400"
                            }`}>

                                {count >= MAX_RETENTIONS

                                    ? "Retention limit reached"

                                    : `${MAX_RETENTIONS - count} slots remaining`}

                            </p>

                        </div>

                    );
                })}

            </div>

            {/* AUCTION MAIN SECTION */}

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mt-8">

                {/* AVAILABLE PLAYERS */}

                <div className="bg-slate-900 border border-slate-700 rounded-xl p-5">

                    <h2 className="text-xl font-bold flex gap-2 items-center">

                        <Users className="text-yellow-400" />

                        Available Players

                    </h2>

                    <p className="text-slate-400 text-sm mt-2">

                        {availableCount} players remaining

                    </p>

                    <div className="relative mt-4">

                        <Search
                            size={20}
                            className="absolute left-3 top-3 text-slate-400"
                        />

                        <input
                            value={search}
                            onChange={e => setSearch(e.target.value)}
                            placeholder="Search player..."
                            className="w-full bg-slate-800 border border-slate-700 rounded-lg p-3 pl-11"
                        />

                    </div>

                    <div className="max-h-[600px] overflow-y-auto space-y-2 mt-4">

                        {availablePlayers.map(player => {

                            const playerContent = (

                                <>

                                    <h3 className="font-bold">
                                        {player.name}
                                    </h3>

                                    <p className="text-sm text-slate-400 mt-1">

                                        {roleIcons[player.role] || "🏏"} {player.role}

                                    </p>

                                    <p className="text-yellow-400 text-sm mt-2">

                                        Base: {getBasePrice(player.role)} points

                                    </p>

                                </>

                            );

                            return isAdmin ? (

                                <button
                                    key={player.id}
                                    disabled={!canModify}
                                    onClick={() => selectPlayer(player)}
                                    className={`w-full text-left p-4 rounded-xl border disabled:opacity-50 disabled:cursor-not-allowed ${
                                        playerId === player.id

                                            ? "border-yellow-400 bg-yellow-400/10"

                                            : "border-slate-700 bg-slate-800"
                                    }`}
                                >

                                    {playerContent}

                                </button>

                            ) : (

                                <div
                                    key={player.id}
                                    className="p-4 rounded-xl border border-slate-700 bg-slate-800"
                                >

                                    {playerContent}

                                </div>

                            );
                        })}

                        {availablePlayers.length === 0 && (

                            <p className="text-slate-400 text-center p-6">

                                {!databaseReady

                                    ? "Waiting for auction data"

                                    : "No available players"}

                            </p>

                        )}

                    </div>

                    {/* ADMIN ONLY RE-AUCTION */}

                    {isAdmin && (

                        <button
                            disabled={
                                !canModify ||
                                unsoldCount === 0
                            }
                            onClick={handleReAuction}
                            className="w-full mt-5 bg-orange-600 hover:bg-orange-700 disabled:opacity-30 disabled:cursor-not-allowed rounded-xl p-3 font-bold flex items-center justify-center gap-2"
                        >

                            {saving ? (

                                <LoaderCircle
                                    size={18}
                                    className="animate-spin"
                                />

                            ) : (

                                <RotateCcw size={18} />

                            )}

                            Re-Auction Unsold ({unsoldCount})

                        </button>

                    )}

                </div>

                {/* ADMIN ONLY AUCTION CONTROLS */}

                {isAdmin ? (

                    <div className="lg:col-span-2 bg-slate-900 border border-slate-700 rounded-xl p-6">

                        {!selectedPlayer ? (

                            <div className="text-center py-24 text-slate-400">

                                <Gavel
                                    size={70}
                                    className="mx-auto mb-5 opacity-40"
                                />

                                <h2 className="text-2xl font-bold">

                                    Select a Player

                                </h2>

                                {!databaseReady && (

                                    <p className="mt-3 text-yellow-400">

                                        Waiting for database initialization

                                    </p>

                                )}

                            </div>

                        ) : (

                            <>

                                {/* SELECTED PLAYER */}

                                <div className="text-center bg-slate-800 rounded-xl p-6">

                                    <span className="text-6xl">

                                        {roleIcons[selectedPlayer.role] || "🏏"}

                                    </span>

                                    <h2 className="text-4xl font-bold mt-4">

                                        {selectedPlayer.name}

                                    </h2>

                                    <p className="text-yellow-400 text-xl mt-2">

                                        {selectedPlayer.role}

                                    </p>

                                    <p className="text-slate-400 mt-3">

                                        Auction Base Price: {basePrice} points

                                    </p>

                                </div>

                                {/* ALLOCATION TYPE */}

                                <h3 className="font-bold text-xl mt-6 mb-3">

                                    Allocation Type

                                </h3>

                                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">

                                    {[
                                        ["Sold", "Normal Sale", "💰"],
                                        ["Paid", "Paid Retention", "🛡️"],
                                        ["Direct", "Direct Retention", "🎁"]

                                    ].map(([value, label, symbol]) => (

                                        <button
                                            key={value}
                                            disabled={!canModify}
                                            onClick={() => changeMode(value)}
                                            className={`rounded-xl p-4 border-2 disabled:opacity-40 disabled:cursor-not-allowed ${
                                                mode === value

                                                    ? value === "Sold"

                                                        ? "border-green-400 bg-green-500/10"

                                                        : "border-purple-400 bg-purple-500/10"

                                                    : "border-slate-700 bg-slate-800"
                                            }`}
                                        >

                                            <span className="text-3xl">
                                                {symbol}
                                            </span>

                                            <p className="font-bold mt-2">
                                                {label}
                                            </p>

                                            {value === "Direct" && (

                                                <p className="text-purple-400 text-sm mt-1">
                                                    Zero Points
                                                </p>

                                            )}

                                        </button>

                                    ))}

                                </div>

                                {isRetention && (

                                    <div className="bg-purple-500/10 border border-purple-500/40 rounded-xl p-4 mt-4 text-purple-300">

                                        Maximum {MAX_RETENTIONS} retained players per team.
                                        Category base price does not apply.

                                    </div>

                                )}

                                {/* TEAM SELECTION */}

                                <h3 className="text-xl font-bold mt-6 mb-3">

                                    Select Team

                                </h3>

                                <div className="grid grid-cols-2 gap-3">

                                    {data.teams.map(team => {

                                        const allowed = isRetention

                                            ? canRetainPlayer(
                                                team.id,
                                                selectedPlayer.id
                                            )

                                            : canBuyPlayer(
                                                team.id,
                                                selectedPlayer.id
                                            );

                                        return (

                                            <button
                                                key={team.id}
                                                disabled={
                                                    !allowed ||
                                                    !canModify
                                                }
                                                onClick={() => setTeamId(team.id)}
                                                className={`text-left p-4 rounded-xl border-2 disabled:opacity-40 disabled:cursor-not-allowed ${
                                                    Number(teamId) === team.id

                                                        ? "border-yellow-400 bg-slate-700"

                                                        : "border-slate-700 bg-slate-800"
                                                }`}
                                            >

                                                <h3
                                                    className="font-bold"
                                                    style={{ color: team.color }}
                                                >

                                                    {team.name}

                                                </h3>

                                                <p className="text-green-400 mt-2">

                                                    Remaining: {getRemainingPoints(team.id)}

                                                </p>

                                                <p className="text-slate-400 text-sm mt-1">

                                                    Squad: {getTeamPlayers(team.id).length}/{data.settings.maxSquadSize}

                                                </p>

                                                <p className="text-purple-400 text-sm mt-1">

                                                    Retained: {getRetainedCount(team.id)}/{MAX_RETENTIONS}

                                                </p>

                                                {isRetention &&
                                                    getRetainedCount(team.id) >= MAX_RETENTIONS && (

                                                    <p className="text-red-400 text-sm mt-2">

                                                        Retention limit reached

                                                    </p>

                                                )}

                                            </button>

                                        );
                                    })}

                                </div>

                                {/* POINTS */}

                                <h3 className="font-bold text-xl mt-6 mb-3">

                                    {isRetention

                                        ? "Retention Points"

                                        : "Sold Points"}

                                </h3>

                                {mode === "Direct" ? (

                                    <div className="bg-purple-500/10 border border-purple-500 rounded-xl p-5">

                                        <h2 className="text-3xl font-bold text-purple-400">

                                            0 Points

                                        </h2>

                                        <p className="text-slate-400 mt-2">

                                            No points will be deducted from the team.

                                        </p>

                                    </div>

                                ) : (

                                    <input
                                        type="number"
                                        min={minimumPoints}
                                        max={
                                            selectedTeam
                                                ? maxBid
                                                : undefined
                                        }
                                        step="1"
                                        value={points}
                                        disabled={!canModify}
                                        onChange={e => setPoints(e.target.value)}
                                        placeholder="Enter points"
                                        className="w-full bg-slate-800 border border-slate-700 rounded-xl p-4 text-2xl font-bold disabled:opacity-40"
                                    />

                                )}

                                {/* BUDGET PREVIEW */}

                                {selectedTeam && (

                                    <div className="bg-slate-800 rounded-xl p-4 mt-4 space-y-3">

                                        <p>

                                            Maximum Allowed: {maxBid}

                                        </p>

                                        <p>

                                            Points Deducted: {

                                                Number.isFinite(finalPoints)

                                                    ? finalPoints

                                                    : 0

                                            }

                                        </p>

                                        <p className={`font-bold ${
                                            validBid

                                                ? "text-green-400"

                                                : "text-orange-400"
                                        }`}>

                                            Remaining After Allocation: {

                                                getRemainingPoints(selectedTeam.id) -

                                                (
                                                    Number.isFinite(finalPoints)

                                                        ? finalPoints

                                                        : 0
                                                )

                                            }

                                        </p>

                                        {!validBid && (

                                            <p className="text-red-400 text-sm">

                                                Enter valid points within the team's allowed budget.

                                            </p>

                                        )}

                                    </div>

                                )}

                                {/* CONFIRMATION BUTTONS */}

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-6">

                                    <button
                                        disabled={
                                            !validBid ||
                                            !canModify
                                        }
                                        onClick={handleConfirm}
                                        className={`rounded-xl p-4 font-bold text-lg flex items-center justify-center gap-2 disabled:opacity-30 disabled:cursor-not-allowed ${
                                            isRetention

                                                ? "bg-purple-600 hover:bg-purple-700"

                                                : "bg-green-600 hover:bg-green-700"
                                        }`}
                                    >

                                        {saving ? (

                                            <LoaderCircle className="animate-spin" />

                                        ) : isRetention ? (

                                            <ShieldCheck />

                                        ) : (

                                            <CheckCircle />

                                        )}

                                        {saving

                                            ? "SAVING..."

                                            : isRetention

                                                ? "CONFIRM RETENTION"

                                                : "MARK SOLD"}

                                    </button>

                                    <button
                                        disabled={!canModify}
                                        onClick={handleUnsold}
                                        className="bg-red-600 hover:bg-red-700 disabled:opacity-30 disabled:cursor-not-allowed rounded-xl p-4 font-bold text-lg flex items-center justify-center gap-2"
                                    >

                                        <XCircle />

                                        MARK UNSOLD

                                    </button>

                                </div>

                            </>

                        )}

                    </div>

                ) : (

                    /* SPECTATOR LIVE AUCTION PANEL */

                    <div className="lg:col-span-2 bg-slate-900 border border-slate-700 rounded-xl p-6">

                        <div className="flex items-center gap-3">

                            <Radio className="text-green-400" />

                            <h2 className="text-2xl font-bold">

                                Latest Auction Activity

                            </h2>

                        </div>

                        <p className="text-slate-400 mt-2">

                            Confirmed sales and retentions appear here automatically.

                        </p>

                        <div className="space-y-3 mt-6 max-h-[650px] overflow-y-auto">

                            {auctionResults.slice(0, 10).map(result => (

                                <div
                                    key={result.id}
                                    className={`rounded-xl border p-5 ${
                                        result.type === "Retained"

                                            ? "border-purple-500/40 bg-purple-500/5"

                                            : "border-green-500/40 bg-green-500/5"
                                    }`}
                                >

                                    <div className="flex flex-wrap justify-between items-center gap-4">

                                        <div>

                                            <h3 className="text-xl font-bold">

                                                {result.player.name}

                                            </h3>

                                            <p className="text-slate-400 text-sm mt-1">

                                                {roleIcons[result.player.role] || "🏏"} {result.player.role}

                                            </p>

                                            <p
                                                className="font-bold mt-2"
                                                style={{
                                                    color: result.team.color
                                                }}
                                            >

                                                {result.team.name}

                                            </p>

                                        </div>

                                        <div className="text-right">

                                            <p className={`font-bold ${
                                                result.type === "Retained"

                                                    ? "text-purple-400"

                                                    : "text-green-400"
                                            }`}>

                                                {result.type === "Retained"

                                                    ? "RETAINED"

                                                    : "SOLD"}

                                            </p>

                                            <h2 className="text-3xl font-bold text-yellow-400 mt-1">

                                                {result.points.toLocaleString("en-IN")}

                                            </h2>

                                            <p className="text-slate-400 text-sm">

                                                Points

                                            </p>

                                            {result.type === "Retained" && (

                                                <p className="text-purple-400 text-xs mt-2">

                                                    {result.points === 0

                                                        ? "Direct Retention"

                                                        : "Paid Retention"}

                                                </p>

                                            )}

                                        </div>

                                    </div>

                                    <div className="flex items-center gap-2 text-slate-500 text-xs mt-4">

                                        <Clock size={14} />

                                        {new Date(result.date).toLocaleString("en-IN")}

                                    </div>

                                </div>

                            ))}

                            {auctionResults.length === 0 && (

                                <div className="text-center py-20 text-slate-400">

                                    <Gavel
                                        size={65}
                                        className="mx-auto mb-4 opacity-40"
                                    />

                                    <h3 className="text-xl font-bold">

                                        {databaseReady

                                            ? "No matching auction results"

                                            : "Waiting for auction to begin"}

                                    </h3>

                                    <p className="mt-3">

                                        {databaseReady

                                            ? "Confirmed transactions will appear here."

                                            : "Results will appear once auction data is available."}

                                    </p>

                                </div>

                            )}

                        </div>

                    </div>

                )}

            </div>

            {/* TEAM CARDS */}

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 mt-8">

                {data.teams.map(team => (

                    <TeamCard
                        key={team.id}
                        team={team}
                    />

                ))}

            </div>

            {/* LIVE AUCTION RESULTS - EVERYONE */}

            <div className="bg-slate-900 border border-slate-700 rounded-xl p-5 sm:p-6 mt-8">

                <div className="flex flex-wrap justify-between items-center gap-3">

                    <h2 className="text-xl font-bold flex items-center gap-2">

                        <Gavel className="text-yellow-400" />

                        Live Auction Results

                    </h2>

                    <span className="text-slate-400 text-sm">

                        {data.transactions.length} allocations

                    </span>

                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-5 mb-6">

                    <div className="relative">

                        <Search
                            size={20}
                            className="absolute left-3 top-3 text-slate-400"
                        />

                        <input
                            value={resultSearch}
                            onChange={e => setResultSearch(e.target.value)}
                            placeholder="Search player or team..."
                            className="w-full bg-slate-800 border border-slate-700 rounded-lg p-3 pl-11"
                        />

                    </div>

                    <select
                        value={resultFilter}
                        onChange={e => setResultFilter(e.target.value)}
                        className="w-full bg-slate-800 border border-slate-700 rounded-lg p-3"
                    >

                        <option value="All">
                            All Allocations
                        </option>

                        <option value="Sold">
                            Auction Sales
                        </option>

                        <option value="Retained">
                            Retentions
                        </option>

                    </select>

                </div>

                <div className="five-auction-mobile">{auctionResults.map(result=><article className="spl-card p-3" key={result.id}><div className="five-line"><div><strong>{result.player.name}</strong><small>{result.player.role}</small><small>{result.team.name}</small></div><div className="text-right"><strong>{result.points.toLocaleString('en-IN')} pts</strong><small>{result.type==='Retained'?(result.points===0?'Direct retention':'Paid retention'):'Sold'}</small></div></div><small>{new Date(result.date).toLocaleString('en-IN')}</small></article>)}{!auctionResults.length&&<p>{databaseReady?'No matching auction results':'Waiting for auction data'}</p>}</div><div className="overflow-x-auto five-auction-desktop">

                    <table className="w-full text-left whitespace-nowrap">

                        <thead className="bg-slate-800">

                            <tr>

                                <th className="p-4">S.No</th>

                                <th className="p-4">Player</th>

                                <th className="p-4">Category</th>

                                <th className="p-4">Team</th>

                                <th className="p-4">Type</th>

                                <th className="p-4">Points</th>

                                <th className="p-4">Time</th>

                            </tr>

                        </thead>

                        <tbody>

                            {auctionResults.map((result, index) => (

                                <tr
                                    key={result.id}
                                    className="border-b border-slate-800 hover:bg-slate-800/40"
                                >

                                    <td className="p-4">

                                        {index + 1}

                                    </td>

                                    <td className="p-4 font-bold">

                                        {result.player.name}

                                    </td>

                                    <td className="p-4">

                                        {roleIcons[result.player.role] || "🏏"} {result.player.role}

                                    </td>

                                    <td
                                        className="p-4 font-bold"
                                        style={{
                                            color: result.team.color
                                        }}
                                    >

                                        {result.team.name}

                                    </td>

                                    <td className="p-4">

                                        <span className={`px-3 py-1 rounded-full text-sm font-bold ${
                                            result.type === "Retained"

                                                ? "bg-purple-500/10 text-purple-400"

                                                : "bg-green-500/10 text-green-400"
                                        }`}>

                                            {result.type === "Retained"

                                                ? result.points === 0

                                                    ? "Direct Retention"

                                                    : "Paid Retention"

                                                : "Sold"}

                                        </span>

                                    </td>

                                    <td className="p-4 text-yellow-400 font-bold">

                                        {result.points.toLocaleString("en-IN")}

                                    </td>

                                    <td className="p-4 text-slate-400 text-sm">

                                        {new Date(result.date).toLocaleString("en-IN")}

                                    </td>

                                </tr>

                            ))}

                            {auctionResults.length === 0 && (

                                <tr>

                                    <td
                                        colSpan={7}
                                        className="text-center text-slate-400 p-12"
                                    >

                                        {databaseReady

                                            ? "No matching auction results"

                                            : "Waiting for auction data"}

                                    </td>

                                </tr>

                            )}

                        </tbody>

                    </table>

                </div>

            </div>

            {/* UNSOLD PLAYERS - EVERYONE */}

            <div className="bg-slate-900 border border-slate-700 rounded-xl p-5 mt-8">

                <h2 className="text-xl font-bold flex items-center gap-2">

                    <XCircle className="text-red-400" />

                    Unsold Players ({unsoldCount})

                </h2>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mt-5">

                    {data.players

                        .filter(
                            player => player.status === "Unsold"
                        )

                        .map(player => (

                            <div
                                key={player.id}
                                className="bg-slate-800 border border-red-500/20 rounded-xl p-4"
                            >

                                <h3 className="font-bold">

                                    {player.name}

                                </h3>

                                <p className="text-slate-400 text-sm mt-2">

                                    {roleIcons[player.role] || "🏏"} {player.role}

                                </p>

                                <p className="text-red-400 text-sm mt-2">

                                    Unsold

                                </p>

                            </div>

                        ))}

                </div>

                {unsoldCount === 0 && (

                    <p className="text-slate-400 text-center py-6">

                        {databaseReady

                            ? "No unsold players"

                            : "Waiting for auction data"}

                    </p>

                )}

            </div>

        </div>
    );
}

export default Auction;