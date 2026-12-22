const SCHEMA_VERSION = 1;
const DEFAULT_DB = "SPL_CRICKET_OFFLINE_DRAFTS";
const STORE = "drafts";

export const MAX_DRAFT_BYTES = 750000;

export class OfflineDraftConflict extends Error {
    constructor(
        message = "Local draft changed in another tab. Reload and review it before continuing."
    ) {
        super(message);
        this.name = "OfflineDraftConflict";
    }
}

function nonEmptyString(value, label) {
    if (
        typeof value !== "string" ||
        !value.trim() ||
        value.length > 512
    ) {
        throw new Error(`Invalid ${label}`);
    }

    return value;
}

function safeInteger(value, min, label) {
    if (
        !Number.isSafeInteger(value) ||
        value < min
    ) {
        throw new Error(`Invalid ${label}`);
    }

    return value;
}

function normalizeScope(scope) {
    if (!scope || typeof scope !== "object") {
        throw new Error("Missing draft scope");
    }

    return {
        projectId: nonEmptyString(
            scope.projectId,
            "Firebase project"
        ),

        season: safeInteger(
            scope.season,
            1,
            "season"
        ),

        matchId: nonEmptyString(
            scope.matchId,
            "match ID"
        ),

        adminUid: nonEmptyString(
            scope.adminUid,
            "administrator UID"
        )
    };
}

function keyFor(scope) {
    const s = normalizeScope(scope);

    return JSON.stringify([
        s.projectId,
        s.season,
        s.matchId,
        s.adminUid
    ]);
}

function sameToken(record, token) {
    return (
        !!record &&
        !!token &&
        record.draftId === token.draftId &&
        record.revision === token.revision
    );
}

function validSession(session) {
    return (
        !!session?.state &&
        Array.isArray(session.state.innings) &&
        Array.isArray(session.events)
    );
}

function normalizePayload(payload, matchId) {
    const serialized = JSON.stringify(payload);

    if (typeof serialized !== "string") {
        throw new Error("Invalid scoring draft payload");
    }

    const bytes = new TextEncoder()
        .encode(serialized).length;

    if (bytes > MAX_DRAFT_BYTES) {
        throw new Error(
            "Local draft exceeds the scorecard size limit. Previous draft was not overwritten."
        );
    }

    const clean = JSON.parse(serialized);

    if (
        !validSession(clean?.regularSession) ||
        clean.regularSession.state.matchId !== matchId
    ) {
        throw new Error(
            "Draft scoring history is invalid or belongs to a different match"
        );
    }

    if (
        clean.superOverSession &&
        (
            !validSession(clean.superOverSession) ||
            clean.superOverSession.parentMatchId !== matchId
        )
    ) {
        throw new Error(
            "Invalid Super Over draft or parent match"
        );
    }

    if (
        clean.superOverRounds != null &&
        !Array.isArray(clean.superOverRounds)
    ) {
        throw new Error(
            "Invalid Super Over round history"
        );
    }

    return clean;
}

function validateRecord(record, scope) {
    if (
        record.schemaVersion !== SCHEMA_VERSION ||
        record.key !== keyFor(scope) ||
        keyFor(record.scope) !== keyFor(scope)
    ) {
        throw new Error(
            "Unknown or inconsistent local draft. Do not overwrite it."
        );
    }

    nonEmptyString(
        record.draftId,
        "draft ID"
    );

    safeInteger(
        record.revision,
        1,
        "draft revision"
    );

    safeInteger(
        record.baseCloudVersion,
        0,
        "base cloud score version"
    );

    safeInteger(
        record.baseMatchVersion,
        1,
        "base match version"
    );

    normalizePayload(
        record.payload,
        scope.matchId
    );

    return record;
}

// Validate a downloaded draft without touching IndexedDB or the official score.
export function validateOfflineDraftBackup(record, scope) {
    if (!record || typeof record !== "object") throw new Error("Invalid draft backup");
    const normalized = normalizeScope(scope);
    validateRecord(record, normalized);
    return { scope: normalized, baseCloudVersion: record.baseCloudVersion,
        baseMatchVersion: record.baseMatchVersion, revision: record.revision };
}

export function draftToken(record) {
    if (!record) return null;

    return {
        draftId: nonEmptyString(
            record.draftId,
            "draft ID"
        ),

        revision: safeInteger(
            record.revision,
            1,
            "draft revision"
        )
    };
}

// OFFLINE DRAFT STORAGE ENGINE

export function createOfflineDraftStore({
    indexedDB = globalThis.indexedDB,
    dbName = DEFAULT_DB,
    newId = () => globalThis.crypto.randomUUID(),
    now = () => new Date().toISOString()
} = {}) {

    // OPEN LOCAL DATABASE

    async function open() {
        if (!indexedDB) {
            throw new Error(
                "Offline storage is unavailable in this browser"
            );
        }

        return new Promise((resolve, reject) => {
            let settled = false;

            const request = indexedDB.open(
                dbName,
                SCHEMA_VERSION
            );

            request.onupgradeneeded = () => {
                const db = request.result;

                if (!db.objectStoreNames.contains(STORE)) {
                    db.createObjectStore(STORE, {
                        keyPath: "key"
                    });
                }
            };

            request.onerror = () => {
                settled = true;

                reject(
                    request.error ||
                    new Error(
                        "Could not open local scoring storage"
                    )
                );
            };

            request.onblocked = () => {
                settled = true;

                reject(
                    new Error(
                        "Local scoring storage is blocked by another tab"
                    )
                );
            };

            request.onsuccess = () => {
                const db = request.result;

                db.onversionchange = () => db.close();

                if (settled) {
                    db.close();
                } else {
                    settled = true;
                    resolve(db);
                }
            };
        });
    }

    // ATOMIC LOCAL TRANSACTIONS

    async function transaction(scope, mode, operation) {
        const db = await open();

        try {
            return await new Promise((resolve, reject) => {
                const tx = db.transaction(
                    STORE,
                    mode
                );

                const store = tx.objectStore(STORE);

                let result;
                let failure;

                tx.oncomplete = () => {
                    resolve(result);
                };

                tx.onabort = () => {
                    reject(
                        failure ||
                        tx.error ||
                        new Error(
                            "Local scoring transaction aborted"
                        )
                    );
                };

                tx.onerror = () => {
                    // Transaction abort handles failures.
                };

                const get = store.get(
                    keyFor(scope)
                );

                get.onsuccess = () => {
                    try {
                        const existing = get.result
                            ? validateRecord(
                                get.result,
                                scope
                            )
                            : null;

                        result = operation(
                            store,
                            existing
                        );

                    } catch (error) {
                        failure = error;
                        tx.abort();
                    }
                };
            });

        } finally {
            db.close();
        }
    }

    // LOAD EXISTING DRAFT

    async function load(scope) {
        const normalized = normalizeScope(scope);

        return transaction(
            normalized,
            "readonly",
            (_store, existing) => existing
        );
    }

    // SAVE DRAFT

    async function save(scope, {
        expectedToken,
        baseCloudVersion,
        baseMatchVersion,
        payload
    } = {}) {

        const normalized = normalizeScope(scope);

        if (expectedToken === undefined) {
            throw new Error(
                "Expected draft token is required; use null only for a new draft"
            );
        }

        if (expectedToken !== null) {
            draftToken(expectedToken);
        }

        safeInteger(
            baseCloudVersion,
            0,
            "base cloud score version"
        );

        safeInteger(
            baseMatchVersion,
            1,
            "base match version"
        );

        const clean = normalizePayload(
            payload,
            normalized.matchId
        );

        return transaction(
            normalized,
            "readwrite",
            (store, existing) => {

                if (
                    existing
                        ? !sameToken(existing, expectedToken)
                        : expectedToken !== null
                ) {
                    throw new OfflineDraftConflict();
                }

                // Prevent silent cloud version changes.

                if (
                    existing &&
                    (
                        existing.baseCloudVersion !==
                            baseCloudVersion ||

                        existing.baseMatchVersion !==
                            baseMatchVersion
                    )
                ) {
                    throw new OfflineDraftConflict(
                        "Draft base version changed. Review the cloud score before rebasing."
                    );
                }

                const stamp = now();

                const next = {
                    schemaVersion: SCHEMA_VERSION,

                    key: keyFor(normalized),

                    scope: normalized,

                    draftId:
                        existing?.draftId ??
                        nonEmptyString(
                            newId(),
                            "draft ID"
                        ),

                    revision: safeInteger(
                        (existing?.revision ?? 0) + 1,
                        1,
                        "draft revision"
                    ),

                    baseCloudVersion,

                    baseMatchVersion,

                    createdAt:
                        existing?.createdAt ?? stamp,

                    updatedAt: stamp,

                    payload: clean
                };

                store.put(next);

                return next;
            }
        );
    }

    // REMOVE CONFIRMED OR DISCARDED DRAFT

    async function remove(scope, expectedToken) {
        const normalized = normalizeScope(scope);

        if (!expectedToken) {
            throw new Error(
                "Exact draft token required for removal"
            );
        }

        draftToken(expectedToken);

        return transaction(
            normalized,
            "readwrite",
            (store, existing) => {

                if (!sameToken(existing, expectedToken)) {
                    throw new OfflineDraftConflict();
                }

                store.delete(
                    keyFor(normalized)
                );

                return true;
            }
        );
    }

    return Object.freeze({
        load,
        save,
        remove
    });
}