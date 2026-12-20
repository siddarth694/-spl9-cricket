import { useState, useEffect } from "react";

import { useAuction } from "../context/AuctionContext.jsx";
import { roleIcons } from "../utils/storage.js";

import {
    History as HistoryIcon,
    Search,
    Pencil,
    Undo2,
    Save,
    X,
    ShieldCheck,
    Eye,
    Radio,
    WifiOff,
    LoaderCircle
} from "lucide-react";

const inputClass =
    "w-full bg-slate-800 border border-slate-700 rounded-lg p-3 disabled:opacity-40";

function History() {

    const {
        data,
        editSale,
        undoSale,
        getBasePrice,

        // FIREBASE STATES
        isAdmin,
        loading,
        saving,
        syncError,
        databaseReady,
        isLive

    } = useAuction();

    const [search, setSearch] = useState("");
    const [filter, setFilter] = useState("All");

    const [editingId, setEditingId] = useState(null);
    const [originalTransaction, setOriginalTransaction] = useState(null);

    const [teamId, setTeamId] = useState("");
    const [points, setPoints] = useState("");

    const [message, setMessage] = useState("");
    const [error, setError] = useState("");

    const canModify =
        isAdmin &&
        databaseReady &&
        isLive &&
        !loading &&
        !saving &&
        !syncError;

    // ==========================================
    // SELECTED TRANSACTION
    // ==========================================

    const editingTransaction = data.transactions.find(
        t => t.id === editingId
    );

    const editingPlayer = data.players.find(
        p => p.id === editingTransaction?.playerId
    );

    const isRetained =
        editingTransaction?.type === "Retained";

    const minimumPoints = isRetained
        ? 0
        : editingPlayer
            ? getBasePrice(editingPlayer.role)
            : 0;

    // ==========================================
    // TRANSACTION STATISTICS
    // ==========================================

    const soldCount = data.transactions.filter(
        t => t.type !== "Retained"
    ).length;

    const retainedCount = data.transactions.filter(
        t => t.type === "Retained"
    ).length;

    const totalPoints = data.transactions.reduce(
        (sum, t) => sum + t.points,
        0
    );

    const highestBid = Math.max(
        0,
        ...data.transactions
            .filter(t => t.type !== "Retained")
            .map(t => t.points)
    );

    // ==========================================
    // CLEAR EDIT FORM
    // ==========================================

    function cancelEdit() {

        setEditingId(null);
        setOriginalTransaction(null);
        setTeamId("");
        setPoints("");
    }

    // ==========================================
    // CLEAR ADMIN DATA AFTER LOGOUT
    // ==========================================

    useEffect(() => {

        if (!isAdmin) {

            cancelEdit();

            setMessage("");
            setError("");
        }

    }, [isAdmin]);

    // ==========================================
    // DETECT REMOTE TRANSACTION CHANGES
    // ==========================================

    const transactionChanged = Boolean(

        editingId &&
        originalTransaction &&

        (
            !editingTransaction ||

            editingTransaction.teamId !==
                originalTransaction.teamId ||

            editingTransaction.points !==
                originalTransaction.points ||

            editingTransaction.type !==
                originalTransaction.type ||

            editingTransaction.playerId !==
                originalTransaction.playerId
        )
    );

    useEffect(() => {

        if (
            isAdmin &&
            transactionChanged &&
            !saving
        ) {

            cancelEdit();

            setMessage("");

            setError(
                "This transaction was modified or removed. " +
                "Please select the latest transaction and try again."
            );
        }

    }, [isAdmin, transactionChanged, saving]);

    // ==========================================
    // ADMIN PERMISSION VALIDATION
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
    // START EDITING
    // ==========================================

    function handleEdit(transaction) {

        if (!canModify) return;

        setEditingId(transaction.id);

        setOriginalTransaction({
            ...transaction
        });

        setTeamId(
            String(transaction.teamId)
        );

        setPoints(
            String(transaction.points)
        );

        setMessage("");
        setError("");
    }

    // ==========================================
    // UPDATE SALE OR RETENTION
    // ==========================================

    async function handleUpdate(e) {

        e.preventDefault();

        setError("");
        setMessage("");

        try {

            requireModificationAccess();

            if (
                !editingTransaction ||
                !editingPlayer
            ) {

                throw new Error(
                    "Transaction no longer exists"
                );
            }

            if (transactionChanged) {

                throw new Error(
                    "Transaction changed on another device. " +
                    "Select the transaction again."
                );
            }

            const newTeam = data.teams.find(
                t => t.id === Number(teamId)
            );

            if (!newTeam) {

                throw new Error(
                    "Select a valid team"
                );
            }

            if (
                points.trim() === "" ||

                !Number.isSafeInteger(
                    Number(points)
                ) ||

                Number(points) < minimumPoints
            ) {

                throw new Error(
                    `Minimum allowed points: ${minimumPoints}`
                );
            }

            const confirmed = window.confirm(

                `Update ${isRetained ? "retention" : "sale"} ` +

                `of ${editingPlayer.name} to ` +

                `${newTeam.name} for ${Number(points)} points?`
            );

            if (!confirmed) return;

            // WAIT FOR FIREBASE CONFIRMATION

            await editSale(
                editingId,
                Number(teamId),
                Number(points)
            );

            cancelEdit();

            // SUCCESS ONLY AFTER DATABASE WRITE

            setMessage(

                isRetained

                    ? "Retention updated successfully"

                    : "Sale updated successfully"
            );

        } catch (err) {

            setMessage("");

            setError(
                err.message ||
                "Unable to update transaction"
            );
        }
    }

    // ==========================================
    // UNDO SALE OR RETENTION
    // ==========================================

    async function handleUndo(transaction) {

        setError("");
        setMessage("");

        try {

            requireModificationAccess();

            const currentTransaction =
                data.transactions.find(
                    t => t.id === transaction.id
                );

            if (!currentTransaction) {

                throw new Error(
                    "Transaction no longer exists"
                );
            }

            const player = data.players.find(
                p => p.id === currentTransaction.playerId
            );

            if (!player) {

                throw new Error(
                    "Player not found"
                );
            }

            const retained =
                currentTransaction.type === "Retained";

            const confirmed = window.confirm(

                `Undo ${retained ? "retention" : "sale"} of ` +

                `${player.name}? ` +

                `Refund ${currentTransaction.points} points?`
            );

            if (!confirmed) return;

            // WAIT FOR FIREBASE CONFIRMATION

            await undoSale(
                currentTransaction.id
            );

            if (
                editingId === currentTransaction.id
            ) {

                cancelEdit();
            }

            setMessage(

                `${player.name} is available again. ` +

                `${currentTransaction.points} points refunded.`
            );

        } catch (err) {

            setMessage("");

            setError(
                err.message ||
                "Unable to undo transaction"
            );
        }
    }

    // ==========================================
    // SEARCH AND FILTER
    // ==========================================

    const filteredTransactions = [...data.transactions]

        .sort(
            (a, b) =>
                new Date(b.date) -
                new Date(a.date)
        )

        .filter(transaction => {

            const player = data.players.find(
                p => p.id === transaction.playerId
            );

            const team = data.teams.find(
                t => t.id === transaction.teamId
            );

            const type =
                transaction.type ?? "Sold";

            const retentionType =
                type === "Retained"

                    ? transaction.points === 0

                        ? "Direct Retention"

                        : "Paid Retention"

                    : "";

            const text = `

                ${player?.name || ""}

                ${player?.role || ""}

                ${team?.name || ""}

                ${type}

                ${retentionType}

            `.toLowerCase();

            return (

                text.includes(
                    search.trim().toLowerCase()
                ) &&

                (
                    filter === "All" ||
                    type === filter
                )
            );
        });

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

                    Loading auction history...

                </p>

            </div>
        );
    }

    return (

        <div className="p-2 sm:p-6 max-w-[1600px] mx-auto">

            {/* PAGE HEADER */}

            <h1 className="text-3xl font-bold flex items-center gap-3">

                <HistoryIcon className="text-yellow-400" />

                Auction History

            </h1>

            <p className="text-slate-400 mt-2">

                {isAdmin

                    ? "Manage auction sales and player retentions"

                    : "View live auction sales and player retentions"}

            </p>

            {/* ADMIN / SPECTATOR STATUS */}

            <div className="flex flex-wrap items-center gap-3 mt-4">

                {isAdmin ? (

                    <span className="flex items-center gap-2 bg-green-500/10 text-green-400 px-3 py-2 rounded-lg text-sm">

                        <ShieldCheck size={17} />

                        Administrator Mode

                    </span>

                ) : (

                    <span className="flex items-center gap-2 bg-blue-500/10 text-blue-400 px-3 py-2 rounded-lg text-sm">

                        <Eye size={17} />

                        Spectator Mode

                    </span>

                )}

                {isLive && databaseReady && !syncError && (

                    <span className="flex items-center gap-2 text-green-400 text-sm">

                        <Radio size={17} />

                        Live Updates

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

                            Displayed history may be outdated.
                            Editing and undo operations are disabled.

                        </p>

                    </div>

                </div>

            )}

            {/* DATABASE INITIALIZATION WARNING */}

            {!databaseReady && isLive && !syncError && (

                <div className="mt-5 p-4 bg-yellow-500/10 border border-yellow-500/40 rounded-xl text-yellow-400">

                    <p className="font-bold">

                        Auction database not initialized

                    </p>

                    <p className="text-sm mt-1">

                        {isAdmin

                            ? "Initialize the cloud database from Settings when migration is ready."

                            : "Auction history will appear once the administrator initializes the database."}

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

                    Saving transaction changes to Firebase...

                </div>

            )}

            {/* SUCCESS MESSAGE */}

            {isAdmin && message && (

                <div className="mt-5 p-4 rounded-xl bg-green-500/10 border border-green-500 text-green-400">

                    {message}

                </div>

            )}

            {/* ERROR MESSAGE */}

            {isAdmin && error && (

                <div className="mt-5 p-4 rounded-xl bg-red-500/10 border border-red-500 text-red-400">

                    {error}

                </div>

            )}

            {/* STATISTICS */}

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mt-6">

                {[
                    [
                        "Sold Players",
                        soldCount,
                        "text-green-400"
                    ],
                    [
                        "Retained Players",
                        retainedCount,
                        "text-purple-400"
                    ],
                    [
                        "Total Points Spent",
                        totalPoints,
                        "text-yellow-400"
                    ],
                    [
                        "Highest Auction Bid",
                        highestBid,
                        "text-blue-400"
                    ]

                ].map(([label, value, color]) => (

                    <div
                        key={label}
                        className="bg-slate-900 border border-slate-700 rounded-xl p-5"
                    >

                        <p className="text-slate-400">

                            {label}

                        </p>

                        <h2 className={`text-3xl font-bold mt-2 ${color}`}>

                            {value.toLocaleString("en-IN")}

                        </h2>

                    </div>

                ))}

            </div>

            {/* ADMIN ONLY EDIT TRANSACTION */}

            {isAdmin &&
                editingTransaction &&
                !transactionChanged && (

                <form
                    onSubmit={handleUpdate}
                    className="bg-slate-900 border border-yellow-400 rounded-xl p-6 mt-6"
                >

                    <h2 className="text-xl font-bold text-yellow-400">

                        Edit {isRetained ? "Retention" : "Sale"}

                    </h2>

                    {/* PLAYER DETAILS */}

                    <div className="bg-slate-800 rounded-xl p-4 mt-4">

                        <h3 className="text-xl font-bold">

                            {editingPlayer?.name}

                        </h3>

                        <p className="text-slate-400 mt-2">

                            {roleIcons[editingPlayer?.role] || "🏏"}{" "}

                            {editingPlayer?.role}

                        </p>

                        <p className="mt-2">

                            Current Team: {

                                data.teams.find(
                                    t => t.id === editingTransaction.teamId
                                )?.name || "Unknown"

                            }

                        </p>

                        <p className="mt-2">

                            Previous Points: {editingTransaction.points}

                        </p>

                        {isRetained ? (

                            <p className="text-purple-400 mt-2">

                                Zero points = Direct retention.
                                Positive points = Paid retention.

                            </p>

                        ) : (

                            <p className="text-yellow-400 mt-2">

                                Category Base Price: {minimumPoints}

                            </p>

                        )}

                    </div>

                    {/* EDIT FIELDS */}

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-5">

                        <div>

                            <label className="block mb-2">

                                Team

                            </label>

                            <select
                                value={teamId}
                                onChange={e => setTeamId(e.target.value)}
                                className={inputClass}
                                disabled={!canModify}
                                required
                            >

                                {data.teams.map(team => (

                                    <option
                                        key={team.id}
                                        value={team.id}
                                    >

                                        {team.name}

                                    </option>

                                ))}

                            </select>

                        </div>

                        <div>

                            <label className="block mb-2">

                                {isRetained

                                    ? "Retention Points"

                                    : "Sold Points"}

                            </label>

                            <input
                                type="number"
                                min={minimumPoints}
                                step="1"
                                value={points}
                                onChange={e => setPoints(e.target.value)}
                                disabled={!canModify}
                                required
                                className={inputClass}
                            />

                        </div>

                    </div>

                    {/* EDIT BUTTONS */}

                    <div className="flex flex-wrap gap-3 mt-5">

                        <button
                            type="submit"
                            disabled={!canModify}
                            className="bg-yellow-400 hover:bg-yellow-500 disabled:opacity-40 disabled:cursor-not-allowed text-black font-bold px-5 py-3 rounded-lg flex items-center gap-2"
                        >

                            {saving ? (

                                <LoaderCircle
                                    size={18}
                                    className="animate-spin"
                                />

                            ) : (

                                <Save size={18} />

                            )}

                            {saving

                                ? "Saving..."

                                : "Save Changes"}

                        </button>

                        <button
                            type="button"
                            onClick={cancelEdit}
                            disabled={saving}
                            className="bg-slate-700 hover:bg-slate-600 disabled:opacity-40 px-5 py-3 rounded-lg flex items-center gap-2"
                        >

                            <X size={18} />

                            Cancel

                        </button>

                    </div>

                </form>

            )}

            {/* TRANSACTION TABLE */}

            <div className="bg-slate-900 border border-slate-700 rounded-xl p-4 sm:p-6 mt-8">

                <h2 className="text-xl font-bold mb-5">

                    All Transactions ({data.transactions.length})

                </h2>

                {/* SEARCH AND FILTERS */}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-5">

                    <div className="relative">

                        <Search
                            size={20}
                            className="absolute left-3 top-3 text-slate-400"
                        />

                        <input
                            value={search}
                            onChange={e => setSearch(e.target.value)}
                            placeholder="Search player, category or team..."
                            className={`${inputClass} pl-11`}
                        />

                    </div>

                    <select
                        value={filter}
                        onChange={e => setFilter(e.target.value)}
                        className={inputClass}
                    >

                        <option value="All">

                            All Transactions

                        </option>

                        <option value="Sold">

                            Sold Players

                        </option>

                        <option value="Retained">

                            Retained Players

                        </option>

                    </select>

                </div>

                <p className="text-slate-400 text-sm mb-4">

                    Showing {filteredTransactions.length} of {data.transactions.length} transactions

                </p>

                {/* TABLE */}

                <div className="overflow-x-auto">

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

                                {isAdmin && (

                                    <th className="p-4">

                                        Actions

                                    </th>

                                )}

                            </tr>

                        </thead>

                        <tbody>

                            {filteredTransactions.map((transaction, index) => {

                                const player = data.players.find(
                                    p => p.id === transaction.playerId
                                );

                                const team = data.teams.find(
                                    t => t.id === transaction.teamId
                                );

                                const retained =
                                    transaction.type === "Retained";

                                return (

                                    <tr
                                        key={transaction.id}
                                        className="border-b border-slate-800 hover:bg-slate-800/40"
                                    >

                                        <td className="p-4">

                                            {index + 1}

                                        </td>

                                        <td className="p-4 font-bold">

                                            {player?.name || "Unknown"}

                                        </td>

                                        <td className="p-4">

                                            {roleIcons[player?.role] || "🏏"}{" "}

                                            {player?.role || "Unknown"}

                                        </td>

                                        <td
                                            className="p-4 font-bold"
                                            style={{
                                                color: team?.color
                                            }}
                                        >

                                            {team?.name || "Unknown"}

                                        </td>

                                        {/* TRANSACTION TYPE */}

                                        <td className="p-4">

                                            <span className={`px-3 py-1 rounded-full text-sm font-bold ${

                                                retained

                                                    ? "bg-purple-500/10 text-purple-400"

                                                    : "bg-green-500/10 text-green-400"

                                            }`}>

                                                {retained

                                                    ? "Retained"

                                                    : "Sold"}

                                            </span>

                                            {retained && (

                                                <p className="text-xs text-purple-300 mt-2">

                                                    {transaction.points === 0

                                                        ? "Direct Retention"

                                                        : "Paid Retention"}

                                                </p>

                                            )}

                                        </td>

                                        {/* POINTS */}

                                        <td className={`p-4 font-bold ${

                                            retained

                                                ? "text-purple-400"

                                                : "text-green-400"

                                        }`}>

                                            {transaction.points.toLocaleString("en-IN")}

                                        </td>

                                        {/* TRANSACTION TIME */}

                                        <td className="p-4 text-sm text-slate-400">

                                            {new Date(transaction.date)
                                                .toLocaleString("en-IN")}

                                        </td>

                                        {/* ADMIN ONLY ACTIONS */}

                                        {isAdmin && (

                                            <td className="p-4">

                                                <div className="flex gap-4">

                                                    <button
                                                        onClick={() => handleEdit(transaction)}
                                                        disabled={!canModify}
                                                        className="text-blue-400 hover:text-blue-300 disabled:opacity-30 disabled:cursor-not-allowed flex items-center gap-1"
                                                    >

                                                        <Pencil size={17} />

                                                        Edit

                                                    </button>

                                                    <button
                                                        onClick={() => handleUndo(transaction)}
                                                        disabled={!canModify}
                                                        className="text-red-400 hover:text-red-300 disabled:opacity-30 disabled:cursor-not-allowed flex items-center gap-1"
                                                    >

                                                        <Undo2 size={17} />

                                                        Undo

                                                    </button>

                                                </div>

                                            </td>

                                        )}

                                    </tr>

                                );
                            })}

                            {/* EMPTY TABLE */}

                            {filteredTransactions.length === 0 && (

                                <tr>

                                    <td
                                        colSpan={isAdmin ? 8 : 7}
                                        className="p-12 text-center text-slate-400"
                                    >

                                        {!databaseReady

                                            ? "Waiting for auction data"

                                            : "No transactions found"}

                                    </td>

                                </tr>

                            )}

                        </tbody>

                    </table>

                </div>

            </div>

        </div>
    );
}

export default History;