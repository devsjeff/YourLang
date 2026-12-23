// The rules of the kids' game, with no screen in it (so the tests can play every level).
// The child's pieces become real Python, the interpreter runs it, and what Pip did comes back
// as a list of events that the screen animates.
import { runProgram } from "../engine/pyrun.js";
import { PIECES } from "./levels.js";

const DIRS = { right: [1, 0], left: [-1, 0], up: [0, -1], down: [0, 1] };
export const ACTS = ["jump", "clap", "spin"];

export function parseMap(map) {
  const grid = { w: 0, h: map.length, start: { x: 0, y: 0 }, friend: null, rocks: new Set(), water: new Set(), items: new Map() };
  map.forEach((row, y) => [...row].forEach((ch, x) => {
    grid.w = Math.max(grid.w, x + 1);
    const key = `${x},${y}`;
    if (ch === "P") grid.start = { x, y };
    else if (ch === "F") grid.friend = { x, y };
    else if (ch === "#") grid.rocks.add(key);
    else if (ch === "~") grid.water.add(key);
    else if (ch !== ".") grid.items.set(key, ch);
  }));
  return grid;
}

/** The lines of Python for what the child has put together. Holes not filled yet stay as ?. */
export function codeLines(level, answer) {
  if (level.mode === "tap" || level.mode === "plan") {
    return [...(level.prelude || []), ...answer.filter(Boolean).map((id) => PIECES[id].code)];
  }
  if (level.mode === "type") return [...answer];
  let hole = 0;
  return level.code.map((line) => line.replace(/\?/g, () => answer[hole++] ?? "?"));
}

export const holeCount = (level) => (level.code ? level.code.join("\n").split("?").length - 1 : 0);

/** Names the child's code puts in a box at the left edge: `toy = ...`. */
export const boxNames = (code) => [...new Set([...code.matchAll(/^([A-Za-z_]\w*)\s*=(?!=)/gm)].map((m) => m[1]))];

const show = (value) => (Array.isArray(value) ? value.map(String) : String(value));

/**
 * Run `code` for a level.
 * Returns { events, win, reason, at, got, error }.
 * Events: move, bump, take, act, say, box. Each one has the line of code that caused it.
 * reason: "" | "bump" | "water" | "short" | "wrong" | "quotes" | "error"
 */
export async function play(level, code) {
  const grid = level.map ? parseMap(level.map) : null;
  const names = boxNames(code);
  const shown = new Map();
  const events = [];
  const at = grid ? { ...grid.start } : { x: 0, y: 0 };
  const got = new Set();
  const said = [], acts = [];
  let line = 0, stopped = "";

  const there = () => !grid || (grid.friend ? at.x === grid.friend.x && at.y === grid.friend.y : got.size === grid.items.size);
  const push = (event) => { if (!stopped && events.length < 200) events.push({ line, ...event }); };

  const boxes = (now, vars) => {
    for (const name of names) {
      if (!vars.has(name)) continue;
      const value = show(vars.get(name));
      const stamp = JSON.stringify(value);
      if (shown.get(name) === stamp) continue;
      shown.set(name, stamp);
      // the change was made by the line that ran just before this one
      if (!stopped) events.push({ k: "box", name, value, line: now });
    }
  };

  const builtins = {};
  for (const [name, [dx, dy]] of Object.entries(DIRS)) {
    builtins[name] = () => {
      if (!grid || stopped) return null;
      const x = at.x + dx, y = at.y + dy, key = `${x},${y}`;
      const off = x < 0 || y < 0 || x >= grid.w || y >= grid.h || grid.rocks.has(key);
      if (off || grid.water.has(key)) {
        push({ k: "bump", dir: name, x, y, water: grid.water.has(key) });
        stopped = grid.water.has(key) ? "water" : "bump";
        return null;
      }
      at.x = x; at.y = y;
      push({ k: "move", dir: name, x, y });
      if (grid.items.has(key) && !got.has(key)) { got.add(key); push({ k: "take", x, y }); }
      return null;
    };
  }
  for (const name of ACTS) {
    builtins[name] = () => {
      // On a map with a task to do at the friend or after picking things up, it counts only then.
      if (!stopped) { push({ k: "act", name }); if (there()) acts.push(name); }
      return null;
    };
  }

  const result = await runProgram(code, {
    maxSteps: 4000,
    builtins,
    onStep: (next, vars) => { boxes(line, vars); line = next || line; },
    onOutput: (text) => {
      const words = text.replace(/\n$/, "");
      if (stopped || !words) return;
      push({ k: "say", text: words });
      if (there()) said.push(words);
    },
  });

  let reason = "";
  if (result.status === "error" && result.error?.type === "NameError" && level.mode !== "type") reason = "quotes";
  else if (result.status !== "ok") reason = "error";
  else if (stopped) reason = stopped;
  else if (grid && ((grid.friend && !there()) || got.size < grid.items.size)) reason = "short";
  else if (!goalMet(level, said, acts)) reason = "wrong";
  return { events, win: !reason && !level.free, reason, at, got, said, acts, error: result.error };
}

function goalMet(level, said, acts) {
  const goal = level.goal || {};
  const same = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
  if (goal.saidAny && said.length !== 1) return false;
  if (goal.said && !same(said, goal.said)) return false;
  // Tapping is live: what matters is what was tapped last, in order.
  if (goal.did && !same(level.mode === "tap" ? acts.slice(-goal.did.length) : acts, goal.did)) return false;
  return true;
}
