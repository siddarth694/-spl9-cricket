import {useSeason} from "../context/SeasonContext.jsx";
import {ArchivePlayers} from "../archive/ArchiveSections.jsx";
import {Link} from "react-router-dom";
import PlayerAnalytics from "../components/analytics/PlayerAnalytics.jsx";
import { SEASON_NUMBER } from "../utils/season.js";
import { useState, useEffect } from "react";

import { useAuction } from "../context/AuctionContext.jsx";

import {
    roles,
    roleIcons,
    isAssignedPlayer,
    MAX_RETENTIONS
} from "../utils/storage.js";



import {
    Users,
    UserPlus,
    ListPlus,
    Search,
    Pencil,
    Trash2,
    Save,
    X,
    Download,
    RotateCcw,
    ShieldCheck,
    Eye,
    LoaderCircle,
    WifiOff,
    Radio
} from "lucide-react";

const inputClass =
    "w-full bg-slate-800 border border-slate-700 rounded-lg p-3 disabled:opacity-50";

const sectionClass =
    "bg-slate-900 border border-slate-700 rounded-xl p-6";

const statusColors = {
    Available: "bg-blue-500/10 text-blue-400",
    Sold: "bg-green-500/10 text-green-400",
    Unsold: "bg-red-500/10 text-red-400",
    Retained: "bg-purple-500/10 text-purple-400"
};

// CATEGORY SELECTION

function CategoryOptions({
    value,
    onChange,
    name,
    disabled = false
}) {

    return (

        <div className="grid grid-cols-2 gap-3">

            {roles.map(role => (

                <label
                    key={role}
                    className={`border rounded-xl p-3 flex items-center gap-3 ${
                        disabled
                            ? "opacity-50 cursor-not-allowed"
                            : "cursor-pointer"
                    } ${
                        value === role
                            ? "border-yellow-400 bg-yellow-400/10"
                            : "border-slate-700 bg-slate-800"
                    }`}
                >

                    <input
                        type="radio"
                        name={name}
                        value={role}
                        checked={value === role}
                        onChange={() => onChange(role)}
                        className="accent-yellow-400"
                        disabled={disabled}
                        required
                    />

                    <span>{roleIcons[role]}</span>

                    <span className="font-medium">
                        {role}
                    </span>

                </label>

            ))}

        </div>
    );
}

function Players() {

    const {
        data,
        updateData,
        addPlayer,
        editPlayer,
        deletePlayer,
        makeAvailable,

        // FIREBASE STATES
        isAdmin,
        loading,
        saving,
        syncError,
        databaseReady,
        isLive

    } = useAuction();

    const [name, setName] = useState("");
    const [role, setRole] = useState("");

    const [bulkNames, setBulkNames] = useState("");
    const [bulkRole, setBulkRole] = useState("");

    const [search, setSearch] = useState("");
    const [filtersOpen, setFiltersOpen] = useState(false);
    const [categoryFilter, setCategoryFilter] = useState("All");
    const [statusFilter, setStatusFilter] = useState("All");

    const [editingId, setEditingId] = useState(null);
    const [editName, setEditName] = useState("");
    const [editRole, setEditRole] = useState("");

    const [message, setMessage] = useState("");
    const [error, setError] = useState("");

    const canModify =
        isAdmin &&
        databaseReady &&
        isLive &&
        !loading &&
        !saving &&
        !syncError;

    // CLEAR ADMIN FORM DATA AFTER LOGOUT

    useEffect(() => {

        if (!isAdmin) {

            setName("");
            setRole("");
            setBulkNames("");
            setBulkRole("");
            setEditingId(null);
            setEditName("");
            setEditRole("");
            setMessage("");
            setError("");
        }

    }, [isAdmin]);

    // ==========================================
    // PLAYER STATISTICS
    // ==========================================

    const totalPlayers = data.players.length;

    const availableCount = data.players.filter(
        p => p.status === "Available"
    ).length;

    const soldCount = data.players.filter(
        p => p.status === "Sold"
    ).length;

    const unsoldCount = data.players.filter(
        p => p.status === "Unsold"
    ).length;

    const retainedCount = data.players.filter(
        p => p.status === "Retained"
    ).length;

    const directRetentionCount = data.transactions.filter(
        t => t.type === "Retained" && t.points === 0
    ).length;

    const paidRetentionCount = data.transactions.filter(
        t => t.type === "Retained" && t.points > 0
    ).length;

    const retentionPoints = data.transactions
        .filter(t => t.type === "Retained")
        .reduce((sum, t) => sum + t.points, 0);

    const maxLeagueRetentions =
        data.teams.length * MAX_RETENTIONS;

    const allCategories = [
        ...new Set([
            ...roles,
            ...data.players.map(p => p.role)
        ])
    ];

    // ==========================================
    // NOTIFICATIONS
    // ==========================================

    function showSuccess(text) {

        setMessage(text);
        setError("");
    }

    function showError(text) {

        setError(text);
        setMessage("");
    }

    function clearNotifications() {

        setMessage("");
        setError("");
    }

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
                "Internet connection unavailable"
            );
        }

        if (saving) {
            throw new Error(
                "Another operation is in progress"
            );
        }
    }

    // ==========================================
    // INDIVIDUAL REGISTRATION
    // ==========================================

    async function handleAddPlayer(e) {

        e.preventDefault();

        clearNotifications();

        try {

            requireModificationAccess();

            if (!name.trim()) {
                throw new Error("Enter player name");
            }

            if (!roles.includes(role)) {
                throw new Error("Select player category");
            }

            await addPlayer(name, role);

            showSuccess(
                `${name.trim()} registered successfully`
            );

            setName("");
            setRole("");

        } catch (err) {

            showError(err.message);
        }
    }

    // ==========================================
    // BULK REGISTRATION
    // ==========================================

    async function handleBulkAdd(e) {

        e.preventDefault();

        clearNotifications();

        try {

            requireModificationAccess();

            if (!roles.includes(bulkRole)) {
                throw new Error("Select a category");
            }

            const names = bulkNames
                .split(/[\n,]+/)
                .map(name => name.trim())
                .filter(Boolean);

            if (names.length === 0) {
                throw new Error(
                    "Enter at least one player name"
                );
            }

            const newPlayers = names.map(playerName => ({
                id: crypto.randomUUID(),
                name: playerName,
                role: bulkRole,
                status: "Available"
            }));

            await updateData({

                ...data,

                players: [
                    ...data.players,
                    ...newPlayers
                ]
            });

            showSuccess(
                `${newPlayers.length} players registered successfully`
            );

            setBulkNames("");
            setBulkRole("");

        } catch (err) {

            showError(err.message);
        }
    }

    // ==========================================
    // EDIT PLAYER
    // ==========================================

    function startEdit(player) {

        if (!canModify) return;

        setEditingId(player.id);
        setEditName(player.name);
        setEditRole(player.role);

        clearNotifications();
    }

    function cancelEdit() {

        setEditingId(null);
        setEditName("");
        setEditRole("");
    }

    async function handleEditPlayer(e) {

        e.preventDefault();

        clearNotifications();

        try {

            requireModificationAccess();

            await editPlayer(editingId, {
                name: editName,
                role: editRole
            });

            showSuccess(
                "Player updated successfully"
            );

            cancelEdit();

        } catch (err) {

            showError(err.message);
        }
    }

    // ==========================================
    // DELETE PLAYER
    // ==========================================

    async function handleDelete(player) {

        clearNotifications();

        try {

            requireModificationAccess();

            if (isAssignedPlayer(player)) {

                throw new Error(
                    "Undo the sale or retention before deleting this player"
                );
            }

            if (!window.confirm(
                `Delete ${player.name}?`
            )) return;

            await deletePlayer(player.id);

            if (editingId === player.id) {
                cancelEdit();
            }

            showSuccess(
                `${player.name} deleted successfully`
            );

        } catch (err) {

            showError(err.message);
        }
    }

    // ==========================================
    // INDIVIDUAL RE-AUCTION
    // ==========================================

    async function handleMakeAvailable(player) {

        clearNotifications();

        try {

            requireModificationAccess();

            if (!window.confirm(
                `Make ${player.name} available for auction again?`
            )) return;

            await makeAvailable(player.id);

            showSuccess(
                `${player.name} is available for auction again`
            );

        } catch (err) {

            showError(err.message);
        }
    }

    // ==========================================
    // PDF EXPORT
    // AVAILABLE TO EVERYONE
    // ==========================================

    async function handleDownloadPDF() {

        try {

            if (!databaseReady || loading) {
                throw new Error(
                    "Player data is not available yet"
                );
            }

            if (!isLive && !window.confirm(
                "Connection unavailable. Download the last received player data?"
            )) return;

            const { downloadPlayersPDF } = await import("../utils/pdfExport.js");
            downloadPlayersPDF(data);

            showSuccess(
                "Registered players PDF generated"
            );

        } catch (err) {

            showError(err.message);
        }
    }

    // ==========================================
    // SEARCH AND FILTER
    // ==========================================

    const filteredPlayers = data.players.filter(player => {

        const transaction = data.transactions.find(
            t => t.playerId === player.id
        );

        const team = data.teams.find(
            t => t.id === transaction?.teamId
        );

        const searchableText = `
            ${player.name}
            ${player.role}
            ${player.status}
            ${team?.name ?? ""}
        `.toLowerCase();

        const matchesSearch = searchableText.includes(
            search.trim().toLowerCase()
        );

        const matchesCategory =
            categoryFilter === "All" ||
            player.role === categoryFilter;

        const matchesStatus =
            statusFilter === "All" ||
            player.status === statusFilter;

        return (
            matchesSearch &&
            matchesCategory &&
            matchesStatus
        );
    });

    // ==========================================
    // LOADING SCREEN
    // ==========================================

    if (loading) {

        return (

            <div className="min-h-[60vh] flex flex-col items-center justify-center">

                <LoaderCircle
                    size={42}
                    className="animate-spin text-yellow-400"
                />

                <p className="text-slate-400 mt-4">
                    Loading registered players...
                </p>

            </div>
        );
    }

    return (

        <div className="p-2 sm:p-6 max-w-[1600px] mx-auto">

            <details className="spl-card spl-player-analytics" style={{marginBottom:12,padding:12}}><summary>Player analytics</summary><PlayerAnalytics /></details>

            {/* PAGE HEADER */}

            <div className="flex flex-wrap justify-between items-center gap-4">

                <div>

                    <h1 className="text-3xl font-bold flex items-center gap-3">

                        <Users className="text-yellow-400" />

                        {isAdmin
                            ? "Player Management"
                            : "Registered Players"}

                    </h1>

                    <p className="text-slate-400 mt-2">

                        {isAdmin
                            ? `Register and manage SPL Season ${SEASON_NUMBER} players`
                            : `View SPL Season ${SEASON_NUMBER} players and live auction results`}

                    </p>

                    <div className="flex flex-wrap items-center gap-3 mt-3">

                        

                        {isLive && databaseReady && !syncError && (

                            <span className="flex items-center gap-2 text-green-400 text-sm">

                                <Radio size={16} />

                                Live Updates

                            </span>

                        )}

                    </div>

                </div>

                <button
                    onClick={handleDownloadPDF}
                    disabled={!databaseReady}
                    className="bg-green-600 hover:bg-green-700 disabled:opacity-40 disabled:cursor-not-allowed px-5 py-3 rounded-xl font-bold flex items-center gap-2"
                >

                    <Download size={20} />

                    Download Players PDF

                </button>

            </div>

            {/* FIREBASE CONNECTION ERROR */}

            {syncError && (

                <div className="mt-5 p-4 bg-red-500/10 border border-red-500/40 rounded-xl text-red-400">

                    <p className="font-bold">
                        Synchronization Error
                    </p>

                    <p className="text-sm mt-1">
                        {syncError}
                    </p>

                </div>

            )}

            {/* OFFLINE WARNING */}

            {!isLive && !syncError && (

                <div className="mt-5 p-4 bg-orange-500/10 border border-orange-500/40 rounded-xl text-orange-400 flex items-center gap-3">

                    <WifiOff size={22} />

                    <div>

                        <p className="font-bold">
                            Live connection unavailable
                        </p>

                        <p className="text-sm mt-1">
                            Displayed data may be outdated.
                            Editing is disabled until the connection returns.
                        </p>

                    </div>

                </div>

            )}

            {/* DATABASE INITIALIZATION WARNING */}

            {!databaseReady && !syncError && isLive && (

                <div className="mt-5 p-4 bg-yellow-500/10 border border-yellow-500/40 rounded-xl text-yellow-400">

                    <p className="font-bold">
                        Auction database not initialized
                    </p>

                    <p className="text-sm mt-1">

                        {isAdmin
                            ? "Import the initial auction data from Settings when migration is ready."
                            : "Player registrations will appear once the administrator initializes the auction."}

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

                    Saving changes to Firebase...

                </div>

            )}

            {/* NOTIFICATIONS */}

            {message && (

                <div className="mt-5 p-4 bg-green-500/10 border border-green-500 rounded-xl text-green-400">

                    {message}

                </div>

            )}

            {error && (

                <div className="mt-5 p-4 bg-red-500/10 border border-red-500 rounded-xl text-red-400">

                    {error}

                </div>

            )}

            {/* OVERALL STATISTICS */}

            <div className="grid grid-cols-2 lg:grid-cols-5 gap-4 mt-6">

                {[
                    ["Total Registered", totalPlayers, "text-white"],
                    ["Available", availableCount, "text-blue-400"],
                    ["Sold", soldCount, "text-green-400"],
                    ["Unsold", unsoldCount, "text-red-400"],
                    ["Retained", retainedCount, "text-purple-400"]
                ].map(([label, count, color]) => (

                    <div
                        key={label}
                        className="bg-slate-900 border border-slate-700 rounded-xl p-5"
                    >

                        <p className="text-slate-400">
                            {label}
                        </p>

                        <h2 className={`text-3xl font-bold mt-2 ${color}`}>
                            {count}
                        </h2>

                    </div>

                ))}

            </div>

            {/* RETENTION STATISTICS */}

            <div className="bg-purple-500/5 border border-purple-500/40 rounded-xl p-6 mt-6">

                <h2 className="text-xl font-bold text-purple-400">
                    🛡️ Retention Overview
                </h2>

                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mt-5">

                    {[
                        [
                            "Total Retained",
                            `${retainedCount}/${maxLeagueRetentions}`
                        ],
                        [
                            "Direct Retentions",
                            directRetentionCount
                        ],
                        [
                            "Paid Retentions",
                            paidRetentionCount
                        ],
                        [
                            "Retention Points Spent",
                            retentionPoints
                        ]
                    ].map(([label, value]) => (

                        <div
                            key={label}
                            className="bg-slate-900 rounded-xl p-4"
                        >

                            <p className="text-slate-400 text-sm">
                                {label}
                            </p>

                            <h3 className="text-3xl font-bold text-purple-400 mt-2">
                                {value}
                            </h3>

                        </div>

                    ))}

                </div>

            </div>

            {/* CATEGORY STATISTICS */}

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mt-6">

                {roles.map(category => (

                    <div
                        key={category}
                        className="bg-slate-900 border border-slate-700 rounded-xl p-5"
                    >

                        <div className="flex items-center gap-3">

                            <span className="text-3xl">
                                {roleIcons[category]}
                            </span>

                            <div>

                                <p className="text-slate-400">
                                    {category}
                                </p>

                                <h3 className="text-2xl font-bold">

                                    {
                                        data.players.filter(
                                            p => p.role === category
                                        ).length
                                    }

                                </h3>

                            </div>

                        </div>

                    </div>

                ))}

            </div>

            {/* ADMIN ONLY REGISTRATION FORMS */}

            {isAdmin && (

                <details className="spl-card mt-4 p-3"><summary className="font-semibold">Register players</summary>
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mt-4">

                    {/* INDIVIDUAL REGISTRATION */}

                    <form
                        onSubmit={handleAddPlayer}
                        className={sectionClass}
                    >

                        <h2 className="text-xl font-bold flex items-center gap-2">

                            <UserPlus className="text-yellow-400" />

                            Register Player

                        </h2>

                        <label className="block mt-5 mb-2">
                            Player Name
                        </label>

                        <input
                            value={name}
                            onChange={e => setName(e.target.value)}
                            placeholder="Enter player name"
                            className={inputClass}
                            disabled={!canModify}
                            required
                        />

                        <label className="block mt-5 mb-3">
                            Select Category
                        </label>

                        <CategoryOptions
                            value={role}
                            onChange={setRole}
                            name="singleCategory"
                            disabled={!canModify}
                        />

                        <button
                            type="submit"
                            disabled={!canModify}
                            className="w-full bg-yellow-400 hover:bg-yellow-500 disabled:opacity-40 disabled:cursor-not-allowed text-black font-bold rounded-xl p-3 mt-5 flex items-center justify-center gap-2"
                        >

                            {saving && (
                                <LoaderCircle
                                    size={18}
                                    className="animate-spin"
                                />
                            )}

                            {saving
                                ? "Saving..."
                                : "Register Player"}

                        </button>

                    </form>

                    {/* BULK REGISTRATION */}

                    <form
                        onSubmit={handleBulkAdd}
                        className={sectionClass}
                    >

                        <h2 className="text-xl font-bold flex items-center gap-2">

                            <ListPlus className="text-yellow-400" />

                            Bulk Registration

                        </h2>

                        <label className="block mt-5 mb-2">
                            Player Names
                        </label>

                        <textarea
                            value={bulkNames}
                            onChange={e => setBulkNames(e.target.value)}
                            placeholder={"Player 1\nPlayer 2\nPlayer 3"}
                            rows={5}
                            className={inputClass}
                            disabled={!canModify}
                            required
                        />

                        <p className="text-slate-400 text-sm mt-2">
                            Enter one name per line or separate names with commas.
                        </p>

                        <label className="block mt-5 mb-3">
                            Select Category
                        </label>

                        <CategoryOptions
                            value={bulkRole}
                            onChange={setBulkRole}
                            name="bulkCategory"
                            disabled={!canModify}
                        />

                        <button
                            type="submit"
                            disabled={!canModify}
                            className="w-full bg-blue-600 hover:bg-blue-700 disabled:opacity-40 disabled:cursor-not-allowed font-bold rounded-xl p-3 mt-5 flex items-center justify-center gap-2"
                        >

                            {saving && (
                                <LoaderCircle
                                    size={18}
                                    className="animate-spin"
                                />
                            )}

                            {saving
                                ? "Saving..."
                                : "Register All Players"}

                        </button>

                    </form>

                </div>
                </details>

            )}

            {/* ADMIN ONLY EDIT FORM */}

            {isAdmin && editingId && (

                <form
                    onSubmit={handleEditPlayer}
                    className="bg-slate-900 border border-yellow-400 rounded-xl p-6 mt-6"
                >

                    <h2 className="text-xl font-bold text-yellow-400">
                        Edit Player
                    </h2>

                    <label className="block mt-5 mb-2">
                        Player Name
                    </label>

                    <input
                        value={editName}
                        onChange={e => setEditName(e.target.value)}
                        className={inputClass}
                        disabled={!canModify}
                        required
                    />

                    <label className="block mt-5 mb-3">
                        Player Category
                    </label>

                    <CategoryOptions
                        value={editRole}
                        onChange={setEditRole}
                        name="editCategory"
                        disabled={!canModify}
                    />

                    <div className="flex gap-3 mt-5">

                        <button
                            type="submit"
                            disabled={!canModify}
                            className="bg-yellow-400 disabled:opacity-40 text-black font-bold px-5 py-3 rounded-lg flex items-center gap-2"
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
                            className="bg-slate-700 disabled:opacity-40 px-5 py-3 rounded-lg flex items-center gap-2"
                        >

                            <X size={18} />

                            Cancel

                        </button>

                    </div>

                </form>

            )}

            {/* REGISTERED PLAYERS TABLE */}

            <div className={`${sectionClass} mt-8`}>

                <h2 className="text-xl font-bold">
                    Registered Players ({totalPlayers})
                </h2>

                {/* FILTERS */}

                <div className="spl-player-filters mt-3 mb-3">

                    <div className="relative">

                        <Search
                            size={20}
                            className="absolute left-3 top-3 text-slate-400"
                        />

                        <input
                            value={search}
                            onChange={e => setSearch(e.target.value)}
                            placeholder="Search player or team..."
                            className={`${inputClass} pl-11`}
                        />

                    </div>

                    <button type="button" className="spl-button" aria-expanded={filtersOpen} onClick={()=>setFiltersOpen(v=>!v)}>Filters{categoryFilter!=="All" || statusFilter!=="All" ? " •" : ""}</button>
                    <div className="spl-player-filter-options" hidden={!filtersOpen}>
                    <select
                        value={categoryFilter}
                        onChange={e => setCategoryFilter(e.target.value)}
                        className={inputClass}
                    >

                        <option value="All">
                            All Categories
                        </option>

                        {allCategories.map(category => (

                            <option
                                key={category}
                                value={category}
                            >
                                {category}
                            </option>

                        ))}

                    </select>

                    <select
                        value={statusFilter}
                        onChange={e => setStatusFilter(e.target.value)}
                        className={inputClass}
                    >

                        <option value="All">
                            All Statuses
                        </option>

                        <option value="Available">
                            Available
                        </option>

                        <option value="Sold">
                            Sold
                        </option>

                        <option value="Unsold">
                            Unsold
                        </option>

                        <option value="Retained">
                            Retained
                        </option>

                    </select>
                    </div>
                </div>

                <p className="text-slate-400 text-sm mb-4">

                    Showing {filteredPlayers.length} of {totalPlayers} players

                </p>

                <div className="overflow-x-auto">

                    <table className="w-full text-left spl-player-table">

                        <thead className="bg-slate-800">

                            <tr>

                                <th className="p-4">S.No</th>

                                <th className="p-4">Player Name</th>

                                <th className="p-4">Category</th>

                                <th className="p-4">Status</th>

                                <th className="p-4">Team</th>

                                <th className="p-4">Points</th>

                                {isAdmin && (

                                    <th className="p-4">
                                        Actions
                                    </th>

                                )}

                            </tr>

                        </thead>

                        <tbody>

                            {filteredPlayers.map((player, index) => {

                                const transaction = data.transactions.find(
                                    t => t.playerId === player.id
                                );

                                const team = data.teams.find(
                                    t => t.id === transaction?.teamId
                                );

                                const assigned =
                                    isAssignedPlayer(player);

                                return (

                                    <tr
                                        key={player.id}
                                        className="border-b border-slate-800 hover:bg-slate-800/40"
                                    >

                                        <td className="p-4">
                                            {index + 1}
                                        </td>

                                        <td className="p-4 font-bold">
                                            <Link to={`/players/${encodeURIComponent(player.id)}`}>{player.name}</Link>
                                        </td>

                                        <td className="p-4 whitespace-nowrap">

                                            {roleIcons[player.role] || "🏏"}{" "}

                                            {player.role}

                                        </td>

                                        <td className="p-4">

                                            <span className={`px-3 py-1 rounded-full text-sm font-bold ${
                                                statusColors[player.status] ||
                                                "bg-slate-700 text-slate-300"
                                            }`}>

                                                {player.status}

                                            </span>

                                            {player.status === "Retained" &&
                                                transaction && (

                                                <p className="text-xs text-purple-300 mt-2">

                                                    {transaction.points === 0
                                                        ? "Direct Retention"
                                                        : "Paid Retention"}

                                                </p>

                                            )}

                                        </td>

                                        <td
                                            className="p-4 font-bold"
                                            style={{
                                                color: team?.color
                                            }}
                                        >

                                            {team?.name ?? "—"}

                                        </td>

                                        <td className={`p-4 font-bold ${
                                            player.status === "Retained"
                                                ? "text-purple-400"
                                                : "text-green-400"
                                        }`}>

                                            {transaction
                                                ? transaction.points.toLocaleString("en-IN")
                                                : "—"}

                                        </td>

                                        {/* ADMIN ONLY ACTIONS */}

                                        {isAdmin && (

                                            <td className="p-4">

                                                <div className="flex items-center gap-4">

                                                    <button
                                                        disabled={!canModify}
                                                        onClick={() => startEdit(player)}
                                                        className="text-blue-400 hover:text-blue-300 disabled:opacity-30 disabled:cursor-not-allowed flex items-center gap-1"
                                                    >

                                                        <Pencil size={17} />

                                                        Edit

                                                    </button>

                                                    <button
                                                        disabled={
                                                            assigned ||
                                                            !canModify
                                                        }
                                                        onClick={() => handleDelete(player)}
                                                        title={
                                                            assigned
                                                                ? "Undo allocation before deleting"
                                                                : "Delete player"
                                                        }
                                                        className="text-red-400 hover:text-red-300 disabled:opacity-30 disabled:cursor-not-allowed flex items-center gap-1"
                                                    >

                                                        <Trash2 size={17} />

                                                        Delete

                                                    </button>

                                                    {player.status === "Unsold" && (

                                                        <button
                                                            disabled={!canModify}
                                                            onClick={() => handleMakeAvailable(player)}
                                                            className="text-orange-400 hover:text-orange-300 disabled:opacity-30 disabled:cursor-not-allowed flex items-center gap-1 whitespace-nowrap"
                                                        >

                                                            <RotateCcw size={17} />

                                                            Re-Auction

                                                        </button>

                                                    )}

                                                </div>

                                            </td>

                                        )}

                                    </tr>

                                );
                            })}

                            {filteredPlayers.length === 0 && (

                                <tr>

                                    <td
                                        colSpan={isAdmin ? 7 : 6}
                                        className="p-12 text-center text-slate-400"
                                    >

                                        {!databaseReady
                                            ? "Waiting for auction data"
                                            : "No players found"}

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

export default function PlayersPage(){return useSeason().archive?<ArchivePlayers/>:<Players/>;}