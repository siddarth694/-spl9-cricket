import { collection, doc, getDocsFromServer, query, runTransaction, serverTimestamp, where } from "firebase/firestore";
import { seasonId, prepareNextAuction } from "./season.js";
import { createDefaultTournament, normalizeTournament, validateTournament } from "./tournamentRules.js";

const registry = (db, n) => doc(db, "seasons", seasonId(n));
const auction = (db, n) => doc(db, "auction", seasonId(n));
const tournament = (db, n) => doc(db, "tournaments", seasonId(n));
const control = db => doc(db, "seasonControl", "current");
function checkRegistry(snapshot, number, status) {
    if (!snapshot.exists() || snapshot.data().number !== number || snapshot.data().status !== status) {
        throw new Error("Season registry changed. Reload the page and try again.");
    }
}
function checkControl(snapshot, active, pending) {
    if (!snapshot.exists() || snapshot.data().active !== active || snapshot.data().pending !== pending) {
        throw new Error("Season registry changed. Reload the page and try again.");
    }
}

// One pending season, with sequential numbers. The first creation registers legacy SPL 9
// atomically without touching its auction, matches, scorecards or tournament settings.
export async function createNextSeason(db, active, next) {
    if (next !== active + 1) throw new Error("Invalid next season number");
    return runTransaction(db, async tx => {
        const refs = [control(db), registry(db, active), registry(db, next),
            auction(db, active), auction(db, next), tournament(db, next)];
        const [ctl, old, draft, oldAuction, newAuction, newTournament] = await Promise.all(refs.map(r => tx.get(r)));
        if (!oldAuction.exists() || oldAuction.data().settings?.season !== active) {
            throw new Error("The active season auction must exist before creating the next season.");
        }
        if (draft.exists() || newAuction.exists() || newTournament.exists()) {
            throw new Error("Target season already has records. No data was changed.");
        }
        if (ctl.exists()) {
            checkControl(ctl, active, 0);
            checkRegistry(old, active, "active");
        } else {
            if (active !== 9) throw new Error("The existing registry requires administrator migration.");
            if (old.exists()) checkRegistry(old, active, "active");
            else tx.set(refs[1], {number: 9, status: "active"});
        }
        tx.set(refs[0], {active, pending: next});
        tx.set(refs[2], {number: next, status: "draft"});
    });
}

export async function initializeSeason(db, active, next, uid) {
    if (next !== active + 1) throw new Error("Invalid next season number");
    return runTransaction(db, async tx => {
        const refs = [control(db), registry(db, active), registry(db, next),
            auction(db, active), tournament(db, active), auction(db, next), tournament(db, next)];
        const [ctl, old, draft, oldAuction, oldTournament, newAuction, newTournament] = await Promise.all(refs.map(r => tx.get(r)));
        checkControl(ctl, active, next);
        checkRegistry(old, active, "active");
        checkRegistry(draft, next, "draft");
        if (!oldAuction.exists() || oldAuction.data().settings?.season !== active || newAuction.exists() || newTournament.exists()) {
            throw new Error("Source is missing or target already initialized. No records changed.");
        }
        const data = prepareNextAuction(oldAuction.data(), next);
        const settings = oldTournament.exists()
            ? normalizeTournament({...oldTournament.data().settings, id: seasonId(next), season: next})
            : createDefaultTournament(next);
        validateTournament(settings);
        tx.set(refs[5], {...data, version: 1, updatedAt: serverTimestamp()});
        tx.set(refs[6], {settings, version: 1, schemaVersion: 1, updatedAt: serverTimestamp(), updatedBy: uid});
        tx.update(refs[2], {status: "upcoming"});
    });
}

export async function activateSeason(db, active, next) {
    if (next !== active + 1) throw new Error("Invalid next season number");
    // Operational preflight: do not archive a season with unfinished fixtures.
    // All scoring/admin devices should be idle; this query is not an atomic match lock.
    const matches = await getDocsFromServer(query(collection(db, "matches"), where("tournamentId", "==", seasonId(active))));
    if (matches.docs.some(match => !["completed", "noResult", "cancelled"].includes(match.data().status))) {
        throw new Error("Finish or cancel every remaining match in the active season before activating the next season.");
    }
    return runTransaction(db, async tx => {
        const refs = [control(db), registry(db, active), registry(db, next), auction(db, next), tournament(db, next)];
        const [ctl, old, upcoming, targetAuction, targetTournament] = await Promise.all(refs.map(r => tx.get(r)));
        checkControl(ctl, active, next);
        checkRegistry(old, active, "active");
        checkRegistry(upcoming, next, "upcoming");
        if (!targetAuction.exists() || !targetTournament.exists() ||
            targetAuction.data().settings?.season !== next || targetTournament.data().settings?.season !== next) {
            throw new Error("Initialize the new season first.");
        }
        tx.update(refs[1], {status: "archived"});
        tx.update(refs[2], {status: "active"});
        tx.set(refs[0], {active: next, pending: 0});
    });
}
