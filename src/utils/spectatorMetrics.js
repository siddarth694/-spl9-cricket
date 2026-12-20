export function createSpectatorMetrics() {
    const counts = {subscriptions:0, serverDocuments:0, cachedDocuments:0, approximateJsonBytes:0};
    return {start(){counts.subscriptions++;}, record(data, live){
        counts[live?'serverDocuments':'cachedDocuments']++;
        if(data) counts.approximateJsonBytes += new TextEncoder().encode(JSON.stringify(data)).length;
    }, snapshot(){return {...counts};}};
}
export function coherentScore(match, score) {
    return !!match && (score ? score.matchId === match.id && score.version === match.scoringVersion : !match.scoringVersion);
}
