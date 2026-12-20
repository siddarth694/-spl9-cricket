import { useAuction } from "../context/AuctionContext.jsx";
import Standings from "../components/analytics/Standings.jsx";
import { SEASON_NUMBER } from "../utils/season.js";

export default function PointsTable() {
    const { data, loading, databaseReady, isLive, syncError } = useAuction();
    return <section className="min-w-0">
        <h1 className="text-2xl font-bold">Points Table</h1>
        <p className="spl-muted text-sm">SPL Season {SEASON_NUMBER} · Standings &amp; Net Run Rate</p>
        {loading ? <p role="status">Loading teams…</p> :
         !databaseReady || !isLive || syncError ? <p role="status">Team data is not confirmed. Reconnect to view standings.</p> :
         <Standings teams={data.teams} initiallyOpen />}
    </section>;
}
