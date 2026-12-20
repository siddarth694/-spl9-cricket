import {
    createOfflineDraftStore,
    draftToken,
    OfflineDraftConflict
} from "./offlineScoringDrafts.js";

// VERSION VALIDATION

function safeVersion(value, minimum, label) {

    if (
        !Number.isSafeInteger(value) ||
        value < minimum
    ) {

        throw new Error(`Invalid ${label}`);
    }

    return value;
}

// MATCH AND SEASON ISOLATION

function sameScope(record, scope) {

    return (
        record?.scope?.projectId === scope.projectId &&
        record?.scope?.season === scope.season &&
        record?.scope?.matchId === scope.matchId &&
        record?.scope?.adminUid === scope.adminUid
    );
}

// OFFLINE DRAFT RECOVERY CLASSIFICATION

export function classifyOfflineDraft(draft, {

    cloudVersion,

    matchVersion,

    matchScoringVersion,

    matchStatus,

    serverConfirmed

}) {

    if (!draft) {
        return "none";
    }

    if (
        !serverConfirmed ||
        cloudVersion !== matchScoringVersion
    ) {

        return "waiting";
    }

    if (
        !["live", "interrupted"].includes(matchStatus)
    ) {

        return "conflict";
    }

    return (

        draft.baseCloudVersion === cloudVersion &&

        draft.baseMatchVersion === matchVersion

    )
        ? "recoverable"
        : "conflict";
}

// OFFLINE SCORING JOURNAL

export function createOfflineScoreJournal({

    scope,

    store = createOfflineDraftStore(),

    initialDraft = null

}) {

    if (!scope) {

        throw new Error(
            "Scoring journal scope is required"
        );
    }

    if (
        initialDraft &&
        !sameScope(initialDraft, scope)
    ) {

        throw new Error(
            "Local scoring draft belongs to another match, season or administrator"
        );
    }

    let pending = initialDraft;

    let busy = false;

    // PREVENT OVERLAPPING LOCAL OPERATIONS

    async function exclusive(operation) {

        if (busy) {

            throw new Error(
                "Another local scoring operation is in progress"
            );
        }

        busy = true;

        try {

            return await operation();

        } finally {

            busy = false;
        }
    }

    // SAVE SCORING DATA LOCALLY FIRST

    async function stage({

        payload,

        baseCloudVersion,

        baseMatchVersion

    }) {

        return exclusive(async () => {

            safeVersion(
                baseCloudVersion,
                0,
                "cloud score version"
            );

            safeVersion(
                baseMatchVersion,
                1,
                "match version"
            );

            const stored = await store.save(scope, {

                expectedToken: draftToken(pending),

                baseCloudVersion,

                baseMatchVersion,

                payload
            });

            pending = stored;

            return stored;
        });
    }

    // VALIDATE PENDING DRAFT

    function assertPending(record) {

        if (

            !pending ||

            !record ||

            !sameScope(record, scope) ||

            pending.draftId !== record.draftId ||

            pending.revision !== record.revision

        ) {

            throw new OfflineDraftConflict(
                "Pending local draft changed before confirmation"
            );
        }
    }

    // CLEAR DRAFT ONLY AFTER CONFIRMED CLOUD SAVE

    async function confirmCloudSave(

        record,

        confirmedCloudVersion

    ) {

        return exclusive(async () => {

            assertPending(record);

            if (

                confirmedCloudVersion !==
                    pending.baseCloudVersion + 1

            ) {

                throw new OfflineDraftConflict(
                    "Cloud confirmation version does not match the local draft"
                );
            }

            await store.remove(

                scope,

                draftToken(pending)
            );

            pending = null;

            return true;
        });
    }

    // EXPLICITLY DISCARD A PENDING DRAFT

    async function discard() {

        return exclusive(async () => {

            if (!pending) {
                return false;
            }

            await store.remove(

                scope,

                draftToken(pending)
            );

            pending = null;

            return true;
        });
    }

    // PUBLIC JOURNAL API

    return Object.freeze({

        stage,

        confirmCloudSave,

        discard,

        getPending: () => pending,

        isBusy: () => busy

    });
}