const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const read = file => fs.readFileSync(path.join(__dirname, "..", file), "utf8");
const game = new Function(read("players.js") + read("logic.js") + "return { PLAYERS, compareClue, dailyIndex, normalizeName, formatClue };")();
const { compareClue, dailyIndex, normalizeName, formatClue, PLAYERS } = game;

const answer = { team: "GS", position: "G", height: 74, age: 38, number: 30 };
assert.deepEqual(compareClue({ team: "GS" }, answer, "team"), { status: "match", arrow: "" });
assert.deepEqual(compareClue({ height: 72 }, answer, "height"), { status: "close", arrow: "↑" });
assert.deepEqual(compareClue({ age: 41 }, answer, "age"), { status: "miss", arrow: "↓" });
assert.equal(compareClue({ position: "G-F" }, answer, "position").status, "close");
assert.equal(compareClue({ number: null }, answer, "number").status, "miss");
assert.equal(normalizeName("Luka Dončić"), "lukadoncic");
assert.equal(formatClue({ height: 74 }, "height"), "6'2\"");
assert.equal(dailyIndex("2026-12-21", 499), dailyIndex("2026-12-21", 499));
assert.ok(PLAYERS.filter(player => player.answer).length > 350);
console.log("All game checks passed.");
