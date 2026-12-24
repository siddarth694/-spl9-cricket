import { isScoringEntry } from "./utils/offlinePreparation.js";
import { initializeApp } from "firebase/app";
import { getAuth, connectAuthEmulator } from "firebase/auth";
import { getFirestore, initializeFirestore, persistentLocalCache, persistentMultipleTabManager, connectFirestoreEmulator } from "firebase/firestore";

const firebaseConfig = {
    apiKey: "AIzaSyBuox95fqXRhizN_D2PA_nw6wTISlS1jgw",
    authDomain: "spl-cricket-dev.firebaseapp.com",
    projectId: "spl-cricket-dev",
    storageBucket: "spl-cricket-dev.firebasestorage.app",
    messagingSenderId: "693780333827",
    appId: "1:693780333827:web:9c637a7e9fd111e80e1536"
};

// Explicit opt-in for a disposable local test project; never used in a production build.
const browserTest = import.meta.env.MODE === "phase225-test";
if (browserTest && (!import.meta.env.DEV || !["localhost", "127.0.0.1"].includes(window.location.hostname))) {
    throw new Error("Phase 22.5 requires a local Vite dev server.");
}
const offlineTest = import.meta.env.MODE === "offline-test";
if (offlineTest && !["localhost", "127.0.0.1"].includes(window.location.hostname)) {
    throw new Error("Offline test build is restricted to localhost.");
}
export const USING_EMULATORS = browserTest || offlineTest || (import.meta.env.DEV && import.meta.env.VITE_SPL_EMULATOR === "true");
const app = initializeApp(USING_EMULATORS ? {
    apiKey: "demo-spl-cricket",
    authDomain: "localhost",
    projectId: browserTest ? "demo-spl-browser225" : "demo-spl-cricket",
    appId: "1:123456789:web:demo"
} : firebaseConfig);

export const auth = getAuth(app);

export const persistentScoring = (import.meta.env.MODE === "github" || import.meta.env.MODE === "android") && isScoringEntry(window.location);
export const db = (offlineTest || persistentScoring)
    ? initializeFirestore(app, {
        localCache: persistentLocalCache({tabManager: persistentMultipleTabManager()})
    })
    : getFirestore(app);
if (USING_EMULATORS) {
    connectAuthEmulator(auth, browserTest ? "http://127.0.0.1:9195" : "http://127.0.0.1:9099", {disableWarnings: false});
    connectFirestoreEmulator(db, "127.0.0.1", browserTest ? 8285 : 8080);
}

// Development Admin UID
export const ADMIN_UID =
    "6h5ZiMue4zdydzkH9QBCBsBOqN53";


export default app;
export const MANAGER_UID = "ohDLxJazCadlJSXXhP4Pf8NRX5d2";
