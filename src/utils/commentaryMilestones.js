// Derived from replayed innings only. No persisted commentary or network calls.
export function deliveryMilestones(before, after) {
    if (!before || !after || before.number !== after.number) return [];
    const items = [];
    const add = (title, text, badge='MILE') => items.push({category:'milestone', title, text, badge});
    for (const [id, player] of Object.entries(after.batting ?? {})) {
        const old = before.batting?.[id]?.runs ?? 0;
        for (let n=50; n<=player.runs; n+=50) if (old<n) add(`${n} runs`, `${player.name} reaches ${n} runs (${player.runs} from ${player.balls} balls).`);
    }
    for (const [id, player] of Object.entries(after.bowling ?? {})) {
        const old = before.bowling?.[id]?.wickets ?? 0;
        for (const n of [3,5,10]) if (old<n && player.wickets>=n) add(`${n} wickets`, `${player.name} takes wicket number ${n}.`);
    }
    for (let n=50; n<=after.runs; n+=50) if (before.runs<n) add(`Team ${n}`, `${after.battingTeamName} reach ${n} runs.`);
    // Track an uninterrupted pair from actual delivery records. A retirement or
    // replacement changes the pair, even when no wicket was charged.
    const deliveries = after.deliveries ?? [];
    const last = deliveries.at(-1);
    if (last && last.strikerId != null && last.nonStrikerId != null) {
        const pair = [last.strikerId,last.nonStrikerId];
        let total=0;
        for (let i=deliveries.length-1;i>=0;i--) {
            const d=deliveries[i];
            if (!pair.includes(d.strikerId) || !pair.includes(d.nonStrikerId) || (i!==deliveries.length-1 && d.wicket)) break;
            total += d.totalRuns ?? 0;
        }
        const old=total-(last.totalRuns??0);
        for(let n=50;n<=total;n+=50) if(old<n) add(`${n} partnership`, `${last.strikerName} and ${last.nonStrikerName} reach a ${n}-run partnership.`);
    }
    return items;
}
export function chaseUpdate(innings) {
    if (innings.target == null || innings.status === 'completed') return null;
    const runs = Math.max(0, innings.target-innings.runs);
    const balls = Math.max(0, innings.maxBalls-innings.legalBalls);
    if (!runs || !balls) return null;
    const rate = (runs*innings.ballsPerOver/balls).toFixed(2);
    return {category:'match-situation',title:'Chase update',badge:'CHASE',text:`${innings.battingTeamName} need ${runs} runs from ${balls} legal balls. Required run rate: ${rate}.`};
}
