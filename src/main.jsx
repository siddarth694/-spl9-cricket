
import { StrictMode, lazy, Suspense, Component } from "react";

import { createRoot } from "react-dom/client";

import {
    BrowserRouter,
    HashRouter, useLocation
} from "react-router-dom";


import { ThemeProvider } from "./context/ThemeContext";












import "./styles/layout.css";
import "./styles/pages.css";
import "./styles/pitchUI.css";
import "./index.css";
import "./styles/responsiveLayout.css";
import "./styles/classicSPL.css";
import "./styles/mobileDesign.css";

// Only the isolated emulator preview registers this test worker.
if (import.meta.env.MODE === "offline-test" && "serviceWorker" in navigator) {
    window.addEventListener("load", () => {
        navigator.serviceWorker.register("/spl-offline-test-sw.js")
            .catch(error => console.error("Offline cache installation failed", error));
    });
}

import { prefetchRelay } from "./utils/relayPrefetch.js";
import { USING_EMULATORS } from "./firebaseBase.js";

const Router =
    (import.meta.env.MODE === "github" || import.meta.env.MODE === "android")
        ? HashRouter
        : BrowserRouter;

const ApplicationShell = lazy(() => import("./ApplicationShell.jsx"));
const PublicMatch = lazy(() => {
    if (!document.hidden && navigator.onLine !== false) prefetchRelay({location:window.location, configured:import.meta.env.VITE_SPL_RELAY_URL, configuredSeason:import.meta.env.VITE_SPL_RELAY_SEASON, allowedIds:import.meta.env.VITE_SPL_RELAY_MATCH_IDS, emulator:USING_EMULATORS});
    return import("./pages/IsolatedSpectator.jsx");
});
class PublicMatchBoundary extends Component {
    state = { failed: false };
    static getDerivedStateFromError() { return { failed: true }; }
    componentDidCatch(error) { window.dispatchEvent(new Event("spl:startup-error")); console.error("SPL match render failed", error); }
    render() {
        if (this.state.failed) return <div role="alert" style={{padding:24}}>Unable to open SPL. <button onClick={()=>window.location.reload()}>Retry loading</button></div>;
        return this.props.children;
    }
}
function RootRoutes() {
    const location = useLocation();
    const route = /^\/matches\/([^/]+)\/live\/?$/.exec(location.pathname);
    if (route && !route[1].startsWith("archive-")) return <PublicMatchBoundary key={route[1]}><Suspense fallback={<div role="status" style={{padding:24}}>Loading match…</div>}><PublicMatch key={route[1]} matchId={decodeURIComponent(route[1])}/></Suspense></PublicMatchBoundary>;
    return <PublicMatchBoundary key="application"><Suspense fallback={<div role="status" style={{padding:24}}>Loading SPL…</div>}><ApplicationShell /></Suspense></PublicMatchBoundary>;
}

createRoot(
    document.getElementById("root")
).render(

    <StrictMode>

        <ThemeProvider>

            <Router>

                <RootRoutes />

            </Router>

        </ThemeProvider>

    </StrictMode>
);