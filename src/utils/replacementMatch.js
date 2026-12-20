export function replacementId(originalId) {
    if (typeof originalId !== "string" || !originalId || originalId.includes("/")) throw new Error("Invalid original match ID.");
    return "replacement_" + originalId;
}
export function assertReplacementEligible(original, expectedVersion) {
    if (original.version !== expectedVersion) throw new Error("Original match changed. Reload first.");
    if (original.status !== "noResult" || original.result?.administrativeOutcome !== "abandoned") throw new Error("Only administratively abandoned matches can be replaced.");
}
