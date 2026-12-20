// Keep Season 9's original document paths. Configure once before importing main.jsx.
const legacy = Object.freeze({number: 9, status: "active"});
export let SEASON_CATALOG = Object.freeze([legacy]);
export function seasonId(number) {
    if (!Number.isSafeInteger(number) || number < 1) throw new Error("Invalid season number");
    return `season${number}`;
}
export function resolveSeason(requested, catalog = SEASON_CATALOG) {
    const active = catalog.filter(s => s.status === "active");
    if (active.length !== 1) throw new Error("Exactly one active season is required");
    // Drafts are visible on the management page, but have no data to browse.
    return catalog.find(s => s.status !== "draft" && String(s.number) === requested) || active[0];
}
function requestedSeason() {
    if (typeof window === "undefined") return null;
    const explicit = new URLSearchParams(window.location.search).get("season");
    try {
        if (explicit !== null) {
            window.sessionStorage.setItem("SPL_SELECTED_SEASON", explicit);
            return explicit;
        }
        return window.sessionStorage.getItem("SPL_SELECTED_SEASON");
    } catch {
        return explicit;
    }
}
const requested = requestedSeason();
export let SELECTED_SEASON = Object.freeze({...resolveSeason(requested)});
export let SEASON_NUMBER = SELECTED_SEASON.number;
export let SEASON_ID = seasonId(SEASON_NUMBER);
export let SEASON_WRITABLE = SELECTED_SEASON.status === "active";
export function assertSeason(number, expected = SEASON_NUMBER) {
    if (number !== expected) throw new Error(`Data belongs to a different season (expected ${expected}).`);
}
export function nextSeasonNumber(catalog = SEASON_CATALOG) {
    const active = catalog.find(s => s.status === "active");
    if (!active || catalog.some(s => ["draft", "upcoming"].includes(s.status))) {
        throw new Error("Finish the pending season first.");
    }
    return active.number + 1;
}
// Pure preparation: preserve stable player IDs and registration fields, never auction state.
export function prepareNextAuction(previous, nextNumber) {
    seasonId(nextNumber);
    if (!previous?.settings || !Array.isArray(previous.players) || nextNumber <= previous.settings.season) {
        throw new Error("Invalid previous season auction data");
    }
    const players = previous.players.map(({id, name, role}) => {
        if (typeof id !== "string" || !id.trim() || typeof name !== "string" || !name.trim() ||
            !["Batsman", "Bowler", "All Rounder", "Next Gen"].includes(role)) {
            throw new Error("Invalid source player registration");
        }
        return {id, name, role, status: "Available"};
    });
    if (new Set(players.map(p => p.id)).size !== players.length) throw new Error("Duplicate player IDs");
    const settings = JSON.parse(JSON.stringify(previous.settings));
    return {settings: {...settings, season: nextNumber}, teams: [], players, transactions: []};
}
export function configureSeasons(records, selection = requested) {
    const catalog = records.length ? records.map(record => {
        if (record.id !== seasonId(record.number) || !["active", "archived", "draft", "upcoming"].includes(record.status)) {
            throw new Error("Invalid season registry");
        }
        return Object.freeze({number: record.number, status: record.status});
    }) : [legacy];
    if (new Set(catalog.map(s => s.number)).size !== catalog.length) throw new Error("Duplicate seasons");
    if (records.length && !catalog.some(s => s.number === 9)) throw new Error("Register Season 9 before adding future seasons");
    const active = catalog.filter(s => s.status === "active");
    if (active.length !== 1) throw new Error("Exactly one active season is required");
    const pending = catalog.filter(s => ["draft", "upcoming"].includes(s.status));
    if (pending.length > 1 || pending.some(s => s.number !== active[0].number + 1) ||
        catalog.some(s => s.status === "archived" && s.number >= active[0].number)) {
        throw new Error("Invalid season lifecycle");
    }
    const selected = resolveSeason(selection, catalog);
    SEASON_CATALOG = Object.freeze(catalog.sort((a,b) => a.number - b.number));
    SELECTED_SEASON = Object.freeze({...selected});
    SEASON_NUMBER = selected.number;
    SEASON_ID = seasonId(selected.number);
    SEASON_WRITABLE = selected.status === "active";
}
