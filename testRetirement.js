import assert from "node:assert/strict";

import {
    getRetirementRule,
    getActiveBatters,
    getRetiredHurtBatters,
    getAvailableIncomingBatters,
    prepareRetirement,
    prepareRetiredBatterReturn,
    prepareTimedOut,
    getDismissalDescription
} from "./src/utils/retirementRules.js";

let passed = 0;
let failed = 0;

function test(name, callback) {

    try {
        callback();
        passed++;
        console.log(`PASS: ${name}`);
    } catch (error) {
        failed++;
        console.error(`FAIL: ${name}`);
        console.error(error.message);
    }
}

function createInnings() {

    return {
        status: "scoring",

        strikerId: "a1",
        nonStrikerId: "a2",

        pendingBatterEnd: null,

        runs: 25,
        wickets: 0,
        legalBalls: 18,

        batting: {
            a1: {
                playerId: "a1",
                name: "Sandeep",
                status: "batting",
                runs: 15,
                balls: 10
            },

            a2: {
                playerId: "a2",
                name: "Prasad",
                status: "batting",
                runs: 10,
                balls: 8
            },

            a3: {
                playerId: "a3",
                name: "Tinku",
                status: "yet-to-bat"
            },

            a4: {
                playerId: "a4",
                name: "RK",
                status: "retired-hurt",
                runs: 12,
                balls: 8
            },

            a5: {
                playerId: "a5",
                name: "Karthik",
                status: "out"
            }
        }
    };
}

function createPendingInnings() {

    const innings = createInnings();

    innings.status = "awaiting-batter";
    innings.strikerId = null;
    innings.pendingBatterEnd = "striker";
    innings.batting.a1.status = "out";

    return innings;
}

test("Retired hurt does not count as wicket", () => {

    assert.equal(
        getRetirementRule("retired-hurt")
            .countsAsWicket,
        false
    );
});

test("Retired hurt can return", () => {

    assert.equal(
        getRetirementRule("retired-hurt").canReturn,
        true
    );
});

test("Retired out counts as wicket", () => {

    assert.equal(
        getRetirementRule("retired-out")
            .countsAsWicket,
        true
    );
});

test("Retired out cannot normally return", () => {

    assert.equal(
        getRetirementRule("retired-out").canReturn,
        false
    );
});

test("Timed out counts as wicket", () => {

    assert.equal(
        getRetirementRule("timed-out")
            .countsAsWicket,
        true
    );
});

test("Invalid retirement type rejected", () => {

    assert.throws(() =>
        getRetirementRule("invalid")
    );
});

test("Active batsmen identified", () => {

    assert.equal(
        getActiveBatters(createInnings()).length,
        2
    );
});

test("Retired hurt batsman identified", () => {

    assert.equal(
        getRetiredHurtBatters(createInnings())[0]
            .playerId,
        "a4"
    );
});

test("Incoming batsmen identified", () => {

    assert.equal(
        getAvailableIncomingBatters(
            createInnings()
        ).length,
        2
    );
});

test("Striker retirement", () => {

    const event = prepareRetirement({
        innings: createInnings(),
        playerId: "a1",
        retirementType: "retired-hurt",
        reason: "Leg injury"
    });

    assert.equal(event.type, "retirement");
    assert.equal(event.vacantEnd, "striker");
    assert.equal(event.countsAsWicket, false);
});

test("Non-striker retirement", () => {

    const event = prepareRetirement({
        innings: createInnings(),
        playerId: "a2",
        retirementType: "retired-hurt",
        reason: "Hand injury"
    });

    assert.equal(
        event.vacantEnd,
        "non-striker"
    );
});

test("Retired out event", () => {

    const event = prepareRetirement({
        innings: createInnings(),
        playerId: "a1",
        retirementType: "retired-out",
        reason: "Tactical retirement"
    });

    assert.equal(event.countsAsWicket, true);
    assert.equal(event.bowlerCredit, false);
    assert.equal(event.legalBalls, 0);
    assert.equal(event.ballsFaced, 0);
});

test("Retirement does not mutate innings", () => {

    const innings = createInnings();

    const original = JSON.stringify(innings);

    prepareRetirement({
        innings,
        playerId: "a1",
        retirementType: "retired-hurt",
        reason: "Injury"
    });

    assert.equal(
        JSON.stringify(innings),
        original
    );
});

test("Non-active retirement rejected", () => {

    assert.throws(() =>
        prepareRetirement({
            innings: createInnings(),
            playerId: "a3",
            retirementType: "retired-hurt",
            reason: "Injury"
        })
    );
});

test("Missing retirement reason rejected", () => {

    assert.throws(() =>
        prepareRetirement({
            innings: createInnings(),
            playerId: "a1",
            retirementType: "retired-hurt",
            reason: ""
        })
    );
});

test("Retired hurt return approved", () => {

    const event = prepareRetiredBatterReturn({
        innings: createPendingInnings(),
        playerId: "a4",
        reason: "Recovered from injury",
        umpireApproved: true
    });

    assert.equal(
        event.type,
        "return-retired-batter"
    );

    assert.equal(event.playerId, "a4");
});

test("Return without approval rejected", () => {

    assert.throws(() =>
        prepareRetiredBatterReturn({
            innings: createPendingInnings(),
            playerId: "a4",
            reason: "Recovered",
            umpireApproved: false
        })
    );
});

test("Dismissed batsman cannot return", () => {

    assert.throws(() =>
        prepareRetiredBatterReturn({
            innings: createPendingInnings(),
            playerId: "a5",
            reason: "Return request",
            umpireApproved: true
        })
    );
});

test("Return without vacant position rejected", () => {

    assert.throws(() =>
        prepareRetiredBatterReturn({
            innings: createInnings(),
            playerId: "a4",
            reason: "Recovered",
            umpireApproved: true
        })
    );
});

test("Timed out event", () => {

    const event = prepareTimedOut({
        innings: createPendingInnings(),
        playerId: "a3",
        reason: "Umpire declared timed out",
        umpireApproved: true
    });

    assert.equal(event.countsAsWicket, true);
    assert.equal(event.bowlerCredit, false);
    assert.equal(event.legalBalls, 0);
    assert.equal(event.ballsFaced, 0);
});

test("Timed out without approval rejected", () => {

    assert.throws(() =>
        prepareTimedOut({
            innings: createPendingInnings(),
            playerId: "a3",
            reason: "Late arrival",
            umpireApproved: false
        })
    );
});

test("Active batsman cannot be timed out", () => {

    assert.throws(() =>
        prepareTimedOut({
            innings: createPendingInnings(),
            playerId: "a2",
            reason: "Late arrival",
            umpireApproved: true
        })
    );
});

test("Bowled description", () => {

    assert.equal(
        getDismissalDescription({
            type: "bowled",
            bowlerName: "Ravi"
        }),
        "b Ravi"
    );
});

test("Caught description", () => {

    assert.equal(
        getDismissalDescription({
            type: "caught",
            bowlerName: "Ravi",
            fielderName: "Kiran"
        }),
        "c Kiran b Ravi"
    );
});

test("Single fielder run-out description", () => {

    assert.equal(
        getDismissalDescription({
            type: "run-out",
            firstFielderName: "Ravi"
        }),
        "run out (Ravi)"
    );
});

test("Two fielder run-out description", () => {

    assert.equal(
        getDismissalDescription({
            type: "run-out",
            firstFielderName: "Ravi",
            secondFielderName: "Kiran"
        }),
        "run out (Ravi / Kiran)"
    );
});

test("Retired hurt description", () => {

    assert.equal(
        getDismissalDescription({
            type: "retired-hurt"
        }),
        "retired hurt"
    );
});

test("Retired out description", () => {

    assert.equal(
        getDismissalDescription({
            type: "retired-out"
        }),
        "retired out"
    );
});

test("Timed out description", () => {

    assert.equal(
        getDismissalDescription({
            type: "timed-out"
        }),
        "timed out"
    );
});

test("Not out description", () => {

    assert.equal(
        getDismissalDescription({}),
        "not out"
    );
});

console.log("\n================================");
console.log(`Passed: ${passed}`);
console.log(`Failed: ${failed}`);
console.log("================================");

if (failed > 0) {
    process.exitCode = 1;
}