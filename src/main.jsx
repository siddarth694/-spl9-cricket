import { SeasonProvider } from "./context/SeasonContext";
import { StrictMode, lazy, Suspense, Component } from "react";

import { createRoot } from "react-dom/client";

import {
    BrowserRouter,
    HashRouter, useLocation
} from "react-router-dom";


import { ThemeProvider } from "./context/ThemeContext";

import { AuthProvider } from "./context/AuthContext";

import { AuctionProvider } from "./context/AuctionContext";

import { TournamentProvider } from "./context/TournamentContext";

import { MatchProvider } from "./context/MatchContext";
import {
    MatchSetupProvider
} from "./context/MatchSetupContext";

import App from "./App";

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

const Router =
    import.meta.env.MODE === "github"
        ? HashRouter
        : BrowserRouter;

const PublicMatch = lazy(() => import("./pages/IsolatedSpectator.jsx"));
class PublicMatchBoundary extends Component {
    state = { failed: false };
    static getDerivedStateFromError() { return { failed: true }; }
    componentDidCatch(error) { console.error("SPL match render failed", error); }
    render() {
        if (this.state.failed) return <div role="alert" style={{padding:24}}>Unable to open match. <button onClick={()=>window.location.reload()}>Retry loading</button></div>;
        return this.props.children;
    }
}
function RootRoutes() {
    const location = useLocation();
    const route = /^\/matches\/([^/]+)\/live\/?$/.exec(location.pathname);
    if (route) return <PublicMatchBoundary key={route[1]}><Suspense fallback={<div role="status" style={{padding:24}}>Loading match…</div>}><PublicMatch key={route[1]} matchId={decodeURIComponent(route[1])}/></Suspense></PublicMatchBoundary>;
    return (
                <SeasonProvider>
                <AuthProvider>

                    <AuctionProvider>

                        <TournamentProvider>

                           <MatchProvider>
    <MatchSetupProvider>
        <App />
    </MatchSetupProvider>
</MatchProvider>

                        </TournamentProvider>

                    </AuctionProvider>

                </AuthProvider>
                </SeasonProvider>
    );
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