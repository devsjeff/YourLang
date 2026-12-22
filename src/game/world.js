// Robot Beach: the levels, the grid Pip walks on, and how a program moves him.
//
// Blocks are really Python. A block program is turned into Python text, run by the real
// interpreter (engine/pyrun.js), and the pen strokes it draws are read back as steps on the grid:
// one move is one square. Typed programs in the learner's own words work the same way.

import { runProgram } from "../engine/pyrun.js";

export const STEP = 50; // how far forward() goes: one square
const DIRS = ["E", "N", "W", "S"];
const DX = [1, 0, -1, 0];
const DY = [0, -1, 0, 1];
export const dirIndex = (d) => DIRS.indexOf(d);

// ---------------------------------------------------------------- levels
// Young children find "turn left" hard (whose left?), so the beach uses arrows: each one moves Pip
// one square that way on the screen. The number of boxes is the number of steps in the answer.
const say = (text = "Hello") => ({ k: "say", text });
const steps = (path) => path.split(" ").map((k) => (k === "say" ? say() : { k }));
const level = (id, grid, path, extra = {}) => {
  const solution = steps(path);
  const goal = { flag: true, stars: grid.join("").includes("*"), say: path.includes("say") };
  return { id, grid, dir: "N", goal, solution, max: solution.length, par: solution.length, ...extra };
};

// Grid legend: P Pip, . grass, # rock, * star, F flag
export const BEACH = [
  level("b1", ["P.F"], "right right", { blocks: ["right"] }),
  level("b2", ["F", ".", "P"], "up up", { blocks: ["up"] }),
  level("b3", ["..F", "P.."], "up right right", { blocks: ["up", "right"] }),
  level("b4", ["P..", "..F"], "right right down", { blocks: ["down", "right"] }),
  level("b5", ["..F", "P*."], "right up right", { blocks: ["up", "right"] }),
  level("b6", ["...", "P#F"], "up right right down", { blocks: ["up", "down", "left", "right"] }),
  level("b7", ["P.F"], "right right say", { blocks: ["right", "say"] }),
  level("b8", ["*.F", ".#.", "P.."], "up up right right say", { blocks: ["up", "right", "say"] }),
];

// The Workshop's test level: the child's own words, then a greeting at the flag.
export const WORKSHOP_LEVEL = level("w", ["..F", "P.."], "up right right say", { blocks: ["up", "down", "left", "right", "say"] });

export const PY_WORD = { walk: "forward", up: "up", down: "down", left: "left", right: "right", say: "print" };

// ---------------------------------------------------------------- blocks <-> Python
export const countBlocks = (list) => list.filter(Boolean).length;

/** Each block is one line of real Python. Empty boxes are skipped. */
export function blocksToPython(list) {
  return list.filter(Boolean).map((b) => (b.k === "say"
    ? `print(${JSON.stringify(String(b.text ?? "").slice(0, 60))})`
    : `${PY_WORD[b.k]}()`)).join("\n");
}

export const starsFor = (level, used) => (used <= level.par ? 3 : used <= level.par + 2 ? 2 : 1);

// ---------------------------------------------------------------- the grid
export function parseLevel(level) {
  const cells = level.grid.map((row) => [...row]);
  const h = cells.length;
  const w = Math.max(...cells.map((r) => r.length));
  let start = null;
  const stars = new Set();
  let flag = null;
  const rocks = new Set();
  cells.forEach((row, y) => row.forEach((c, x) => {
    if (c === "P") start = { x, y };
    if (c === "*") stars.add(`${x},${y}`);
    if (c === "F") flag = { x, y };
    if (c === "#") rocks.add(`${x},${y}`);
  }));
  return { w, h, start, stars, flag, rocks, dir: dirIndex(level.dir || "E") };
}

/**
 * Run a Python program for a level and work out what Pip does.
 * Returns {frames, win, reason, error, said}. Frames: move, turn, bump, say.
 */
export async function playProgram(level, python) {
  const grid = parseLevel(level);
  const events = [];
  const result = await runProgram(python, {
    maxSteps: 30000,
    onOutput: (text) => { const s = text.trim(); if (s) events.push({ t: "say", text: s }); },
    onDraw: (cmd) => events.push({ t: "draw", cmd }),
  });
  const startAngle = grid.dir * 90;
  const cardinal = (angle) => ((Math.round(angle / 90) % 4) + 4) % 4;
  let { x, y } = grid.start;
  let d = grid.dir;
  const got = new Set();
  const frames = [];
  let bumped = false;
  let spokeAtGoal = false;
  const said = [];
  outer:
  for (const ev of events) {
    if (frames.length > 400) break;
    if (ev.t === "say") {
      frames.push({ k: "say", text: ev.text, x, y, d });
      said.push(ev.text);
      // A greeting counts only after Pip has reached the requested place.
      if ((!level.goal?.flag || (grid.flag?.x === x && grid.flag?.y === y)) &&
          (!level.goal?.stars || got.size === grid.stars.size)) spokeAtGoal = true;
      continue;
    }
    const c = ev.cmd;
    if (c.op === "turn") { d = cardinal(startAngle + c.a - 90); frames.push({ k: "turn", x, y, d }); continue; }
    if (c.op !== "line") continue;
    const dx = c.x2 - c.x1, dy = c.y2 - c.y1;
    const len = Math.hypot(dx, dy);
    const steps = Math.max(1, Math.round(len / STEP));
    const dir = cardinal(startAngle + (Math.atan2(dy, dx) * 180) / Math.PI - 90);
    for (let i = 0; i < steps; i++) {
      const nx = x + DX[dir], ny = y + DY[dir];
      if (nx < 0 || ny < 0 || nx >= grid.w || ny >= grid.h || grid.rocks.has(`${nx},${ny}`)) {
        frames.push({ k: "bump", x, y, d, tx: nx, ty: ny, face: dir });
        bumped = true;
        break outer;
      }
      x = nx; y = ny;
      const star = grid.stars.has(`${x},${y}`) && !got.has(`${x},${y}`);
      if (star) got.add(`${x},${y}`);
      frames.push({ k: "move", x, y, d, star, face: dir });
    }
  }
  const goal = level.goal || {};
  const missed = grid.stars.size - got.size;
  const atFlag = grid.flag && x === grid.flag.x && y === grid.flag.y;
  let reason = "";
  if (result.status !== "ok" && result.status !== "stopped") reason = "error";
  else if (bumped) reason = "bump";
  else if (goal.flag && !atFlag) reason = "short";
  else if (goal.stars && missed > 0) reason = "stars";
  else if (goal.say && !spokeAtGoal) reason = "say";
  return { frames, win: !reason, reason, missed, error: result.error, said, final: { x, y, d } };
}
