import test from "node:test";
import assert from "node:assert/strict";
import { BEACH, WORKSHOP_LEVEL, blocksToPython, countBlocks, playProgram, starsFor } from "../src/game/world.js";

for (const level of BEACH) {
  test(`Robot Beach ${level.id}: the reference answer wins`, async () => {
    const python = blocksToPython(level.solution);
    const r = await playProgram(level, python);
    assert.equal(r.win, true, `${level.id} -> ${r.reason}\n${python}`);
    assert.ok(countBlocks(level.solution) <= level.max, "the answer fits the block limit");
    assert.equal(starsFor(level, countBlocks(level.solution)), 3, "the answer earns 3 stars");
  });
}

test("doing nothing does not win", async () => {
  for (const level of BEACH) assert.equal((await playProgram(level, "")).win, false, level.id);
});

test("walking into a rock bumps", async () => {
  const r = await playProgram(BEACH[5], "right()\nright()"); // b6: the rock sits beside Pip
  assert.equal(r.win, false);
  assert.equal(r.reason, "bump");
});

test("walking off the edge bumps", async () => {
  assert.equal((await playProgram(BEACH[0], "down()")).reason, "bump");
});

test("stopping early is 'short', missing stars is 'stars', silence is 'say'", async () => {
  assert.equal((await playProgram(BEACH[0], "right()")).reason, "short");
  assert.equal((await playProgram(BEACH[4], "up()\nright()\nright()")).reason, "stars");
  assert.equal((await playProgram(BEACH[6], "right()\nright()")).reason, "say");
});

test("every beach level is short and gentle", () => {
  for (const level of BEACH) {
    assert.ok(level.max <= 5, `${level.id} needs ${level.max} steps`);
    assert.equal(level.max, level.solution.length, "one box for each step of the answer");
    for (const block of level.solution) assert.ok(level.blocks.includes(block.k), `${level.id} offers ${block.k}`);
  }
});

test("an arrow moves the same way whichever way Pip moved before", async () => {
  const r = await playProgram(BEACH[5], "up()\nright()\nright()\ndown()");
  assert.deepEqual(r.frames.map((f) => [f.x, f.y]), [[0, 0], [1, 0], [2, 0], [2, 1]]);
});

test("the workshop test level can be won in plain Python", async () => {
  const code = 'up()\nright()\nright()\nprint("Hi")';
  assert.equal((await playProgram(WORKSHOP_LEVEL, code)).win, true);
});

test("empty boxes are skipped and the message is written safely", () => {
  const py = blocksToPython([null, { k: "up" }, null, { k: "say", text: 'Hi "you"' }]);
  assert.equal(py, 'up()\nprint("Hi \\"you\\"")');
  assert.equal(countBlocks([null, { k: "up" }]), 1);
});

test("the final beach and workshop require a greeting at the flag", async () => {
  for (const [level, path] of [[BEACH[7], "up()\nup()\nright()\nright()"], [WORKSHOP_LEVEL, "up()\nright()\nright()"]]) {
    const early = await playProgram(level, 'print("Hi")\n' + path);
    assert.equal(early.reason, "say");
  }
});
