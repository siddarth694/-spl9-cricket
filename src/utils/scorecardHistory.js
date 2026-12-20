// Read-only delivery-based partnership spells. A returning pair starts a new spell
// when the intervening pair is visible in the delivery history.
export function buildPartnerships(innings) {
    const spells = [];
    let current = null;
    for (const d of innings?.deliveries ?? []) {
        if (!d.strikerId || !d.nonStrikerId) continue;
        const ids = [d.strikerId, d.nonStrikerId].sort();
        const key = JSON.stringify(ids);
        if (!current || current.key !== key) {
            current = { key, players: ids.map(id => ({ id, name: innings.batting?.[id]?.name ?? (id === d.strikerId ? d.strikerName : d.nonStrikerName) ?? id, runs: 0, balls: 0 })), runs: 0, balls: 0, extras: 0 };
            spells.push(current);
        }
        const runs = d.totalRuns ?? 0;
        const bat = d.batterRuns ?? 0;
        current.runs += runs;
        current.extras += runs - bat;
        current.balls += d.legalBall ? 1 : 0;
        const striker = current.players.find(p => p.id === d.strikerId);
        striker.runs += bat;
        striker.balls += d.ballFaced ? 1 : 0;
    }
    return spells.map(({key, ...spell}) => spell);
}
export function scorecardInnings(regular, rounds = [], active = null) {
    const entries = [];
    const add = (session, prefix, label) => (session?.state?.innings ?? []).forEach((innings, i) => entries.push({ id: `${prefix}-${i}`, label: `${label} ${i+1} · ${innings.battingTeamName ?? ''}`, innings }));
    add(regular, 'regular', 'Innings');
    const seen = new Set();
    for (const round of [...rounds, active].filter(Boolean)) {
        if (seen.has(round.round)) continue;
        seen.add(round.round);
        add(round, `super-${round.round}`, `Super Over ${round.round} · innings`);
    }
    return entries;
}
