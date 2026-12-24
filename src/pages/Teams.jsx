import {useSeason} from "../context/SeasonContext.jsx";
import {ArchiveTeams} from "../archive/ArchiveSections.jsx";
import {Link} from "react-router-dom";
import TeamAnalytics from "../components/analytics/TeamAnalytics.jsx";
import { SEASON_NUMBER } from "../utils/season.js";
import { useSearchParams } from "react-router-dom";

import { useAuction } from "../context/AuctionContext.jsx";

import {
    roles,
    roleIcons,
    MAX_RETENTIONS
} from "../utils/storage.js";



import {
    Users,
    Shield,
    ShieldCheck,
    Download,
    Wallet,
    TrendingUp,
    Trophy
} from "lucide-react";

const sectionClass =
    "bg-slate-900 border border-slate-700 rounded-xl p-6";

const formatPoints = points =>
    points.toLocaleString("en-IN");

function StatCard({ label, value, color = "text-white" }) {

    return (

        <div className="bg-slate-900 border border-slate-700 rounded-xl p-5">

            <p className="text-slate-400 text-sm">
                {label}
            </p>

            <h2 className={`text-3xl font-bold mt-2 ${color}`}>
                {value}
            </h2>

        </div>
    );
}

function SquadTable({ players, retained = false }) {

    return (

        <div className="spl-squad-table overflow-x-auto">
            <div className="spl-squad-mobile">{players.map(p=><div className="spl-squad-row" key={p.id}><div><Link to={`/players/${encodeURIComponent(p.id)}`}>{p.name}</Link><small>{p.role}{retained?` · ${p.soldPoints===0?"Direct":"Paid"} retention`:""}</small></div><strong>{formatPoints(p.soldPoints)} pts</strong></div>)}{!players.length&&<p>No players yet</p>}</div>
            <table className="w-full text-left">

                <thead className="bg-slate-800">

                    <tr>

                        <th className="p-4">S.No</th>

                        <th className="p-4">Player Name</th>

                        <th className="p-4">Category</th>

                        <th className="p-4">Status</th>

                        {retained && (
                            <th className="p-4">Retention Type</th>
                        )}

                        <th className="p-4">

                            {retained
                                ? "Retention Points"
                                : "Sold Points"}

                        </th>

                    </tr>

                </thead>

                <tbody>

                    {players.map((player, index) => (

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

                            <td className="p-4">

                                {roleIcons[player.role] || "🏏"}{" "}
                                {player.role}

                            </td>

                            <td className="p-4">

                                <span className={`px-3 py-1 rounded-full text-sm font-bold ${
                                    retained
                                        ? "bg-purple-500/10 text-purple-400"
                                        : "bg-green-500/10 text-green-400"
                                }`}>

                                    {retained ? "Retained" : "Sold"}

                                </span>

                            </td>

                            {retained && (

                                <td className="p-4 text-purple-300">

                                    {player.soldPoints === 0
                                        ? "Direct"
                                        : "Paid"}

                                </td>

                            )}

                            <td className={`p-4 font-bold ${
                                retained
                                    ? "text-purple-400"
                                    : "text-green-400"
                            }`}>

                                {formatPoints(player.soldPoints)}

                            </td>

                        </tr>

                    ))}

                    {players.length === 0 && (

                        <tr>

                            <td
                                colSpan={retained ? 6 : 5}
                                className="p-10 text-center text-slate-400"
                            >

                                {retained
                                    ? "No retained players"
                                    : "No auction purchases yet"}

                            </td>

                        </tr>

                    )}

                </tbody>

                <tfoot className="bg-slate-800 font-bold">

                    <tr>

                        <td
                            colSpan={retained ? 5 : 4}
                            className="p-4"
                        >

                            Total Players: {players.length}

                        </td>

                        <td className={`p-4 ${
                            retained
                                ? "text-purple-400"
                                : "text-green-400"
                        }`}>

                            {formatPoints(
                                players.reduce(
                                    (sum, player) =>
                                        sum + player.soldPoints,
                                    0
                                )
                            )}

                        </td>

                    </tr>

                </tfoot>

            </table>

        </div>
    );
}

function Teams(){return useSeason().archive?<ArchiveTeams/>:<CurrentTeams/>;}
function CurrentTeams() {

    const {
        data,
        getTeamPlayers,
        getSpentPoints,
        getRemainingPoints,
        getMaxBid,
        getRetainedCount,
        getRetentionSlots
    } = useAuction();

    const [searchParams, setSearchParams] =
        useSearchParams();

    const selectedTeamId = Number(
        searchParams.get("team")
    );

    const selectedTeam = data.teams.find(
        team => team.id === selectedTeamId
    ) || data.teams[0];

    // OVERALL LEAGUE STATISTICS

    const totalBudget = data.teams.reduce(
        (sum, team) => sum + team.budget,
        0
    );

    const totalSpent = data.transactions.reduce(
        (sum, transaction) => sum + transaction.points,
        0
    );

    const totalRemaining = totalBudget - totalSpent;

    const totalSold = data.transactions.filter(
        transaction => transaction.type !== "Retained"
    ).length;

    const totalRetained = data.transactions.filter(
        transaction => transaction.type === "Retained"
    ).length;

    const totalAllocated = totalSold + totalRetained;

    if (!selectedTeam) {

        return (

            <div className="p-6 text-slate-400">
                No teams available
            </div>

        );
    }

    // SELECTED TEAM STATISTICS

    const squad = getTeamPlayers(selectedTeam.id);

    const retainedPlayers = squad.filter(
        player => player.type === "Retained"
    );

    const soldPlayers = squad.filter(
        player => player.type !== "Retained"
    );

    const directRetentions = retainedPlayers.filter(
        player => player.soldPoints === 0
    ).length;

    const paidRetentions = retainedPlayers.filter(
        player => player.soldPoints > 0
    ).length;

    const retentionSpent = retainedPlayers.reduce(
        (sum, player) => sum + player.soldPoints,
        0
    );

    const auctionSpent = soldPlayers.reduce(
        (sum, player) => sum + player.soldPoints,
        0
    );

    const spent = getSpentPoints(selectedTeam.id);

    const remaining = getRemainingPoints(selectedTeam.id);

    const maxBid = getMaxBid(selectedTeam.id);

    const squadSize = squad.length;

    const minSquadSize = data.settings.minSquadSize;

    const maxSquadSize = data.settings.maxSquadSize;

    const availableSlots = Math.max(
        0,
        maxSquadSize - squadSize
    );

    const minimumRequired = Math.max(
        0,
        minSquadSize - squadSize
    );

    const retentionSlots = getRetentionSlots(
        selectedTeam.id
    );

    const budgetPercentage = Math.min(
        100,
        Math.max(
            0,
            (spent / selectedTeam.budget) * 100
        )
    );

    const squadPercentage = Math.min(
        100,
        (squadSize / maxSquadSize) * 100
    );

    const highestBidPlayer = [...soldPlayers].sort(
        (a, b) => b.soldPoints - a.soldPoints
    )[0];

    const highestPaidRetention = retainedPlayers
        .filter(player => player.soldPoints > 0)
        .sort(
            (a, b) => b.soldPoints - a.soldPoints
        )[0];

    const squadCategories = [
        ...new Set([
            ...roles,
            ...squad.map(player => player.role)
        ])
    ];

    async function handleTeamPDF() {

        try {

            const { downloadTeamPDF } = await import("../utils/pdfExport.js");
            downloadTeamPDF(data, selectedTeam.id);

        } catch (err) {

            window.alert(
                `PDF download failed: ${err.message}`
            );
        }
    }

    async function handleAllTeamsPDF() {

        try {

            const { downloadAllTeamsPDF } = await import("../utils/pdfExport.js");
            downloadAllTeamsPDF(data);

        } catch (err) {

            window.alert(
                `PDF download failed: ${err.message}`
            );
        }
    }

    return (

        <div className="p-6 max-w-[1600px] mx-auto">

            {/* PAGE HEADER */}
            <TeamAnalytics />

            <div className="flex flex-wrap items-center justify-between gap-4">

                <div>

                    <h1 className="text-3xl font-bold flex items-center gap-3">

                        <Shield className="text-yellow-400" />

                        SPL Season {SEASON_NUMBER} Teams

                    </h1>

                    <p className="text-slate-400 mt-2">

                        Team squads, retentions and auction budgets

                    </p>

                </div>

                <button
                    onClick={handleAllTeamsPDF}
                    className="bg-green-600 hover:bg-green-700 px-5 py-3 rounded-xl font-bold flex items-center gap-2"
                >

                    <Download size={20} />

                    Download All Teams PDF

                </button>

            </div>

            {/* LEAGUE STATISTICS */}

            <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4 mt-6">

                <StatCard
                    label="Total Budget"
                    value={formatPoints(totalBudget)}
                    color="text-yellow-400"
                />

                <StatCard
                    label="Total Spent"
                    value={formatPoints(totalSpent)}
                    color="text-red-400"
                />

                <StatCard
                    label="Remaining Points"
                    value={formatPoints(totalRemaining)}
                    color="text-green-400"
                />

                <StatCard
                    label="Sold Players"
                    value={totalSold}
                    color="text-blue-400"
                />

                <StatCard
                    label="Retained Players"
                    value={`${totalRetained}/8`}
                    color="text-purple-400"
                />

                <StatCard
                    label="Total Allocated"
                    value={totalAllocated}
                />

            </div>

            {/* TEAM SELECTION */}

            <h2 className="text-xl font-bold mt-8 mb-4">

                Select Team

            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">

                {data.teams.map(team => {

                    const players = getTeamPlayers(team.id);

                    const retained = getRetainedCount(team.id);

                    const selected = team.id === selectedTeam.id;

                    return (

                        <button
                            key={team.id}
                            onClick={() =>
                                setSearchParams({
                                    team: String(team.id)
                                })
                            }
                            className={`text-left bg-slate-900 border-2 rounded-xl p-5 ${
                                selected
                                    ? "border-yellow-400"
                                    : "border-slate-700 hover:border-slate-500"
                            }`}
                            style={{
                                borderTopColor: team.color,
                                borderTopWidth: "5px"
                            }}
                        >

                            <div className="flex items-center gap-3">

                                <div
                                    className="w-12 h-12 rounded-xl flex items-center justify-center"
                                    style={{
                                        backgroundColor: team.color
                                    }}
                                >

                                    <Shield size={25} />

                                </div>

                                <h3 className="text-xl font-bold">

                                    {team.name}

                                </h3>

                            </div>

                            <p className="text-green-400 font-bold text-2xl mt-5">

                                {formatPoints(
                                    getRemainingPoints(team.id)
                                )}

                            </p>

                            <p className="text-slate-400 text-sm">

                                Remaining Points

                            </p>

                            <div className="flex justify-between mt-4">

                                <span className="text-slate-300">

                                    Squad

                                </span>

                                <span className="font-bold">

                                    {players.length}/{maxSquadSize}

                                </span>

                            </div>

                            <div className="flex justify-between mt-3">

                                <span className="text-purple-400">

                                    Retained

                                </span>

                                <span className="font-bold text-purple-400">

                                    {retained}/{MAX_RETENTIONS}

                                </span>

                            </div>

                            <div className="flex gap-2 mt-3">

                                {Array.from(
                                    { length: MAX_RETENTIONS },
                                    (_, index) => (

                                        <div
                                            key={index}
                                            className={`h-2 flex-1 rounded-full ${
                                                index < retained
                                                    ? "bg-purple-500"
                                                    : "bg-slate-700"
                                            }`}
                                        />

                                    )
                                )}

                            </div>

                        </button>

                    );
                })}

            </div>

            {/* SELECTED TEAM HEADER */}

            <div
                className="rounded-xl p-6 mt-8 flex flex-wrap items-center justify-between gap-4"
                style={{
                    backgroundColor: selectedTeam.color
                }}
            >

                <div className="flex items-center gap-4">

                    <Shield size={45} />

                    <div>

                        <h2 className="text-3xl font-bold">

                            {selectedTeam.name}

                        </h2>

                        <p className="text-white/80 mt-1">

                            SPL Season {SEASON_NUMBER} Squad

                        </p>

                    </div>

                </div>

                <button
                    onClick={handleTeamPDF}
                    className="bg-black/30 hover:bg-black/50 rounded-xl px-5 py-3 font-bold flex items-center gap-2"
                >

                    <Download size={20} />

                    Download Team PDF

                </button>

            </div>

            {/* SELECTED TEAM BUDGET */}

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mt-6">

                <StatCard
                    label="Initial Budget"
                    value={formatPoints(selectedTeam.budget)}
                    color="text-yellow-400"
                />

                <StatCard
                    label="Total Spent"
                    value={formatPoints(spent)}
                    color="text-red-400"
                />

                <StatCard
                    label="Remaining Points"
                    value={formatPoints(remaining)}
                    color="text-green-400"
                />

                <StatCard
                    label="Maximum Next Bid"
                    value={formatPoints(maxBid)}
                    color="text-blue-400"
                />

            </div>

            {/* BUDGET AND SQUAD PROGRESS */}

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mt-6">

                <div className={sectionClass}>

                    <h2 className="text-xl font-bold flex items-center gap-2">

                        <Wallet className="text-yellow-400" />

                        Budget Utilization

                    </h2>

                    <div className="flex justify-between mt-5">

                        <span className="text-slate-400">

                            Budget Used

                        </span>

                        <span className="font-bold">

                            {budgetPercentage.toFixed(1)}%

                        </span>

                    </div>

                    <div className="h-4 bg-slate-800 rounded-full overflow-hidden mt-3">

                        <div
                            className="h-full bg-yellow-400 rounded-full transition-all duration-500"
                            style={{
                                width: `${budgetPercentage}%`
                            }}
                        />

                    </div>

                    <div className="space-y-4 mt-6">

                        <div className="flex justify-between">

                            <span className="text-slate-400">

                                Auction Purchases

                            </span>

                            <span className="text-green-400 font-bold">

                                {formatPoints(auctionSpent)}

                            </span>

                        </div>

                        <div className="flex justify-between">

                            <span className="text-slate-400">

                                Retention Expenses

                            </span>

                            <span className="text-purple-400 font-bold">

                                {formatPoints(retentionSpent)}

                            </span>

                        </div>

                        <div className="flex justify-between border-t border-slate-700 pt-4">

                            <span>Total Spent</span>

                            <span className="text-red-400 font-bold">

                                {formatPoints(spent)}

                            </span>

                        </div>

                    </div>

                </div>

                <div className={sectionClass}>

                    <h2 className="text-xl font-bold flex items-center gap-2">

                        <Users className="text-blue-400" />

                        Squad Strength

                    </h2>

                    <div className="flex justify-between mt-5">

                        <span className="text-slate-400">

                            Current Squad

                        </span>

                        <span className="font-bold">

                            {squadSize}/{maxSquadSize}

                        </span>

                    </div>

                    <div className="h-4 bg-slate-800 rounded-full overflow-hidden mt-3 flex">

                        <div
                            className="h-full bg-purple-500"
                            style={{
                                width: `${
                                    retainedPlayers.length /
                                    maxSquadSize * 100
                                }%`
                            }}
                        />

                        <div
                            className="h-full bg-blue-500"
                            style={{
                                width: `${
                                    Math.max(
                                        0,
                                        squadPercentage -
                                        retainedPlayers.length /
                                        maxSquadSize * 100
                                    )
                                }%`
                            }}
                        />

                    </div>

                    <div className="flex flex-wrap gap-4 text-sm mt-3">

                        <span className="text-purple-400">

                            ● Retained

                        </span>

                        <span className="text-blue-400">

                            ● Auction Purchases

                        </span>

                    </div>

                    <div className="space-y-4 mt-6">

                        <div className="flex justify-between">

                            <span className="text-slate-400">

                                Available Squad Slots

                            </span>

                            <span className="font-bold">

                                {availableSlots}

                            </span>

                        </div>

                        <div className="flex justify-between">

                            <span className="text-slate-400">

                                Minimum Required Players

                            </span>

                            <span className="font-bold text-yellow-400">

                                {minimumRequired}

                            </span>

                        </div>

                        <div className={`rounded-lg p-3 ${
                            squadSize >= minSquadSize
                                ? "bg-green-500/10 text-green-400"
                                : "bg-yellow-500/10 text-yellow-400"
                        }`}>

                            {squadSize >= minSquadSize
                                ? "Minimum squad requirement completed"
                                : `${minimumRequired} more players required`}

                        </div>

                    </div>

                </div>

            </div>

            {/* RETENTION OVERVIEW */}

            <div className="bg-purple-500/5 border border-purple-500/40 rounded-xl p-6 mt-6">

                <h2 className="text-xl font-bold text-purple-400 flex items-center gap-2">

                    <ShieldCheck />

                    Retention Overview

                </h2>

                <div className="grid grid-cols-2 lg:grid-cols-5 gap-4 mt-5">

                    {[
                        [
                            "Retained Players",
                            `${retainedPlayers.length}/${MAX_RETENTIONS}`
                        ],
                        [
                            "Direct Retentions",
                            directRetentions
                        ],
                        [
                            "Paid Retentions",
                            paidRetentions
                        ],
                        [
                            "Retention Slots Left",
                            retentionSlots
                        ],
                        [
                            "Retention Points Spent",
                            formatPoints(retentionSpent)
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

                <div className="flex gap-3 mt-5">

                    {Array.from(
                        { length: MAX_RETENTIONS },
                        (_, index) => (

                            <div
                                key={index}
                                className={`h-3 flex-1 rounded-full ${
                                    index < retainedPlayers.length
                                        ? "bg-purple-500"
                                        : "bg-slate-700"
                                }`}
                            />

                        )
                    )}

                </div>

                <p className={`mt-4 font-bold ${
                    retentionSlots === 0
                        ? "text-red-400"
                        : "text-green-400"
                }`}>

                    {retentionSlots === 0
                        ? "Retention limit reached"
                        : `${retentionSlots} retention slots remaining`}

                </p>

            </div>

            {/* SQUAD COMPOSITION */}

            <div className={`${sectionClass} mt-6`}>

                <h2 className="text-xl font-bold">

                    Squad Composition

                </h2>

                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mt-5">

                    {squadCategories.map(role => {

                        const categoryPlayers = squad.filter(
                            player => player.role === role
                        );

                        const retained = categoryPlayers.filter(
                            player => player.type === "Retained"
                        ).length;

                        return (

                            <div
                                key={role}
                                className="bg-slate-800 rounded-xl p-5"
                            >

                                <span className="text-3xl">

                                    {roleIcons[role] || "🏏"}

                                </span>

                                <p className="text-slate-400 mt-3">

                                    {role}

                                </p>

                                <h3 className="text-3xl font-bold mt-2">

                                    {categoryPlayers.length}

                                </h3>

                                <p className="text-purple-400 text-sm mt-3">

                                    Retained: {retained}

                                </p>

                                <p className="text-green-400 text-sm mt-1">

                                    Purchased: {
                                        categoryPlayers.length - retained
                                    }

                                </p>

                            </div>

                        );
                    })}

                </div>

            </div>

            {/* HIGHEST PRICED PLAYERS */}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-6">

                <div className={sectionClass}>

                    <h2 className="text-xl font-bold flex items-center gap-2">

                        <Trophy className="text-yellow-400" />

                        Highest Auction Purchase

                    </h2>

                    {highestBidPlayer ? (

                        <>

                            <h3 className="text-2xl font-bold mt-5">

                                {highestBidPlayer.name}

                            </h3>

                            <p className="text-slate-400 mt-2">

                                {roleIcons[highestBidPlayer.role]}{" "}
                                {highestBidPlayer.role}

                            </p>

                            <p className="text-yellow-400 text-3xl font-bold mt-4">

                                {formatPoints(
                                    highestBidPlayer.soldPoints
                                )} Points

                            </p>

                        </>

                    ) : (

                        <p className="text-slate-400 mt-5">

                            No auction purchases yet

                        </p>

                    )}

                </div>

                <div className={sectionClass} hidden={!highestPaidRetention}>

                    <h2 className="text-xl font-bold flex items-center gap-2">

                        <TrendingUp className="text-purple-400" />

                        Highest Paid Retention

                    </h2>

                    {highestPaidRetention ? (

                        <>

                            <h3 className="text-2xl font-bold mt-5">

                                {highestPaidRetention.name}

                            </h3>

                            <p className="text-slate-400 mt-2">

                                {roleIcons[highestPaidRetention.role]}{" "}
                                {highestPaidRetention.role}

                            </p>

                            <p className="text-purple-400 text-3xl font-bold mt-4">

                                {formatPoints(
                                    highestPaidRetention.soldPoints
                                )} Points

                            </p>

                        </>

                    ) : (

                        <p className="text-slate-400 mt-5">

                            No paid retentions yet

                        </p>

                    )}

                </div>

            </div>

            {/* RETAINED PLAYERS TABLE */}

            <div className={`${sectionClass} mt-8`}>

                <h2 className="text-xl font-bold text-purple-400 flex items-center gap-2 mb-5">

                    <ShieldCheck />

                    Retained Players ({retainedPlayers.length}/2)

                </h2>

                <SquadTable
                    players={retainedPlayers}
                    retained={true}
                />

            </div>

            {/* AUCTION PURCHASES TABLE */}

            <div className={`${sectionClass} mt-6`}>

                <h2 className="text-xl font-bold text-green-400 flex items-center gap-2 mb-5">

                    <Users />

                    Auction Purchased Players ({soldPlayers.length})

                </h2>

                <SquadTable players={soldPlayers} />

            </div>

            {/* FINAL SQUAD SUMMARY */}

            <div className={`${sectionClass} mt-6`}>

                <h2 className="text-xl font-bold mb-5">

                    Final Squad Summary

                </h2>

                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">

                    {[
                        [
                            "Retained Players",
                            retainedPlayers.length,
                            "text-purple-400"
                        ],
                        [
                            "Purchased Players",
                            soldPlayers.length,
                            "text-green-400"
                        ],
                        [
                            "Total Squad",
                            squadSize,
                            "text-blue-400"
                        ],
                        [
                            "Total Points Spent",
                            formatPoints(spent),
                            "text-yellow-400"
                        ]
                    ].map(([label, value, color]) => (

                        <div
                            key={label}
                            className="bg-slate-800 rounded-xl p-5"
                        >

                            <p className="text-slate-400">

                                {label}

                            </p>

                            <h3 className={`text-3xl font-bold mt-2 ${color}`}>

                                {value}

                            </h3>

                        </div>

                    ))}

                </div>

            </div>

        </div>
    );
}

export default Teams;