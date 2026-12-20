import assert from "node:assert/strict";

import {
    calculateDelivery,
    prepareRunOut,
    prepareStrikeChange,
    prepareShot
} from "./src/utils/scoringEngine.js";

let passed = 0;

function test(name, callback) {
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

test("Normal dot ball", () => {
    const result = calculateDelivery({
        type: "normal",
        runs: 0
    });

    assert.equal(result.totalRuns, 0);
    assert.equal(result.legalBall, true);
    assert.equal(result.isDotBall, true);
});

test("Single rotates strike", () => {
    const result = calculateDelivery({
        type: "normal",
        runs: 1
    });

    assert.equal(result.rotateStrike, true);
});

test("Boundary four", () => {
    const result = calculateDelivery({
        type: "normal",
        runs: 4,
        completedRuns: 0,
        boundary: 4
    });

    assert.equal(result.batterRuns, 4);
    assert.equal(result.isFour, true);
    assert.equal(result.rotateStrike, false);
});

test("Boundary six", () => {
    const result = calculateDelivery({
        type: "normal",
        runs: 6,
        completedRuns: 0,
        boundary: 6
    });

    assert.equal(result.isSix, true);
});

test("Wide only", () => {
    const result = calculateDelivery({
        type: "wide",
        runs: 0
    });

    assert.equal(result.totalRuns, 1);
    assert.equal(result.legalBall, false);
    assert.equal(result.ballFaced, false);
});

test("Wide plus two runs", () => {
    const result = calculateDelivery({
        type: "wide",
        runs: 2
    });

    assert.equal(result.totalRuns, 3);
    assert.equal(result.bowlerRuns, 3);
    assert.equal(result.batterRuns, 0);
});

test("Wide plus boundary", () => {
    const result = calculateDelivery({
        type: "wide",
        runs: 4,
        completedRuns: 0,
        boundary: 4
    });

    assert.equal(result.totalRuns, 5);
    assert.equal(result.rotateStrike, false);
});

test("No-ball plus six", () => {
    const result = calculateDelivery({
        type: "no-ball",
        runs: 6,
        completedRuns: 0,
        boundary: 6
    });

    assert.equal(result.totalRuns, 7);
    assert.equal(result.batterRuns, 6);
    assert.equal(result.freeHitAfter, true);
});

test("No-ball plus two byes", () => {
    const result = calculateDelivery({
        type: "no-ball",
        runs: 2,
        noBallRunsType: "bye"
    });

    assert.equal(result.totalRuns, 3);
    assert.equal(result.batterRuns, 0);
    assert.equal(result.bowlerRuns, 1);
});

test("No-ball plus leg byes", () => {
    const result = calculateDelivery({
        type: "no-ball",
        runs: 3,
        noBallRunsType: "leg-bye"
    });

    assert.equal(result.totalRuns, 4);
    assert.equal(result.extras.legByes, 3);
});

test("Free hit continues after wide", () => {
    const result = calculateDelivery(
        { type: "wide", runs: 0 },
        {},
        true
    );

    assert.equal(result.freeHitAfter, true);
});

test("Free hit ends after legal delivery", () => {
    const result = calculateDelivery(
        { type: "normal", runs: 0 },
        {},
        true
    );

    assert.equal(result.freeHitAfter, false);
});

test("Bowled rejected on free hit", () => {
    assert.throws(() => {
        calculateDelivery(
            {
                type: "normal",
                runs: 0,
                wicket: {
                    type: "bowled",
                    playerId: "p1"
                }
            },
            {},
            true
        );
    });
});

test("Run-out allowed on free hit", () => {
    const result = calculateDelivery(
        {
            type: "normal",
            runs: 1,
            wicket: {
                type: "run-out",
                playerId: "p1"
            }
        },
        {},
        true
    );

    assert.equal(result.wicketCount, 1);
    assert.equal(result.bowlerWicket, 0);
});

test("Run-out with one fielder", () => {
    const result = prepareRunOut({
        strikerId: "p1",
        nonStrikerId: "p2",
        dismissedPlayerId: "p1",
        firstFielderId: "f1",
        eligibleFielderIds: ["f1", "f2"],
        survivingBatterEnd: "striker"
    });

    assert.equal(result.fielderIds.length, 1);
    assert.equal(result.secondFielderId, null);
});

test("Run-out with two fielders", () => {
    const result = prepareRunOut({
        strikerId: "p1",
        nonStrikerId: "p2",
        dismissedPlayerId: "p2",
        firstFielderId: "f1",
        secondFielderId: "f2",
        eligibleFielderIds: ["f1", "f2"],
        survivingBatterEnd: "non-striker"
    });

    assert.equal(result.fielderIds.length, 2);
    assert.equal(result.survivingBatterId, "p1");
});

test("Duplicate fielders rejected", () => {
    assert.throws(() => {
        prepareRunOut({
            strikerId: "p1",
            nonStrikerId: "p2",
            dismissedPlayerId: "p1",
            firstFielderId: "f1",
            secondFielderId: "f1",
            eligibleFielderIds: ["f1"],
            survivingBatterEnd: "striker"
        });
    });
});

test("Manual strike change", () => {
    const result = prepareStrikeChange({
        strikerId: "p1",
        nonStrikerId: "p2",
        reason: "Umpire Decision"
    });

    assert.equal(result.strikerId, "p2");
    assert.equal(result.nonStrikerId, "p1");
    assert.equal(result.runsAdded, 0);
    assert.equal(result.legalBallsAdded, 0);
});

test("Strike change requires reason", () => {
    assert.throws(() => {
        prepareStrikeChange({
            strikerId: "p1",
            nonStrikerId: "p2",
            reason: ""
        });
    });
});

test("Shot region coordinates", () => {
    const result = prepareShot({
        x: 0.6,
        y: -0.4,
        region: "Cover",
        shotType: "Drive"
    });

    assert.equal(result.region, "Cover");
    assert.equal(result.x, 0.6);
});

test("Wicketkeeper glove selection", () => {
    const result = prepareShot({
        x: 0,
        y: 0.3,
        collectedByKeeper: true
    });

    assert.equal(result.region, "Wicketkeeper");
    assert.equal(result.collectedByKeeper, true);
});

test("Dead ball without legal delivery", () => {
    const result = calculateDelivery({
        type: "dead-ball",
        runs: 0
    });

    assert.equal(result.legalBall, false);
    assert.equal(result.ballFaced, false);
});

test("Non-striker run-out before delivery", () => {
    const result = calculateDelivery({
        type: "before-delivery",
        runs: 0,
        wicket: {
            type: "run-out",
            playerId: "p2"
        }
    });

    assert.equal(result.wicketCount, 1);
    assert.equal(result.legalBall, false);
    assert.equal(result.bowlerWicket, 0);
});

test("Five runs supported internally", () => {
    const result = calculateDelivery({
        type: "normal",
        runs: 5
    });

    assert.equal(result.totalRuns, 5);
    assert.equal(result.rotateStrike, true);
});

console.log("\n----------------------------");
console.log(`${passed}/24 tests passed`);
console.log("----------------------------");