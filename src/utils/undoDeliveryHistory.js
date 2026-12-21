import { automaticDls } from './automaticDls.js';
import { getCurrentInnings } from './inningsEngine.js';
import { replayValidatedEvents } from './scoringValidation.js';

// Keep umpire decisions, but refresh their score snapshots after a delivery undo.
export function undoDeliveryHistory(events, index, match) {
    const kept = events.slice(0, index);
    for (const event of events.slice(index + 1)) {
        if (event.type === 'set-dls-minimum') { kept.push(event); continue; }
        if (!['verified-dls', 'remove-dls'].includes(event.type)) continue;
        const replay = replayValidatedEvents(match, kept);
        if (!replay.success) throw new Error(replay.message);
        const chase = getCurrentInnings(replay.state);
        const first = replay.state.innings[0];
        if (chase.number !== 2) throw new Error('Cannot move a chase DLS decision into the first innings.');
        const refreshed = refreshDlsDecision(event, first, chase);
        kept.push(refreshed);
    }
    return kept;
}

export function refreshDlsDecision(event, first, chase) {
    const refreshed = {...event, atBalls: chase.legalBalls, previousMaxBalls: chase.maxBalls, previousTarget: chase.target};
    if (event.type === 'remove-dls') return refreshed;
    Object.assign(refreshed, {atRuns: chase.runs, atWickets: chase.wickets, firstRuns: first.runs, firstBalls: first.legalBalls, firstWickets: first.wickets});
    if (event.automatic) {
        const figures = automaticDls(first, chase, event.kind === 'revised' ? event.allocatedBalls : chase.maxBalls);
        if (event.kind === 'revised') refreshed.target = figures.target;
        else refreshed.parScore = figures.par;
    }
    return refreshed;
}
