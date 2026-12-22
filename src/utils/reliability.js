// Reject regressions across transports, while permitting metadata-only updates.
export function createVersionGate() {
    let version = -1;
    return value => {
        const next = value?.match?.version;
        if (next === undefined) return version === -1;
        if (!Number.isSafeInteger(next) || next < 0 || next < version) return false;
        version = next;
        return true;
    };
}
export function assertScoreVersions(match, current, expected, expectedMatch) {
    if (!Number.isSafeInteger(current) || current < 0 || current !== expected)
        throw new Error('Score updated on another device. Reload before continuing.');
    if (!Number.isSafeInteger(match.version) || match.version < 1 ||
        (expectedMatch !== undefined && match.version !== expectedMatch))
        throw new Error('Match updated on another device. Review the official match before synchronizing.');
    if ((match.scoringVersion ?? 0) !== current)
        throw new Error('Match and scorecard versions are inconsistent. Reload before synchronizing.');
}
