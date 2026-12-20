import { useRef, useState } from "react";
import { useSeason } from "../context/SeasonContext";
import { useAuth } from "../context/AuthContext";
import { db, auth, ADMIN_UID, USING_EMULATORS } from "../firebase";
import { createNextSeason, initializeSeason, activateSeason } from "../utils/seasonLifecycle";

const labels = {active: "Active", archived: "Archived · read only", draft: "Draft · not initialized", upcoming: "Upcoming · ready to activate"};
const buttonClass = "rounded-lg border p-2 disabled:opacity-40 disabled:cursor-not-allowed";
function openSeason(number, stayOnSeasons = false) {
    const url = new URL(window.location.href);
    url.searchParams.set("season", String(number));
    if (url.hash.startsWith("#/")) url.hash = stayOnSeasons ? "#/seasons" : "#/";
    else url.pathname = stayOnSeasons ? "/seasons" : "/";
    window.location.assign(url.toString());
}

export default function Seasons() {
    const {seasons, season} = useSeason();
    const {user} = useAuth();
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState("");
    const locked = useRef(false);
    const active = seasons.find(s => s.status === "active");
    const pending = seasons.find(s => ["draft", "upcoming"].includes(s.status));
    const isManager = user?.uid === ADMIN_UID;
    const next = active.number + 1;

    async function run(task, destination = season.number) {
        if (locked.current || auth.currentUser?.uid !== ADMIN_UID) return;
        locked.current = true;
        setBusy(true);
        setMessage("");
        try {
            await task();
            // Rebuild every module-level season-specific Firestore reference.
            openSeason(destination, true);
        } catch (error) {
            setMessage(error?.code === "permission-denied"
                ? "Permission denied. Verify the development Firestore rules and admin login; no partial season transaction was committed."
                : error.message || "Season operation failed.");
            setBusy(false);
            locked.current = false;
        }
    }

    return <section className="spl-page space-y-4">
        <h1 className="text-2xl font-bold">SPL Seasons</h1>
        {USING_EMULATORS && <p className="rounded-lg border p-2 font-semibold text-amber-500">Local emulator · demo data only</p>}
        <p>Browse previous tournaments or open the active season. You are viewing SPL {season.number}.</p>
        <div className="grid gap-3 sm:grid-cols-2">
            {seasons.map(s => <article key={s.number} className="rounded-xl border p-4 space-y-2">
                <h2 className="font-bold">SPL {s.number}</h2>
                <p>{labels[s.status]}</p>
                <button type="button" disabled={busy || s.status === "draft" || s.number === season.number} className={buttonClass}
                    onClick={() => openSeason(s.number)}>
                    {s.status === "draft" ? "Initialize first" : s.number === season.number ? "Viewing" : "Open season"}
                </button>
            </article>)}
        </div>
        {isManager && <div className="rounded-xl border p-4 space-y-3">
            <h2 className="font-bold">Manage seasons</h2>
            <p>Copy registered player identities, reset all auction statuses, and start with no teams, matches or transactions. Season {active.number} remains active until you explicitly activate its successor.</p>
            {!pending && <button type="button" className={buttonClass} disabled={busy} onClick={() => {
                if (window.confirm(`Create SPL ${next} as a draft? SPL ${active.number} will stay active.`))
                    run(() => createNextSeason(db, active.number, next));
            }}>{busy ? "Working…" : `Create SPL ${next}`}</button>}
            {pending?.status === "draft" && <>
                <p>Player source: <strong>SPL {active.number} (active)</strong></p>
                <div><button type="button" className={buttonClass} disabled={busy} onClick={() => {
                    if (window.confirm(`Initialize SPL ${pending.number} with players from SPL ${active.number} and zero teams? No existing data will be overwritten.`))
                        run(() => initializeSeason(db, active.number, pending.number, auth.currentUser.uid));
                }}>{busy ? "Initializing…" : `Initialize SPL ${pending.number}`}</button></div>
            </>}
            {pending?.status === "upcoming" && <>
                <p>SPL {pending.number} is ready. Preview its data before activation. Once activated, SPL {active.number} becomes read-only. Finish all fixtures and close any other scoring sessions first.</p>
                <button type="button" className={buttonClass} disabled={busy} onClick={() => {
                    if (window.confirm(`Activate SPL ${pending.number} and permanently archive SPL ${active.number}? Confirm all previous matches are finished and other admin devices are idle.`))
                        run(() => activateSeason(db, active.number, pending.number), pending.number);
                }}>{busy ? "Activating…" : `Activate SPL ${pending.number}`}</button>
            </>}
            {busy && <p role="status">Saving transaction. Do not close this page.</p>}
            {message && <p role="alert" className="text-red-500">{message}</p>}
        </div>}
    </section>;
}
