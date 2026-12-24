import {useSeason} from "./SeasonContext.jsx";
import { initializeApp, deleteApp } from "firebase/app";
import { getAuth, inMemoryPersistence } from "firebase/auth";
import { SEASON_WRITABLE } from "../utils/season.js";
import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState
} from "react";

import {
  onAuthStateChanged,
  getIdTokenResult,
  signInWithEmailAndPassword,
  signOut,
  signInWithCustomToken,
  setPersistence,
  browserLocalPersistence
} from "firebase/auth";

import { doc, getDocFromServer, onSnapshot, runTransaction, serverTimestamp } from "firebase/firestore";
import { auth, db, ADMIN_UID, MANAGER_UID, USING_EMULATORS } from "../firebase";

const AuthContext = createContext(null);
function readVerified(uid) { try { return localStorage.getItem(`splVerifiedSession:${uid}`); } catch { return null; } }
function saveVerified(uid, sid) { try { if (sid) localStorage.setItem(`splVerifiedSession:${uid}`, sid); else localStorage.removeItem(`splVerifiedSession:${uid}`); } catch {} }

export function AuthProvider({ children }) {

  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);

  const [sessionVerified, setSessionVerified] = useState(false);
  const [transferred, setTransferred] = useState(false);
  const [loginPending, setLoginPending] = useState(false);
  const pending = useRef(false);
  const accountRole = sessionVerified ? (user?.uid === ADMIN_UID ? "admin" : user?.uid === MANAGER_UID ? "manager" : null) : null;
  const isAdmin = accountRole === "admin" && SEASON_WRITABLE;

  const isManager = accountRole === "manager" && SEASON_WRITABLE;
  const canScore = isAdmin || isManager;

  useEffect(() => {

    const unsubscribe = onAuthStateChanged(
      auth,
      (currentUser) => {
        if (pending.current) return;
        setSessionVerified(false);
        setUser(currentUser);
        setAuthLoading(Boolean(currentUser));
      },
      () => {
        setUser(null);
        setAuthLoading(false);
      }
    );

    return unsubscribe;

  }, []);

  useEffect(() => {
    if (!user || loginPending || pending.current) return;
    let disposed = false;
    let unsubscribe;
    getIdTokenResult(user).then(token => {
      if (disposed || pending.current) return;
      const sessionId = token.claims.splSessionId;
      unsubscribe = onSnapshot(doc(db, "accountSessions", user.uid), { includeMetadataChanges: true }, snapshot => {
        if (disposed || pending.current) return;
        if (snapshot.metadata.hasPendingWrites) return;
        if (snapshot.metadata.fromCache) {
          if (!navigator.onLine && sessionId && readVerified(user.uid) === sessionId) {
            setSessionVerified(true);
            setAuthLoading(false);
          }
          return;
        }
        setAuthLoading(false);
        if (snapshot.exists() && sessionId && snapshot.data().sessionId === sessionId && snapshot.data().active === true) {
          saveVerified(user.uid, sessionId);
          setSessionVerified(true);
        } else {
          setSessionVerified(false);
          saveVerified(user.uid, null);
          if (sessionId && snapshot.exists() && snapshot.data().sessionId !== sessionId) setTransferred(true);
          signOut(auth).catch(console.error);
        }
      }, () => {if (!disposed && !pending.current) {setSessionVerified(false); setAuthLoading(false);}});
    }).catch(() => {if (!disposed && !pending.current) {setSessionVerified(false); setAuthLoading(false);}});
    return () => { disposed = true; unsubscribe?.(); };
  }, [user, loginPending]);

  async function login(email, password, role = "admin") {
    if (pending.current) throw new Error("Login already in progress.");
    if (auth.currentUser && sessionVerified) throw new Error("Logout before switching accounts.");
    let temporaryApp;
    pending.current = true;
    setLoginPending(true);
    setSessionVerified(false);
    let stage = "Firebase password authentication";
    try {
      temporaryApp = initializeApp(auth.app.options, "spl-password-" + crypto.randomUUID());
      const temporaryAuth = getAuth(temporaryApp);
      if (USING_EMULATORS) { throw new Error("Production session login is unavailable in emulator mode."); }
      await setPersistence(temporaryAuth, inMemoryPersistence);
      const credential = await signInWithEmailAndPassword(temporaryAuth, email.trim(), password);
      if (credential.user.uid !== (role === "manager" ? MANAGER_UID : ADMIN_UID)) {
        throw new Error("Access denied. Account does not match the selected role.");
      }
      stage = "Session Worker verification";
      const endpoint = import.meta.env.VITE_SPL_SESSION_URL || "https://spl-auth-session.spl-cricket.workers.dev";
      if (!endpoint || !endpoint.startsWith("https://")) throw new Error("Session service is not configured.");
      const response = await fetch(`${endpoint.replace(/\/$/, "")}/session`, {
        method: "POST", headers: {Authorization: `Bearer ${await credential.user.getIdToken()}`, "Content-Type": "application/json"}, body: JSON.stringify({role}), signal: AbortSignal.timeout(20000)
      });
      const result = await response.json();
      if (!response.ok || !result.customToken) throw new Error(result.error || "Session transfer failed.");
      stage = "Firebase custom token exchange";
      await setPersistence(auth, browserLocalPersistence);
      const session = await signInWithCustomToken(auth, result.customToken);
      if (session.user.uid !== credential.user.uid) throw new Error("Session account mismatch.");
      const token = await getIdTokenResult(session.user);
      stage = "Session confirmation";
      const record = await getDocFromServer(doc(db, "accountSessions", session.user.uid));
      if (!token.claims.splSessionId || !record.exists() || record.data().sessionId !== token.claims.splSessionId || record.data().active !== true) throw new Error("Session is not active.");
      saveVerified(session.user.uid, token.claims.splSessionId);
      setUser(session.user);
      setTransferred(false);
      setSessionVerified(true);
      setAuthLoading(false);
      return session.user;
    } catch (error) {
      await signOut(auth).catch(() => {});
      setUser(null);
      setAuthLoading(false);
      throw new Error(`${stage}: ${error.code || error.message || "Login failed"}`);
    } finally {
      if (temporaryApp) await deleteApp(temporaryApp).catch(() => {});
      pending.current = false;
      setLoginPending(false);
    }
  }

  async function logout() {
    const current = auth.currentUser;
    if (current) {
      const token = await getIdTokenResult(current);
      const ref = doc(db, "accountSessions", current.uid);
      await runTransaction(db, async tx => {
        const previous = await tx.get(ref);
        if (previous.exists() && previous.data().active && previous.data().sessionId === token.claims.splSessionId) {
          tx.update(ref, { active: false, updatedAt: serverTimestamp() });
        }
      });
    }
    if (current) saveVerified(current.uid, null);
    setSessionVerified(false);
    await signOut(auth);
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        accountRole,
        isAdmin,
        isManager,
        canScore,
        authLoading,
        login,
        logout
      }}
    >
      {children}
      {transferred && <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-labelledby="spl-transfer-title">
        <div className="spl-card w-full max-w-sm rounded-xl border p-5 space-y-4">
          <h2 id="spl-transfer-title" className="text-lg font-bold">Session Transferred</h2>
          <p className="text-sm">Your account was signed in on another device. This session has ended. Any unsynced scoring draft is retained for recovery.</p>
          <button className="spl-button w-full rounded-lg p-3" onClick={() => {setTransferred(false); window.location.hash = "#/";}}>Continue as Spectator</button>
        </div>
      </div>}
    </AuthContext.Provider>
  );
}

export function useAuth() {

    const {archive,season}=useSeason();
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error(
      "useAuth must be used inside AuthProvider"
    );
  }

  if(archive)return {...context,isAdmin:false,isManager:false,canScore:false};
    return context;
}

export default AuthProvider;