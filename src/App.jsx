import {UpdateCenter} from "./features/appUpdate/UpdateCenter.jsx";
import SeasonStatisticsPage from "./archive/SeasonStatisticsPage.jsx";
import {useSeason} from "./context/SeasonContext.jsx";
import {ArchiveMatch} from "./archive/ArchiveSections.jsx";
import { SEASON_NUMBER } from "./utils/season.js";
import { useState, useEffect, lazy, Suspense } from "react";

import {
    Routes,
    Route,
    Navigate,
    Link,
    useLocation
} from "react-router-dom";

import {
    Trophy,
    ShieldCheck,
    LoaderCircle,
    Database,
    WifiOff,
    AlertTriangle,
    Settings as SettingsIcon,
    ArrowLeft
} from "lucide-react";

import { motion, useReducedMotion } from "motion/react";

import Navbar from "./components/Navbar";

import { useAuth } from "./context/AuthContext";
import { useAuction } from "./context/AuctionContext";
import { useTheme } from "./context/ThemeContext";



import Sidebar from "./components/layout/Sidebar";



const Reports = lazy(() => import("./pages/Reports.jsx"));
const HistoricalAnalytics = lazy(() => import("./pages/HistoricalAnalytics.jsx"));
const SplLegacy = lazy(() => import("./pages/SplLegacy.jsx"));
const PlayerProfile = lazy(() => import("./pages/PlayerProfile.jsx"));
const Seasons = lazy(() => import("./pages/Seasons"));
const Dashboard = lazy(() => import("./pages/Dashboard"));
const Players = lazy(() => import("./pages/Players"));
const Teams = lazy(() => import("./pages/Teams"));
const PointsTable = lazy(() => import("./pages/PointsTable"));
const Leaderboards = lazy(() => import("./pages/Leaderboards"));
const Auction = lazy(() => import("./pages/Auction"));
const History = lazy(() => import("./pages/History"));
const Settings = lazy(() => import("./pages/Settings"));
const AdminLogin = lazy(() => import("./pages/AdminLogin"));
const TournamentSettings = lazy(() => import("./pages/TournamentSettings"));
const Matches = lazy(() => import("./pages/Matches"));
const MatchSetup = lazy(() => import("./pages/MatchSetup"));
const ScoringDemo = lazy(() => import("./pages/ScoringDemo"));
const LiveScoring = lazy(() => import("./pages/LiveScoring"));

// ==========================================
// LOADING SCREEN
// ==========================================

function LoadingScreen() {

    return (
        <div className="min-h-[60vh] flex flex-col items-center justify-center gap-4">

            <LoaderCircle
                size={42}
                className="animate-spin spl-primary"
            />

            <h2 className="text-xl font-bold">
                Loading SPL
            </h2>

            <p className="spl-muted text-sm">
                Connecting to Firebase...
            </p>

        </div>
    );
}

// ==========================================
// ADMIN ROUTE PROTECTION
// ==========================================

function AdminRoute({ children, scoring = false }) {

    const {
        isAdmin,
        canScore,
        authLoading
    } = useAuth();

    if (authLoading) {
        return <LoadingScreen />;
    }

    if (!(scoring ? canScore : isAdmin)) {
        return <Navigate to="/admin" replace />;
    }

    return children;
}

// ==========================================
// DATABASE WAITING SCREEN
// ==========================================

function DatabaseWaitingScreen() {

    const {
        isLive,
        syncError
    } = useAuction();

    const { isAdmin } = useAuth();

    return (

        <div className="min-h-[60vh] flex items-center justify-center p-4">

            <div className="spl-card max-w-xl w-full p-6 sm:p-8 text-center">

                <Database
                    size={52}
                    className="mx-auto mb-5 spl-primary"
                />

                <h2 className="text-2xl font-bold">

                    {syncError
                        ? "Database Connection Error"
                        : "Waiting for Database"}

                </h2>

                <p className="spl-muted mt-3">

                    The auction database is not available yet.

                </p>

                {syncError && (

                    <div
                        className="mt-5 p-4 rounded-xl bg-red-500/10 border border-red-500/30"
                        style={{ color: "var(--spl-danger)" }}
                    >

                        <AlertTriangle
                            size={24}
                            className="mx-auto mb-2"
                        />

                        {syncError}

                    </div>
                )}

                {!isLive && !syncError && (

                    <div
                        className="mt-5 p-4 rounded-xl bg-orange-500/10"
                        style={{ color: "var(--spl-warning)" }}
                    >

                        <WifiOff
                            size={24}
                            className="mx-auto mb-2"
                        />

                        Live connection unavailable.

                    </div>
                )}

                {isAdmin && isLive && !syncError && (

                    <div className="mt-6">

                        <Link
                            to="/settings"
                            className="spl-button font-bold"
                        >

                            <SettingsIcon size={20} />

                            Open Database Settings

                        </Link>

                    </div>
                )}

                {!isAdmin && isLive && !syncError && (

                    <p className="mt-6 spl-primary font-medium">

                        Stay tuned for SPL Season {SEASON_NUMBER}!

                    </p>
                )}

                <Link
                    to="/"
                    className="inline-flex items-center justify-center gap-2 spl-muted mt-6"
                >

                    <ArrowLeft size={18} />

                    Back to Dashboard

                </Link>

            </div>

        </div>
    );
}

// ==========================================
// DATABASE ROUTE PROTECTION
// ==========================================

function DatabaseRoute({ children }) {

    const {
        loading,
        databaseReady,
        isLive,
        syncError
    } = useAuction();

    if (loading) {
        return <LoadingScreen />;
    }

    if (!databaseReady) {
        return <DatabaseWaitingScreen />;
    }

    return (

        <>

            {syncError ? (

                <div
                    role="alert"
                    className="bg-red-500/10 border border-red-500/30 rounded-xl p-4 mb-5"
                    style={{ color: "var(--spl-danger)" }}
                >

                    <div className="flex items-start gap-3">

                        <AlertTriangle
                            size={22}
                            className="shrink-0"
                        />

                        <div>

                            <h3 className="font-bold">
                                Synchronization Error
                            </h3>

                            <p className="text-sm mt-1">

                                Showing the last received auction data.
                                Results may be outdated.

                            </p>

                        </div>

                    </div>

                </div>

            ) : !isLive ? (

                <div
                    role="status"
                    className="bg-orange-500/10 border border-orange-500/30 rounded-xl p-4 mb-5"
                    style={{ color: "var(--spl-warning)" }}
                >

                    <div className="flex items-start gap-3">

                        <WifiOff
                            size={22}
                            className="shrink-0"
                        />

                        <div>

                            <h3 className="font-bold">

                                Live Connection Unavailable

                            </h3>

                            <p className="text-sm mt-1">

                                Showing the last received auction data.
                                Live results may be outdated.

                            </p>

                        </div>

                    </div>

                </div>

            ) : null}

            {children}

        </>
    );
}

// ==========================================
// LEGACY PAGE WRAPPER
// ==========================================

function LegacyPage({ children }) {

    return (

        <div className="spl-legacy-page">

            {children}

        </div>
    );
}

// ==========================================
// GLOBAL FOOTER
// ==========================================

function Footer() {

    const {
        isAdmin,
        authLoading
    } = useAuth();

    return (

        <footer className="spl-footer">

            <div className="flex items-center justify-center gap-2">

                <Trophy
                    size={20}
                    style={{ color: "var(--spl-primary)" }}
                />

                <p className="spl-primary font-bold">

                    SPL SEASON {SEASON_NUMBER}

                </p>

            </div>

            <p className="spl-muted text-sm mt-2">

                Suraiahpalli Premier League

            </p>

            <p className="spl-muted text-xs mt-2">

                Cricket League & Team Management Platform

            </p>

            <div className="flex flex-wrap items-center justify-center gap-3 mt-4">

                <span className="spl-muted text-xs">

                    Powered by Firebase

                </span>

                {!authLoading && isAdmin && (

                    <span
                        className="inline-flex items-center gap-1.5 text-xs"
                        style={{ color: "var(--spl-success)" }}
                    >

                        <ShieldCheck size={14} />

                        Administrator Access

                    </span>

                )}

            </div>

            <p className="spl-muted text-xs mt-4">

                © {new Date().getFullYear()} Suraiahpalli Premier League

            </p>

        </footer>
    );
}

// ==========================================
// SIDEBAR PREFERENCE
// ==========================================

const SIDEBAR_KEY = "SPL_CRICKET_SIDEBAR_COLLAPSED";

function getSidebarPreference() {

    try {

        return localStorage.getItem(SIDEBAR_KEY) === "true";

    } catch {

        return false;
    }
}

// ==========================================
// MAIN APPLICATION
// ==========================================

export default function App() {
    const {archive}=useSeason();

    const location = useLocation();

    const hideFooter =
    location.pathname === "/matches" ||
    location.pathname.startsWith("/matches/") ||
    location.pathname === "/scoring-demo";

    const { animationsEnabled } = useTheme();

    const prefersReducedMotion = useReducedMotion();

    const shouldAnimate =
        animationsEnabled && !prefersReducedMotion;

    const [
        sidebarCollapsed,
        setSidebarCollapsed
    ] = useState(getSidebarPreference);

    useEffect(() => {

        try {

            localStorage.setItem(
                SIDEBAR_KEY,
                String(sidebarCollapsed)
            );

        } catch {
            // Continue without browser storage.
        }

    }, [sidebarCollapsed]);

    useEffect(() => {

        window.scrollTo({
            top: 0,
            left: 0,
            behavior: "instant"
        });

    }, [location.pathname]);

    return (

        <div className="spl-app">

            <Navbar />
            <UpdateCenter />

            <div className="spl-app-body">

                <Sidebar
                    collapsed={sidebarCollapsed}
                    onToggle={() =>
                        setSidebarCollapsed(
                            previous => !previous
                        )
                    }
                />

                <div className="spl-content-column">

                    <main
                        id="main-content"
                        className="spl-main"
                    >

                        <motion.div
                            key={location.pathname}
                            className="spl-page"
                            initial={
                                shouldAnimate
                                    ? { opacity: 0, y: 8 }
                                    : false
                            }
                            animate={{
                                opacity: 1,
                                y: 0
                            }}
                            transition={{
                                duration: shouldAnimate
                                    ? 0.22
                                    : 0
                            }}
                        >

                            <Suspense fallback={<div role="status" className="spl-muted p-6">Loading page…</div>}>
                            <Routes location={location}>
                                <Route path="/seasons" element={<Seasons />} />

                                {/* DASHBOARD */}

                                <Route
                                    path="/"
                                    element={<Dashboard />}
                                />

                                {/* MATCH CENTRE */}

                                <Route
                                    path="/matches"
                                    element={<Matches />}
                                />

                                <Route
    path="/matches/:matchId/setup"
    element={
        <AdminRoute scoring>
            <MatchSetup />
        </AdminRoute>
    }
/>

                                {/* TOURNAMENT SETTINGS */}

                                <Route
                                    path="/tournament"
                                    element={<AdminRoute><TournamentSettings /></AdminRoute>}
                                />

                                {/* REGISTERED PLAYERS */}

                                <Route
                                    path="/players"
                                    element={
                                        <DatabaseRoute>
                                            <LegacyPage>
                                                <Players />
                                            </LegacyPage>
                                        </DatabaseRoute>
                                    }
                                />

                                {/* TEAM SQUADS */}

                                <Route
                                    path="/teams"
                                    element={
                                        <DatabaseRoute>
                                            <LegacyPage>
                                                <Teams />
                                            </LegacyPage>
                                        </DatabaseRoute>
                                    }
                                />

                                <Route path="/season-statistics" element={<SeasonStatisticsPage />} />
                                <Route path="/points-table" element={<PointsTable />} />
                                <Route path="/players/:playerId" element={<PlayerProfile />} />
                                <Route path="/leaderboards" element={<Leaderboards />} />
                                <Route path="/historical-analytics" element={<HistoricalAnalytics />} />
                                <Route path="/spl-legacy" element={<SplLegacy />} />
                                <Route path="/reports" element={<Reports />} />

                                {/* LIVE AUCTION */}

                                <Route
                                    path="/auction"
                                    element={
                                        <DatabaseRoute>
                                            <LegacyPage>
                                                {archive?<p>Historical auction: Not available</p>:<Auction />}
                                            </LegacyPage>
                                        </DatabaseRoute>
                                    }
                                />
                                <Route
    path="/matches/:matchId/live"
    element={archive || location.pathname.startsWith("/matches/archive-") ? <ArchiveMatch/> : <LiveScoring spectator />}
/>
<Route
    path="/matches/:matchId/scoring"
    element={archive?<p>Historical scoring: Not available</p>:<LiveScoring />}
/>

{/* SCORING DEMO */}
                                <Route
    path="/scoring-demo"
    element={archive?<p>Historical scoring: Not available</p>:<ScoringDemo />}
/>

                                {/* AUCTION HISTORY */}

                                <Route
                                    path="/history"
                                    element={
                                        <DatabaseRoute>
                                            <LegacyPage>
                                                {archive?<p>Historical auction history: Not available</p>:<History />}
                                            </LegacyPage>
                                        </DatabaseRoute>
                                    }
                                />

                                {/* ADMIN LOGIN */}

                                <Route
                                    path="/admin"
                                    element={
                                        <LegacyPage>
                                            <AdminLogin />
                                        </LegacyPage>
                                    }
                                />

                                {/* ADMIN SETTINGS */}

                                <Route
                                    path="/settings"
                                    element={
                                        <AdminRoute>
                                            <LegacyPage>
                                                <Settings />
                                            </LegacyPage>
                                        </AdminRoute>
                                    }
                                />

                                {/* INVALID ROUTE */}

                                <Route
                                    path="*"
                                    element={
                                        <Navigate
                                            to="/"
                                            replace
                                        />
                                    }
                                />

                            </Routes>
                            </Suspense>

                        </motion.div>

                    </main>

                 {!hideFooter && <Footer />}

                </div>

            </div>

        </div>
    );
}