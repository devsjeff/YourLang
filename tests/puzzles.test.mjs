import test from "node:test";
import assert from "node:assert/strict";
import { PUZZLES, assemble, puzzleFor } from "../src/game/puzzles.js";
import PRESETS from "../src/data/profiles.js";
import { LEVELS, ORDER, grade } from "../src/engine/course.js";
import { compileProfile, fromPython, toPython } from "../src/engine/words.js";

const python = compileProfile(PRESETS.find((p) => p.id === "python"));
const answers = (puzzle) => puzzle.gaps.map((g) => g.answer);

test("every Python Peak level has a puzzle, and the right pieces spell its answer", () => {
  assert.deepEqual(Object.keys(PUZZLES).sort(), [...ORDER].sort());
  for (const id of ORDER) {
    const puzzle = puzzleFor(id);
    assert.ok(puzzle.gaps.length >= 1 && puzzle.gaps.length <= 4, `${id}: ${puzzle.gaps.length} holes`);
    assert.ok(puzzle.tray.length <= 6, `${id}: ${puzzle.tray.length} pieces`);
    assert.equal(assemble(puzzle, answers(puzzle)).trim(), LEVELS.get(id).solution.trim(), id);
  }
});

test("the right pieces pass the level in every coding language", async () => {
  for (const preset of PRESETS) {
    const profile = compileProfile(preset);
    for (const id of ORDER) {
      const puzzle = puzzleFor(id);
      const words = assemble(puzzle, answers(puzzle), (py) => fromPython(py, profile));
      assert.equal(toPython(words, profile).trim(), LEVELS.get(id).solution.trim(), `${preset.id} ${id}`);
      const report = await grade(id, profile, words, null);
      assert.ok(report.passed, `${preset.id} ${id}: ${report.checks.filter((c) => !c.ok).map((c) => c.label)}`);
    }
  }
});

test("every hole is a real choice, and every extra piece is wrong somewhere", async () => {
  for (const id of ORDER) {
    const puzzle = puzzleFor(id);
    const wrong = new Set();
    for (const [i, gap] of puzzle.gaps.entries()) {
      let canFail = false;
      for (const piece of puzzle.tray.filter((p) => p.kind === gap.kind && p.py !== gap.answer)) {
        const filled = answers(puzzle);
        filled[i] = piece.py;
        const report = await grade(id, python, assemble(puzzle, filled), null);
        if (!report.passed) { canFail = true; wrong.add(`${piece.kind} ${piece.py}`); }
      }
      // two holes with the same answer can't be told apart by swapping, so one failing choice is enough
      assert.ok(canFail, `${id}: hole ${i + 1} (${gap.answer}) has no wrong choice`);
    }
    for (const piece of puzzle.tray) {
      const isAnswer = puzzle.gaps.some((g) => g.kind === piece.kind && g.answer === piece.py);
      if (!isAnswer) assert.ok(wrong.has(`${piece.kind} ${piece.py}`), `${id}: extra piece ${piece.py} never fails`);
    }
  }
});
