import { SEASON_NUMBER, SEASON_ID, assertSeason } from "../utils/season.js";
import { useState, useRef, useEffect } from "react";

import { useAuction } from "../context/AuctionContext.jsx";

import {
    roles,
    roleIcons,
    normalizeData,
    MAX_RETENTIONS,
    getCategoryBasePrice,
    getMinimumBasePrice
} from "../utils/storage.js";

import {
    Settings as SettingsIcon,
    Save,
    Download,
    Upload,
    RotateCcw,
    Trash2,
    ShieldCheck,
    Database,
    Radio,
    WifiOff,
    LoaderCircle,
    AlertTriangle,
    FileJson,
    CheckCircle
} from "lucide-react";

// ==========================================
// VALIDATE AUCTION DATA
// ==========================================

function validateData(data) {

    if (
        !data ||
        !data.settings ||
        !Array.isArray(data.teams) ||
        !Array.isArray(data.players) ||
        !Array.isArray(data.transactions)
    ) {
        throw new Error("Invalid backup structure");
    }

    const {
        settings,
        teams,
        players,
        transactions
    } = data;

    assertSeason(settings.season);

    if (SEASON_NUMBER === 9 && teams.length !== 4) {
        throw new Error("Exactly four teams are required for SPL 9");
    }
    if (SEASON_NUMBER !== 9 && teams.length > 20) {
        throw new Error("A maximum of 20 teams is supported");
    }

    if (
        !Number.isSafeInteger(settings.minSquadSize) ||
        !Number.isSafeInteger(settings.maxSquadSize) ||
        settings.minSquadSize < 1 ||
        settings.maxSquadSize < settings.minSquadSize
    ) {
        throw new Error("Invalid squad size settings");
    }

    for (const role of roles) {

        const price = settings.basePrices?.[role];

        if (
            !Number.isSafeInteger(price) ||
            price < 1
        ) {
            throw new Error(`Invalid base price for ${role}`);
        }
    }

    // VALIDATE TEAMS

    const teamIds = new Set();
    const teamNames = new Set();

    for (const team of teams) {

        if (
            !Number.isSafeInteger(team.id) ||
            teamIds.has(team.id)
        ) {
            throw new Error("Invalid or duplicate team ID");
        }

        teamIds.add(team.id);

        if (
            typeof team.name !== "string" ||
            !team.name.trim()
        ) {
            throw new Error("Team name is required");
        }

        const name = team.name.trim().toLowerCase();

        if (teamNames.has(name)) {
            throw new Error("Duplicate team names");
        }

        teamNames.add(name);

        if (
            !Number.isSafeInteger(team.budget) ||
            team.budget < 1
        ) {
            throw new Error(
                `Invalid budget for ${team.name}`
            );
        }

        if (!/^#[0-9a-fA-F]{6}$/.test(team.color)) {
            throw new Error(
                `Invalid color for ${team.name}`
            );
        }
    }

    // VALIDATE PLAYERS

    const playerIds = new Set();

    for (const player of players) {

        if (
            typeof player.id !== "string" ||
            !player.id.trim() ||
            playerIds.has(player.id)
        ) {
            throw new Error("Invalid or duplicate player ID");
        }

        playerIds.add(player.id);

        if (
            typeof player.name !== "string" ||
            !player.name.trim()
        ) {
            throw new Error("Invalid player name");
        }

        if (
            typeof player.role !== "string" ||
            !player.role.trim()
        ) {
            throw new Error("Invalid player category");
        }

        if (
            ![
                "Available",
                "Sold",
                "Unsold",
                "Retained"
            ].includes(player.status)
        ) {
            throw new Error(
                `Invalid status for ${player.name}`
            );
        }
    }

    // VALIDATE TRANSACTIONS

    const transactionIds = new Set();
    const assignedPlayers = new Set();

    for (const transaction of transactions) {

        if (
            typeof transaction.id !== "string" ||
            !transaction.id.trim() ||
            transactionIds.has(transaction.id)
        ) {
            throw new Error(
                "Invalid or duplicate transaction ID"
            );
        }

        transactionIds.add(transaction.id);

        if (!teamIds.has(transaction.teamId)) {
            throw new Error(
                "Transaction contains an invalid team"
            );
        }

        if (!playerIds.has(transaction.playerId)) {
            throw new Error(
                "Transaction contains an invalid player"
            );
        }

        if (assignedPlayers.has(transaction.playerId)) {
            throw new Error(
                "A player cannot be allocated twice"
            );
        }

        assignedPlayers.add(transaction.playerId);

        const player = players.find(
            p => p.id === transaction.playerId
        );

        const type = transaction.type ?? "Sold";

        if (!["Sold", "Retained"].includes(type)) {
            throw new Error("Invalid transaction type");
        }

        if (
            !Number.isSafeInteger(transaction.points) ||
            transaction.points < 0
        ) {
            throw new Error("Invalid transaction points");
        }

        if (
            type === "Sold" &&
            transaction.points <
                getCategoryBasePrice(settings, player.role)
        ) {
            throw new Error(
                `${player.name} has points below the base price`
            );
        }

        if (player.status !== type) {
            throw new Error(
                `Transaction status mismatch for ${player.name}`
            );
        }

        if (
            typeof transaction.date !== "string" ||
            Number.isNaN(Date.parse(transaction.date))
        ) {
            throw new Error("Invalid transaction date");
        }
    }

    // CHECK PLAYER ALLOCATIONS

    for (const player of players) {

        const assigned =
            player.status === "Sold" ||
            player.status === "Retained";

        if (assigned !== assignedPlayers.has(player.id)) {
            throw new Error(
                `Allocation mismatch for ${player.name}`
            );
        }
    }

    // VALIDATE TEAM BUDGETS AND RETENTIONS

    const minimumBasePrice =
        getMinimumBasePrice(settings);

    for (const team of teams) {

        const teamTransactions = transactions.filter(
            t => t.teamId === team.id
        );

        const retainedCount = teamTransactions.filter(
            t => t.type === "Retained"
        ).length;

        if (retainedCount > MAX_RETENTIONS) {
            throw new Error(
                `${team.name} exceeds the retention limit`
            );
        }

        const squadSize = teamTransactions.length;

        if (squadSize > settings.maxSquadSize) {
            throw new Error(
                `${team.name} exceeds maximum squad size`
            );
        }

        const spent = teamTransactions.reduce(
            (sum, t) => sum + t.points,
            0
        );

        if (!Number.isSafeInteger(spent)) {
            throw new Error(
                `Invalid total spending for ${team.name}`
            );
        }

        const remaining = team.budget - spent;

        if (remaining < 0) {
            throw new Error(
                `${team.name} has exceeded its budget`
            );
        }

        const requiredPlayers = Math.max(
            0,
            settings.minSquadSize - squadSize
        );

        const requiredPoints =
            requiredPlayers * minimumBasePrice;

        if (!Number.isSafeInteger(requiredPoints)) {
            throw new Error(
                `Invalid squad reserve for ${team.name}`
            );
        }

        if (remaining < requiredPoints) {
            throw new Error(
                `${team.name} needs at least ${requiredPoints} ` +
                `remaining points to reach the minimum squad size`
            );
        }
    }

    // CONSERVATIVE FIRESTORE DOCUMENT SIZE CHECK

    const size = new TextEncoder().encode(
        JSON.stringify(data)
    ).length;

    if (size > 900000) {
        throw new Error(
            "Backup is too large for the current single-document Firestore design"
        );
    }

    return true;
}

// ==========================================
// FILE DOWNLOAD
// ==========================================

function downloadFile(content, filename, type) {

    const blob = new Blob([content], { type });

    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");

    link.href = url;
    link.download = filename;

    document.body.appendChild(link);

    link.click();
    link.remove();

    setTimeout(
        () => URL.revokeObjectURL(url),
        1000
    );
}

// ==========================================
// CSV ESCAPING
// ==========================================

function escapeCSV(value) {

    let text = String(value ?? "");

    if (
        /^\s*[=+\-@]/.test(text) ||
        /^[\t\r\n]/.test(text)
    ) {
        text = "'" + text;
    }

    return `"${text.replace(/"/g, '""')}"`;
}

function createBackup(data, prefix = `SPL${SEASON_NUMBER}_Cloud_Backup`) {

    const timestamp = new Date()
        .toISOString()
        .replace(/[:.]/g, "-");

    downloadFile(
        JSON.stringify(normalizeData(data), null, 2),
        `${prefix}_${timestamp}.json`,
        "application/json"
    );
}

const inputClass =
    "w-full bg-slate-800 border border-slate-700 " +
    "rounded-lg p-3 disabled:opacity-50";

const sectionClass =
    "bg-slate-900 border border-slate-700 rounded-xl p-6";

const buttonClass =
    "rounded-xl p-4 font-bold flex items-center " +
    "justify-center gap-2 disabled:opacity-30 " +
    "disabled:cursor-not-allowed";

// ==========================================
// SETTINGS COMPONENT
// ==========================================

function Settings() {

    const {

        data,
        updateData,
        initializeDatabase,

        // FIREBASE STATES

        isAdmin,
        loading,
        saving,
        syncError,
        databaseReady,
        isLive,
        version

    } = useAuction();

    const [teams, setTeams] = useState(
        data.teams.map(team => ({ ...team }))
    );

    const [minSquadSize, setMinSquadSize] = useState(
        data.settings.minSquadSize
    );

    const [maxSquadSize, setMaxSquadSize] = useState(
        data.settings.maxSquadSize
    );

    const [basePrices, setBasePrices] = useState({
        ...data.settings.basePrices
    });

    const [formVersion, setFormVersion] = useState(version);
    const [dirty, setDirty] = useState(false);

    const [message, setMessage] = useState("");
    const [error, setError] = useState("");

    const [readingFile, setReadingFile] = useState(false);
    const [pendingBackup, setPendingBackup] = useState(null);
    const [backupName, setBackupName] = useState("");
    const [backupMode, setBackupMode] = useState("");
    const [backupVersion, setBackupVersion] = useState(null);

    const fileInputRef = useRef(null);

    const canModify =
        isAdmin &&
        databaseReady &&
        isLive &&
        !loading &&
        !saving &&
        !readingFile &&
        !syncError;

    const canInitialize =
        isAdmin &&
        !databaseReady &&
        version === null &&
        isLive &&
        !loading &&
        !saving &&
        !readingFile &&
        !syncError;

    const canExport =
        isAdmin &&
        databaseReady &&
        !loading &&
        !saving;

    const staleForm =
        dirty && formVersion !== version;

    const soldCount = data.transactions.filter(
        t => t.type !== "Retained"
    ).length;

    const retainedCount = data.transactions.filter(
        t => t.type === "Retained"
    ).length;

    const priceLocked = soldCount > 0;

    // ==========================================
    // SYNCHRONIZE SETTINGS FORM
    // ==========================================

    function syncForm(newData, newVersion) {

        setTeams(
            newData.teams.map(team => ({ ...team }))
        );

        setMinSquadSize(
            newData.settings.minSquadSize
        );

        setMaxSquadSize(
            newData.settings.maxSquadSize
        );

        setBasePrices({
            ...newData.settings.basePrices
        });

        setFormVersion(newVersion);
        setDirty(false);
    }

    useEffect(() => {

        if (!dirty && !saving) {

            syncForm(data, version);
        }

    }, [data, version, dirty, saving]);

    // ==========================================
    // CLEAR IMPORT PREVIEW
    // ==========================================

    function clearBackupPreview() {

        setPendingBackup(null);
        setBackupName("");
        setBackupMode("");
        setBackupVersion(null);
    }

    useEffect(() => {

        if (!isAdmin) {

            clearBackupPreview();

            setMessage("");
            setError("");
            setDirty(false);
        }

    }, [isAdmin]);

    // ==========================================
    // VALIDATE ADMIN ACCESS
    // ==========================================

    function requireAccess(requireDatabase = true) {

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

        if (!isLive) {
            throw new Error(
                "Live connection unavailable"
            );
        }

        if (saving || readingFile) {
            throw new Error(
                "Another operation is in progress"
            );
        }

        if (requireDatabase && !databaseReady) {
            throw new Error(
                "Cloud database has not been initialized"
            );
        }
    }

    // ==========================================
    // UPDATE TEAM FORM
    // ==========================================

    function addTeam() {
        if (!canModify || staleForm || SEASON_NUMBER === 9 || teams.length >= 20) return;
        const id = Math.max(0, ...teams.map(team => team.id), ...data.teams.map(team => team.id)) + 1;
        const colors = ["#2563eb", "#dc2626", "#16a34a", "#d97706", "#9333ea", "#0891b2"];
        setTeams(previous => [...previous, {id, name: `Team ${id}`, budget: 3000, color: colors[(id - 1) % colors.length]}]);
        setDirty(true);
    }

    function removeNewTeam(id) {
        if (!canModify || staleForm || data.teams.some(team => team.id === id)) return;
        setTeams(previous => previous.filter(team => team.id !== id));
        setDirty(true);
    }

    function updateTeam(id, field, value) {

        if (!canModify) return;

        setDirty(true);

        setTeams(previous =>
            previous.map(team =>
                team.id === id
                    ? { ...team, [field]: value }
                    : team
            )
        );
    }

    // ==========================================
    // SAVE SETTINGS TO FIREBASE
    // ==========================================

    async function handleSave(e) {

        e.preventDefault();

        setError("");
        setMessage("");

        try {

            requireAccess();

            if (formVersion !== version) {

                throw new Error(
                    "Cloud data changed while you were editing. " +
                    "Reload the latest settings before saving."
                );
            }

            const updatedBasePrices =
                Object.fromEntries(
                    roles.map(role => [
                        role,
                        Number(basePrices[role])
                    ])
                );

            if (priceLocked) {

                const changed = roles.some(
                    role =>
                        updatedBasePrices[role] !==
                        data.settings.basePrices[role]
                );

                if (changed) {
                    throw new Error(
                        "Base prices cannot change after normal auction sales"
                    );
                }
            }

            const updatedData = normalizeData({

                ...data,

                teams: teams.map(team => ({
                    ...team,
                    name: team.name.trim(),
                    budget: Number(team.budget)
                })),

                settings: {
                    ...data.settings,
                    minSquadSize: Number(minSquadSize),
                    maxSquadSize: Number(maxSquadSize),
                    basePrices: updatedBasePrices
                }
            });

            validateData(updatedData);

            await updateData(updatedData);

            setDirty(false);

            setMessage(
                "Settings saved successfully to Firebase"
            );

        } catch (err) {

            setError(err.message);
        }
    }

    // ==========================================
    // RELOAD LATEST CLOUD SETTINGS
    // ==========================================

    function handleReloadSettings() {

        if (saving) return;

        if (
            dirty &&
            !window.confirm(
                "Discard unsaved settings and reload the latest data?"
            )
        ) return;

        syncForm(data, version);

        setError("");

        setMessage(
            "Settings reloaded from the current cloud snapshot"
        );
    }

    // ==========================================
    // DOWNLOAD CLOUD BACKUP
    // ==========================================

    function handleBackup() {

        setError("");
        setMessage("");

        try {

            if (!canExport) {
                throw new Error(
                    "No initialized auction data available"
                );
            }

            validateData(data);

            createBackup(
                data,
                isLive && !syncError
                    ? `SPL${SEASON_NUMBER}_Cloud_Backup`
                    : `SPL${SEASON_NUMBER}_Cached_Backup`
            );

            setMessage(
                "Backup download requested. Verify the file in Downloads."
            );

        } catch (err) {

            setError(err.message);
        }
    }

    // ==========================================
    // SELECT INITIALIZATION OR RESTORE FILE
    // ==========================================

    function selectBackup(mode) {

        setError("");
        setMessage("");

        if (
            mode === "Initialize" &&
            !canInitialize
        ) return;

        if (
            mode === "Restore" &&
            !canModify
        ) return;

        clearBackupPreview();

        setBackupMode(mode);

        if (fileInputRef.current) {

            fileInputRef.current.value = "";
            fileInputRef.current.click();
        }
    }

    // ==========================================
    // READ AND VALIDATE JSON BACKUP
    // NO DATABASE WRITE OCCURS HERE
    // ==========================================

    async function handleReadBackup(e) {

        const file = e.target.files?.[0];

        if (!file) return;

        const selectedMode = backupMode;
        const selectedVersion = version;

        setMessage("");
        setError("");
        setPendingBackup(null);
        setReadingFile(true);

        try {

            if (!isAdmin) {
                throw new Error(
                    "Administrator login required"
                );
            }

            if (
                selectedMode !== "Initialize" &&
                selectedMode !== "Restore"
            ) {
                throw new Error(
                    "Select an import operation first"
                );
            }

            if (file.size > 2000000) {
                throw new Error(
                    "Backup file is too large"
                );
            }

            const text = await file.text();

            const parsed = JSON.parse(text);

            if (
                !parsed?.settings ||
                !Array.isArray(parsed.teams) ||
                !Array.isArray(parsed.players) ||
                !Array.isArray(parsed.transactions)
            ) {
                throw new Error(
                    "Invalid SPL backup file"
                );
            }

            // Preserve the existing supported data structure.

            const restoredData = normalizeData({

                settings: parsed.settings,
                teams: parsed.teams,
                players: parsed.players,
                transactions: parsed.transactions
            });

            validateData(restoredData);

            setPendingBackup(restoredData);
            setBackupName(file.name);
            setBackupVersion(selectedVersion);

            setMessage(
                "Backup validated successfully. " +
                "Review the preview before confirming."
            );

        } catch (err) {

            clearBackupPreview();

            setError(
                `Backup validation failed: ${err.message}`
            );

        } finally {

            setReadingFile(false);

            e.target.value = "";
        }
    }

    // ==========================================
    // INITIALIZE OR RESTORE FIREBASE
    // ==========================================

    async function handleConfirmBackup() {

        setError("");
        setMessage("");

        try {

            if (!pendingBackup) {
                throw new Error(
                    "Select and validate a backup first"
                );
            }

            validateData(pendingBackup);

            if (backupMode === "Initialize") {

                requireAccess(false);

                if (
                    databaseReady ||
                    version !== null
                ) {
                    throw new Error(
                        "Database already exists. Initialization blocked."
                    );
                }

                const confirmed = window.confirm(

                    `Initialize the SPL Season ${SEASON_NUMBER} cloud database?\n\n` +

                    `Registered players: ${pendingBackup.players.length}\n` +

                    `Teams: ${pendingBackup.teams.length}\n` +

                    `Transactions: ${pendingBackup.transactions.length}\n\n` +

                    "This will publish the imported auction data " +

                    "to the shared Firebase database."
                );

                if (!confirmed) return;

                await initializeDatabase(pendingBackup);

                setMessage(
                    "Firebase initialized successfully. " +
                    "Imported players and auction data are now stored in the cloud."
                );

            } else if (backupMode === "Restore") {

                requireAccess();

                if (backupVersion !== version) {

                    throw new Error(
                        "Cloud data changed after selecting this backup. " +
                        "Select the backup again before restoring."
                    );
                }

                const confirmation = window.prompt(

                    "WARNING: Restoring this backup will replace " +

                    "the current shared auction data.\n\n" +

                    `Current players: ${data.players.length}\n` +

                    `Backup players: ${pendingBackup.players.length}\n\n` +

                    "Download and verify a current backup before proceeding.\n\n" +

                    "Type RESTORE to confirm."
                );

                if (confirmation !== "RESTORE") return;

                // Request an additional pre-restore backup.

                createBackup(
                    data,
                    `SPL${SEASON_NUMBER}_Before_Restore`
                );

                await updateData(pendingBackup);

                setMessage(
                    "Cloud backup restored successfully"
                );

            } else {

                throw new Error(
                    "Invalid backup operation"
                );
            }

            clearBackupPreview();

            setDirty(false);

        } catch (err) {

            setError(
                `Cloud operation failed: ${err.message}`
            );
        }
    }

    // ==========================================
    // CSV EXPORT
    // ==========================================

    function handleCSVExport() {

        setError("");
        setMessage("");

        try {

            if (!canExport) {
                throw new Error(
                    "No initialized auction data available"
                );
            }

            const rows = [

                [
                    "S.No",
                    "Player Name",
                    "Category",
                    "Status",
                    "Team",
                    "Allocation Type",
                    "Points",
                    "Date"
                ],

                ...data.players.map((player, index) => {

                    const transaction =
                        data.transactions.find(
                            t => t.playerId === player.id
                        );

                    const team = data.teams.find(
                        t => t.id === transaction?.teamId
                    );

                    let allocationType = "";

                    if (transaction) {

                        allocationType =
                            transaction.type === "Retained"

                                ? transaction.points === 0

                                    ? "Direct Retention"

                                    : "Paid Retention"

                                : "Auction Sale";
                    }

                    return [

                        index + 1,
                        player.name,
                        player.role,
                        player.status,
                        team?.name ?? "",
                        allocationType,
                        transaction?.points ?? "",

                        transaction
                            ? new Date(transaction.date)
                                .toLocaleString("en-IN")
                            : ""
                    ];
                })
            ];

            const csv = rows

                .map(row =>
                    row.map(escapeCSV).join(",")
                )

                .join("\r\n");

            downloadFile(

                "\uFEFF" + csv,

                isLive && !syncError
                    ? `SPL${SEASON_NUMBER}_Auction_Results.csv`
                    : `SPL${SEASON_NUMBER}_Cached_Results.csv`,

                "text/csv;charset=utf-8"
            );

            setMessage(
                "CSV download requested"
            );

        } catch (err) {

            setError(err.message);
        }
    }

    // ==========================================
    // RESET AUCTION — PRESERVE PLAYERS
    // ==========================================

    async function handleResetAuction() {

        setError("");
        setMessage("");

        try {

            requireAccess();

            const confirmation = window.prompt(

                "Reset the entire shared auction?\n\n" +

                "All sales and retentions will be removed.\n" +

                "All team budgets will be restored.\n" +

                "All registered players will become available.\n\n" +

                "Registered players will NOT be deleted.\n\n" +

                "Download and verify a backup first.\n\n" +

                "Type RESET to confirm."
            );

            if (confirmation !== "RESET") return;

            const updatedData = normalizeData({

                ...data,

                players: data.players.map(player => ({
                    ...player,
                    status: "Available"
                })),

                transactions: []
            });

            validateData(updatedData);

            createBackup(
                data,
                `SPL${SEASON_NUMBER}_Before_Reset`
            );

            await updateData(updatedData);

            setDirty(false);

            clearBackupPreview();

            setMessage(
                "Cloud auction reset successfully. " +
                "All registered players preserved."
            );

        } catch (err) {

            setError(
                `Reset failed: ${err.message}`
            );
        }
    }

    // ==========================================
    // CLEAR ALL PLAYERS
    // ==========================================

    async function handleClearPlayers() {

        setError("");
        setMessage("");

        try {

            requireAccess();

            const confirmation = window.prompt(

                "WARNING: This will delete ALL registered players, " +

                "sales and retentions from the shared auction.\n\n" +

                `Players to delete: ${data.players.length}\n\n` +

                "Download and verify a backup first.\n\n" +

                "Type DELETE to confirm."
            );

            if (confirmation !== "DELETE") return;

            const updatedData = normalizeData({

                ...data,

                players: [],

                transactions: []
            });

            validateData(updatedData);

            createBackup(
                data,
                `SPL${SEASON_NUMBER}_Before_Delete`
            );

            await updateData(updatedData);

            setDirty(false);

            clearBackupPreview();

            setMessage(
                "All players and transactions deleted from Firebase"
            );

        } catch (err) {

            setError(
                `Delete failed: ${err.message}`
            );
        }
    }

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

                    Loading cloud settings...

                </p>

            </div>
        );
    }

    // ==========================================
    // ADMIN ONLY PROTECTION
    // ==========================================

    if (!isAdmin) {

        return (

            <div className="text-center py-20">

                <ShieldCheck
                    size={65}
                    className="mx-auto text-yellow-400"
                />

                <h2 className="text-2xl font-bold mt-5">

                    Administrator Access Required

                </h2>

                <p className="text-slate-400 mt-3">

                    Only the SPL administrator can access settings.

                </p>

            </div>
        );
    }

    return (

        <div className="p-2 sm:p-6 max-w-[1400px] mx-auto">

            {/* PAGE HEADER */}

            <h1 className="text-3xl font-bold flex items-center gap-3">

                <SettingsIcon className="text-yellow-400" />

                Auction Settings

            </h1>

            <p className="text-slate-400 mt-2">

                Manage cloud data, teams, budgets, rules and backups.

            </p>

            <div className="flex flex-wrap gap-3 mt-4">

                <span className="flex items-center gap-2 bg-green-500/10 text-green-400 px-3 py-2 rounded-lg text-sm">

                    <ShieldCheck size={18} />

                    Administrator Mode

                </span>

                {isLive && !syncError && (

                    <span className="flex items-center gap-2 text-green-400 text-sm">

                        <Radio size={18} />

                        Firebase Connected

                    </span>

                )}

            </div>

            {/* SUCCESS MESSAGE */}

            {message && (

                <div className="mt-5 p-4 bg-green-500/10 border border-green-500 rounded-xl text-green-400">

                    {message}

                </div>

            )}

            {/* ERROR MESSAGE */}

            {error && (

                <div className="mt-5 p-4 bg-red-500/10 border border-red-500 rounded-xl text-red-400">

                    {error}

                </div>

            )}

            {/* FIREBASE ERROR */}

            {syncError && (

                <div className="mt-5 p-4 bg-red-500/10 border border-red-500/40 rounded-xl text-red-400">

                    <p className="font-bold">

                        Synchronization Error

                    </p>

                    <p className="mt-2 text-sm">

                        {syncError}

                    </p>

                </div>

            )}

            {/* OFFLINE WARNING */}

            {!isLive && !syncError && (

                <div className="mt-5 p-4 bg-orange-500/10 border border-orange-500/40 rounded-xl text-orange-400 flex gap-3 items-center">

                    <WifiOff size={24} />

                    <div>

                        <p className="font-bold">

                            Live connection unavailable

                        </p>

                        <p className="text-sm mt-1">

                            Cloud modifications are disabled.
                            Available exports may contain outdated data.

                        </p>

                    </div>

                </div>

            )}

            {/* SAVING STATUS */}

            {(saving || readingFile) && (

                <div className="mt-5 p-4 bg-blue-500/10 border border-blue-500/40 rounded-xl text-blue-400 flex items-center gap-3">

                    <LoaderCircle
                        size={22}
                        className="animate-spin"
                    />

                    {readingFile

                        ? "Reading and validating backup..."

                        : "Saving changes to Firebase..."}

                </div>

            )}

            {/* FIREBASE DATABASE STATUS */}

            <div className={`${sectionClass} mt-6`}>

                <h2 className="text-xl font-bold flex items-center gap-3">

                    <Database className="text-yellow-400" />

                    Firebase Cloud Database

                </h2>

                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mt-5">

                    <div className="bg-slate-800 rounded-xl p-4">

                        <p className="text-slate-400 text-sm">

                            Database Status

                        </p>

                        <p className={`font-bold mt-2 ${
                            databaseReady
                                ? "text-green-400"
                                : "text-yellow-400"
                        }`}>

                            {databaseReady

                                ? "Initialized"

                                : "Not Initialized"}

                        </p>

                    </div>

                    <div className="bg-slate-800 rounded-xl p-4">

                        <p className="text-slate-400 text-sm">

                            Connection

                        </p>

                        <p className={`font-bold mt-2 ${
                            isLive && !syncError
                                ? "text-green-400"
                                : "text-red-400"
                        }`}>

                            {isLive && !syncError

                                ? "Connected"

                                : "Unavailable"}

                        </p>

                    </div>

                    <div className="bg-slate-800 rounded-xl p-4">

                        <p className="text-slate-400 text-sm">

                            Data Version

                        </p>

                        <h3 className="text-2xl font-bold text-blue-400 mt-2">

                            {version ?? "—"}

                        </h3>

                    </div>

                    <div className="bg-slate-800 rounded-xl p-4">

                        <p className="text-slate-400 text-sm">

                            Cloud Players

                        </p>

                        <h3 className="text-2xl font-bold text-yellow-400 mt-2">

                            {databaseReady

                                ? data.players.length

                                : "—"}

                        </h3>

                    </div>

                </div>

                <p className="text-slate-400 text-sm mt-4">

                    Database document: auction/{SEASON_ID}

                </p>

            </div>

            {/* DATABASE INITIALIZATION */}

            {!databaseReady && (

                <div className="bg-yellow-500/5 border border-yellow-500/50 rounded-xl p-6 mt-6">

                    <h2 className="text-xl font-bold text-yellow-400 flex items-center gap-3">

                        <Database />

                        Initialize Firebase Database

                    </h2>

                    <p className="text-slate-300 mt-3">

                        Import the JSON backup from your matching season application
                        to transfer registered players, team budgets, settings,
                        sales and retentions into Firebase.

                    </p>

                    <div className="bg-slate-900 rounded-xl p-4 mt-4 space-y-2 text-sm">

                        <p className="text-green-400">

                            ✓ Existing registered players will be imported.

                        </p>

                        <p className="text-green-400">

                            ✓ Original player IDs will be preserved.

                        </p>

                        <p className="text-green-400">

                            ✓ Existing auction transactions will be preserved.

                        </p>

                        <p className="text-green-400">

                            ✓ Original LocalStorage data will not be modified.

                        </p>

                        <p className="text-yellow-400">

                            Initialization is allowed only when the cloud document does not exist.

                        </p>

                    </div>

                    <button
                        disabled={!canInitialize}
                        onClick={() => selectBackup("Initialize")}
                        className={`${buttonClass} bg-yellow-400 hover:bg-yellow-500 text-black mt-5`}
                    >

                        <Upload size={20} />

                        Select Backup to Initialize Firebase

                    </button>

                </div>

            )}

            {/* HIDDEN FILE INPUT */}

            <input
                type="file"
                accept=".json,application/json"
                ref={fileInputRef}
                onChange={handleReadBackup}
                className="hidden"
            />

            {/* BACKUP PREVIEW */}

            {pendingBackup && (

                <div className="bg-blue-500/5 border border-blue-500/50 rounded-xl p-6 mt-6">

                    <h2 className="text-xl font-bold text-blue-400 flex items-center gap-3">

                        <FileJson />

                        Backup Preview

                    </h2>

                    <p className="text-green-400 flex items-center gap-2 mt-3">

                        <CheckCircle size={18} />

                        Backup validation successful

                    </p>

                    <p className="text-slate-400 text-sm mt-3 break-all">

                        File: {backupName}

                    </p>

                    <p className="text-slate-400 text-sm mt-2">

                        Operation: {backupMode}

                    </p>

                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mt-5">

                        {[

                            [
                                "Registered Players",
                                pendingBackup.players.length
                            ],

                            [
                                "Teams",
                                pendingBackup.teams.length
                            ],

                            [
                                "Available Players",
                                pendingBackup.players.filter(
                                    p => p.status === "Available"
                                ).length
                            ],

                            [
                                "Sold Players",
                                pendingBackup.players.filter(
                                    p => p.status === "Sold"
                                ).length
                            ],

                            [
                                "Retained Players",
                                pendingBackup.players.filter(
                                    p => p.status === "Retained"
                                ).length
                            ],

                            [
                                "Unsold Players",
                                pendingBackup.players.filter(
                                    p => p.status === "Unsold"
                                ).length
                            ],

                            [
                                "Total Budget",
                                pendingBackup.teams.reduce(
                                    (sum, team) =>
                                        sum + team.budget,
                                    0
                                )
                            ],

                            [
                                "Total Transactions",
                                pendingBackup.transactions.length
                            ]

                        ].map(([label, value]) => (

                            <div
                                key={label}
                                className="bg-slate-900 rounded-xl p-4"
                            >

                                <p className="text-slate-400 text-sm">

                                    {label}

                                </p>

                                <h3 className="text-2xl font-bold text-yellow-400 mt-2">

                                    {value.toLocaleString("en-IN")}

                                </h3>

                            </div>

                        ))}

                    </div>

                    {/* IMPORTED TEAMS */}

                    <h3 className="font-bold mt-6 mb-3">

                        Teams in Backup

                    </h3>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">

                        {pendingBackup.teams.map(team => (

                            <div
                                key={team.id}
                                className="bg-slate-900 rounded-xl p-4"
                                style={{
                                    borderTop: `4px solid ${team.color}`
                                }}
                            >

                                <h3
                                    className="font-bold"
                                    style={{
                                        color: team.color
                                    }}
                                >

                                    {team.name}

                                </h3>

                                <p className="text-slate-400 text-sm mt-2">

                                    Budget: {team.budget}

                                </p>

                            </div>

                        ))}

                    </div>

                    {/* IMPORTED CATEGORY COUNTS */}

                    <h3 className="font-bold mt-6 mb-3">

                        Player Categories

                    </h3>

                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">

                        {Array.from(
                            new Set([
                                ...roles,
                                ...pendingBackup.players.map(
                                    p => p.role
                                )
                            ])
                        ).map(role => (

                            <div
                                key={role}
                                className="bg-slate-900 rounded-xl p-4"
                            >

                                <p className="text-slate-400">

                                    {roleIcons[role] || "🏏"} {role}

                                </p>

                                <h3 className="text-xl font-bold mt-2">

                                    {pendingBackup.players.filter(
                                        p => p.role === role
                                    ).length}

                                </h3>

                            </div>

                        ))}

                    </div>

                    {pendingBackup.players.length === 0 && (

                        <div className="mt-5 p-4 bg-orange-500/10 border border-orange-500/40 rounded-xl text-orange-400">

                            Warning: This backup contains no registered players.
                            Verify that you selected the correct file.

                        </div>

                    )}

                    {backupMode === "Restore" &&
                        backupVersion !== version && (

                        <div className="mt-5 p-4 bg-red-500/10 border border-red-500/40 rounded-xl text-red-400">

                            Cloud data changed after this backup was selected.
                            Cancel and select the file again.

                        </div>

                    )}

                    <div className="flex flex-wrap gap-3 mt-6">

                        <button
                            disabled={
                                backupMode === "Initialize"

                                    ? !canInitialize

                                    : !canModify ||
                                        backupVersion !== version
                            }
                            onClick={handleConfirmBackup}
                            className={`${buttonClass} bg-green-600 hover:bg-green-700`}
                        >

                            {saving ? (

                                <LoaderCircle
                                    size={20}
                                    className="animate-spin"
                                />

                            ) : (

                                <Database size={20} />

                            )}

                            {backupMode === "Initialize"

                                ? "Confirm Firebase Initialization"

                                : "Confirm Cloud Restore"}

                        </button>

                        <button
                            disabled={saving}
                            onClick={() => {

                                clearBackupPreview();

                                setMessage("");
                                setError("");
                            }}
                            className={`${buttonClass} bg-slate-700 hover:bg-slate-600`}
                        >

                            Cancel

                        </button>

                    </div>

                </div>

            )}

            {/* RETENTION RULES */}

            <div className="bg-purple-500/10 border border-purple-500/40 rounded-xl p-6 mt-6">

                <h2 className="text-xl font-bold text-purple-400 flex items-center gap-2">

                    <ShieldCheck />

                    Retention Rules

                </h2>

                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mt-5">

                    {[

                        [
                            "Maximum Per Team",
                            MAX_RETENTIONS
                        ],

                        [
                            "League Retention Limit",
                            data.teams.length * MAX_RETENTIONS
                        ],

                        [
                            "Players Retained",
                            retainedCount
                        ],

                        [
                            "Direct Retention Cost",
                            0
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

                <p className="text-purple-300 mt-4">

                    Paid retention accepts positive whole-number points
                    below the category base price.
                    Direct retention costs zero points.

                </p>

            </div>

            {/* STALE SETTINGS WARNING */}

            {staleForm && (

                <div className="mt-6 p-5 bg-orange-500/10 border border-orange-500/50 rounded-xl text-orange-400">

                    <h3 className="font-bold flex items-center gap-2">

                        <AlertTriangle size={20} />

                        Cloud Data Changed

                    </h3>

                    <p className="text-sm mt-2">

                        Auction data was updated while you were editing.
                        Reload the latest settings before saving.

                    </p>

                    <button
                        disabled={saving}
                        onClick={handleReloadSettings}
                        className={`${buttonClass} bg-orange-600 text-white mt-4`}
                    >

                        <RotateCcw size={18} />

                        Reload Latest Settings

                    </button>

                </div>

            )}

            {/* SETTINGS FORM */}

            <form
                onSubmit={handleSave}
                className="space-y-6 mt-6"
            >

                {!databaseReady && (

                    <div className="p-4 bg-slate-800 rounded-xl text-slate-400">

                        Settings are read-only until Firebase is initialized.
                        The values below are default configuration values,
                        not imported cloud data.

                    </div>

                )}

                {/* TEAM SETTINGS */}

                <div className={sectionClass}>

                    <h2 className="text-xl font-bold mb-5">

                        Team Settings

                    </h2>

                    {SEASON_NUMBER !== 9 && <div className="space-y-2 mb-4">
                        {teams.length === 0 && <p>No teams yet. Add your new season’s teams, set their initial budgets, then save settings.</p>}
                        <button type="button" className="rounded-lg border p-2 disabled:opacity-40"
                            disabled={!canModify || staleForm || teams.length >= 20} onClick={addTeam}>+ Add team</button>
                        <p className="text-sm spl-muted">{teams.length} teams · Save settings to publish changes.</p>
                    </div>}

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">

                        {teams.map(team => (

                            <div
                                key={team.id}
                                className="bg-slate-800 rounded-xl p-5 space-y-4"
                                style={{
                                    borderTop: `4px solid ${team.color}`
                                }}
                            >

                                <h3 className="font-bold text-lg">

                                    Team {team.id}

                                </h3>
                                {SEASON_NUMBER !== 9 && !data.teams.some(item => item.id === team.id) &&
                                    <button type="button" className="rounded-lg border p-2 text-sm disabled:opacity-40" disabled={!canModify || staleForm}
                                        onClick={() => removeNewTeam(team.id)}>Remove unsaved team</button>}

                                <div>

                                    <label className="block mb-2">

                                        Team Name

                                    </label>

                                    <input
                                        value={team.name}
                                        disabled={!canModify || staleForm}
                                        onChange={e =>
                                            updateTeam(
                                                team.id,
                                                "name",
                                                e.target.value
                                            )
                                        }
                                        required
                                        className={inputClass}
                                    />

                                </div>

                                <div>

                                    <label className="block mb-2">

                                        Initial Budget

                                    </label>

                                    <input
                                        type="number"
                                        min="1"
                                        step="1"
                                        value={team.budget}
                                        disabled={!canModify || staleForm}
                                        onChange={e =>
                                            updateTeam(
                                                team.id,
                                                "budget",
                                                e.target.value
                                            )
                                        }
                                        required
                                        className={inputClass}
                                    />

                                </div>

                                <div>

                                    <label className="block mb-2">

                                        Team Color

                                    </label>

                                    <div className="flex items-center gap-3">

                                        <input
                                            type="color"
                                            value={team.color}
                                            disabled={!canModify || staleForm}
                                            onChange={e =>
                                                updateTeam(
                                                    team.id,
                                                    "color",
                                                    e.target.value
                                                )
                                            }
                                            className="w-16 h-12 cursor-pointer bg-transparent disabled:opacity-40"
                                        />

                                        <span>

                                            {team.color}

                                        </span>

                                    </div>

                                </div>

                            </div>

                        ))}

                    </div>

                </div>

                {/* SQUAD RULES */}

                <div className={sectionClass}>

                    <h2 className="text-xl font-bold mb-5">

                        Squad Rules

                    </h2>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">

                        <div>

                            <label className="block mb-2">

                                Minimum Squad Size

                            </label>

                            <input
                                type="number"
                                min="1"
                                step="1"
                                value={minSquadSize}
                                disabled={!canModify || staleForm}
                                onChange={e => {

                                    setDirty(true);

                                    setMinSquadSize(
                                        e.target.value
                                    );
                                }}
                                required
                                className={inputClass}
                            />

                        </div>

                        <div>

                            <label className="block mb-2">

                                Maximum Squad Size

                            </label>

                            <input
                                type="number"
                                min="1"
                                step="1"
                                value={maxSquadSize}
                                disabled={!canModify || staleForm}
                                onChange={e => {

                                    setDirty(true);

                                    setMaxSquadSize(
                                        e.target.value
                                    );
                                }}
                                required
                                className={inputClass}
                            />

                        </div>

                    </div>

                    <p className="text-slate-400 text-sm mt-4">

                        Both sold and retained players count towards
                        the squad size.

                    </p>

                </div>

                {/* CATEGORY BASE PRICES */}

                <div className={sectionClass}>

                    <h2 className="text-xl font-bold mb-5">

                        Category Base Prices

                    </h2>

                    {priceLocked && (

                        <div className="bg-yellow-500/10 border border-yellow-500 rounded-lg p-4 text-yellow-400 mb-5">

                            Base prices are locked because normal
                            auction sales have started.

                        </div>

                    )}

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">

                        {roles.map(role => (

                            <div
                                key={role}
                                className="bg-slate-800 rounded-xl p-4"
                            >

                                <span className="text-3xl">

                                    {roleIcons[role]}

                                </span>

                                <label className="block font-bold mt-3 mb-3">

                                    {role}

                                </label>

                                <input
                                    type="number"
                                    min="1"
                                    step="1"
                                    value={basePrices[role]}
                                    disabled={
                                        priceLocked ||
                                        !canModify ||
                                        staleForm
                                    }
                                    onChange={e => {

                                        setDirty(true);

                                        setBasePrices(previous => ({

                                            ...previous,

                                            [role]: e.target.value
                                        }));
                                    }}
                                    required
                                    className={inputClass}
                                />

                            </div>

                        ))}

                    </div>

                    <p className="text-slate-400 text-sm mt-4">

                        Category base prices apply only to normal
                        auction sales, not player retentions.

                    </p>

                </div>

                {/* SAVE SETTINGS BUTTON */}

                <div className="flex flex-wrap gap-3">

                    <button
                        type="submit"
                        disabled={
                            !canModify ||
                            staleForm ||
                            !dirty
                        }
                        className={`${buttonClass} bg-yellow-400 hover:bg-yellow-500 text-black px-6`}
                    >

                        {saving ? (

                            <LoaderCircle
                                size={20}
                                className="animate-spin"
                            />

                        ) : (

                            <Save size={20} />

                        )}

                        {saving

                            ? "Saving..."

                            : "Save Settings to Firebase"}

                    </button>

                    <button
                        type="button"
                        disabled={saving || !dirty}
                        onClick={handleReloadSettings}
                        className={`${buttonClass} bg-slate-700 hover:bg-slate-600`}
                    >

                        <RotateCcw size={20} />

                        Discard Changes

                    </button>

                </div>

            </form>

            {/* BACKUP AND EXPORT */}

            <div className={`${sectionClass} mt-8`}>

                <h2 className="text-xl font-bold mb-5">

                    Cloud Backup and Export

                </h2>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">

                    <button
                        disabled={!canExport}
                        onClick={handleBackup}
                        className={`${buttonClass} bg-green-600 hover:bg-green-700`}
                    >

                        <Download size={20} />

                        Download JSON Backup

                    </button>

                    <button
                        disabled={!canModify}
                        onClick={() => selectBackup("Restore")}
                        className={`${buttonClass} bg-blue-600 hover:bg-blue-700`}
                    >

                        <Upload size={20} />

                        Restore Cloud Backup

                    </button>

                    <button
                        disabled={!canExport}
                        onClick={handleCSVExport}
                        className={`${buttonClass} bg-purple-600 hover:bg-purple-700`}
                    >

                        <Download size={20} />

                        Export Results CSV

                    </button>

                </div>

                <p className="text-slate-400 text-sm mt-4">

                    Backups include registered players, teams, budgets,
                    settings, auction sales and retentions.

                </p>

                <p className="text-yellow-400 text-sm mt-3">

                    Download and verify a JSON backup before performing
                    any restore, reset or delete operation.

                </p>

            </div>

            {/* DANGER ZONE */}

            <div className="bg-red-500/5 border border-red-500/50 rounded-xl p-6 mt-8">

                <h2 className="text-xl font-bold text-red-400 flex items-center gap-2">

                    <AlertTriangle />

                    Danger Zone

                </h2>

                <p className="text-slate-400 text-sm mt-3">

                    These operations affect the shared cloud database
                    and every connected device.

                </p>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mt-5">

                    <div className="bg-slate-900 rounded-xl p-5">

                        <h3 className="font-bold">

                            Reset Auction

                        </h3>

                        <p className="text-slate-400 text-sm mt-2">

                            Removes all sales and retentions while
                            preserving registered players.

                        </p>

                        <button
                            disabled={!canModify}
                            onClick={handleResetAuction}
                            className={`${buttonClass} bg-orange-600 hover:bg-orange-700 mt-4`}
                        >

                            <RotateCcw size={18} />

                            Reset Cloud Auction

                        </button>

                    </div>

                    <div className="bg-slate-900 rounded-xl p-5">

                        <h3 className="font-bold">

                            Clear All Players

                        </h3>

                        <p className="text-slate-400 text-sm mt-2">

                            Permanently removes all players, sales
                            and retentions from the shared auction.

                        </p>

                        <button
                            disabled={!canModify}
                            onClick={handleClearPlayers}
                            className={`${buttonClass} bg-red-600 hover:bg-red-700 mt-4`}
                        >

                            <Trash2 size={18} />

                            Clear All Cloud Players

                        </button>

                    </div>

                </div>

            </div>

        </div>
    );
}

export default Settings;