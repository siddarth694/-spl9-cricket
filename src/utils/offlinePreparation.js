export function isScoringEntry(location) {
    const route = location.hash?.startsWith('#/') ? location.hash.slice(1).split('?')[0] : location.pathname;
    return /^\/matches\/[^/]+\/scoring\/?$/.test(route);
}
export function canRecoverRegistry({scoring, offline, code}) {
    return scoring && offline && ['unavailable','deadline-exceeded'].includes(code);
}
