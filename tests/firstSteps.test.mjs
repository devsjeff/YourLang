import test from "node:test";
import assert from "node:assert/strict";
import { runSteps, firstLevels, greetingCode, SHOW } from "../src/game/firstSteps.js";
import { playProgram } from "../src/game/world.js";
import { LANGS, STRINGS, setLang, t } from "../src/lib/strings.js";
import "../src/lib/strings_game.js";
import { me, presetForLang, myProfile, resetAll, workshopDone } from "../src/lib/store.js";
import { fromPython, toPython } from "../src/engine/words.js";

globalThis.document = { documentElement: {} };

test("the first star takes exactly two steps", async () => {
  const result = await runSteps(0, ["walk", "walk"], "Hello");
  assert.equal(result.win, true);
  assert.deepEqual(result.frames.map(f => [f.x, f.star]), [[1, false], [2, true]]);
  assert.equal((await runSteps(0, ["walk", "say"], "Hello")).win, false);
});

test("saying hello before reaching the star does not win", async () => {
  const early = await runSteps(1, ["say", "walk"], "Hello");
  assert.deepEqual(early.said, ["Hello"]);
  assert.equal(early.win, false);
  assert.equal((await runSteps(1, ["walk", "say"], "Hello")).win, true);
  assert.equal((await runSteps(1, ["walk", "walk"], "Hello")).win, false);
});

for (const { code } of LANGS) {
  test(code + " has translated challenges and a working word for print", async () => {
    setLang(code);
    for (const key of ["starTask", "orderTask", "wordTask", "pyTask", "coding", "order", "language", "pythonTip", "firstRun", "errClash", "w2Text", "w3Text", "w4Text", "b1", "b8"]) {
      assert.ok(STRINGS[code][key], code + "." + key);
    }
    const greeting = t("sayText") + '! "print" \\ 🌟';
    const pair = greetingCode(presetForLang(), SHOW[code], greeting);
    assert.equal(pair.error, undefined);
    assert.equal(pair.mine, SHOW[code] + "(" + JSON.stringify(greeting) + ")");
    assert.equal(pair.python, "print(" + JSON.stringify(greeting) + ")");
    const result = await playProgram(firstLevels[2], pair.python);
    assert.equal(result.win, true);
    assert.deepEqual(result.said, [greeting]);
  });
}

test("custom words keep message text intact and never override a different command", () => {
  setLang("en");
  const base = presetForLang();
  for (const bad of ["", "1hello", "if", "walk", "hi'", "x#"]) assert.ok(greetingCode(base, bad, "Hi").error, bad);
  const message = 'दिखा दो("Hi")';
  const pair = greetingCode(base, " दिखा  दो ", message);
  assert.equal(pair.word, "दिखा दो");
  assert.equal(pair.python, "print(" + JSON.stringify(message) + ")");
});

test("the first word survives in the game profile without prematurely completing the workshop", () => {
  setLang("hi");
  me.firstWord = "जादू";
  const python = 'print("जादू")';
  assert.equal(fromPython(python, myProfile()), 'जादू("जादू")');
  assert.equal(toPython('दिखाओ("जादू")', myProfile()), python);
  assert.equal(workshopDone(), false);
  me.custom = { name: "Sky", words: { print: ["बोल"] } };
  assert.equal(fromPython(python, myProfile()), 'बोल("जादू")');
  resetAll();
  assert.equal(me.firstWord, null);
  assert.equal(me.introStep, 0);
});
