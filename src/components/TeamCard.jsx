
import { Link } from "react-router-dom";

import { useAuction } from "../context/AuctionContext.jsx";

import { MAX_RETENTIONS } from "../utils/storage.js";

import {
    Shield,
    Users,
    Wallet,
    ShieldCheck,
    ArrowRight,
    CheckCircle2
} from "lucide-react";

import "../styles/dashboard.css";

const format = value =>
    Number(value).toLocaleString("en-IN");

const percentage = (value, total) =>
    total > 0
        ? Math.max(0, Math.min(100, value / total * 100))
        : 0;

function Detail({ label, value, color }) {

    return (
        <div className="dash-detail-row">

            <span>{label}</span>

            <strong style={{ color }}>
                {value}
            </strong>

        </div>
    );
}

function TeamCard({ team }) {

    const {
        data,
        getTeamPlayers,
        getSpentPoints,
        getRemainingPoints,
        getMaxBid,
        getRetainedCount,
        getRetentionSlots
    } = useAuction();

    const squad = getTeamPlayers(team.id);

    const squadSize = squad.length;

    const spent = getSpentPoints(team.id);

    const remaining = getRemainingPoints(team.id);

    const maxBid = getMaxBid(team.id);

    const retainedCount = getRetainedCount(team.id);

    const retentionSlots = getRetentionSlots(team.id);

    const purchasedCount = squadSize - retainedCount;

    const retentionSpent = squad
        .filter(player => player.type === "Retained")
        .reduce((sum, player) => sum + player.soldPoints, 0);

    const auctionSpent = spent - retentionSpent;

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

    const budgetPercentage = percentage(
        spent,
        team.budget
    );

    const squadCompleted = squadSize >= minSquadSize;

    const teamColor = team.color || "#2563eb";

    return (
        <article
            className="dash-panel flex flex-col gap-4"
            style={{
                borderTop: `4px solid ${teamColor}`
            }}
        >

            {/* TEAM HEADER */}

            <div className="flex items-center gap-3">

                <div
                    className="w-14 h-14 rounded-2xl flex items-center justify-center shrink-0 text-white"
                    style={{
                        backgroundColor: teamColor
                    }}
                >
                    <Shield size={28} />
                </div>

                <div className="min-w-0">

                    <h3 className="text-lg font-extrabold break-words">
                        {team.name}
                    </h3>

                    <p className="spl-muted text-xs mt-1">
                        SPL Season {data.settings.season ?? 9}
                    </p>

                </div>

            </div>

            {/* SQUAD STATUS */}

            <div
                className="flex items-center gap-2 text-xs font-semibold"
                style={{
                    color: squadCompleted
                        ? "var(--spl-success)"
                        : "var(--spl-warning)"
                }}
            >
                {squadCompleted ? (
                    <>
                        <CheckCircle2 size={16} />
                        Minimum squad completed
                    </>
                ) : (
                    <>
                        <Users size={16} />
                        {minimumRequired} more players required
                    </>
                )}
            </div>

            {/* REMAINING POINTS */}

            <div
                className="rounded-xl p-4"
                style={{
                    background: "var(--spl-surface-secondary)"
                }}
            >

                <p className="spl-muted text-xs flex items-center gap-2">

                    <Wallet size={16} />

                    Remaining Points

                </p>

                <h3
                    className="text-3xl font-black mt-2"
                    style={{
                        color: "var(--spl-success)"
                    }}
                >
                    {format(remaining)}
                </h3>

                <p className="spl-muted text-xs mt-2">
                    Initial Budget: {format(team.budget)}
                </p>

                <div
                    className="dash-progress mt-4"
                    role="progressbar"
                    aria-label="Budget used"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={Math.round(budgetPercentage)}
                >
                    <div
                        className="dash-progress-segment"
                        style={{
                            width: `${budgetPercentage}%`,
                            background: teamColor
                        }}
                    />
                </div>

                <p className="spl-muted text-xs mt-2">
                    {budgetPercentage.toFixed(1)}% budget used
                </p>

            </div>

            {/* EXPENSE DETAILS */}

            <div>

                <Detail
                    label="Auction Spent"
                    value={format(auctionSpent)}
                />

                <Detail
                    label="Retention Spent"
                    value={format(retentionSpent)}
                    color="var(--dash-purple, #a855f7)"
                />

                <div
                    style={{
                        borderTop: "1px solid var(--spl-border)"
                    }}
                >
                    <Detail
                        label="Total Spent"
                        value={format(spent)}
                        color="var(--spl-danger)"
                    />
                </div>

            </div>

            {/* SQUAD DETAILS */}

            <div
                className="rounded-xl p-4"
                style={{
                    background: "var(--spl-surface-secondary)"
                }}
            >

                <div className="flex justify-between items-center gap-2">

                    <span className="flex items-center gap-2 text-sm font-semibold">

                        <Users size={17} />

                        Squad Strength

                    </span>

                    <strong style={{ color: "var(--spl-info)" }}>
                        {squadSize}/{maxSquadSize}
                    </strong>

                </div>

                <div
                    className="dash-progress mt-4"
                    role="progressbar"
                    aria-label="Squad capacity"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={Math.round(
                        percentage(squadSize, maxSquadSize)
                    )}
                >

                    <div
                        className="dash-progress-segment"
                        style={{
                            width: `${percentage(
                                retainedCount,
                                maxSquadSize
                            )}%`,
                            background: "#a855f7"
                        }}
                    />

                    <div
                        className="dash-progress-segment"
                        style={{
                            width: `${percentage(
                                purchasedCount,
                                maxSquadSize
                            )}%`,
                            background: "#3b82f6"
                        }}
                    />

                </div>

                <div className="mt-2">

                    <Detail
                        label="Retained"
                        value={retainedCount}
                        color="var(--dash-purple, #a855f7)"
                    />

                    <Detail
                        label="Purchased"
                        value={purchasedCount}
                        color="var(--spl-info)"
                    />

                    <Detail
                        label="Available Slots"
                        value={availableSlots}
                    />

                    <Detail
                        label="Minimum Required"
                        value={minimumRequired}
                        color={
                            minimumRequired === 0
                                ? "var(--spl-success)"
                                : "var(--spl-warning)"
                        }
                    />

                </div>

            </div>

            {/* RETENTION DETAILS */}

            <div
                className="rounded-xl p-4"
                style={{
                    border: "1px solid var(--spl-border)"
                }}
            >

                <div className="flex justify-between items-center gap-2">

                    <span className="flex items-center gap-2 text-sm font-semibold">

                        <ShieldCheck
                            size={18}
                            style={{
                                color: "var(--dash-purple, #a855f7)"
                            }}
                        />

                        Retentions

                    </span>

                    <strong>
                        {retainedCount}/{MAX_RETENTIONS}
                    </strong>

                </div>

                <div className="dash-retention-slots">

                    {Array.from(
                        { length: MAX_RETENTIONS },
                        (_, index) => (

                            <div
                                key={index}
                                className={`dash-retention-slot ${
                                    index < retainedCount
                                        ? "filled"
                                        : ""
                                }`}
                            />

                        )
                    )}

                </div>

                <p
                    className="text-xs mt-3"
                    style={{
                        color: retentionSlots === 0
                            ? "var(--spl-warning)"
                            : "var(--spl-success)"
                    }}
                >
                    {retentionSlots === 0
                        ? "Retention limit reached"
                        : `${retentionSlots} retention slots left`}
                </p>

            </div>

            {/* MAXIMUM NEXT BID */}

            <div
                className="rounded-xl p-4"
                style={{
                    background: "var(--spl-primary-soft)"
                }}
            >

                <p className="spl-primary text-xs font-semibold">
                    Maximum Next Bid
                </p>

                <h3 className="spl-primary text-3xl font-black mt-1">
                    {format(maxBid)}
                </h3>

                {squadSize >= maxSquadSize && (

                    <p
                        className="text-xs mt-2"
                        style={{
                            color: "var(--spl-danger)"
                        }}
                    >
                        Squad is full
                    </p>

                )}

            </div>

            {/* VIEW SQUAD */}

            <Link
                to={`/teams?team=${team.id}`}
                className="spl-button w-full justify-center font-bold mt-auto"
            >
                View Team Squad

                <ArrowRight size={18} />

            </Link>

        </article>
    );
}

export default TeamCard;
