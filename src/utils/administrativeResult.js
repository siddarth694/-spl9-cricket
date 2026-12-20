export function administrativeResult(match, input, reason) {
    if (!['scheduled','postponed'].includes(match.status) || match.result || match.rulesSnapshot || match.scoringVersion) throw new Error('Only unstarted matches are supported by this patch.');
    const outcome = input.outcome;
    if (!['walkover','forfeiture','abandoned','no-result'].includes(outcome)) throw new Error('Invalid outcome.');
    const decisive = ['walkover','forfeiture'].includes(outcome);
    const winnerTeamId = decisive ? Number(input.winnerTeamId) : null;
    if (decisive && ![match.teamAId,match.teamBId].includes(winnerTeamId)) throw new Error('Select a winning team.');
    const points = [input.teamAPoints,input.teamBPoints].map(v => { if (String(v).trim()==='') throw new Error('Enter points.'); const n=Number(v); if (!Number.isInteger(n)||n<0||n>100) throw new Error('Points must be integers from 0 to 100.'); return n; });
    if (input.nrrPolicy !== 'exclude') throw new Error('Unstarted matches have no actual scores for NRR.');
    reason=String(reason||'').trim(); if(reason.length<3||reason.length>300) throw new Error('Enter a reason of 3–300 characters.');
    return {type: decisive?'win':'no-result', administrativeOutcome:outcome, winnerTeamId, teamAPoints:points[0], teamBPoints:points[1], nrrPolicy:'exclude', reason};
}
