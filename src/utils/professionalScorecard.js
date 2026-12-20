import { getBattingScorecard, getBowlingScorecard, getInningsSummary } from './inningsEngine.js';

// Read-only projection of the replayed innings; never writes scoring data.
export function buildProfessionalScorecard(innings) {
    if (!innings) return null;
    const batting = getBattingScorecard(innings).map(p => ({
        ...p,
        dismissalDescription: p.status === 'retired-hurt' ? 'Retired hurt'
            : p.status === 'batting' ? 'Not out'
            : typeof p.dismissal === 'string' ? p.dismissal
            : p.status === 'out' && !p.dismissal?.type ? 'Out' : p.dismissalDescription
    }));
    return {
        team: innings.battingTeamName,
        summary: getInningsSummary(innings),
        batting: batting.filter(p => p.status !== 'yet-to-bat'),
        yetToBat: batting.filter(p => p.status === 'yet-to-bat'),
        bowling: getBowlingScorecard(innings),
        extras: Object.entries(innings.extras).map(([key, runs]) => ({ key, runs })),
        fallOfWickets: (innings.fallOfWickets ?? []).map(w => ({ ...w })),
        endReason: innings.endReason
    };
}
