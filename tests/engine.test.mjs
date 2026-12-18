// The engine: words -> Python, the interpreter, and the grader. Everything the app does in the browser.
import test from "node:test";
import assert from "node:assert/strict";
import PRESETS from "../src/data/profiles.js";
import { LEVELS, ORDER, TOPICS, grade, present } from "../src/engine/course.js";
import { compileProfile, fromPython, toPython, validateProfile, wordsIn } from "../src/engine/words.js";
import { runWithAnswers } from "../src/engine/pyrun.js";

const profiles = new Map(PRESETS.map((p) => [p.id, compileProfile(p)]));
const LANG_OF = { hindi: "hi", chinese: "zh" };

test("there are 9 language presets and 40 levels in 10 topics", () => {
  assert.deepEqual([...profiles.keys()].sort(), ["arabic", "chinese", "french", "hindi", "hinglish", "kids", "python", "russian", "spanish"]);
  assert.equal(ORDER.length, 40);
  assert.equal(TOPICS.length, 10);
});

for (const [id, profile] of profiles) {
  test(`${id}: the preset has no ambiguous words`, () => {
    assert.deepEqual(validateProfile(profile), []);
  });

  test(`${id}: every lesson solution passes and every starter does not`, async () => {
    const lang = LANG_OF[id] || "en";
    for (const levelId of ORDER) {
      const lv = LEVELS.get(levelId);
      const view = present(levelId, profile, lang);
      const win = await grade(levelId, profile, view.solution, lang);
      assert.equal(win.passed, true, `${id}/${levelId} solution should pass:\n${view.solution}\n${JSON.stringify(win.checks)} ${win.error?.title || ""}`);
      const lose = await grade(levelId, profile, fromPython(lv.starter, profile), lang);
      assert.equal(lose.passed, false, `${id}/${levelId} starter should not pass`);
    }
  });

  test(`${id}: words survive a round trip through Python`, () => {
    for (const levelId of ORDER) {
      const python = LEVELS.get(levelId).solution;
      assert.equal(toPython(fromPython(python, profile), profile), python, `${id}/${levelId}`);
    }
  });
}

test("lesson text shows the learner's own words", () => {
  const hindi = profiles.get("hindi");
  assert.match(wordsIn("Use [[print]] to speak", hindi), /छापो/);
  const first = present(ORDER[0], hindi, "hi");
  assert.match(first.task + first.story, /छापो|लिखो|दिखाओ/);
  assert.match(first.solution, /छापो/);
});

test("a learner's own words, including phrases, turn into real Python", () => {
  const mine = compileProfile({
    ...PRESETS.find((p) => p.id === "hindi"), id: "mine",
    words: { ...PRESETS.find((p) => p.id === "hindi").words, forward: ["उड़ो", "आगे बढ़ो"], print: ["बोलो", "छापो"] },
  });
  assert.equal(toPython('उड़ो()\nआगे बढ़ो()\nबोलो("Hi")', mine), 'forward()\nforward()\nprint("Hi")');
  assert.equal(fromPython('forward()\nprint("Hi")', mine), 'उड़ो()\nबोलो("Hi")');
});

test("words inside strings and comments are left alone", () => {
  const kids = profiles.get("kids");
  assert.equal(toPython('say("say hello")  # say it', kids), 'print("say hello")  # say it');
});

test("Python mode is the identity", () => {
  const code = 'for i in range(3):\n    print(i, "x")\n';
  const py = profiles.get("python");
  assert.equal(toPython(code, py), code);
  assert.equal(fromPython(code, py), code);
});

// ---------------------------------------------------------------- the interpreter
const run = (src, inputs = []) => runWithAnswers(src, inputs);

test("the interpreter runs ordinary programs", async () => {
  const r = await run('name = "Pip"\nfor i in range(3):\n    print(f"{name} says {i * 2}")\nprint(sum([1, 2, 3]), len("abc"))');
  assert.equal(r.status, "ok");
  assert.equal(r.output, "Pip says 0\nPip says 2\nPip says 4\n6 3\n");
});

test("functions, classes, dicts, slices, try/except and lambdas work", async () => {
  const r = await run([
    "def add(a, b=1):", "    return a + b",
    "class Box:", "    def __init__(self, v):", "        self.v = v", "    def double(self):", "        return self.v * 2",
    "d = {'a': 1, 'b': 2}", "print(add(2), add(2, 5), Box(4).double(), d['b'], 'hello'[1:3], (lambda x: x + 1)(9))",
    "try:", "    1 / 0", "except ZeroDivisionError:", "    print('caught')",
  ].join("\n"));
  assert.equal(r.status, "ok", JSON.stringify(r.error));
  assert.equal(r.output, "3 7 8 2 el 10\ncaught\n");
});

test("input() takes the prepared answers", async () => {
  const r = await run('n = input("Name? ")\nprint("Hi " + n)', ["Asha"]);
  assert.equal(r.output.includes("Hi Asha"), true);
});

test("asking for more input than expected stops the program", async () => {
  const r = await run("input()\ninput()", ["one"]);
  assert.notEqual(r.status, "ok");
});

test("an endless loop is stopped, not run forever", async () => {
  const r = await run("while True:\n    pass");
  assert.equal(r.status, "timeout");
});

test("runaway output is capped", async () => {
  const r = await run('while True:\n    print("x" * 1000)');
  assert.ok(["output_limit", "timeout"].includes(r.status), r.status);
});

test("errors are reported with a line number, not thrown", async () => {
  const r = await run("print(1)\nprint(missing)");
  assert.equal(r.status, "error");
  assert.equal(r.error.line, 2);
});

test("the pen draws lines: one forward() is 50 units", async () => {
  const r = await run("forward()\nturn_left()\nforward()");
  assert.equal(r.status, "ok");
  const lines = r.strokes.filter((s) => s.op === "line");
  assert.equal(lines.length, 2, JSON.stringify(r.strokes));
  for (const l of lines) assert.equal(Math.round(Math.hypot(l.x2 - l.x1, l.y2 - l.y1)), 50);
  assert.ok(r.strokes.some((s) => s.op === "turn"), "turning is recorded too");
});

// ---------------------------------------------------------------- the grader
test("a wrong answer fails with a reason, and a friendly one for errors", async () => {
  const kids = profiles.get("kids");
  const wrong = await grade(ORDER[0], kids, 'say("Goodbye")', "en");
  assert.equal(wrong.passed, false);
  assert.ok(wrong.checks.some((c) => !c.ok && c.note !== undefined));
  const broken = await grade(ORDER[0], kids, "say(", "en");
  assert.equal(broken.passed, false);
  assert.ok(broken.error?.title);
});
