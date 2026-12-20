export function liveAdministrativeResult(state, input) {
    if (state?.status !== 'completed' || state.result?.type !== 'no-result') throw new Error('End the match with no result first.');
    if (!['abandoned','no-result'].includes(input?.outcome)) throw new Error('Invalid administrative outcome.');
    const points = [input.teamAPoints,input.teamBPoints].map(v => {
        if (v == null || String(v).trim() === '') throw new Error('Enter points.');
        const n = Number(v);
        if (!Number.isInteger(n) || n < 0 || n > 100) throw new Error('Points must be integers from 0 to 100.');
        return n;
    });
    const reason = String(input.reason ?? '').trim();
    if (reason.length < 3 || reason.length > 300) throw new Error('Enter a reason of 3–300 characters.');
    const nrrPolicy = input.nrrPolicy;
    if (!['exclude','actual'].includes(nrrPolicy)) throw new Error('Invalid NRR policy.');
    if (nrrPolicy === 'actual' && !(state.innings?.length === 2 && state.innings.every(i => i.legalBalls > 0))) throw new Error('Actual NRR requires legal deliveries in both innings.');
    return {type:'no-result', administrativeOutcome:input.outcome, winnerTeamId:null, teamAPoints:points[0], teamBPoints:points[1], nrrPolicy, reason};
}
