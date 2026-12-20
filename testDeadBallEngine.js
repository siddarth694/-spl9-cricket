
import assert from "node:assert/strict";

import {
    prepareDeadBallDecision,
    validateDeadBallDecision
} from "./src/utils/deadBallEngine.js";

let passed = 0;
let failed = 0;

function test(name, fn) {
    try {
        fn();
        passed++;
        console.log("PASS:", name);
    } catch (error) {
        failed++;
        console.error("FAIL:", name);
        console.error(error.message);
    }
}

function delivery(overrides = {}) {
    return {
        id: "ball-1",
        type: "delivery",
        deliveryType: "normal",
        runs: 3,
        completedRuns: 3,
        boundary: null,
        wicket: null,
        noBallRunsType: "bat",

        participants: {
            strikerId: "a1",
            nonStrikerId: "a2",
            bowlerId: "b1"
        },

        ...overrides
    };
}

function decision(overrides = {}) {
    return {
        type: "dead-ball",
        deliveryId: "ball-1",

        mode: "cancel-delivery",

        reason: "Umpire declared dead ball",

        umpireApproved: true,

        countsAsBall: false,

        retainWicket: false,

        retainedRuns: 0,

        strikerId: "a1",

        nonStrikerId: "a2",

        ...overrides
    };
}

function prepare(event = delivery(), ruling = {}) {
    return prepareDeadBallDecision({
        delivery: event,
        decision: decision(ruling)
    });
}

function retained(event = delivery(), ruling = {}) {
    return prepare(event, {
        mode: "retain-umpire-awarded-score",
        countsAsBall: true,
        retainedRuns: 2,
        ...ruling
    });
}

test("Fully cancelled delivery", () => {
    const event = prepare();

    assert.equal(event.deliveryType, "dead-ball");
    assert.equal(event.runs, 0);
    assert.equal(event.completedRuns, 0);
});

test("Cancelled delivery consumes no legal ball", () => {
    assert.equal(
        prepare().deadBallDecision.countsAsBall,
        false
    );
});

test("Cancelled delivery preserves original ends", () => {
    const event = prepare();

    assert.equal(
        event.deadBallDecision.battingEnds.strikerId,
        "a1"
    );
});

test("Cancelled wicket removed", () => {
    const event = prepare(delivery({
        runs: 0,
        completedRuns: 0,

        wicket: {
            type: "bowled",
            playerId: "a1"
        }
    }));

    assert.equal(event.wicket, null);
});

test("Cancelled boundary removed", () => {
    const event = prepare(delivery({
        runs: 4,
        completedRuns: 0,
        boundary: 4
    }));

    assert.equal(event.runs, 0);
    assert.equal(event.boundary, null);
});

test("Cancelled shot placement removed", () => {
    const event = prepare(delivery({
        shot: {
            x: 0,
            y: 0,
            region: "Straight"
        }
    }));

    assert.equal(event.shot, null);
});

test("Retained completed runs", () => {
    const event = retained();

    assert.equal(event.runs, 2);
    assert.equal(event.deliveryType, "normal");
});

test("Retained legal ball", () => {
    assert.equal(
        retained().deadBallDecision.countsAsBall,
        true
    );
});

test("Retained dot ball", () => {
    const event = retained(delivery(), {
        retainedRuns: 0
    });

    assert.equal(event.runs, 0);
    assert.equal(event.deliveryType, "normal");
});

test("Uncounted delivery with zero runs", () => {
    const event = retained(delivery(), {
        retainedRuns: 0,
        countsAsBall: false
    });

    assert.equal(event.deliveryType, "dead-ball");
});

test("Wide penalty preserved", () => {
    const event = retained(
        delivery({ deliveryType: "wide" }),
        {
            countsAsBall: false,
            retainedRuns: 0
        }
    );

    assert.equal(event.deliveryType, "wide");

    assert.equal(
        event.deadBallDecision.preserveIllegalPenalty,
        true
    );
});

test("Wide with retained running runs", () => {
    const event = retained(
        delivery({ deliveryType: "wide" }),
        { countsAsBall: false }
    );

    assert.equal(event.runs, 2);
    assert.equal(event.deliveryType, "wide");
});

test("No-ball penalty preserved", () => {
    const event = retained(
        delivery({ deliveryType: "no-ball" }),
        {
            countsAsBall: false,
            retainedRuns: 0
        }
    );

    assert.equal(event.deliveryType, "no-ball");

    assert.equal(
        event.deadBallDecision.preserveIllegalPenalty,
        true
    );
});

test("No-ball bye attribution preserved", () => {
    const event = retained(
        delivery({
            deliveryType: "no-ball",
            noBallRunsType: "bye"
        }),
        { countsAsBall: false }
    );

    assert.equal(event.noBallRunsType, "bye");
    assert.equal(event.runs, 2);
});

test("Bye attribution preserved", () => {
    assert.equal(
        retained(delivery({
            deliveryType: "bye"
        })).deliveryType,
        "bye"
    );
});

test("Leg-bye attribution preserved", () => {
    assert.equal(
        retained(delivery({
            deliveryType: "leg-bye"
        })).deliveryType,
        "leg-bye"
    );
});

test("Confirmed batting ends preserved", () => {
    const event = retained(delivery(), {
        strikerId: "a2",
        nonStrikerId: "a1"
    });

    assert.equal(
        event.deadBallDecision.battingEnds.strikerId,
        "a2"
    );
});

test("Original delivery identity preserved", () => {
    assert.equal(prepare().id, "ball-1");
});

test("Original delivery not mutated", () => {
    const original = delivery();
    const before = JSON.stringify(original);

    prepare(original);

    assert.equal(JSON.stringify(original), before);
});

test("Original delivery stored in audit metadata", () => {
    assert.equal(
        prepare().deadBallDecision.originalDelivery.runs,
        3
    );
});

test("Valid decision passes replay validation", () => {
    assert.equal(
        validateDeadBallDecision(prepare()).retainedRuns,
        0
    );
});

test("Ordinary delivery unaffected", () => {
    assert.equal(
        validateDeadBallDecision(delivery()),
        null
    );
});

test("Missing umpire approval rejected", () => {
    assert.throws(() =>
        prepare(delivery(), {
            umpireApproved: false
        })
    );
});

test("Missing reason rejected", () => {
    assert.throws(() =>
        prepare(delivery(), { reason: "" })
    );
});

test("Wrong delivery reference rejected", () => {
    assert.throws(() =>
        prepare(delivery(), {
            deliveryId: "wrong-id"
        })
    );
});

test("Excessive retained runs rejected", () => {
    assert.throws(() =>
        retained(delivery(), { retainedRuns: 4 })
    );
});

test("Cancelled delivery cannot retain runs", () => {
    assert.throws(() =>
        prepare(delivery(), { retainedRuns: 1 })
    );
});

test("Cancelled delivery cannot count as ball", () => {
    assert.throws(() =>
        prepare(delivery(), { countsAsBall: true })
    );
});

test("Wide cannot be cancelled without specific ruling", () => {
    assert.throws(() =>
        prepare(delivery({ deliveryType: "wide" }))
    );
});

test("No-ball cannot be cancelled without specific ruling", () => {
    assert.throws(() =>
        prepare(delivery({ deliveryType: "no-ball" }))
    );
});

test("Wide cannot count as legal ball", () => {
    assert.throws(() =>
        retained(delivery({ deliveryType: "wide" }))
    );
});

test("No-ball cannot count as legal ball", () => {
    assert.throws(() =>
        retained(delivery({ deliveryType: "no-ball" }))
    );
});

test("Invalid batting ends rejected", () => {
    assert.throws(() =>
        prepare(delivery(), { strikerId: "a3" })
    );
});

test("Cancelled delivery cannot change strike", () => {
    assert.throws(() =>
        prepare(delivery(), {
            strikerId: "a2",
            nonStrikerId: "a1"
        })
    );
});

test("Retained wicket requires detailed review", () => {
    assert.throws(() =>
        retained(delivery({
            runs: 0,
            completedRuns: 0,

            wicket: {
                type: "bowled",
                playerId: "a1"
            }
        }), {
            retainedRuns: 0,
            retainWicket: true
        })
    );
});

test("Retained boundary requires detailed review", () => {
    assert.throws(() =>
        retained(delivery({
            runs: 4,
            completedRuns: 0,
            boundary: 4
        }), {
            retainedRuns: 4
        })
    );
});

test("Uncounted ordinary delivery with runs requires review", () => {
    assert.throws(() =>
        retained(delivery(), {
            countsAsBall: false
        })
    );
});

test("Duplicate dead-ball decision rejected", () => {
    assert.throws(() => prepare(prepare()));
});

test("Combined overthrow rejected", () => {
    assert.throws(() =>
        prepare(delivery({
            overthrow: {}
        }))
    );
});

test("Combined run deduction rejected", () => {
    assert.throws(() =>
        prepare(delivery({
            runDeduction: {}
        }))
    );
});

test("Tampered retained runs rejected", () => {
    const event = retained();

    event.runs = 3;

    assert.throws(() =>
        validateDeadBallDecision(event)
    );
});

test("Tampered delivery type rejected", () => {
    const event = prepare();

    event.deliveryType = "normal";

    assert.throws(() =>
        validateDeadBallDecision(event)
    );
});

test("Tampered participants rejected", () => {
    const event = prepare();

    event.participants.bowlerId = "b2";

    assert.throws(() =>
        validateDeadBallDecision(event)
    );
});

test("Tampered legal-ball ruling rejected", () => {
    const event = prepare();

    event.deadBallDecision.countsAsBall = true;

    assert.throws(() =>
        validateDeadBallDecision(event)
    );
});

console.log("\n====================================");
console.log("DEAD BALL ENGINE TEST RESULTS");
console.log("====================================");
console.log("Total: ", passed + failed);
console.log("Passed:", passed);
console.log("Failed:", failed);
console.log("====================================");

if (failed > 0) {
    process.exitCode = 1;
}
