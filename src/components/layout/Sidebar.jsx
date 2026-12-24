import { SEASON_NUMBER } from "../../utils/season.js";
import { NavLink, useNavigate } from "react-router-dom";

import {
    LayoutDashboard,
    CalendarDays,
    Users,
    Shield,
    Gavel,
    History,
    Settings,
    Settings2,
    ShieldCheck,
    LogIn,
    LogOut,
    PanelLeftClose,
    PanelLeftOpen,
    Trophy,
    ListOrdered,
    Eye,
    Sparkles
} from "lucide-react";

import { useAuth } from "../../context/AuthContext";
import { useTheme } from "../../context/ThemeContext";

// ==========================================
// SIDEBAR NAVIGATION LINK
// ==========================================

function SidebarLink({
    to,
    label,
    icon: Icon,
    collapsed
}) {

    return (

        <NavLink
            to={to}
            end={to === "/"}
            title={collapsed ? label : undefined}
            aria-label={label}
            className={({ isActive }) =>
                `spl-sidebar-link ${
                    isActive ? "active" : ""
                }`
            }
            style={({ isActive }) => ({

                display: "flex",

                alignItems: "center",

                justifyContent: collapsed
                    ? "center"
                    : "flex-start",

                gap: "12px",

                minHeight: "46px",

                padding: collapsed
                    ? "12px"
                    : "12px 14px",

                borderRadius: "12px",

                color: isActive
                    ? "var(--spl-primary)"
                    : "var(--spl-text-secondary)",

                background: isActive
                    ? "var(--spl-primary-soft)"
                    : "transparent",

                fontWeight: isActive
                    ? 700
                    : 500,

                fontSize: "14px"

            })}
        >

            <Icon
                size={21}
                className="shrink-0"
            />

            {!collapsed && (

                <span className="truncate">

                    {label}

                </span>

            )}

        </NavLink>
    );
}

// ==========================================
// MAIN SIDEBAR
// ==========================================

export default function Sidebar({
    collapsed = false,
    onToggle
}) {

    const navigate = useNavigate();
    const {
        isAdmin,
        accountRole,
        logout,
        authLoading
    } = useAuth();

    const {
        animationsEnabled,
        toggleAnimations
    } = useTheme();

    // ==========================================
    // LEAGUE NAVIGATION
    // ==========================================

    const leagueLinks = [
        { to: "/spl-legacy", label: "SPL Legacy", icon: Trophy },
        { to: "/points-table", label: "Points Table", icon: ListOrdered },
        { to: "/leaderboards", label: "Leaderboards", icon: ListOrdered },
        { to: "/historical-analytics", label: "Historical Analytics", icon: ListOrdered },
        { to: "/season-statistics", label: "Season Statistics", icon: ListOrdered },
        { to: "/reports", label: "Reports", icon: ListOrdered },

        {
            to: "/",
            label: "Dashboard",
            icon: LayoutDashboard
        },

        {
            to: "/matches",
            label: "Matches",
            icon: CalendarDays
        },

        {
            to: "/players",
            label: "Players",
            icon: Users
        },

        {
            to: "/teams",
            label: "Teams",
            icon: Shield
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

    // ==========================================
    // ADMIN NAVIGATION
    // ==========================================

    const adminLinks = [];

    if (isAdmin && !authLoading) {
        adminLinks.push({ to: "/tournament", label: "Tournament Rules", icon: Settings2 });

        adminLinks.push({

            to: "/settings",

            label: "Settings",

            icon: Settings
        });
    }

    adminLinks.push({

        to: "/admin",

        label: accountRole === "admin" ? "Admin Profile" : accountRole === "manager" ? "Manager Profile" : "Login",

        icon: accountRole
            ? ShieldCheck
            : LogIn
    });

    return (

        <aside
            className={`spl-sidebar hidden xl:flex ${
                collapsed ? "collapsed" : ""
            }`}
            style={{

                width: collapsed
                    ? "76px"
                    : "250px",

                flexShrink: 0,

                flexDirection: "column",

                background: "var(--spl-surface)",

                color: "var(--spl-text)",

                borderRight:
                    "1px solid var(--spl-border)"

            }}
            aria-label="Desktop sidebar"
        >

            {/* SIDEBAR HEADER */}

            <div
                className="flex items-center gap-3 p-3 mb-3"
                style={{
                    justifyContent: collapsed
                        ? "center"
                        : "space-between"
                }}
            >

                {!collapsed && (

                    <div className="flex items-center gap-2 min-w-0">

                        <div
                            className="p-2 rounded-xl shrink-0"
                            style={{
                                background:
                                    "var(--spl-primary-soft)",

                                color:
                                    "var(--spl-primary)"
                            }}
                        >

                            <Trophy size={21} />

                        </div>

                        <div className="min-w-0">

                            <p className="font-black text-sm spl-primary">

                                SPL

                            </p>

                            <p className="text-[10px] spl-muted">

                                SEASON {String(SEASON_NUMBER).padStart(2, "0")}

                            </p>

                        </div>

                    </div>

                )}

                <button
                    type="button"
                    onClick={onToggle}
                    aria-label={
                        collapsed
                            ? "Expand sidebar"
                            : "Collapse sidebar"
                    }
                    aria-expanded={!collapsed}
                    title={
                        collapsed
                            ? "Expand sidebar"
                            : "Collapse sidebar"
                    }
                    className="spl-button !p-2 shrink-0"
                >

                    {collapsed ? (

                        <PanelLeftOpen size={20} />

                    ) : (

                        <PanelLeftClose size={20} />

                    )}

                </button>

            </div>

            {/* LEAGUE NAVIGATION */}

            <nav
                aria-label="League navigation"
                className="flex flex-col gap-1 px-2"
            >

                {!collapsed && (

                    <p className="px-3 py-2 text-[10px] font-bold tracking-widest spl-muted">

                        LEAGUE

                    </p>

                )}

                {leagueLinks.map(link => (

                    <SidebarLink
                        key={link.to}
                        {...link}
                        collapsed={collapsed}
                    />

                ))}

            </nav>

            {/* DIVIDER */}

            <div
                className="mx-3 my-4"
                style={{
                    borderTop:
                        "1px solid var(--spl-border)"
                }}
            />

            {/* ADMIN NAVIGATION */}

            <nav
                aria-label="Account navigation"
                className="flex flex-col gap-1 px-2"
            >

                {!collapsed && (

                    <p className="px-3 py-2 text-[10px] font-bold tracking-widest spl-muted">

                        ACCOUNT

                    </p>

                )}

                {adminLinks.map(link => (

                    <SidebarLink
                        key={link.to}
                        {...link}
                        collapsed={collapsed}
                    />

                ))}

            </nav>

            {/* SIDEBAR FOOTER */}

            <div className="spl-sidebar-footer mt-auto p-3 space-y-3">

                {/* ANIMATION CONTROL */}

                <button
                    type="button"
                    role="switch"
                    aria-label="Enable animations"
                    aria-checked={animationsEnabled}
                    onClick={toggleAnimations}
                    title={
                        animationsEnabled
                            ? "Disable animations"
                            : "Enable animations"
                    }
                    className="flex items-center w-full gap-3 p-3 rounded-xl"
                    style={{

                        justifyContent: collapsed
                            ? "center"
                            : "space-between",

                        background:
                            "var(--spl-surface-secondary)",

                        color: animationsEnabled
                            ? "var(--spl-success)"
                            : "var(--spl-text-muted)",

                        border:
                            "1px solid var(--spl-border)"

                    }}
                >

                    <div className="flex items-center gap-2">

                        <Sparkles size={19} />

                        {!collapsed && (

                            <span className="text-xs font-semibold">

                                Animations

                            </span>

                        )}

                    </div>

                    {!collapsed && (

                        <span
                            className="w-9 h-5 rounded-full p-0.5 flex items-center"
                            style={{

                                background:
                                    animationsEnabled
                                        ? "var(--spl-success)"
                                        : "var(--spl-border)"

                            }}
                        >

                            <span
                                className={`w-4 h-4 rounded-full bg-white transition-transform ${
                                    animationsEnabled
                                        ? "translate-x-4"
                                        : "translate-x-0"
                                }`}
                            />

                        </span>

                    )}

                </button>

                {accountRole && !authLoading && <button type="button" className="spl-button w-full" title="Logout" onClick={async () => { if (!window.confirm("Logout? Finish and save current work first.")) return; try { await logout(); navigate("/", {replace:true}); } catch (error) { alert(error.message || "Logout failed. Try again."); } }}><LogOut size={19}/>{!collapsed && "Logout"}</button>}
                {/* ACCESS STATUS */}

                <div
                    className="rounded-xl p-3"
                    title={
                        accountRole === "admin" ? "Administrator access" : accountRole === "manager" ? "Match Manager access" : "Spectator access"
                    }
                    style={{

                        background:
                            "var(--spl-surface-secondary)",

                        border:
                            "1px solid var(--spl-border)"

                    }}
                >

                    <div
                        className="flex items-center gap-2"
                        style={{

                            justifyContent: collapsed
                                ? "center"
                                : "flex-start",

                            color: accountRole
                                ? "var(--spl-success)"
                                : "var(--spl-info)"

                        }}
                    >

                        {accountRole ? (

                            <ShieldCheck size={21} />

                        ) : (

                            <Eye size={21} />

                        )}

                        {!collapsed && (

                            <span className="text-sm font-bold">

                                {authLoading
                                    ? "Verifying..."
                                    : accountRole === "admin" ? "Administrator" : accountRole === "manager" ? "Match Manager" : "Spectator"
                                }

                            </span>

                        )}

                    </div>

                    {!collapsed && (

                        <p className="text-[11px] spl-muted mt-2">

                            {authLoading
                                ? "Checking account access."
                                : accountRole ? (isAdmin ? "Authorized management access." : accountRole === "manager" ? "Match scoring access (active season only)." : "Historical season — read only.") : "Read-only league access."
                            }

                        </p>

                    )}

                </div>

            </div>

        </aside>
    );
}