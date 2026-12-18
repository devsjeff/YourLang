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
  const r = await playProgram(BEACH[2], "forward()\nforward()\nforward()\nturn_left()\nforward()");
  assert.equal(r.win, false);
  assert.equal(r.reason, "bump");
});

test("walking off the edge bumps", async () => {
  const r = await playProgram(BEACH[0], "turn_left()\nforward()");
  assert.equal(r.reason, "bump");
});

test("stopping early is 'short', missing stars is 'stars', silence is 'say'", async () => {
  assert.equal((await playProgram(BEACH[0], "forward()")).reason, "short");
  assert.equal((await playProgram(BEACH[5], "forward()\nforward()")).reason, "stars");
  assert.equal((await playProgram(BEACH[7], "forward()\nforward()\nforward()")).reason, "say");
});

test("the workshop test level can be won in plain Python", async () => {
  const code = 'forward()\nforward()\nforward()\nturn_left()\nforward()\nprint("Hi")';
  assert.equal((await playProgram(WORKSHOP_LEVEL, code)).win, true);
});

test("block loops nest and write valid Python", () => {
  const py = blocksToPython([{ k: "repeat", n: 2, body: [{ k: "repeat", n: 3, body: [{ k: "walk" }] }, { k: "say", text: 'Hi "you"' }] }]);
  assert.match(py, /for i in range\(2\):\n    for j in range\(3\):\n        forward\(\)\n    print\("Hi \\"you\\""\)/);
});

test("an empty repeat is still valid Python", async () => {
  const r = await playProgram(BEACH[3], blocksToPython([{ k: "repeat", n: 4, body: [] }]));
  assert.equal(r.win, false);
  assert.equal(r.error, null);
});
