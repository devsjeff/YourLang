// Small helpers for writing levels. A level is data: what Pip asks, what the child may tap,
// and one answer that wins. Text is a pair, [English, Hindi]; other languages are looked up
// by the English text (src/kids/lang).

/** One choice for a hole (or a fixed line): the Python it puts in, and a picture for it. */
export const c = (code, icon = "") => ({ code, icon });
export const nums = (...list) => list.map((n) => c(String(n), n <= 7 ? "●".repeat(n) : ""));
export const str = (text, icon) => c(JSON.stringify(text), icon);
export const pic = (emoji) => c(JSON.stringify(emoji), emoji);

const stageOf = (map, extra = {}) => (extra.goal?.draw ? "draw" : map ? "grid" : "show");

/** Each tap happens at once. */
export const tap = (map, pieces, solution, say, extra = {}) => ({ mode: "tap", stage: stageOf(map, extra), map, pieces, solution, say, ...extra });
/** Put lines in a row, then press GO. */
export const plan = (map, pieces, solution, say, extra = {}) => ({ mode: "plan", stage: stageOf(map, extra), map, pieces, solution, say, slots: solution.length, ...extra });
/** Code with holes (each ? is one hole). */
export const fill = (code, holes, solution, say, extra = {}) => ({ mode: "fill", stage: stageOf(extra.map, extra), code, holes, solution, say, ...extra });
/** Type the lines, letter by letter. */
export const type = (solution, say, extra = {}) => ({ mode: "type", stage: stageOf(extra.map, extra), solution, say, ...extra });
/** The code is written but one line is wrong: tap it, pick the right one. `wrong` counts from 0. */
export const fix = (code, wrong, choices, right, say, extra = {}) => ({ mode: "fix", stage: stageOf(extra.map, extra), code, wrong, choices, solution: [wrong, right], say, ...extra });

export const said = (...list) => ({ said: list.map(String) });
export const did = (...list) => ({ did: list });
export const times = (n, x) => Array(n).fill(x);
export const LOOP = (body) => ["for i in range(?):", ...body];
