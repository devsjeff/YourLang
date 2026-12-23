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
  // fix mode: the answer is [which line, what to put there]
  if (level.mode === "fix") return level.code.map((line, i) => (answer[0] === i && answer[1] !== null ? answer[1] : line));
  let hole = 0;
  return level.code.map((line) => line.replace(/\?/g, () => answer[hole++] ?? "?"));
}

export const holeCount = (level) => (level.mode === "fill" ? level.code.join("\n").split("?").length - 1 : 0);

/** Names the child's code puts in a box at the left edge: `toy = ...`. */
export const boxNames = (code) => [...new Set([...code.matchAll(/^([A-Za-z_]\w*)\s*=(?!=)/gm)].map((m) => m[1]))];

// what a box holds: text, a train (list) or pairs (dictionary)
const show = (value) => (Array.isArray(value) ? value.map(String)
  : value?.m instanceof Map ? { pairs: [...value.m.values()].map(([k, v]) => [String(k), String(v)]) }
    : String(value));

const ERRORS = { NameError: "spell", SyntaxError: "syntax", IndentationError: "syntax", IndexError: "index", KeyError: "key" };

/**
 * The picture a program draws, as a set of dots along its lines, so that two programs that draw
 * the same shape in a different order count as the same picture.
 */
export function inkOf(strokes) {
  const ink = new Set();
  const put = (x, y, c) => ink.add(`${Math.round(x / 4)},${Math.round(y / 4)},${c}`);
  for (const s of strokes) {
    if (s.op === "line") {
      const length = Math.hypot(s.x2 - s.x1, s.y2 - s.y1);
      const n = Math.max(1, Math.round(length / 10));
      for (let i = 0; i <= n; i++) put(s.x1 + ((s.x2 - s.x1) * i) / n, s.y1 + ((s.y2 - s.y1) * i) / n, s.c);
    } else if (s.op === "circle" || s.op === "dot") {
      put(s.x, s.y, `${s.c}${s.op}${Math.round(s.r)}`);
    }
  }
  return ink;
}

const sameInk = (a, b) => a.size === b.size && [...a].every((key) => b.has(key));

/** The picture a drawing level asks for: what its answer draws. */
export async function picture(level) {
  const strokes = [];
  await runProgram(codeLines(level, level.solution).join("\n"), { maxSteps: 4000, onDraw: (s) => strokes.push(s) });
  return strokes;
}

/**
 * Run `code` for a level. `answers` are what the child typed for input().
 * Returns { events, win, reason, at, got, said, acts, strokes, error }.
 * Events: move, bump, take, act, say, ask, box, draw. Each one has the line of code that caused it.
 * With `trace`, a "step" event also marks every line as it starts, for running slowly.
 * reason: "" | "bump" | "water" | "short" | "wrong" | "shape" | "quotes" | "spell" | "syntax" | "index" | "key" | "error"
 */
export async function play(level, code, answers = [], { trace = false } = {}) {
  const grid = level.map ? parseMap(level.map) : null;
  const names = boxNames(code);
  const shown = new Map();
  const events = [];
  const at = grid ? { ...grid.start } : { x: 0, y: 0 };
  const got = new Set();
  const said = [], acts = [], strokes = [], typed = [];
  const queue = [...answers];
  const drawing = level.stage === "draw" || level.stage === "studio";
  let line = 0, stopped = "", prompting = null;

  const there = () => !grid || (grid.friend ? at.x === grid.friend.x && at.y === grid.friend.y : got.size === grid.items.size);
  const push = (event) => { if (!stopped && events.length < (drawing ? 3200 : trace ? 600 : 200)) events.push({ line, ...event }); };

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
  if (!drawing) {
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
  }
  for (const name of ACTS) {
    builtins[name] = () => {
      // On a map with a task to do at the friend or after picking things up, it counts only then.
      if (!stopped) { push({ k: "act", name }); if (there()) acts.push(name); }
      return null;
    };
  }

  const result = await runProgram(code, {
    maxSteps: drawing ? 20000 : 4000,
    builtins,
    onStep: (next, vars) => {
      boxes(line, vars);
      line = next || line;
      if (trace && next) push({ k: "step" });
    },
    onDraw: (cmd) => { strokes.push(cmd); if (drawing) push({ k: "draw", cmd }); },
    onOutput: (text) => {
      const words = text.replace(/\n$/, "");
      // input() writes its question first: that is a question, not something the program says
      if (prompting === null && !text.endsWith("\n")) { prompting = words; return; }
      if (stopped || !words) return;
      push({ k: "say", text: words });
      if (there()) said.push(words);
    },
    onInput: async () => {
      const answer = queue.length ? queue.shift() : null;
      if (answer !== null) { typed.push(answer); push({ k: "ask", text: prompting || "?", answer }); }
      prompting = null;
      return answer;
    },
  });

  let reason = "";
  if (result.status === "error") {
    const kind = result.error?.type;
    if (level.mode === "fix" || level.stage === "studio") reason = ERRORS[kind] || "error";
    else reason = kind === "NameError" && level.mode !== "type" ? "quotes" : "error";
  } else if (result.status !== "ok") reason = "error";
  else if (stopped) reason = stopped;
  else if (grid && ((grid.friend && !there()) || got.size < grid.items.size)) reason = "short";
  else if (level.goal?.draw) { if (!strokes.length || !sameInk(inkOf(strokes), inkOf(await picture(level)))) reason = "shape"; }
  else if (!goalMet(level, said, acts, typed)) reason = "wrong";
  return { events, win: !reason && !level.free, reason, status: result.status, at, got, said, acts, strokes, error: result.error };
}

function goalMet(level, said, acts, typed) {
  const goal = level.goal || {};
  const same = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
  if (goal.saidAny && said.length !== 1) return false;
  // Tapping is live, so with taps what matters is what was said (or done, below) last, in order.
  const lately = (list, want) => (level.mode === "tap" ? list.slice(-want.length) : list);
  if (goal.said && !same(lately(said, goal.said), goal.said)) return false;
  // input() games: what should be said depends on what the child typed
  if (goal.echo && !(typed.length && same(said, [goal.echo + typed[0]]))) return false;
  if (goal.guess && !(typed.length && same(said, [Number(typed[0]) === goal.guess ? "🎉" : "again"]))) return false;
  if (goal.did && !same(lately(acts, goal.did), goal.did)) return false;
  return true;
}
