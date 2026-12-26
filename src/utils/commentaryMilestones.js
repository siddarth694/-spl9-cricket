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
        for (const n of [3,5,7,10]) if (old<n && player.wickets>=n) add(`${n} wickets`, `${player.name} takes wicket number ${n}.`);
    }
    for (const [group,metric,thresholds,label] of [
        ['batting','fours',[5,10],'fours'], ['batting','sixes',[5,10],'sixes'],
        ['fielding','catches',[3,5],'catches'], ['fielding','runOuts',[2,3],'run-outs'],
        ['fielding','stumpings',[2,3],'stumpings']
    ]) for (const [id,p] of Object.entries(after[group]??{})) {
        for (const n of thresholds) if ((before[group]?.[id]?.[metric]??0)<n && p[metric]>=n)
            add(`${n} ${label}`, `${p.name} reaches ${n} ${label} in this innings.`);
    }
    for (const [id,p] of Object.entries(after.bowling??{})) {
        if (p.maidens>(before.bowling?.[id]?.maidens??0)) add('Maiden over',`${p.name} bowls a maiden over.`);
    }
    const balls=(after.deliveries??[]).filter(d=>d.type!=='dead-ball');
    const lastBall=balls.at(-1);
    if(lastBall?.bowlerWicket){const own=balls.filter(d=>String(d.bowlerId)===String(lastBall.bowlerId));let streak=0;for(let j=own.length-1;j>=0;j--){if(!own[j].bowlerWicket)break;streak++;}if(streak===3||streak===4)add(streak===3?'Hat-trick':'Four in four',`${lastBall.bowlerName} takes ${streak} wickets in consecutive deliveries.`);}
    if((after.completedOvers?.length??0)>(before.completedOvers?.length??0)){const over=after.completedOvers.at(-1);if(over.bowlerRuns===0&&over.deliveries?.some(d=>d.bowlerWicket)&&over.deliveries.every(d=>String(d.bowlerId)===String(over.bowlerId)))add('Wicket maiden',`${over.bowlerName} bowls a wicket maiden.`);}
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
