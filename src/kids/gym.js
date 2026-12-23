// The Puzzle Gym: coding puzzles made on the spot, so practice never runs out. Six kinds take
// turns (build a path, pick a loop count, fix a path, change a box, say a times table, copy an
// animal song) and they grow as the child solves more. Every puzzle is built backwards from its answer.
import { PIECES } from "./levels.js";
import { c, nums } from "./make.js";

const STEPS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };

/** What Pip asks for each kind of puzzle. {n} is filled in with the puzzle's own number. */
export const SAYS = {
  path: ["Build the path to the star.", "तारे तक का रास्ता बनाओ।"],
  loop: ["How many times should I repeat?", "मैं कितनी बार दोहराऊँ?"],
  bug: ["One arrow is wrong. Find it and fix it.", "एक तीर गलत है। ढूँढो और ठीक करो।"],
  box: ["Make me say {n}.", "मुझसे {n} बुलवाओ।"],
  table: ["Sing the table of {n}.", "{n} का पहाड़ा बोलो।"],
  song: ["Listen! Then make the same song.", "सुनो! फिर वैसा ही गाना बनाओ।"],
};

const pick = (random, list) => list[Math.floor(random() * list.length)];
const between = (random, lo, hi) => lo + Math.floor(random() * (hi - lo + 1));
const shuffle = (random, list) => {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
};

/** The shortest arrows from `start` to every square that can be reached. */
function paths(w, h, start, rocks) {
  const found = new Map([[`${start.x},${start.y}`, []]]);
  const queue = [start];
  for (const at of queue) {
    for (const [name, [dx, dy]] of Object.entries(STEPS)) {
      const x = at.x + dx, y = at.y + dy, key = `${x},${y}`;
      if (x < 0 || y < 0 || x >= w || y >= h || rocks.has(key) || found.has(key)) continue;
      found.set(key, [...found.get(`${at.x},${at.y}`), name]);
      queue.push({ x, y });
    }
  }
  return found;
}

/** Where a row of arrows ends, or null if it walks off the map or into a rock. */
function walk(w, h, start, rocks, arrows) {
  let { x, y } = start;
  for (const name of arrows) {
    x += STEPS[name][0]; y += STEPS[name][1];
    if (x < 0 || y < 0 || x >= w || y >= h || rocks.has(`${x},${y}`)) return null;
  }
  return `${x},${y}`;
}

function maze(n, random) {
  const w = Math.min(5, 3 + Math.floor(n / 6)), h = Math.min(4, 3 + Math.floor(n / 12));
  for (;;) {
    const start = { x: between(random, 0, w - 1), y: between(random, 0, h - 1) };
    const cells = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (x !== start.x || y !== start.y) cells.push(`${x},${y}`);
    const rocks = new Set(shuffle(random, cells).slice(0, Math.min(5, 1 + Math.floor(n / 4))));
    const far = [...paths(w, h, start, rocks)].filter(([, path]) => path.length >= 3 && path.length <= 8);
    if (!far.length) continue;
    const [goal, path] = pick(random, far);
    const map = Array.from({ length: h }, (_, y) => Array.from({ length: w }, (_, x) =>
      (x === start.x && y === start.y ? "P" : `${x},${y}` === goal ? "*" : rocks.has(`${x},${y}`) ? "#" : ".")).join(""));
    return { map, path, w, h, start, rocks, goal };
  }
}

const PLAN = { mode: "plan", stage: "grid", pieces: ["up", "down", "left", "right"] };

const KINDS = [
  // build the path
  (n, random) => {
    const { map, path } = maze(n, random);
    return { ...PLAN, map, solution: path, slots: path.length, say: SAYS.path };
  },
  // how many times round the loop?
  (n, random) => {
    const stairs = n > 6 && random() < 0.5;
    const count = between(random, 2, stairs ? 3 : Math.min(5, 3 + Math.floor(n / 8)));
    const map = stairs
      ? Array.from({ length: count + 1 }, (_, y) => Array.from({ length: count + 1 }, (_, x) => (x === 0 && y === count ? "P" : x === count && y === 0 ? "*" : ".")).join(""))
      : [`P${".".repeat(count - 1)}*`];
    const code = ["for i in range(?):", ...(stairs ? ["    up()"] : []), "    right()"];
    return { mode: "fill", stage: "grid", map, code, holes: [nums(...[count - 1, count, count + 1])], solution: [String(count)], say: SAYS.loop };
  },
  // one arrow is wrong
  (n, random) => {
    for (;;) {
      const m = maze(n, random);
      const at = between(random, 0, m.path.length - 1);
      const bug = [...m.path];
      bug[at] = pick(random, PLAN.pieces.filter((d) => d !== m.path[at]));
      if (walk(m.w, m.h, m.start, m.rocks, bug) === m.goal) continue;
      return { ...PLAN, map: m.map, solution: m.path, slots: m.path.length, bug, say: SAYS.bug };
    }
  },
  // change what is in a box
  (n, random) => {
    const big = Math.min(50, 8 + n);
    const add = random() < 0.5;
    const start = between(random, add ? 1 : 4, big), change = between(random, 1, add ? 9 : Math.min(9, start - 1));
    const total = add ? start + change : start - change;
    const choices = shuffle(random, [change, change + 1, change > 1 ? change - 1 : change + 2]);
    return {
      mode: "fill", stage: "show", code: [`coins = ${start}`, `coins = coins ${add ? "+" : "-"} ?`, "print(coins)"],
      holes: [nums(...choices)], solution: [String(change)], goal: { said: [String(total)] }, number: total,
      friend: "🪙", say: SAYS.box, n: total,
    };
  },
  // a times table
  (n, random) => {
    const by = between(random, 2, Math.min(9, 3 + Math.floor(n / 5)));
    const terms = between(random, 3, 5);
    const said = Array.from({ length: terms }, (_, i) => String(by * (i + 1)));
    const right = terms + 1;
    return {
      mode: "fill", stage: "show", code: ["for i in range(1, ?):", `    print(${by} * i)`],
      holes: [shuffle(random, [right - 1, right, right + 1]).map((x) => c(String(x)))], solution: [String(right)],
      goal: { said }, items: said.join("  "), friend: "🧮", say: SAYS.table, n: by,
    };
  },
  // listen, then write the same song
  (n, random) => {
    const pieces = shuffle(random, ["moo", "woof", "meow", "quack", "baa", "ribbit"]).slice(0, n > 24 ? 4 : 3);
    const solution = Array.from({ length: Math.min(6, 3 + Math.floor(n / 14)) }, () => pick(random, pieces));
    if (new Set(solution).size === 1) solution[1] = pieces.find((id) => id !== solution[0]); // at least two animals
    return {
      mode: "plan", stage: "show", pieces, solution, slots: solution.length, song: true,
      friends: pieces.map((id) => PIECES[id].animal), goal: { said: solution }, say: SAYS.song,
    };
  },
];

/** Puzzle number `number` (from 1). `random` is Math.random unless a test says otherwise. */
export function makePuzzle(number, random = Math.random) {
  const kind = KINDS[(number - 1) % KINDS.length];
  const level = kind(number, random);
  // the colours of one of the worlds, a different one each time
  return { ...level, id: 0, practice: true, number, world: (number - 1) % 16, spot: 0 };
}
