// Robot Beach: the levels, the grid Pip walks on, and how a program moves him.
//
// Blocks are really Python. A block program is turned into Python text, run by the real
// interpreter (engine/pyrun.js), and the pen strokes it draws are read back as steps on the grid:
// one forward() is one square. Typed programs in the learner's own words work the same way.

import { runProgram } from "../engine/pyrun.js";

export const STEP = 50; // how far forward() goes: one square
const DIRS = ["E", "N", "W", "S"];
const DX = [1, 0, -1, 0];
const DY = [0, -1, 0, 1];
export const dirIndex = (d) => DIRS.indexOf(d);

// ---------------------------------------------------------------- levels
const W = (n = 1) => Array.from({ length: n }, () => ({ k: "walk" }));
const walk = (n) => W(n);
const left = () => ({ k: "left" });
const right = () => ({ k: "right" });
const repeat = (n, body) => ({ k: "repeat", n, body });
const say = (text = "Hello") => ({ k: "say", text });

// Grid legend: P Pip, . grass, # rock, * star, F flag
export const BEACH = [
  { id: "b1", grid: ["P..F"], dir: "E", goal: { flag: true }, blocks: ["walk"], max: 6, par: 3, solution: [...walk(3)] },
  { id: "b2", grid: ["..F", "...", "P.."], dir: "N", goal: { flag: true }, blocks: ["walk", "right"], max: 8, par: 5, solution: [...walk(2), right(), ...walk(2)] },
  { id: "b3", grid: ["....F", ".###.", "P...."], dir: "E", goal: { flag: true }, blocks: ["walk", "left", "right"], max: 9, par: 7, solution: [...walk(4), left(), ...walk(2)] },
  { id: "b4", grid: ["P......F"], dir: "E", goal: { flag: true }, blocks: ["walk", "repeat"], max: 3, par: 2, solution: [repeat(7, [...walk(1)])] },
  { id: "b5", grid: ["###F", "##..", "#..#", "P.##"], dir: "E", goal: { flag: true }, blocks: ["walk", "left", "right", "repeat"], max: 6, par: 5, solution: [repeat(3, [...walk(1), left(), ...walk(1), right()])] },
  { id: "b6", grid: ["..*.", ".#*.", "P.*."], dir: "E", goal: { stars: true }, blocks: ["walk", "left", "right", "repeat"], max: 8, par: 5, solution: [...walk(2), left(), ...walk(2)] },
  { id: "b7", grid: ["*.*", ".#.", "P.*"], dir: "N", goal: { stars: true }, blocks: ["walk", "left", "right", "repeat"], max: 5, par: 4, solution: [repeat(3, [...walk(2), right()])] },
  { id: "b8", grid: ["P..F"], dir: "E", goal: { flag: true, say: true }, blocks: ["walk", "repeat", "say"], max: 5, par: 3, solution: [repeat(3, [...walk(1)]), say("Hello")] },
];

// The Workshop's test level is typed, not built from blocks.
export const WORKSHOP_LEVEL = { id: "w", grid: ["...F", "P..."], dir: "E", goal: { flag: true, say: true } };

export const BLOCK_KINDS = ["walk", "left", "right", "repeat", "say"];
export const PY_WORD = { walk: "forward", left: "turn_left", right: "turn_right", say: "print", repeat: "for" };

// ---------------------------------------------------------------- blocks <-> Python
export function countBlocks(list) {
  return list.reduce((n, b) => n + 1 + (b.k === "repeat" ? countBlocks(b.body) : 0), 0);
}

export function blocksToPython(list, depth = 0) {
  const pad = "    ".repeat(depth);
  const loopVar = "ijklmn"[depth] || "i";
  const lines = [];
  for (const b of list) {
    if (b.k === "walk") lines.push(`${pad}forward()`);
    else if (b.k === "left") lines.push(`${pad}turn_left()`);
    else if (b.k === "right") lines.push(`${pad}turn_right()`);
    else if (b.k === "say") lines.push(`${pad}print(${JSON.stringify(String(b.text ?? "").slice(0, 60))})`);
    else if (b.k === "repeat") {
      lines.push(`${pad}for ${loopVar} in range(${Math.max(1, Math.min(99, b.n | 0))}):`);
      const inner = blocksToPython(b.body, depth + 1);
      lines.push(inner || `${pad}    pass`);
    }
  }
  return lines.join("\n");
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
  const said = [];
  outer:
  for (const ev of events) {
    if (frames.length > 400) break;
    if (ev.t === "say") { frames.push({ k: "say", text: ev.text, x, y, d }); said.push(ev.text); continue; }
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
  else if (goal.say && !said.length) reason = "say";
  return { frames, win: !reason, reason, missed, error: result.error, said, final: { x, y, d } };
}
