// The program built in the Code Studio and the Animal Band, with no screen in it (so the tests can use
// it): adding a line, repeating, taking a step back, and the ideas a child can load and change.

export const BLOCKS = [
  { code: "forward(100)", icon: "⬆️" },
  { code: "forward(40)", icon: "↑" },
  { code: "turn_right(90)", icon: "↪️" },
  { code: "turn_right(60)", icon: "↷" },
  { code: "turn_right(45)", icon: "↘️" },
  { code: "circle(30)", icon: "⭕" },
  { code: "dot(30)", icon: "⚫" },
  { code: 'print("hi")', icon: "💬" },
  { code: 'print("moo")', icon: "🐮" },
];
export const REPEATS = [3, 4, 6, 8];
export const COLOURS = ["white", "red", "orange", "yellow", "green", "blue", "pink", "purple"];

export const IDEAS = [
  { id: "square", icon: "🟧", code: "for i in range(4):\n    forward(100)\n    turn_right(90)" },
  { id: "star", icon: "⭐", code: 'pen_color("yellow")\nfor i in range(5):\n    forward(150)\n    turn_right(144)' },
  { id: "flower", icon: "🌸", code: 'pen_color("pink")\nfor i in range(6):\n    circle(30)\n    forward(40)\n    turn_right(60)' },
  { id: "rangoli", icon: "🪔", code: 'for i in range(8):\n    pen_color("orange")\n    for j in range(4):\n        forward(80)\n        turn_right(90)\n    pen_color("green")\n    forward(100)\n    dot(30)\n    backward(100)\n    turn_right(45)' },
  { id: "spiral", icon: "🌀", code: 'pen_color("blue")\nsize = 10\nwhile size < 160:\n    forward(size)\n    turn_right(90)\n    size = size + 10' },
];

/** The animals standing in the band: each one prints its own word. */
export const BAND = ["cow", "dog", "cat", "duck", "sheep", "frog", "pig", "lion"];
export const SONGS = [
  { id: "songFarm", icon: "🚜", code: 'for i in range(2):\n    print("moo")\n    print("quack")\nprint("baa")' },
  { id: "songNight", icon: "🌙", code: 'print("meow")\nfor i in range(3):\n    print("ribbit")\nprint("woof")' },
  { id: "songWild", icon: "🌴", code: 'for i in range(2):\n    print("roar")\n    for j in range(2):\n        print("oink")' },
];

const indentOf = (line) => line.length - line.trimStart().length;
/** How far in the next line should start, going by the last one. */
export const depthOf = (lines) => {
  const last = [...lines].reverse().find((line) => line.trim());
  return last ? indentOf(last) / 4 + (last.trimEnd().endsWith(":") ? 1 : 0) : 0;
};

export function newProgram(source = "") {
  const lines = source ? source.split("\n") : [];
  return { lines, depth: Math.floor(depthOf(lines)), history: [] };
}

const remember = (p) => p.history.push({ lines: [...p.lines], depth: p.depth });

export function addLine(p, code) {
  if (p.lines.length >= 60) return;
  remember(p);
  p.lines.push("    ".repeat(p.depth) + code);
}

/** Start a repeat: what comes next goes inside it, until endRepeat. */
export function addRepeat(p, times) {
  if (p.lines.length >= 60 || p.depth >= 3) return;
  addLine(p, `for ${"ijk"[p.depth]} in range(${times}):`);
  p.depth += 1;
}

export function endRepeat(p) {
  if (!p.depth) return;
  remember(p);
  p.depth -= 1;
}

export function load(p, source) {
  remember(p);
  p.lines = source ? source.split("\n") : [];
  p.depth = Math.floor(depthOf(p.lines));
}

export function undo(p) {
  const before = p.history.pop();
  if (before) { p.lines = before.lines; p.depth = before.depth; }
  else if (p.lines.length) { p.lines = p.lines.slice(0, -1); p.depth = Math.floor(depthOf(p.lines)); }
}

/** A repeat (or if, while, def) with nothing inside it: the commonest slip with buttons. */
export const emptyBlock = (lines) => lines.some((line, i) => {
  if (!line.trimEnd().endsWith(":")) return false;
  const next = lines.slice(i + 1).find((l) => l.trim());
  return !next || indentOf(next) <= indentOf(line);
});

export const sourceOf = (p) => p.lines.join("\n");

/** Run a song and list what it sings, in order, with the line that sang it (at most 64 calls). */
export async function singThrough(source, run) {
  const calls = [];
  let line = 0;
  const result = await run(source, {
    maxSteps: 3000,
    onStep: (next) => { line = next || line; },
    onOutput: (text) => { const word = text.trim(); if (word && calls.length < 64) calls.push({ word, line }); },
  });
  return { calls, result };
}
