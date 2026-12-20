// Spectator only: never suspend administrator scoring or recovery listeners.
export function watchVisibleScore({visibility, subscribe, onData, onError, onPause}) {
    let stop = null, generation = 0, closed = false;
    function sync() {
        if (closed) return;
        if (visibility.hidden) {
            if (stop) { generation++; stop(); stop = null; }
            onPause();
        } else if (!stop) {
            const token = ++generation;
            stop = subscribe(data => { if (!closed && token === generation) onData(data); }, error => { if (!closed && token === generation) onError(error); });
        }
    }
    visibility.addEventListener('visibilitychange', sync);
    sync();
    return () => { closed = true; generation++; visibility.removeEventListener('visibilitychange', sync); stop?.(); stop = null; };
}
export function estimateTraffic({visits, initialReads, updates, documentsPerUpdate, otherReads, bytesPerUpdate, seasonVisits}) {
    const perVisit = initialReads + updates * documentsPerUpdate;
    return {dailyReads: visits * perVisit + otherReads, perVisit, seasonPayloadBytes: seasonVisits * updates * bytesPerUpdate, withinReadQuota: visits * perVisit + otherReads <= 50000};
}
