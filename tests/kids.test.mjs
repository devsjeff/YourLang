// The children's game: every level can be won, a wrong choice never wins, nothing is missing,
// puzzles are solvable, the Code Studio behaves, and every language says every sentence.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import vm from "node:vm";

const { LEVELS, PIECES, PLAYGROUND, STICKERS, WORLDS } = await import("../src/kids/levels.js");
const { codeLines, holeCount, inkOf, parseMap, play } = await import("../src/kids/run.js");
const { makePuzzle, SAYS } = await import("../src/kids/gym.js");
const studio = await import("../src/kids/code.js");
const { KID_LANGS, PRAISE, WORDS, L, setKidLang, startLang } = await import("../src/kids/text.js");

/** What the child types when a level asks with input(). */
const typed = (level) => (level.asks ? [level.asks.sample] : []);
const run = (level, answer) => play(level, codeLines(level, answer).join("\n"), typed(level));

/** The answer of a child who has not touched anything. */
const nothing = (level) => (level.mode === "fill" ? Array(holeCount(level)).fill(null) : level.mode === "fix" ? [null, null] : []);

/** Every way of answering a level that is answered by picking. */
function choicesOf(level) {
  if (level.mode === "fix") return level.code.flatMap((_, line) => level.choices.map((x) => [line, x.code]));
  if (level.mode !== "fill") return [];
  return level.holes.reduce((all, hole) => all.flatMap((a) => hole.map((x) => [...a, x.code])), [[]]);
}

test("there are fifteen worlds of ten levels, numbered 1 to 150", () => {
  assert.equal(WORLDS.length, 15);
  for (const world of WORLDS) assert.equal(world.levels.length, 10, world.id);
  assert.equal(new Set(WORLDS.map((w) => w.id)).size, 15);
  assert.deepEqual(LEVELS.map((l) => l.id), Array.from({ length: 150 }, (_, i) => i + 1));
});

/** Every [English, Hindi] pair the game can show or say. */
function sentences() {
  return [
    ...Object.values(WORDS), ...PRAISE, ...Object.values(PIECES).map((p) => p.name),
    ...WORLDS.flatMap((w) => [w.name, w.idea, w.teach?.say]),
    ...LEVELS.flatMap((l) => [l.say, l.note]),
    PLAYGROUND.say, ...Object.values(SAYS),
  ].filter(Boolean);
}

test("every sentence is there in English and Hindi", () => {
  for (const pair of sentences()) {
    assert.equal(pair.length, 2, pair[0]);
    for (const part of pair) assert.ok(part.trim(), pair[0]);
    assert.match(pair[1], /[\u0900-\u097F]/, `${pair[0]}: the second text is Hindi`);
  }
});

const ALPHABET = { bn: /[\u0980-\u09FF]/, mr: /[\u0900-\u097F]/, ta: /[\u0B80-\u0BFF]/, te: /[\u0C00-\u0C7F]/, es: /[a-záéíóúñ]/i };

test("every other language translates every sentence, and keeps its numbers", async () => {
  const english = new Set(sentences().map((pair) => pair[0]));
  const others = KID_LANGS.map((l) => l.code).filter((code) => code !== "en" && code !== "hi");
  assert.deepEqual(others, Object.keys(ALPHABET));
  assert.deepEqual(readdirSync(new URL("../src/kids/lang", import.meta.url)).sort(), others.map((c) => `${c}.js`).sort());
  for (const code of others) {
    const table = (await import(`../src/kids/lang/${code}.js`)).default;
    assert.deepEqual([...english].filter((s) => !table[s]?.trim()), [], `${code} is missing sentences`);
    assert.deepEqual(Object.keys(table).filter((s) => !english.has(s)), [], `${code} has sentences the game no longer says`);
    for (const [from, to] of Object.entries(table)) {
      assert.equal(to.split("{n}").length, from.split("{n}").length, `${code}: ${from}`);
      assert.match(to, ALPHABET[code], `${code}: ${from}`);
    }
  }
});

test("choosing a language changes what the game says, and Python stays Python", async () => {
  await setKidLang("bn");
  assert.equal(L(WORDS.play), "খেলো");
  assert.equal(PIECES.right.code, "right()");
  await setKidLang("hi");
  assert.equal(L(WORDS.play), "खेलो");
  await setKidLang("nonsense");
  assert.equal(L(WORDS.play), "Play");
});

test("the first language is the chosen one, or else the device's", () => {
  assert.equal(startLang([null, undefined], ["ta-IN", "en-IN"]), "ta");
  assert.equal(startLang([null, undefined], ["en-IN", "hi-IN"]), "en");
  assert.equal(startLang(["te", "hi"], ["en-US"]), "te");
  assert.equal(startLang([null, "fr"], ["fr-FR", "de"]), "en");
});

test("instructions are short enough to listen to", () => {
  for (const level of LEVELS) assert.ok(level.say[0].split(/\s+/).length <= 14, `level ${level.id}: "${level.say[0]}"`);
});

test("levels use pieces, holes and lines that exist", () => {
  for (const level of [...LEVELS, PLAYGROUND]) {
    for (const id of [...(level.pieces || []), ...(level.bug || [])]) assert.ok(PIECES[id], `level ${level.id}: ${id}`);
    if (level.mode === "tap" || level.mode === "plan") for (const id of level.solution || []) assert.ok(level.pieces.includes(id), `level ${level.id}: ${id} is not offered`);
    if (level.mode === "fill") {
      assert.equal(level.holes.length, holeCount(level), `level ${level.id}: one list of choices per hole`);
      assert.equal(level.solution.length, level.holes.length, `level ${level.id}`);
      level.holes.forEach((choices, i) => assert.ok(choices.some((x) => x.code === level.solution[i]), `level ${level.id}: hole ${i + 1} offers ${level.solution[i]}`));
    }
    if (level.mode === "fix") {
      const [line, replacement] = level.solution;
      assert.ok(line >= 0 && line < level.code.length, `level ${level.id}: the wrong line exists`);
      assert.ok(level.choices.some((x) => x.code === replacement), `level ${level.id}: the right line is offered`);
      assert.notEqual(level.code[line], replacement, `level ${level.id}: there is a mistake`);
    }
    if (level.asks?.options) assert.ok(level.asks.options.includes(level.asks.sample), `level ${level.id}`);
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
  for (const level of LEVELS) assert.equal((await run(level, nothing(level))).win, false, `level ${level.id}`);
});

test("a wrong choice does not win", async () => {
  for (const level of LEVELS.filter((l) => (l.mode === "fill" || l.mode === "fix") && !l.many)) {
    const winners = [];
    for (const answer of choicesOf(level)) if ((await run(level, answer)).win) winners.push(JSON.stringify(answer));
    assert.deepEqual(winners, [JSON.stringify(level.solution)], `level ${level.id}`);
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

test("a picture is judged by what it looks like, not by the order it was drawn in", async () => {
  const square = LEVELS.find((l) => l.goal?.draw);
  const same = "for i in range(4):\n    forward(100)\n    turn_right(90)";
  const strokes = async (code) => (await play({ ...square, goal: {} }, code)).strokes;
  const there = await strokes("forward(100)\nbackward(100)");
  const back = await strokes("forward(100)\nbackward(100)\nforward(100)");
  assert.deepEqual(inkOf(there), inkOf(back));
  assert.notDeepEqual(inkOf(await strokes(same)), inkOf(there));
  assert.equal((await play(square, "forward(33)")).reason, "shape");
});

test("boxes and lists are reported as they change", async () => {
  const boxes = (r) => r.events.filter((e) => e.k === "box").map((e) => [e.name, e.value]);
  assert.deepEqual(boxes(await run(LEVELS[54], LEVELS[54].solution)), [["ball", "🔴"], ["ball", "🔵"]]);
  assert.deepEqual(boxes(await run(LEVELS[76], LEVELS[76].solution)), [["train", ["🐶"]], ["train", ["🐶", "🐰"]]]);
});

test("the playground is never 'won', and every level has its own sticker", async () => {
  assert.equal((await run(PLAYGROUND, ["jump", "hello"])).win, false);
  assert.equal(STICKERS.length, 150);
  assert.equal(new Set(STICKERS).size, 150);
});

// ---------------------------------------------------------------- the Puzzle Gym
/** The same "random" numbers every time, so that a failure can be repeated. */
function seeded(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

test("every gym puzzle can be solved, and only by solving it", async () => {
  for (let i = 1; i <= 300; i++) {
    const puzzle = makePuzzle(1 + (i % 80), seeded(i));
    const where = `puzzle ${puzzle.number}, seed ${i}`;
    assert.ok((await run(puzzle, puzzle.solution)).win, where);
    assert.equal((await run(puzzle, puzzle.bug || nothing(puzzle))).win, false, `${where} is not solved already`);
    if (puzzle.map) assert.ok(parseMap(puzzle.map).w <= 7, `${where} fits a phone`);
    for (const answer of choicesOf(puzzle)) {
      assert.equal((await run(puzzle, answer)).win, JSON.stringify(answer) === JSON.stringify(puzzle.solution), `${where}: ${answer}`);
    }
  }
});

// ---------------------------------------------------------------- the Code Studio
test("buttons build real, indented Python, and Undo takes a step back", () => {
  const p = studio.newProgram();
  studio.addRepeat(p, 4);
  assert.ok(studio.emptyBlock(p.lines), "a repeat with nothing in it is noticed");
  studio.addLine(p, "forward(100)");
  studio.addLine(p, "turn_right(90)");
  studio.endRepeat(p);
  studio.addLine(p, 'print("hi")');
  assert.equal(studio.sourceOf(p), 'for i in range(4):\n    forward(100)\n    turn_right(90)\nprint("hi")');
  assert.equal(studio.emptyBlock(p.lines), false);
  studio.undo(p);
  studio.undo(p);
  studio.addLine(p, "dot(30)");
  assert.equal(studio.sourceOf(p), "for i in range(4):\n    forward(100)\n    turn_right(90)\n    dot(30)");
});

test("every idea in the Code Studio draws something", async () => {
  for (const idea of studio.IDEAS) {
    const strokes = [];
    const { runProgram } = await import("../src/engine/pyrun.js");
    const result = await runProgram(idea.code, { onDraw: (s) => strokes.push(s), maxSteps: 20000 });
    assert.equal(result.status, "ok", `${idea.id}: ${result.error?.message}`);
    assert.ok(strokes.length > 3, idea.id);
  }
});

// ---------------------------------------------------------------- playing with no internet
const file = (path) => new URL(`../${path}`, import.meta.url);

test("the offline copy answers only for the game's own files", () => {
  const source = readFileSync(file("sw.js"), "utf8");
  // the build fills these two lines in
  assert.match(source, /^const VERSION = "dev";\r?$/m);
  assert.match(source, /^const FILES = \[\];\r?$/m);
  const listeners = {};
  const answered = [];
  vm.runInNewContext(source.replace("const FILES = [];", 'const FILES = ["index.html","src/main.js"];'), {
    URL, Set, Request, fetch: () => null,
    caches: { match: () => Promise.resolve("cached") },
    self: { location: { href: "https://example.test/sw.js" }, registration: { scope: "https://example.test/" }, addEventListener: (name, fn) => { listeners[name] = fn; } },
  });
  const ask = (url, method = "GET") => listeners.fetch({ request: { url, method }, respondWith: () => answered.push(`${method} ${url}`) });
  ask("https://example.test/");
  ask("https://example.test/src/main.js?v=2");
  ask("https://example.test/classroom.html");
  ask("https://other.test/src/main.js");
  ask("https://example.test/src/main.js", "POST");
  assert.deepEqual(answered, ["GET https://example.test/", "GET https://example.test/src/main.js?v=2"]);
});

test("the home-screen card and its icons are there", () => {
  const manifest = JSON.parse(readFileSync(file("manifest.webmanifest"), "utf8"));
  assert.equal(manifest.start_url, "./");
  for (const icon of manifest.icons) assert.ok(statSync(file(icon.src)).size > 1000, icon.src);
  assert.match(readFileSync(file("index.html"), "utf8"), /rel="manifest" href="manifest\.webmanifest"/);
});
