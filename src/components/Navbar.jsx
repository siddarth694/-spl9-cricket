import { useSeason } from "../context/SeasonContext";
import { SEASON_NUMBER } from "../utils/season.js";
import { useState, useEffect } from "react";

import {
    NavLink,
    Link,
    useNavigate,
    useLocation
} from "react-router-dom";

import {
    Trophy,
    ListOrdered,
    LayoutDashboard,
    Users,
    Gavel,
    Shield,
    History,
    Settings,
    Settings2,
    CalendarDays,
    ShieldCheck,
    LogIn,
    LogOut,
    Radio,
    WifiOff,
    Database,
    LoaderCircle,
    AlertTriangle,
    Menu,
    X,
    Eye
} from "lucide-react";

import {
    motion,
    AnimatePresence,
    useReducedMotion
} from "motion/react";

import { useAuth } from "../context/AuthContext";
import { useAuction } from "../context/AuctionContext";
import { useTheme } from "../context/ThemeContext";
import { useTournament } from "../context/TournamentContext";
import { useMatches } from "../context/MatchContext";

import ThemeSwitcher from "./ui/ThemeSwitcher";

// ==========================================
// CONNECTION STATUS
// ==========================================

function ConnectionStatus() {

    const auction = useAuction();

    const tournament = useTournament();

    const matches = useMatches();

    const { animationsEnabled } = useTheme();

    const prefersReducedMotion = useReducedMotion();

    const location = useLocation();

    const activeContext =
        (location.pathname.startsWith("/matches") || location.pathname === "/points-table" || location.pathname === "/leaderboards" || location.pathname === "/historical-analytics" || location.pathname === "/reports")
            ? matches
            : location.pathname.startsWith("/tournament")
                ? tournament
                : auction;

    const {
        loading,
        saving,
        syncError,
        isLive
    } = activeContext;

    let label = "LIVE";

    let color = "var(--spl-success)";

    let Icon = Radio;

    let spinning = false;

    if (syncError) {

        label = "SYNC ERROR";
        color = "var(--spl-danger)";
        Icon = AlertTriangle;

    } else if (loading) {

        label = "CONNECTING";
        color = "var(--spl-text-muted)";
        Icon = LoaderCircle;
        spinning = true;

    } else if (!isLive) {

        label = "OFFLINE";
        color = "var(--spl-warning)";
        Icon = WifiOff;

    } else if (saving) {

        label = "LIVE";
        color = "var(--spl-success)";
        Icon = Radio;
        spinning = false;

    } else if (
        activeContext === auction &&
        !auction.databaseReady
    ) {

        label = "NOT INITIALIZED";
        color = "var(--spl-warning)";
        Icon = Database;

    } else if (
        activeContext === tournament &&
        !tournament.initialized
    ) {

        label = "NOT INITIALIZED";
        color = "var(--spl-warning)";
        Icon = Database;
    }

    return (

        <div
            role="status"
            aria-live="polite"
            className="flex items-center gap-1.5 text-[10px] sm:text-xs font-bold"
            style={{ color }}
        >

            <Icon
                size={14}
                className={
                    spinning &&
                    animationsEnabled &&
                    !prefersReducedMotion
                        ? "animate-spin"
                        : ""
                }
            />

            {label}

        </div>
    );
}

// ==========================================
// MAIN NAVBAR
// ==========================================

export default function Navbar() {
    const {season, seasons} = useSeason();

    const {
        isAdmin,
        authLoading,
        logout
    } = useAuth();

    const { saving: auctionSaving } = useAuction();

    const { saving: tournamentSaving } = useTournament();

    const { saving: matchSaving } = useMatches();

    const saving =
        auctionSaving ||
        tournamentSaving ||
        matchSaving;

    const {
        animationsEnabled,
        toggleAnimations
    } = useTheme();

    const prefersReducedMotion = useReducedMotion();

    const shouldAnimate =
        animationsEnabled && !prefersReducedMotion;

    const navigate = useNavigate();

    const location = useLocation();

    const [moreOpen, setMoreOpen] = useState(false);

    const [loggingOut, setLoggingOut] = useState(false);

    // ==========================================
    // PRIMARY MOBILE NAVIGATION
    // ==========================================

    const primaryLinks = [
    {
        to: "/",
        label: "Home",
        icon: LayoutDashboard
    },
    {
        to: "/matches",
        label: "Matches",
        icon: CalendarDays
    },
    {
        to: "/teams",
        label: "Teams",
        icon: Shield
    },
    {
        to: "/tournament",
        label: "Tournament",
        icon: Settings2
    }
];

    // ==========================================
    // SECONDARY NAVIGATION
    // ==========================================

   ;

const secondaryLinks = [
    { to: "/points-table", label: "Points Table", icon: ListOrdered },
        { to: "/leaderboards", label: "Leaderboards", icon: ListOrdered },
        { to: "/historical-analytics", label: "Historical Analytics", icon: ListOrdered },
        { to: "/reports", label: "Reports", icon: ListOrdered },
    {
        to: "/players",
        label: "Players",
        icon: Users
    },
    {
        to: "/auction",
        label: "Auction",
        icon: Gavel
    },
    {
        to: "/history",
        label: "History",
        icon: History
    }
];

if (isAdmin && !authLoading) {
    secondaryLinks.push({
        to: "/settings",
        label: "Settings",
        icon: Settings
    });
}

    // ==========================================
    // CLOSE MOBILE MENU
    // ==========================================

    useEffect(() => {

        setMoreOpen(false);

    }, [location.pathname]);

    useEffect(() => {

        function handleEscape(event) {

            if (event.key === "Escape") {

                setMoreOpen(false);
            }
        }

        window.addEventListener(
            "keydown",
            handleEscape
        );

        return () => {

            window.removeEventListener(
                "keydown",
                handleEscape
            );
        };

    }, []);

    // ==========================================
    // LOGOUT
    // ==========================================

    async function handleLogout() {

        if (loggingOut || saving) return;

        setLoggingOut(true);

        try {

            await logout();

            setMoreOpen(false);

            navigate("/", { replace: true });

        } catch (error) {

            console.error(
                "Logout failed:",
                error
            );

            alert(
                "Logout failed. Please try again."
            );

        } finally {

            setLoggingOut(false);
        }
    }

    function navStyle(isActive) {

        return {

            color: isActive
                ? "var(--spl-primary)"
                : "var(--spl-text-secondary)",

            background: isActive
                ? "var(--spl-primary-soft)"
                : "transparent"
        };
    }

    return (

        <>

            {/* GLOBAL HEADER */}

            <header
                className="spl-classic-header sticky top-0 z-40"
                style={{
                    background: "var(--spl-surface)",
                    borderBottom: "1px solid var(--spl-border)",
                    color: "var(--spl-text)"
                }}
            >

                <div className="max-w-[1600px] mx-auto px-3 sm:px-6">

                    <div className="spl-classic-header-row flex items-center justify-between gap-2 min-h-16">

                        {/* BRANDING */}

                        <Link
                            to="/"
                            className="flex items-center gap-2 min-w-0"
                        >

                            <div
                                className="p-2 rounded-xl shrink-0"
                                style={{
                                    background: "var(--spl-primary-soft)",
                                    color: "var(--spl-primary)"
                                }}
                            >

                                <Trophy size={23} />

                            </div>

                            <div className="min-w-0">

                                <h1
                                    className="text-xl font-black tracking-tight"
                                    style={{
                                        color: "var(--spl-primary)"
                                    }}
                                >

                                    SPL

                                </h1>

                                <p className="text-[10px] font-semibold spl-muted">

                                    SEASON {String(SEASON_NUMBER).padStart(2, "0")}

                                </p>

                            </div>

                        </Link>

                        {!location.pathname.startsWith("/matches/") && <Link to="/seasons" className="spl-season-shortcut rounded-lg border p-2 text-xs">Seasons</Link>}
                        {seasons.filter(item => item.status !== "draft").length > 1 && <select disabled={saving || loggingOut || location.pathname.startsWith("/matches/")} aria-label="Select SPL season" value={season.number} onChange={event => {
                            if (!window.confirm("Switch season? Finish and save any current work first.")) return;
                            const url = new URL(window.location.href);
                            url.searchParams.set("season", event.target.value);
                            if (url.hash.startsWith("#/")) url.hash = "#/";
                            else url.pathname = "/";
                            window.location.assign(url.toString());
                        }} className="rounded-lg border p-2 text-xs" style={{background:"var(--spl-surface)",color:"var(--spl-text)"}}>
                            {seasons.filter(item => item.status !== "draft").map(item => <option key={item.number} value={item.number}>SPL {item.number}</option>)}
                        </select>}
                        {/* DESKTOP TITLE */}

                        <div className="hidden xl:block text-center">

                            <p className="font-bold text-lg">

                                Suraiahpalli Premier League

                            </p>

                            <p className="spl-muted text-xs">

                                Cricket League & Management Platform

                            </p>

                        </div>

                        {/* HEADER ACTIONS */}

                        <div className="flex items-center gap-2 shrink-0">

                            <ThemeSwitcher />

                            <Link
                                to="/admin"
                                aria-label={
                                    isAdmin
                                        ? "Admin profile"
                                        : "Admin login"
                                }
                                title={
                                    isAdmin
                                        ? "Admin profile"
                                        : "Admin login"
                                }
                                className="spl-button !p-2.5"
                            >

                                {authLoading ? (

                                    <LoaderCircle
                                        size={19}
                                        className={
                                            shouldAnimate
                                                ? "animate-spin"
                                                : ""
                                        }
                                    />

                                ) : isAdmin ? (

                                    <ShieldCheck
                                        size={19}
                                        style={{
                                            color: "var(--spl-success)"
                                        }}
                                    />

                                ) : (

                                    <LogIn size={19} />

                                )}

                            </Link>

                            {isAdmin && !authLoading && (

                                <button
                                    type="button"
                                    onClick={handleLogout}
                                    disabled={saving || loggingOut}
                                    className="hidden xl:flex spl-button"
                                    style={{
                                        color: "var(--spl-danger)"
                                    }}
                                >

                                    <LogOut size={17} />

                                    {loggingOut
                                        ? "Logging out..."
                                        : saving
                                            ? "Saving..."
                                            : "Logout"
                                    }

                                </button>

                            )}

                        </div>

                    </div>

                    {/* CONNECTION BAR */}

                    <div
                        className="flex items-center justify-between gap-2 py-2"
                        style={{
                            borderTop: "1px solid var(--spl-border)"
                        }}
                    >

                        <ConnectionStatus />

                        <span className="hidden md:block text-xs spl-muted">

                            Suraiahpalli Premier League

                        </span>

                        <div
                            className="flex items-center gap-1.5 text-[10px] sm:text-xs font-medium"
                            style={{
                                color: isAdmin
                                    ? "var(--spl-success)"
                                    : "var(--spl-info)"
                            }}
                        >

                            {authLoading ? (

                                "Verifying access"

                            ) : isAdmin ? (

                                <>

                                    <ShieldCheck size={14} />

                                    Admin Mode

                                </>

                            ) : (

                                <>

                                    <Eye size={14} />

                                    Spectator Mode

                                </>

                            )}

                        </div>

                    </div>

                </div>

            </header>

            {/* MOBILE MORE MENU */}

            <AnimatePresence>

                {moreOpen && (

                    <div className="xl:hidden">

                        {/* BACKDROP */}

                        <motion.button
                            type="button"
                            aria-label="Close navigation menu"
                            initial={
                                shouldAnimate
                                    ? { opacity: 0 }
                                    : false
                            }
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            transition={{
                                duration: shouldAnimate
                                    ? 0.2
                                    : 0
                            }}
                            onClick={() =>
                                setMoreOpen(false)
                            }
                            className="fixed inset-0 z-40 bg-black/50"
                        />

                        {/* BOTTOM SHEET */}

                        <motion.section
                            initial={
                                shouldAnimate
                                    ? {
                                        y: "100%",
                                        opacity: 0
                                    }
                                    : false
                            }
                            animate={{
                                y: 0,
                                opacity: 1
                            }}
                            exit={{
                                y: shouldAnimate
                                    ? "100%"
                                    : 0,
                                opacity: 0
                            }}
                            transition={{
                                duration: shouldAnimate
                                    ? 0.25
                                    : 0
                            }}
                            className="fixed inset-x-0 bottom-0 z-[60] rounded-t-3xl p-4 max-h-[85dvh] overflow-y-auto"
                            style={{
                                background: "var(--spl-surface)",
                                color: "var(--spl-text)",
                                paddingBottom:
                                    "calc(20px + env(safe-area-inset-bottom, 0px))"
                            }}
                            aria-label="More navigation"
                        >

                            <div
                                className="w-10 h-1 rounded-full mx-auto mb-4"
                                style={{
                                    background: "var(--spl-border)"
                                }}
                            />

                            <div className="flex items-center justify-between mb-4">

                                <h2 className="text-xl font-bold">

                                    More

                                </h2>

                                <button
                                    type="button"
                                    aria-label="Close menu"
                                    onClick={() =>
                                        setMoreOpen(false)
                                    }
                                    className="spl-button !p-2"
                                >

                                    <X size={20} />

                                </button>

                            </div>

                            {/* SECONDARY LINKS */}

                            <div className="space-y-2">

                                {secondaryLinks.map(
                                    ({
                                        to,
                                        label,
                                        icon: Icon
                                    }) => (

                                        <NavLink
                                            key={to}
                                            to={to}
                                            onClick={() =>
                                                setMoreOpen(false)
                                            }
                                            style={({ isActive }) =>
                                                navStyle(isActive)
                                            }
                                            className="flex items-center gap-3 p-4 rounded-xl font-semibold"
                                        >

                                            <Icon size={21} />

                                            {label}

                                        </NavLink>

                                    )
                                )}

                                <NavLink
                                    to="/admin"
                                    onClick={() =>
                                        setMoreOpen(false)
                                    }
                                    style={({ isActive }) =>
                                        navStyle(isActive)
                                    }
                                    className="flex items-center gap-3 p-4 rounded-xl font-semibold"
                                >

                                    {isAdmin ? (

                                        <ShieldCheck size={21} />

                                    ) : (

                                        <LogIn size={21} />

                                    )}

                                    {isAdmin
                                        ? "Admin Profile"
                                        : "Admin Login"
                                    }

                                </NavLink>

                            </div>

                            {/* APPEARANCE SETTINGS */}

                            <div className="spl-card p-4 mt-4 space-y-4">

                                <h3 className="font-bold">

                                    Appearance

                                </h3>

                                <div className="flex items-center justify-between gap-2">

                                    <span className="text-sm">

                                        Color theme

                                    </span>

                                    <ThemeSwitcher />

                                </div>

                                <div className="flex items-center justify-between">

                                    <span className="text-sm">

                                        Animations

                                    </span>

                                    <button
                                        type="button"
                                        role="switch"
                                        aria-label="Enable animations"
                                        aria-checked={animationsEnabled}
                                        onClick={toggleAnimations}
                                        className="w-12 h-7 rounded-full p-1 flex items-center transition-colors"
                                        style={{
                                            background:
                                                animationsEnabled
                                                    ? "var(--spl-success)"
                                                    : "var(--spl-border)"
                                        }}
                                    >

                                        <span
                                            className={`w-5 h-5 bg-white rounded-full transition-transform ${
                                                animationsEnabled
                                                    ? "translate-x-5"
                                                    : "translate-x-0"
                                            }`}
                                        />

                                    </button>

                                </div>

                            </div>

                            {/* MOBILE LOGOUT */}

                            {isAdmin && !authLoading && (

                                <button
                                    type="button"
                                    onClick={handleLogout}
                                    disabled={saving || loggingOut}
                                    className="spl-button w-full mt-4"
                                    style={{
                                        color: "var(--spl-danger)"
                                    }}
                                >

                                    <LogOut size={19} />

                                    {loggingOut
                                        ? "Logging out..."
                                        : saving
                                            ? "Saving..."
                                            : "Logout"
                                    }

                                </button>

                            )}

                        </motion.section>

                    </div>

                )}

            </AnimatePresence>

            {/* MOBILE BOTTOM NAVIGATION */}

            <nav
                aria-label="Mobile navigation"
                className="spl-mobile-nav fixed inset-x-0 bottom-0 z-50 xl:hidden"
                style={{
                    background: "var(--spl-surface)",
                    borderTop: "1px solid var(--spl-border)",
                    paddingBottom:
                        "env(safe-area-inset-bottom, 0px)"
                }}
            >

                <div className="grid grid-cols-5 px-1 py-1">

                    {primaryLinks.map(
                        ({
                            to,
                            label,
                            icon: Icon
                        }) => (

                            <NavLink
                                key={to}
                                to={to}
                                end={to === "/"}
                                onClick={() =>
                                    setMoreOpen(false)
                                }
                                style={({ isActive }) =>
                                    navStyle(isActive)
                                }
                                className="min-w-0 min-h-14 rounded-xl flex flex-col items-center justify-center gap-1"
                            >

                                <Icon size={21} />

                                <span className="text-xs font-semibold">

                                    {label}

                                </span>

                            </NavLink>

                        )
                    )}

                    <button
                        type="button"
                        aria-expanded={moreOpen}
                        onClick={() =>
                            setMoreOpen(
                                previous => !previous
                            )
                        }
                        style={navStyle(
                            moreOpen ||
                            secondaryLinks.some(
                                link =>
                                    link.to === location.pathname
                            ) ||
                            location.pathname === "/admin"
                        )}
                        className="min-h-14 rounded-xl flex flex-col items-center justify-center gap-1"
                    >

                        {moreOpen ? (

                            <X size={21} />

                        ) : (

                            <Menu size={21} />

                        )}

                        <span className="text-xs font-semibold">

                            More

                        </span>

                    </button>

                </div>

            </nav>

            {/* PREVENT BOTTOM NAVIGATION OVERLAP */}

            <style>{`

                @media (max-width: 1279px) {

                    #root {

                        padding-bottom:
                            calc(
                                72px +
                                env(safe-area-inset-bottom, 0px)
                            );
                    }
                }

            `}</style>

        </>
    );
}