// The 100-level game: every level can be won, a wrong choice never wins, and nothing is missing.
import test from "node:test";
import assert from "node:assert/strict";

const { LEVELS, PIECES, PLAYGROUND, STICKERS, WORLDS } = await import("../src/kids/levels.js");
const { codeLines, holeCount, parseMap, play } = await import("../src/kids/run.js");

const run = (level, answer) => play(level, codeLines(level, answer).join("\n"));

test("there are ten worlds of ten levels, numbered 1 to 100", () => {
  assert.equal(WORLDS.length, 10);
  for (const world of WORLDS) assert.equal(world.levels.length, 10, world.id);
  assert.deepEqual(LEVELS.map((l) => l.id), Array.from({ length: 100 }, (_, i) => i + 1));
});

test("every level, world and card speaks English and Hindi", () => {
  const pair = (text, where) => {
    assert.equal(text?.length, 2, where);
    for (const part of text) assert.ok(part.trim(), where);
    assert.match(text[1], /[\u0900-\u097F]/, `${where}: the second text is Hindi`);
  };
  for (const world of WORLDS) {
    pair(world.name, world.id); pair(world.idea, world.id);
    if (world.teach) pair(world.teach.say, `${world.id} card`);
  }
  for (const level of LEVELS) {
    pair(level.say, `level ${level.id}`);
    if (level.note) pair(level.note, `level ${level.id} note`);
  }
});

test("instructions are short enough to listen to", () => {
  for (const level of LEVELS) assert.ok(level.say[0].split(/\s+/).length <= 14, `level ${level.id}: "${level.say[0]}"`);
});

test("levels use pieces and holes that exist", () => {
  for (const level of [...LEVELS, PLAYGROUND]) {
    for (const id of [...(level.pieces || []), ...(level.bug || [])]) assert.ok(PIECES[id], `level ${level.id}: ${id}`);
    if (level.mode === "tap" || level.mode === "plan") for (const id of level.solution || []) assert.ok(level.pieces.includes(id), `level ${level.id}: ${id} is not offered`);
    if (level.mode === "fill") {
      assert.equal(level.holes.length, holeCount(level), `level ${level.id}: one list of choices per hole`);
      assert.equal(level.solution.length, level.holes.length, `level ${level.id}`);
      level.holes.forEach((choices, i) => assert.ok(choices.some((x) => x.code === level.solution[i]), `level ${level.id}: hole ${i + 1} offers ${level.solution[i]}`));
    }
    if (level.map) {
      assert.ok(level.map.join("").includes("P"), `level ${level.id} has Pip`);
      assert.equal(new Set(level.map.map((r) => [...r].length)).size, 1, `level ${level.id}: rows are the same length`);
      assert.ok(parseMap(level.map).w <= 7, `level ${level.id} fits a phone`);
    } else assert.ok(level.goal, `level ${level.id} without a map needs a goal`);
  }
});

for (const level of LEVELS) {
  test(`level ${level.id}: the answer wins`, async () => {
    const result = await run(level, level.solution);
    assert.equal(result.reason, "", `${result.reason} ${result.error?.message || ""}\n${codeLines(level, level.solution).join("\n")}`);
    assert.ok(result.win);
  });
}

test("doing nothing never wins", async () => {
  for (const level of LEVELS) {
    const nothing = level.mode === "fill" ? Array(holeCount(level)).fill(null) : [];
    assert.equal((await run(level, nothing)).win, false, `level ${level.id}`);
  }
});

test("a wrong choice does not win", async () => {
  for (const level of LEVELS.filter((l) => l.mode === "fill" && !l.many)) {
    let answers = [[]];
    for (const choices of level.holes) answers = answers.flatMap((a) => choices.map((x) => [...a, x.code]));
    const winners = [];
    for (const answer of answers) if ((await run(level, answer)).win) winners.push(answer.join(" | "));
    assert.deepEqual(winners, [level.solution.join(" | ")], `level ${level.id}`);
  }
});

test("free-choice levels accept any choice that makes sense, and only those", async () => {
  const age = LEVELS[53];
  for (const x of age.holes[0]) assert.ok((await run(age, [x.code])).win, x.code);
  const named = LEVELS[84];
  assert.ok((await run(named, ["roar", "roar"])).win);
  assert.equal((await run(named, ["roar", "sing"])).win, false);
});

test("the bug levels really have a bug", async () => {
  for (const level of LEVELS.filter((l) => l.bug)) assert.equal((await run(level, level.bug)).win, false, `level ${level.id}`);
});

test("bumping, water and missing quotes are told apart", async () => {
  assert.equal((await run(LEVELS[6], ["right"])).reason, "bump");
  assert.equal((await run(LEVELS[8], ["down"])).reason, "water");
  assert.equal((await run(LEVELS[27], ["cat"])).reason, "quotes");
  assert.equal((await run(LEVELS[1], ["right"])).reason, "short");
});

test("boxes and lists are reported as they change", async () => {
  const boxes = (r) => r.events.filter((e) => e.k === "box").map((e) => [e.name, e.value]);
  assert.deepEqual(boxes(await run(LEVELS[54], LEVELS[54].solution)), [["ball", "🔴"], ["ball", "🔵"]]);
  assert.deepEqual(boxes(await run(LEVELS[76], LEVELS[76].solution)), [["train", ["🐶"]], ["train", ["🐶", "🐰"]]]);
});

test("the playground is never 'won', and every level has its own sticker", async () => {
  assert.equal((await run(PLAYGROUND, ["jump", "hello"])).win, false);
  assert.equal(STICKERS.length, 100);
  assert.equal(new Set(STICKERS).size, 100);
});
