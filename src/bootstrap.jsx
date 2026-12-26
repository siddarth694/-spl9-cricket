import { installAndroidBack } from "./utils/androidBack.js";
import { startPwa, offlineLanding, publicLiveEntry } from "./utils/pwa.js";
import { canRecoverRegistry, isScoringEntry } from "./utils/offlinePreparation.js";

import { collection, getDocsFromServer } from "firebase/firestore";
import { db, USING_EMULATORS } from "./firebaseBase.js";
import { configureSeasons } from "./utils/season.js";

import { prefetchRelay } from "./utils/relayPrefetch.js";

if (!USING_EMULATORS && !document.hidden && navigator.onLine !== false) prefetchRelay({location:window.location, configured:import.meta.env.VITE_SPL_RELAY_URL, configuredSeason:import.meta.env.VITE_SPL_RELAY_SEASON, allowedIds:import.meta.env.VITE_SPL_RELAY_MATCH_IDS, emulator:USING_EMULATORS});

const CACHE_KEY =
    `SPL_VERIFIED_SEASONS_V1_${db.app.options.projectId}`;

if (import.meta.env.MODE === "github" && !USING_EMULATORS) startPwa();

async function start() {
    if (import.meta.env.MODE === "android") await installAndroidBack().catch(error => console.error("Android back handler unavailable", error));

    if ((import.meta.env.MODE === "github" || import.meta.env.MODE === "android") && !navigator.onLine && !isScoringEntry(window.location) && !publicLiveEntry(window.location)) { offlineLanding(); return; }
    let records;
    let serverVerified = false;

    try {

        let snapshot;
        for(let attempt=0;attempt<3;attempt++){
            try { snapshot=await getDocsFromServer(collection(db,"seasons")); break; }
            catch(error){if(attempt===2||!navigator.onLine||!["unavailable","deadline-exceeded","aborted"].includes(error.code))throw error; await new Promise(resolve=>setTimeout(resolve,500*(attempt+1)));}
        }

        records = snapshot.docs.map(d => ({
            ...d.data(),
            id: d.id
        }));

        serverVerified = true;

    } catch (error) {

        if ((import.meta.env.MODE === "github" || import.meta.env.MODE === "android") && !navigator.onLine && !isScoringEntry(window.location) && !publicLiveEntry(window.location)) { offlineLanding(); return; }
        // Public offline recovery is restricted to the isolated live route.
        if (
            !((USING_EMULATORS && ["unavailable", "deadline-exceeded"].includes(error.code)) ||
            ((import.meta.env.MODE === "github" || import.meta.env.MODE === "android") && canRecoverRegistry({scoring:isScoringEntry(window.location)||publicLiveEntry(window.location), offline:!navigator.onLine, code:error.code})))
        ) {
            throw error;
        }

        const cached = localStorage.getItem(CACHE_KEY);

        if (!cached) {
            throw new Error(
                "No verified season registry available. Connect once before offline scoring."
            );
        }

        records = JSON.parse(cached);

        if (!Array.isArray(records)) {
            throw new Error("Invalid cached season registry.");
        }
    }

    // Preserve all existing season lifecycle validation.
    configureSeasons(records);

    if (serverVerified && (USING_EMULATORS || (import.meta.env.MODE === "github" || import.meta.env.MODE === "android"))) {

        try {

            localStorage.setItem(
                CACHE_KEY,
                JSON.stringify(records)
            );

        } catch (error) {

            console.warn(
                "Unable to cache season registry:",
                error
            );
        }
    }

    await import("./main.jsx");
}

start().catch(error => {

    const root = document.getElementById("root");

    window.dispatchEvent(new Event("spl:startup-error"));

    root.textContent =
        "Unable to verify season registry. " +
        "Check your connection and reload. " +
        error.message;
    const retry = document.createElement("button"); retry.textContent = "Retry loading"; retry.onclick = () => location.reload(); root.append(retry);
});
