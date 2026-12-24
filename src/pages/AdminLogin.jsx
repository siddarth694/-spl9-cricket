import { SEASON_NUMBER } from "../utils/season.js";
import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

import {
  ShieldCheck,
  Mail,
  Lock,
  Eye,
  EyeOff,
  LogIn,
  LogOut,
  ArrowLeft,
  LoaderCircle
} from "lucide-react";

export default function AdminLogin() {

  const {
    user,
    isAdmin,
    isManager,
    canScore,
    accountRole,
    authLoading,
    login,
    logout
  } = useAuth();

  const navigate = useNavigate();

  const [role, setRole] = useState("admin");
  const manager = accountRole ? accountRole === "manager" : role === "manager";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleLogin(e) {

    e.preventDefault();

    setError("");
    setLoading(true);

    try {

      await login(email, password, role);

      navigate("/", { replace: true });

    } catch (err) {

      if (
        err.code === "auth/invalid-credential" ||
        err.code === "auth/wrong-password" ||
        err.code === "auth/user-not-found"
      ) {
        setError("Invalid email or password.");
      } else if (err.code === "auth/too-many-requests") {
        setError("Too many attempts. Try again later.");
      } else if (err.code === "auth/network-request-failed") {
        setError("Network error. Check your internet connection.");
      } else {
        setError(err.message || "Login failed.");
      }

    } finally {
      setLoading(false);
    }
  }

  async function handleLogout() {

    setError("");
    setLoading(true);

    try {

      await logout();

      navigate("/", { replace: true });

    } catch {
      setError("Unable to logout. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  if (authLoading) {

    return (
      <div className="min-h-[70vh] flex items-center justify-center text-yellow-400">
        <LoaderCircle className="animate-spin" size={36} />
      </div>
    );
  }

  return (

    <div className="min-h-[80vh] flex items-center justify-center px-4 py-10">

      <div className="w-full max-w-md">

        <Link
          to="/"
          className="inline-flex items-center gap-2 text-slate-400 hover:text-yellow-400 mb-6"
        >
          <ArrowLeft size={18} />
          Back to Dashboard
        </Link>

        <div className="bg-slate-900 border border-slate-700 rounded-2xl p-6 sm:p-8 shadow-2xl">

          <div className="text-center mb-8">

            <div className="w-20 h-20 mx-auto rounded-2xl bg-yellow-500/10 border border-yellow-500/30 flex items-center justify-center mb-5">

              <ShieldCheck
                size={42}
                className="text-yellow-400"
              />

            </div>

            <h1 className="text-3xl font-bold text-white">
              SPL SEASON {SEASON_NUMBER}
            </h1>

            <p className="text-yellow-400 font-semibold mt-2">
              {manager ? "Match Manager Portal" : "Administrator Portal"}
            </p>

            <p className="text-slate-400 text-sm mt-3">
              Suraiahpalli Premier League
            </p>

          </div>

          {error && (

            <div className="bg-red-500/10 border border-red-500/40 text-red-400 rounded-lg p-3 mb-5 text-sm">
              {error}
            </div>

          )}

          {accountRole ? (

            <div className="space-y-5">

              <div className="bg-green-500/10 border border-green-500/30 rounded-xl p-4 text-center">

                <ShieldCheck
                  className="mx-auto text-green-400 mb-2"
                  size={32}
                />

                <h2 className="text-green-400 font-bold">
                  {accountRole === "manager" ? "Match Manager Verified" : "Administrator Verified"}
                </h2>

                <p className="text-slate-300 text-sm mt-2 break-all">
                  {user?.email}
                </p>

              </div>

              <Link
                to="/"
                className="block text-center bg-yellow-500 hover:bg-yellow-400 text-slate-950 font-bold rounded-xl py-3"
              >
                Go to Dashboard
              </Link>

              <button
                onClick={handleLogout}
                disabled={loading}
                className="w-full flex items-center justify-center gap-2 bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white font-semibold rounded-xl py-3"
              >
                <LogOut size={18} />
                {loading ? "Logging out..." : "Logout"}
              </button>

            </div>

          ) : (

            <form
              onSubmit={handleLogin}
              className="space-y-5"
            >

              <div className="grid grid-cols-2 gap-2">
                {[["admin", "Admin"], ["manager", "Match Manager"]].map(([value, label]) => <button key={value} type="button" aria-pressed={role === value} disabled={loading} onClick={() => setRole(value)} className={`rounded-xl border py-3 text-sm font-semibold ${role === value ? "border-yellow-500 text-yellow-400" : "border-slate-700 text-slate-400"}`}>{label}</button>)}
              </div>
              <div>

                <label className="block text-sm text-slate-300 mb-2">
                  {manager ? "Manager Email" : "Admin Email"}
                </label>

                <div className="relative">

                  <Mail
                    size={18}
                    className="absolute left-3 top-3.5 text-slate-500"
                  />

                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={manager ? "Enter manager email" : "Enter admin email"}
                    autoComplete="username"
                    required
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl py-3 pl-10 pr-4 text-white outline-none focus:border-yellow-500"
                  />

                </div>

              </div>

              <div>

                <label className="block text-sm text-slate-300 mb-2">
                  Password
                </label>

                <div className="relative">

                  <Lock
                    size={18}
                    className="absolute left-3 top-3.5 text-slate-500"
                  />

                  <input
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter password"
                    autoComplete="current-password"
                    required
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl py-3 pl-10 pr-12 text-white outline-none focus:border-yellow-500"
                  />

                  <button
                    type="button"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-3.5 text-slate-400 hover:text-white"
                  >

                    {showPassword
                      ? <EyeOff size={19} />
                      : <Eye size={19} />
                    }

                  </button>

                </div>

              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full flex items-center justify-center gap-2 bg-yellow-500 hover:bg-yellow-400 disabled:opacity-50 text-slate-950 font-bold rounded-xl py-3.5 transition"
              >

                {loading
                  ? <LoaderCircle size={20} className="animate-spin" />
                  : <LogIn size={20} />
                }

                {loading ? "Authenticating..." : manager ? "Manager Login" : "Admin Login"}

              </button>

            </form>

          )}

          <div className="border-t border-slate-700 mt-7 pt-5 text-center">

            <p className="text-xs text-slate-500">
              {manager ? "Authorized match operations only." : "Restricted access for authorized SPL administrator."}
            </p>

            <Link
              to="/"
              className="inline-block text-sm text-yellow-400 hover:underline mt-3"
            >
              Continue as Spectator
            </Link>

          </div>

        </div>

      </div>

    </div>
  );
}