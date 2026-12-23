// The children's game: every level can be won, a wrong choice never wins, nothing is missing,
// puzzles are solvable, the Code Studio behaves, and every language says every sentence.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import vm from "node:vm";

const { CODER_LEVEL, LEVELS, PIECES, PLAYGROUND, STICKERS, WORLDS } = await import("../src/kids/levels.js");
const { CRY, DRAWN, animalArt, animalIn, onlyPictures } = await import("../src/kids/animals.js");
const { CALLS, callAnimal, callLength } = await import("../src/lib/animal_sounds.js");
const { explain } = await import("../src/kids/hints.js");
const { codeLines, holeCount, inkOf, parseMap, play } = await import("../src/kids/run.js");
const { scene } = await import("../src/kids/scenes.js");
const { follow } = await import("../src/kids/lines.js");
const { makePuzzle, SAYS } = await import("../src/kids/gym.js");
const studio = await import("../src/kids/code.js");
const { KID_LANGS, PRAISE, WORDS, L, setKidLang, startLang } = await import("../src/kids/text.js");

/** Level `n` (from 1) of a world, so that tests do not depend on the numbering. */
const at = (world, n) => LEVELS[WORLDS.findIndex((w) => w.id === world) * 10 + n - 1];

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

test("there are sixteen worlds of ten levels, numbered 1 to 160", () => {
  assert.equal(WORLDS.length, 16);
  for (const world of WORLDS) assert.equal(world.levels.length, 10, world.id);
  assert.equal(new Set(WORLDS.map((w) => w.id)).size, 16);
  assert.deepEqual(LEVELS.map((l) => l.id), Array.from({ length: 160 }, (_, i) => i + 1));
});

test("the animal sounds come before print with words, and the first certificate after typing", () => {
  const order = WORLDS.map((w) => w.id);
  assert.deepEqual(order.slice(0, 4), ["beach", "jungle", "friends", "town"]);
  assert.equal(CODER_LEVEL, at("rocket", 10).id);
});

/** Every [English, Hindi] pair the game can show or say. */
function sentences() {
  return [
    ...Object.values(WORDS), ...PRAISE, ...Object.values(PIECES).map((p) => p.name),
    ...WORLDS.flatMap((w) => [w.name, w.idea, w.teach?.say, ...(w.teach?.parts || []).map((part) => part[2])]),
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
  const age = at("toys", 4);
  for (const x of age.holes[0]) assert.ok((await run(age, [x.code])).win, x.code);
  const named = at("magic", 5);
  assert.ok((await run(named, ["roar", "roar"])).win);
  assert.equal((await run(named, ["roar", "sing"])).win, false);
});

test("the bug levels really have a bug", async () => {
  for (const level of LEVELS.filter((l) => l.bug)) assert.equal((await run(level, level.bug)).win, false, `level ${level.id}`);
});

test("bumping, water and missing quotes are told apart", async () => {
  assert.equal((await run(at("beach", 7), ["right"])).reason, "bump");
  assert.equal((await run(at("beach", 9), ["down"])).reason, "water");
  assert.equal((await run(at("town", 8), ["cat"])).reason, "quotes");
  assert.equal((await run(at("beach", 2), ["right"])).reason, "short");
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
  assert.deepEqual(boxes(await run(at("toys", 5), at("toys", 5).solution)), [["ball", "🔴"], ["ball", "🔵"]]);
  assert.deepEqual(boxes(await run(at("train", 7), at("train", 7).solution)), [["train", ["🐶"]], ["train", ["🐶", "🐰"]]]);
});

test("the playground is never 'won', and every level has its own sticker", async () => {
  assert.equal((await run(PLAYGROUND, ["jump", "hello"])).win, false);
  assert.equal(STICKERS.length, 160);
  assert.equal(new Set(STICKERS).size, 160);
});

// ---------------------------------------------------------------- the animals
test("every animal that talks has a word, a face that opens its mouth, and a call", () => {
  for (const [kind, cry] of Object.entries(CRY)) {
    assert.ok(DRAWN.includes(kind), kind);
    assert.match(animalArt(kind), /<g class="shut">.+<g class="open">.+<\/g>/, kind);
    assert.ok(callLength(kind) > 0.3 && callLength(kind) < 2, `${kind}: ${callLength(kind)}s`);
    assert.equal(animalIn(cry), kind);
    const piece = Object.values(PIECES).find((p) => p.animal === kind);
    if (piece) assert.equal(piece.code, `print("${cry}")`);
  }
});

test("every call is well made", () => {
  for (const [kind, syllables] of Object.entries(CALLS)) {
    for (const s of syllables) {
      assert.ok(s.len > 0.05 && s.gain > 0, kind);
      for (const points of [s.pitch, ...(s.mouth || []).map((m) => m[0]).filter(Array.isArray)]) {
        assert.equal(points[0][0], 0, `${kind}: a slide starts at the start`);
        assert.ok(points.every(([part, hz], i) => hz > 0 && part <= 1 && (!i || part > points[i - 1][0])), `${kind}: ${JSON.stringify(points)}`);
      }
    }
  }
});

test("animals are found in what a program prints", () => {
  assert.equal(animalIn("moo"), "cow");
  assert.equal(animalIn("hi cat"), "cat");
  assert.equal(animalIn("yay 🐶"), "dog");
  assert.equal(animalIn("🐸"), "frog");
  assert.equal(animalIn("hello"), null);
  assert.equal(animalIn(3), null);
  assert.ok(onlyPictures("🐶") && onlyPictures("☂️ 🎉"));
  assert.ok(!onlyPictures("moo") && !onlyPictures("3"));
  assert.equal(callAnimal("unicorn"), 0); // no call, and no sound system here either
  assert.equal(callAnimal("cow"), 0);
});

test("every line of code in every level has a picture that says what it does", () => {
  for (const level of [...LEVELS, ...Array.from({ length: 40 }, (_, i) => makePuzzle(i + 1, seeded(i + 1)))]) {
    for (const line of [...codeLines(level, level.solution), ...(level.code || []), ...(level.choices || []).map((x) => x.code)]) {
      const code = line.trim();
      if (!code || /^(["}]|\?$)/.test(code)) continue; // dictionary rows are data; a lone hole is empty
      const what = explain(code);
      assert.ok(what, `level ${level.id}: ${code}`);
      assert.ok(what.key ? WORDS[what.key] : PIECES[what.piece], `level ${level.id}: ${code}`);
      assert.ok(what.mark, code);
    }
  }
});

test("hints say the right thing", () => {
  assert.deepEqual(explain('print("moo")'), { mark: "📣", key: "hSay", n: "moo", animal: "cow" });
  assert.equal(explain("    right()").piece, "right");
  assert.equal(explain("for i in range(3):").n, "3");
  assert.equal(explain("toy = input(\"?\")").key, "hAsk");
  assert.equal(explain("if guess == secret:").key, "hIf");
  assert.equal(explain('    "cow": "moo",'), null);
});

test("a wrong animal does not spoil a tapping level", async () => {
  const dog = at("friends", 2);
  assert.ok((await run(dog, ["moo", "woof"])).win);
  assert.equal((await run(dog, ["woof", "moo"])).win, false);
  const two = at("friends", 3);
  assert.ok((await run(two, ["moo", "meow", "quack"])).win);
  assert.equal((await run(two, ["quack", "meow"])).win, false);
});

test("a song level asks for exactly the calls it plays", async () => {
  const songs = LEVELS.filter((l) => l.song);
  assert.ok(songs.length);
  for (const level of songs) {
    assert.deepEqual(level.solution.map((id) => CRY[PIECES[id].animal]), level.goal.said, `level ${level.id}`);
    assert.equal((await run(level, level.solution.slice(1))).win, false, `level ${level.id}`);
  }
});

test("stars saved before the animals arrived stay on the levels they were earned on", async () => {
  const { migrate } = await import("../src/kids/progress.js");
  const kid = { stars: { 1: 3, 20: 2, 21: 3, 150: 1 } };
  assert.equal(migrate(kid), true);
  assert.deepEqual(kid.stars, { 1: 3, 20: 2, 31: 3, 160: 1 });
  assert.equal(migrate(kid), false);
  assert.deepEqual(kid.stars, { 1: 3, 20: 2, 31: 3, 160: 1 });
});

// ---------------------------------------------------------------- pictures and idea cards
test("every world but the beach has its picture, drawn without holes", () => {
  assert.equal(scene("beach"), ""); // a painting
  for (const id of [...WORLDS.map((w) => w.id).slice(1), "rangoliMap", "band"]) {
    const art = scene(id);
    assert.match(art, /^<svg viewBox="0 0 400 300".+<\/svg>$/s, id);
    assert.doesNotMatch(art, /NaN|undefined|null|\[object/, id);
  }
});

test("every idea card names its word, and its sample runs with a picture for every line", async () => {
  for (const world of WORLDS.slice(1)) {
    const { teach } = world, spec = teach.demo || {};
    assert.ok(teach.word, world.id);
    const lines = teach.code.split("\n");
    for (const line of lines.filter((l) => l.trim())) assert.ok(explain(line.trim()), `${world.id}: ${line}`);
    const level = { mode: "tap", stage: spec.draw ? "draw" : spec.map ? "grid" : "show", map: spec.map, goal: {} };
    const source = [...(spec.before ? [spec.before] : []), teach.code].join("\n");
    // the card about bugs runs its lines one at a time: the first is the mistake
    for (const program of spec.each ? lines.slice(1) : [source]) {
      const result = await play(level, program, spec.answers || [], { trace: true });
      assert.equal(result.status, "ok", `${world.id}: ${result.error?.message}`);
      assert.ok(result.events.some((e) => e.k !== "step"), `${world.id}: something happens`);
    }
  }
});

test("running slowly judges a level just as GO does, and marks every line that runs", async () => {
  for (const level of LEVELS) {
    const code = codeLines(level, level.solution).join("\n");
    const slow = await play(level, code, typed(level), { trace: true });
    assert.ok(slow.win, `level ${level.id}: ${slow.reason}`);
    const steps = slow.events.filter((e) => e.k === "step");
    assert.ok(steps.length && steps.every((e) => e.line >= 1 && e.line <= code.split("\n").length), `level ${level.id}`);
  }
});

test("a slow run says a line the first two times it comes round, then only shows it", async () => {
  const code = ["for i in range(4):", "    right()"];
  const events = [{ k: "step", line: 1 }, ...Array.from({ length: 4 }, () => [{ k: "step", line: 2 }, { k: "move", line: 2 }]).flat()];
  const told = [], lit = [], acted = [];
  const done = await follow(events, {
    stage: { apply: async (e) => acted.push(e.k) }, code,
    light: (i) => lit.push(i), tell: async (_, again) => told.push(again), alive: () => true,
  });
  assert.ok(done);
  assert.deepEqual(told, [false, false, false, true, true]);
  assert.equal(acted.length, 4);
  assert.equal(lit.length, events.length);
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

test("the gym takes six kinds of puzzle in turn, and songs have two animals or more", () => {
  for (let i = 1; i <= 120; i++) {
    const puzzle = makePuzzle(i, seeded(i));
    assert.equal(!!puzzle.song, i % 6 === 0, `puzzle ${i}`);
    if (puzzle.song) {
      assert.ok(new Set(puzzle.solution).size > 1 && puzzle.solution.length >= 3 && puzzle.solution.length <= 6, `puzzle ${i}`);
      assert.deepEqual(puzzle.goal.said, puzzle.solution);
      for (const id of puzzle.solution) assert.ok(puzzle.pieces.includes(id) && puzzle.friends.includes(PIECES[id].animal));
    }
  }
});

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

// ---------------------------------------------------------------- the Animal Band
test("every song in the band sings animal calls, and names the line that sang", async () => {
  const { runProgram } = await import("../src/engine/pyrun.js");
  for (const song of studio.SONGS) {
    const { calls, result } = await studio.singThrough(song.code, runProgram);
    assert.equal(result.status, "ok", song.id);
    assert.ok(calls.length >= 5 && calls.length < 20, `${song.id}: ${calls.length}`);
    const lines = song.code.split("\n");
    for (const { word, line } of calls) {
      assert.ok(animalIn(word), `${song.id}: ${word}`);
      assert.equal(lines[line - 1].trim(), `print("${word}")`, song.id);
    }
    assert.ok(WORDS[song.id], song.id);
  }
  for (const kind of studio.BAND) assert.ok(CRY[kind] && DRAWN.includes(kind), kind);
});

test("a song that loops for ever is stopped", async () => {
  const { runProgram } = await import("../src/engine/pyrun.js");
  const { calls, result } = await studio.singThrough('while True:\n    print("moo")', runProgram);
  assert.notEqual(result.status, "ok");
  assert.equal(calls.length, 64);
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
