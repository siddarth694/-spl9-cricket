import assert from "node:assert/strict";

import {
    validateDeliveryRuns,
    validateShotPlacement,
    validateWicketDetails,
    validateStrikeChange,
    applyValidatedEvent,
    replayValidatedEvents,
    previewValidatedCorrection
} from "./src/utils/scoringValidation.js";

import {
    createInitialScore,
    getCurrentInnings
} from "./src/utils/inningsEngine.js";

let passed = 0;
let total = 0;

function test(name, callback) {
    total++;

    try {
        callback();

        passed++;

        console.log("PASS:", name);

    } catch (error) {
        console.error("FAIL:", name);

        console.error(error.message);

        process.exitCode = 1;
    }
}

// ========================================
// TEST MATCH
// ========================================

const match = {
    id: "validation-match",

    rulesSnapshot: {
        matchRules: {
            overs: 2,
            playingXI: 11,
            ballsPerOver: 6,
            maxOversPerBowler: 1
        },

        extrasRules: {
            wideRuns: 1,
            noBallRuns: 1,
            wideExtraBall: true,
            noBallExtraBall: true,
            freeHit: true,
            byes: true,
            legByes: true
        },

        pointsRules: {
            tieResolution: "super-over"
        }
    },

    playingXI: {
        teamA: {
            teamId: 1,

            teamName: "Team A",

            wicketkeeperId: "a3",

            players: Array.from(
                { length: 11 },
                (_, index) => ({
                    id: `a${index + 1}`,
                    name: `A Player ${index + 1}`
                })
            )
        },

        teamB: {
            teamId: 2,

            teamName: "Team B",

            wicketkeeperId: "b3",

            players: Array.from(
                { length: 11 },
                (_, index) => ({
                    id: `b${index + 1}`,
                    name: `B Player ${index + 1}`
                })
            )
        }
    },

    toss: {
        battingFirstTeamId: 1,
        bowlingFirstTeamId: 2
    }
};

const openers = {
    type: "select-openers",

    strikerId: "a1",

    nonStrikerId: "a2",

    bowlerId: "b1"
};

function ball(runs = 0, extra = {}) {
    return {
        type: "delivery",

        deliveryType: "normal",

        runs,

        ...extra
    };
}

function started() {
    return applyValidatedEvent(
        match,

        createInitialScore(match),

        openers
    ).state;
}

function createHistory() {
    const first = applyValidatedEvent(
        match,
        createInitialScore(match),
        openers
    );

    const second = applyValidatedEvent(
        match,
        first.state,
        ball(1)
    );

    const third = applyValidatedEvent(
        match,
        second.state,
        ball(4, { boundary: 4 })
    );

    return [
        first.event,
        second.event,
        third.event
    ];
}

// ========================================
// RUN VALIDATION
// ========================================

test("Valid normal delivery", () => {
    assert.equal(
        validateDeliveryRuns(ball(2)),
        true
    );
});

test("Negative runs rejected", () => {
    assert.throws(() => {
        validateDeliveryRuns(ball(-1));
    });
});

test("Decimal runs rejected", () => {
    assert.throws(() => {
        validateDeliveryRuns(ball(1.5));
    });
});

test("Completed runs cannot exceed awarded runs", () => {
    assert.throws(() => {
        validateDeliveryRuns(
            ball(1, { completedRuns: 3 })
        );
    });
});

test("Invalid boundary value rejected", () => {
    assert.throws(() => {
        validateDeliveryRuns(
            ball(5, { boundary: 5 })
        );
    });
});

test("Boundary with physical crossing rejected", () => {
    assert.throws(() => {
        validateDeliveryRuns(
            ball(4, {
                boundary: 4,
                completedRuns: 1
            })
        );
    });
});

test("Wide boundary four allowed", () => {
    assert.equal(
        validateDeliveryRuns(
            ball(4, {
                deliveryType: "wide",
                boundary: 4
            })
        ),
        true
    );
});

test("Wide boundary six rejected", () => {
    assert.throws(() => {
        validateDeliveryRuns(
            ball(6, {
                deliveryType: "wide",
                boundary: 6
            })
        );
    });
});

test("No-ball plus six allowed", () => {
    assert.equal(
        validateDeliveryRuns(
            ball(6, {
                deliveryType: "no-ball",
                noBallRunsType: "bat",
                boundary: 6
            })
        ),
        true
    );
});

test("No-ball bye six boundary rejected", () => {
    assert.throws(() => {
        validateDeliveryRuns(
            ball(6, {
                deliveryType: "no-ball",
                noBallRunsType: "bye",
                boundary: 6
            })
        );
    });
});

// ========================================
// SHOT TRACKING VALIDATION
// ========================================

test("Valid ground coordinates", () => {
    assert.equal(
        validateShotPlacement(
            ball(4, {
                shot: {
                    x: 0.6,
                    y: -0.4,
                    region: "Cover"
                }
            })
        ),
        true
    );
});

test("Outside ground coordinates rejected", () => {
    assert.throws(() => {
        validateShotPlacement(
            ball(2, {
                shot: {
                    x: 1,
                    y: 1,
                    region: "Cover"
                }
            })
        );
    });
});

test("Keeper glove dot ball accepted", () => {
    assert.equal(
        validateShotPlacement(
            ball(0, {
                shot: {
                    x: 0,
                    y: 0.3,
                    region: "Wicketkeeper",
                    collectedByKeeper: true
                }
            })
        ),
        true
    );
});

test("Keeper glove with boundary rejected", () => {
    assert.throws(() => {
        validateShotPlacement(
            ball(4, {
                boundary: 4,

                shot: {
                    x: 0,
                    y: 0.3,
                    region: "Wicketkeeper",
                    collectedByKeeper: true
                }
            })
        );
    });
});

test("Keeper collection with bowled rejected", () => {
    assert.throws(() => {
        validateShotPlacement(
            ball(0, {
                wicket: {
                    type: "bowled",
                    playerId: "a1"
                },

                shot: {
                    x: 0,
                    y: 0.3,
                    region: "Wicketkeeper",
                    collectedByKeeper: true
                }
            })
        );
    });
});

// ========================================
// RUN-OUT VALIDATION
// ========================================

test("Run-out second fielder can be empty", () => {
    const innings = getCurrentInnings(started());

    assert.equal(
        validateWicketDetails(
            innings,

            ball(0, {
                wicket: {
                    type: "run-out",

                    playerId: "a1",

                    firstFielderId: "b4",

                    secondFielderId: "",

                    survivingBatterEnd: "striker"
                }
            })
        ),
        true
    );
});

test("Two run-out fielders accepted", () => {
    const innings = getCurrentInnings(started());

    assert.equal(
        validateWicketDetails(
            innings,

            ball(1, {
                wicket: {
                    type: "run-out",

                    playerId: "a2",

                    firstFielderId: "b4",

                    secondFielderId: "b3",

                    survivingBatterEnd: "striker"
                }
            })
        ),
        true
    );
});

test("Duplicate run-out fielders rejected", () => {
    const innings = getCurrentInnings(started());

    assert.throws(() => {
        validateWicketDetails(
            innings,

            ball(0, {
                wicket: {
                    type: "run-out",

                    playerId: "a1",

                    firstFielderId: "b4",

                    secondFielderId: "b4",

                    survivingBatterEnd: "striker"
                }
            })
        );
    });
});

test("Wrong team fielder rejected", () => {
    const innings = getCurrentInnings(started());

    assert.throws(() => {
        validateWicketDetails(
            innings,

            ball(0, {
                wicket: {
                    type: "run-out",

                    playerId: "a1",

                    firstFielderId: "a4",

                    survivingBatterEnd: "striker"
                }
            })
        );
    });
});

// ========================================
// STRIKE CHANGE VALIDATION
// ========================================

test("Valid umpire strike change", () => {
    assert.equal(
        validateStrikeChange({
            reason: "Umpire Decision"
        }),
        true
    );
});

test("Other reason requires explanation", () => {
    assert.throws(() => {
        validateStrikeChange({
            reason: "Other",
            notes: ""
        });
    });
});

test("Unknown strike change reason rejected", () => {
    assert.throws(() => {
        validateStrikeChange({
            reason: "Random"
        });
    });
});

// ========================================
// SAFE SCORING AND CORRECTIONS
// ========================================

test("Delivery captures actual participants", () => {
    const result = applyValidatedEvent(
        match,
        started(),
        ball(1)
    );

    assert.equal(
        result.event.participants.strikerId,
        "a1"
    );

    assert.equal(
        result.event.participants.nonStrikerId,
        "a2"
    );

    assert.equal(
        result.event.participants.bowlerId,
        "b1"
    );
});

test("Incorrect recorded striker rejected", () => {
    assert.throws(() => {
        applyValidatedEvent(
            match,

            started(),

            ball(1, {
                participants: {
                    strikerId: "a2",
                    nonStrikerId: "a1",
                    bowlerId: "b1"
                }
            })
        );
    });
});

test("Validated history replay succeeds", () => {
    const result = replayValidatedEvents(
        match,
        createHistory()
    );

    assert.equal(result.success, true);

    assert.equal(
        getCurrentInnings(result.state).runs,
        5
    );
});

test("Correction preserving strike succeeds", () => {
    const result = previewValidatedCorrection({
        match,

        events: createHistory(),

        eventIndex: 1,

        replacementEvent: ball(3),

        reason: "Corrected completed runs"
    });

    assert.equal(result.success, true);

    assert.equal(
        getCurrentInnings(result.state).runs,
        7
    );
});

test("Correction changing next striker requires review", () => {
    const result = previewValidatedCorrection({
        match,

        events: createHistory(),

        eventIndex: 1,

        replacementEvent: ball(2),

        reason: "Corrected completed runs"
    });

    assert.equal(result.success, false);

    assert.equal(result.requiresReview, true);

    assert.equal(result.failedEventIndex, 2);
});

test("Correction preserves original event history", () => {
    const events = createHistory();

    previewValidatedCorrection({
        match,

        events,

        eventIndex: 1,

        replacementEvent: ball(3),

        reason: "Corrected completed runs"
    });

    assert.equal(events[1].runs, 1);
});

test("Correction without reason rejected", () => {
    assert.throws(() => {
        previewValidatedCorrection({
            match,

            events: createHistory(),

            eventIndex: 1,

            replacementEvent: ball(3),

            reason: ""
        });
    });
});

test("Correction creates audit preview", () => {
    const result = previewValidatedCorrection({
        match,

        events: createHistory(),

        eventIndex: 1,

        replacementEvent: ball(3),

        reason: "Corrected completed runs"
    });

    assert.equal(result.audit.original.runs, 1);

    assert.equal(result.audit.revised.runs, 3);

    assert.equal(result.audit.action, "edit-event");
});

// ========================================
// KEEPER COLLECTION REGRESSION
// ========================================

const keeperShot = {
    x: 0,
    y: 0.36,
    region: "Wicketkeeper",
    battingHand: "right",
    collectedByKeeper: true
};

for (const [label, runs, options] of [
    ["Normal single", 1, {}],
    ["Wide only", 0, { deliveryType: "wide" }],
    ["Wide plus one", 1, { deliveryType: "wide" }],
    ["Wide plus two", 2, { deliveryType: "wide" }],
    ["No-ball only", 0, { deliveryType: "no-ball" }],
    ["No-ball bat runs", 2, {
        deliveryType: "no-ball",
        noBallRunsType: "bat"
    }],
    ["No-ball byes", 2, {
        deliveryType: "no-ball",
        noBallRunsType: "bye"
    }],
    ["No-ball leg byes", 2, {
        deliveryType: "no-ball",
        noBallRunsType: "leg-bye"
    }],
    ["Byes", 2, { deliveryType: "bye" }],
    ["Leg byes", 1, { deliveryType: "leg-bye" }]
]) {
    test(label + " supports keeper collection", () => {
        assert.equal(
            validateShotPlacement(
                ball(runs, {
                    ...options,
                    shot: keeperShot
                })
            ),
            true
        );
    });
}

for (const wicketType of [
    "caught-behind",
    "stumped",
    "run-out"
]) {
    test("Keeper placement supports " + wicketType, () => {
        assert.equal(
            validateShotPlacement(
                ball(0, {
                    shot: keeperShot,
                    wicket: {
                        type: wicketType,
                        playerId: "a1"
                    }
                })
            ),
            true
        );
    });
}

for (const deliveryType of [
    "dead-ball",
    "before-delivery"
]) {
    test(deliveryType + " rejects keeper placement", () => {
        assert.throws(() => {
            validateShotPlacement(
                ball(0, {
                    deliveryType,
                    shot: keeperShot
                })
            );
        });
    });
}

test("Wide boundary rejects keeper collection", () => {
    assert.throws(() => {
        validateShotPlacement(
            ball(4, {
                deliveryType: "wide",
                boundary: 4,
                shot: keeperShot
            })
        );
    });
});

test("No-ball boundary rejects keeper collection", () => {
    assert.throws(() => {
        validateShotPlacement(
            ball(6, {
                deliveryType: "no-ball",
                boundary: 6,
                shot: keeperShot
            })
        );
    });
});

test("Incorrect keeper region rejected", () => {
    assert.throws(() => {
        validateShotPlacement(
            ball(0, {
                shot: {
                    ...keeperShot,
                    region: "Cover"
                }
            })
        );
    });
});

test("Keeper metadata does not change scoring", () => {
    const plain = applyValidatedEvent(
        match,
        started(),
        ball(1, { deliveryType: "wide" })
    );

    const collected = applyValidatedEvent(
        match,
        started(),
        ball(1, {
            deliveryType: "wide",
            shot: keeperShot
        })
    );

    const a = getCurrentInnings(plain.state);
    const b = getCurrentInnings(collected.state);

    assert.equal(a.runs, b.runs);
    assert.equal(a.legalBalls, b.legalBalls);
    assert.equal(a.strikerId, b.strikerId);
    assert.equal(a.wickets, b.wickets);
    assert.equal(a.freeHit, b.freeHit);

    assert.equal(b.runs, 2);
    assert.equal(b.legalBalls, 0);
    assert.equal(b.strikerId, "a2");
});

test("Actual caught behind with keeper placement", () => {
    const result = applyValidatedEvent(
        match,
        started(),
        ball(0, {
            shot: keeperShot,
            wicket: {
                type: "caught-behind",
                playerId: "a1"
            }
        })
    );

    const innings = getCurrentInnings(result.state);

    assert.equal(innings.wickets, 1);
    assert.equal(innings.fielding.b3.catches, 1);
});

test("Actual stumping off wide with keeper placement", () => {
    const result = applyValidatedEvent(
        match,
        started(),
        ball(0, {
            deliveryType: "wide",
            shot: keeperShot,
            wicket: {
                type: "stumped",
                playerId: "a1"
            }
        })
    );

    const innings = getCurrentInnings(result.state);

    assert.equal(innings.runs, 1);
    assert.equal(innings.wickets, 1);
    assert.equal(innings.legalBalls, 0);
    assert.equal(innings.fielding.b3.stumpings, 1);
});

console.log("\n================================");

console.log(`${passed}/${total} validation tests passed`);

console.log("================================");