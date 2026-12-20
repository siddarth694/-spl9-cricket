
import assert from "node:assert/strict";

import {
    prepareOverthrow,
    validateOverthrow
} from "./src/utils/overthrowEngine.js";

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

const delivery = {
    id: "ball-1",
    type: "delivery",
    deliveryType: "normal",
    runs: 2,
    completedRuns: 2,
    boundary: null,
    participants: {
        strikerId: "a1",
        nonStrikerId: "a2",
        bowlerId: "b1"
    }
};

function prepare(options = {}) {
    return prepareOverthrow({
        delivery,
        mode: "boundary",
        completedRuns: 2,
        crossedAtThrow: false,
        reason: "Umpire confirmed overthrow",
        umpireApproved: true,
        ...options
    });
}

test("Two runs plus overthrow boundary", () => {
    assert.equal(prepare().runs, 6);
});

test("One run plus overthrow boundary", () => {
    assert.equal(
        prepare({ completedRuns: 1 }).runs,
        5
    );
});

test("Crossing at instant of throw", () => {
    assert.equal(
        prepare({ crossedAtThrow: true }).runs,
        7
    );
});

test("Overthrow is not an ordinary boundary", () => {
    assert.equal(prepare().boundary, null);
});

test("Even running credit preserves strike", () => {
    assert.equal(
        prepare().overthrow.battingEnds.strikerId,
        "a1"
    );
});

test("Odd running credit rotates strike", () => {
    assert.equal(
        prepare({
            completedRuns: 1
        }).overthrow.battingEnds.strikerId,
        "a2"
    );
});

test("Crossing changes batting ends", () => {
    assert.equal(
        prepare({
            crossedAtThrow: true
        }).overthrow.battingEnds.strikerId,
        "a2"
    );
});

test("Running overthrow", () => {
    const result = prepare({
        mode: "running",
        completedRuns: 3
    });

    assert.equal(result.runs, 3);
    assert.equal(
        result.overthrow.boundaryAllowance,
        0
    );
});

for (const type of [
    "wide",
    "no-ball",
    "bye",
    "leg-bye"
]) {
    test(`Overthrow supports ${type}`, () => {
        const result = prepare({
            delivery: {
                ...delivery,
                deliveryType: type
            }
        });

        assert.equal(result.deliveryType, type);
        assert.equal(result.runs, 6);
    });
}

test("Preserves delivery ID", () => {
    assert.equal(prepare().id, delivery.id);
});

test("Original delivery remains unchanged", () => {
    prepare();
    assert.equal(delivery.runs, 2);
    assert.equal(delivery.overthrow, undefined);
});

test("Rejects missing umpire approval", () => {
    assert.throws(() =>
        prepare({ umpireApproved: false })
    );
});

test("Rejects negative completed runs", () => {
    assert.throws(() =>
        prepare({ completedRuns: -1 })
    );
});

test("Rejects fractional runs", () => {
    assert.throws(() =>
        prepare({ completedRuns: 1.5 })
    );
});

test("Rejects missing reason", () => {
    assert.throws(() =>
        prepare({ reason: "" })
    );
});

test("Rejects invalid overthrow type", () => {
    assert.throws(() =>
        prepare({ mode: "invalid" })
    );
});

test("Rejects dead-ball overthrow", () => {
    assert.throws(() =>
        prepare({
            delivery: {
                ...delivery,
                deliveryType: "dead-ball"
            }
        })
    );
});

test("Rejects combined wicket decision", () => {
    assert.throws(() =>
        prepare({
            delivery: {
                ...delivery,
                wicket: {
                    type: "run-out",
                    playerId: "a1"
                }
            }
        })
    );
});

test("Rejects ordinary boundary combination", () => {
    assert.throws(() =>
        prepare({
            delivery: {
                ...delivery,
                boundary: 4
            }
        })
    );
});

test("Rejects tampered awarded runs", () => {
    const event = prepare();
    event.runs = 10;

    assert.throws(() =>
        validateOverthrow(event)
    );
});

test("Rejects tampered batting ends", () => {
    const event = prepare();

    event.overthrow.battingEnds.strikerId = "a3";

    assert.throws(() =>
        validateOverthrow(event)
    );
});

test("Normal delivery remains unaffected", () => {
    assert.equal(
        validateOverthrow(delivery),
        null
    );
});

console.log(
    `\nOverthrow tests: ${passed}/${total} passed`
);
