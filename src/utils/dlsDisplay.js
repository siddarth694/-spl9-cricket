// Presentation only: never infer a DLS result from a provisional par score.
export function dlsResultSuffix(result) {
 return result?.dls && result.decidedBy !== 'super-over' ? ' (DLS method)' : '';
}
export function dlsResultText(result) {
 if (!result?.dls || result.decidedBy === 'super-over') return null;
 const text = result.type === 'tie' ? 'Match tied' : result.winnerTeamName ? `${result.winnerTeamName} won${result.margin != null && result.marginType ? ` by ${result.margin} ${result.marginType}` : ''}` : 'No result';
 return text + dlsResultSuffix(result);
}
export function allocationOvers(innings) { const b=innings.ballsPerOver; return `${Math.floor(innings.maxBalls/b)}.${innings.maxBalls%b}`; }
