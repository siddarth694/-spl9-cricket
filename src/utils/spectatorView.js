// Read-only projections; no Firebase calls or mutations.
export function spectatorSessions(payload) {
    return [payload?.regularSession, ...(payload?.superOverRounds ?? []).map(r => r.session ?? r), payload?.superOverSession].filter(s => Array.isArray(s?.state?.innings) && Array.isArray(s.events));
}
export function spectatorInnings(payload) {
    return spectatorSessions(payload).flatMap((session, index) => session.state.innings.map(innings => ({id:`${index}-${innings.number}`, label:`${index ? `Super Over ${session.round ?? index} · ` : ''}${innings.battingTeamName}`, innings, session})));
}
export function currentSpectatorInnings(payload) {
    const session = spectatorSessions(payload).at(-1);
    return session?.state.innings[session.state.currentInnings] ?? null;
}
export function recentBalls(innings, limit=6) {
    return (innings?.deliveries ?? []).slice(-limit).map((d,i) => ({id:d.id ?? i, label: d.wicket ? 'W' : d.type === 'wide' ? `${d.totalRuns}Wd` : d.type === 'no-ball' ? `${d.totalRuns}Nb` : d.type === 'dead-ball' ? 'DB' : String(d.totalRuns ?? 0), description:`${d.overs ?? ''} ${d.bowlerName ?? ''} to ${d.strikerName ?? ''} · ${d.totalRuns ?? 0} runs`}));
}
export function spectatorConnection({live, online, error, ready}) {
    return error ? 'Connection error' : !online ? 'Offline · last saved score' : live ? 'Server confirmed' : ready ? 'Last saved score' : 'Awaiting confirmation';
}
