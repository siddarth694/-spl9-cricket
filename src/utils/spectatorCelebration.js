// A confirmed score transition, not merely a changed last-ball ID, drives animation.
export function celebrationFrame({match, session, innings, confirmed}) {
    const deliveries = innings?.deliveries ?? [];
    const count = innings?.deliveryCount;
    return {scope: JSON.stringify([match?.tournamentId, match?.id, session?.round ?? 0, innings?.number]),
        version: match?.scoringVersion, confirmed: !!confirmed && !!innings,
        count: Number.isSafeInteger(count) ? count : deliveries.length,
        ids: deliveries.slice(-6).map(d => d.id), latest: deliveries.at(-1)};
}
export function celebrationTransition(previous, next) {
    if (!previous?.confirmed || !next.confirmed || previous.scope !== next.scope ||
        !Number.isSafeInteger(next.version) || !Number.isSafeInteger(previous.version) || next.version <= previous.version) return '';
    const oldId = previous.latest?.id, newId = next.latest?.id;
    if (oldId == null || oldId === newId) return oldId == null && newId != null && next.count > previous.count ? boundary(next.latest) : '';
    // Older compact projections only retain six balls; overlapping IDs also detect rollback.
    if (newId == null || (previous.ids.includes(newId) && !next.ids.includes(oldId)) || next.count < previous.count) return 'UNDO';
    if (next.ids.includes(oldId) || next.count > previous.count || (next.count === 6 && previous.count === 6 && !previous.ids.includes(newId))) return boundary(next.latest);
    return '';
}
function boundary(d) { return d?.wicket ? 'WICKET' : d?.boundary === 6 || d?.isSix ? 'SIX' : d?.boundary === 4 || d?.isFour ? 'FOUR' : ''; }
