import { SEASON_NUMBER } from "./season.js";
const STORAGE_KEY = `SPL${SEASON_NUMBER}_AUCTION_DATA`;

export const MAX_RETENTIONS = 2;

export const roles = [
    "Batsman",
    "Bowler",
    "All Rounder",
    "Next Gen"
];

export const roleIcons = {
    "Batsman": "🏏",
    "Bowler": "🔴",
    "All Rounder": "⚡",
    "Next Gen": "🌟"
};

export const initialData = {
    settings: {
        season: SEASON_NUMBER,
        minSquadSize: 15,
        maxSquadSize: 22,
        basePrices: {
            "Batsman": 1,
            "Bowler": 1,
            "All Rounder": 1,
            "Next Gen": 1
        }
    },

    teams: SEASON_NUMBER === 9 ? [
        { id: 1, name: "Team 1", budget: 3000, color: "#2563eb" },
        { id: 2, name: "Team 2", budget: 3000, color: "#dc2626" },
        { id: 3, name: "Team 3", budget: 3000, color: "#16a34a" },
        { id: 4, name: "Team 4", budget: 3000, color: "#d97706" }
    ] : [],

    players: [],

    transactions: []
};

export function normalizeData(data) {

    const oldBase = data.settings.basePrice ?? 1;

    const basePrices = Object.fromEntries(
        roles.map(role => [
            role,
            data.settings.basePrices?.[role] ?? oldBase
        ])
    );

    return {
        ...data,

        settings: {
            ...data.settings,
            basePrices,
            basePrice: Math.min(...Object.values(basePrices))
        },

        transactions: data.transactions.map(transaction => ({
            ...transaction,
            type: transaction.type ?? "Sold"
        }))
    };
}

export function loadData() {

    const savedData = localStorage.getItem(STORAGE_KEY);

    if (savedData) {
        return normalizeData(JSON.parse(savedData));
    }

    return normalizeData(
        JSON.parse(JSON.stringify(initialData))
    );
}

export function saveData(data) {

    localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify(normalizeData(data))
    );
}

export function getCategoryBasePrice(settings, role) {

    return settings.basePrices?.[role]
        ?? settings.basePrice
        ?? 1;
}

export function getMinimumBasePrice(settings) {

    return Math.min(
        ...roles.map(role =>
            getCategoryBasePrice(settings, role)
        )
    );
}

export function isAssignedPlayer(player) {

    return player.status === "Sold"
        || player.status === "Retained";
}