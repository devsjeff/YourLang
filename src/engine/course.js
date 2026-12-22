// The course: 10 topics, 40 levels, written once in Python and shown in the learner's words.
// Also the grader. Everything runs in the browser.

import TOPICS from "../data/lessons.js";
import PACKS from "../data/packs.js";
import EXAMPLES from "../data/examples.js";
import { toPython, fromPython, wordsIn, compileProfile } from "./words.js";
import { parse } from "./pyparse.js";
import { runWithAnswers } from "./pyrun.js";
import { friendlyError } from "./friendly.js";

export { TOPICS, EXAMPLES };
export const LEVELS = new Map();
export const ORDER = [];
TOPICS.forEach((topic) => topic.levels.forEach((lv, i) => {
  LEVELS.set(lv.id, { ...lv, topic: topic.id, number: i + 1, of: topic.levels.length });
  ORDER.push(lv.id);
}));

export const LESSON_PACKS = Object.keys(PACKS);
const pack = (lang) => PACKS[lang] || {};
const fill = (text, vars = {}) => text.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m));

export const topicText = (lang, topic, field) => pack(lang).topics?.[topic.id]?.[field] || topic[field];
export const levelText = (lang, id) => pack(lang).levels?.[id] || {};
const goal = (lang, key, dflt, vars) => { const t = pack(lang).goals?.[key]; return t ? fill(t, vars) : dflt; };
const note = (lang, key, dflt, vars) => { const t = pack(lang).notes?.[key]; return t ? fill(t, vars) : dflt; };
export const exampleTitle = (lang, ex) => pack(lang).examples?.[ex.id] || ex.title;

/** Starter comments in the learner's language (matched on their exact English text). */
export function commentsIn(lang, code) {
  const table = pack(lang).comments;
  if (!table) return code;
  return code.replace(/^(\s*)#\s?(.*)$/gm, (m, ws, text) => `${ws}# ${table[text.trim()] || text.trim()}`);
}

const NEED_LABEL = {
  if: "Use [[if]]", elif: "Use [[elif]]", else: "Use [[else]]", for: "Use a [[for]] loop", while: "Use a [[while]] loop",
  def: "Teach a command with [[def]]", return: "Hand back an answer with [[return]]",
  var: "Store something in a box with  =", list: "Use a list [ ]", math: "Let the computer calculate",
};
function needLabel(need, profile, lang) {
  if (need.startsWith("call:")) { const name = need.slice(5); return wordsIn(goal(lang, "call", `Use [[${name}]]`, { name }), profile); }
  return wordsIn(goal(lang, need, NEED_LABEL[need] || need), profile);
}
function goalLabels(lesson, profile, lang) {
  const labels = [];
  if (lesson.cases.length) labels.push(goal(lang, "words", "Show the right words"));
  const d = lesson.draw || {};
  const s = (n) => (n > 1 ? "s" : "");
  if ("lines" in d) labels.push(goal(lang, "lines", `Draw at least ${d.lines} line${s(d.lines)}`, { n: d.lines }));
  if ("corner" in d) labels.push(goal(lang, "corner", `Turn ${d.corner} at each corner`, { n: d.corner }));
  if (d.closed) labels.push(goal(lang, "closed", "End where you started"));
  if ("circles" in d) labels.push(goal(lang, "circles", `Draw at least ${d.circles} circles`, { n: d.circles }));
  if ("colors" in d) labels.push(goal(lang, "colors", `Use at least ${d.colors} colours`, { n: d.colors }));
  for (const n of lesson.need) labels.push(needLabel(n, profile, lang));
  return labels;
}

/** A level, ready to show: text in the learner's language and words. */
export function present(id, profile, lang) {
  const lv = LEVELS.get(id);
  const tr = levelText(lang, id);
  const index = ORDER.indexOf(id);
  const needsBlocks = lv.need.some((n) => ["if", "for", "while", "def"].includes(n));
  return {
    id, title: tr.title || lv.title, number: lv.number, of: lv.of, topic: lv.topic,
    story: wordsIn(tr.story || lv.story, profile),
    task: wordsIn(tr.task || lv.task, profile),
    hints: (tr.hints || lv.hints).map((h) => wordsIn(h, profile)),
    blockTip: needsBlocks ? (pack(lang).block_tip?.indented || "End the first line with  :  and push the lines inside to the right (Tab).") : "",
    starter: commentsIn(lang, fromPython(lv.starter, profile)),
    solution: fromPython(lv.solution, profile),
    goals: goalLabels(lv, profile, lang),
    draws: !!lv.draw,
    next: ORDER[index + 1] || null,
  };
}

// ---------------------------------------------------------------- grading
function walk(node, visit) {
  if (Array.isArray(node)) { node.forEach((n) => walk(n, visit)); return; }
  if (!node || typeof node !== "object") return;
  if (node.t) visit(node);
  for (const [k, v] of Object.entries(node)) if (k !== "t" && v && typeof v === "object") walk(v, visit);
}
function uses(tree, need) {
  let found = false;
  const test = (fn) => walk(tree, (n) => { if (!found && fn(n)) found = true; });
  if (need.startsWith("call:")) { const name = need.slice(5); test((n) => n.t === "Call" && ((n.f.t === "Name" && n.f.id === name) || (n.f.t === "Attr" && n.f.name === name))); return found; }
  if (need === "elif") { test((n) => n.t === "If" && n.orelse.length === 1 && n.orelse[0].t === "If"); return found; }
  if (need === "else") { test((n) => n.t === "If" && n.orelse.length > 0 && !(n.orelse.length === 1 && n.orelse[0].t === "If")); return found; }
  if (need === "return") { test((n) => n.t === "Return" && n.e); return found; }
  const kinds = { if: ["If"], for: ["For"], while: ["While"], def: ["Def"], var: ["Assign", "AugAssign"], list: ["List"], math: ["Bin", "AugAssign"] };
  test((n) => (kinds[need] || []).includes(n.t));
  return found;
}

const normal = (line) => line.split(/\s+/).filter(Boolean).join(" ").toLowerCase().replace(/[ .!?\u0964\u3002\uff01\uff1f]+$/u, "");
function findWhole(needle, text, start) {
  const re = new RegExp(`(?<![\\p{L}\\p{N}_])${needle.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\p{L}\\p{N}_])`, "gu");
  re.lastIndex = start;
  const m = re.exec(text);
  return m ? m.index + m[0].length : null;
}
export function outputMatches(output, c) {
  const lines = output.split("\n").filter((x) => x.trim()).map(normal);
  const wanted = c.expect.map(normal);
  const joined = lines.join("\n");
  for (const w of c.never) if (findWhole(normal(w), joined, 0) !== null) return false;
  if (c.exact) return lines.length === wanted.length && lines.every((l, i) => l === wanted[i]);
  let pos = 0;
  for (const item of wanted) { pos = findWhole(item, joined, pos); if (pos === null) return false; }
  return true;
}

const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const angleDiff = (a, b) => Math.abs((((a - b + 180) % 360) + 360) % 360 - 180);
export function sidesOf(strokes) {
  const sides = [];
  for (const s of strokes) {
    const start = [s.x1, s.y1], end = [s.x2, s.y2];
    if (dist(start, end) < 0.5) continue;
    const heading = (Math.atan2(end[1] - start[1], end[0] - start[0]) * 180) / Math.PI;
    const last = sides[sides.length - 1];
    if (last && dist(last[1], start) < 1 && angleDiff(last[2], heading) < 1) last[1] = end;
    else sides.push([start, end, heading]);
  }
  return sides;
}
function drawGoals(strokes, want, lang) {
  const sides = sidesOf(strokes.filter((s) => s.op === "line"));
  const out = [];
  const pl = (n) => (n === 1 ? "" : "s");
  if ("lines" in want) out.push([sides.length >= want.lines, note(lang, "lines_n", `I counted ${sides.length} line${pl(sides.length)}.`, { n: sides.length })]);
  if ("corner" in want) {
    const turns = sides.slice(1).map((b, i) => angleDiff(sides[i][2], b[2]));
    const wrong = turns.find((t) => Math.abs(t - want.corner) >= 2);
    out.push([turns.length > 0 && wrong === undefined, wrong !== undefined ? note(lang, "corner_wrong", `One corner turns ${Math.round(wrong)}.`, { n: Math.round(wrong) }) : note(lang, "add_turn", "Add a turn.")]);
  }
  if (want.closed) out.push([sides.length > 0 && dist(sides[0][0], sides[sides.length - 1][1]) < 2, note(lang, "not_closed", "The pen did not get back to where it began.")]);
  if ("circles" in want) {
    const spots = new Set(strokes.filter((s) => s.op === "circle").map((s) => `${Math.round(s.x)},${Math.round(s.y)},${Math.round(s.r)}`));
    out.push([spots.size >= want.circles, note(lang, "circles_n", `I counted ${spots.size} circle${pl(spots.size)} in different places.`, { n: spots.size })]);
  }
  if ("colors" in want) {
    const cols = new Set(strokes.filter((s) => ["line", "circle", "dot"].includes(s.op)).map((s) => (s.c || "").toLowerCase()));
    out.push([cols.size >= want.colors, note(lang, "colors_n", `I counted ${cols.size} colour${pl(cols.size)}.`, { n: cols.size })]);
  }
  return out;
}

/** Run the learner's code the way the lesson wants, and say what passed. */
export async function grade(id, profile, source, lang) {
  const lv = LEVELS.get(id);
  let python;
  try { python = toPython(source, profile); } catch (e) { return failed(e, profile, source, lang); }
  let tree;
  try { tree = parse(python); } catch (e) { return failed(e, profile, source, lang); }
  const cases = lv.cases.length ? lv.cases : [{ inputs: [], expect: [], exact: true, never: [] }];
  let strokes = [], output = "", error = null, wordsOk = true, wordsNote = "";
  let inputs = cases[0].inputs; // the answers typed in the run worth showing: the first that failed, else the first
  for (const c of cases) {
    const run = await runWithAnswers(python, c.inputs);
    if (!output) { output = run.output; strokes = run.strokes; }
    if (run.status !== "ok") {
      inputs = c.inputs;
      error = run.error;
      wordsOk = false;
      wordsNote = run.status === "stopped" ? note(lang, "asked_more", "The program asked more questions than expected.") : note(lang, "not_finished", "The program did not finish.");
      break;
    }
    if (lv.cases.length && !outputMatches(run.output, c)) {
      inputs = c.inputs;
      wordsOk = false;
      const typed = c.inputs.join(", ");
      wordsNote = typed ? note(lang, "typed", `When I typed  ${typed}  it did not match.`, { typed }) : "";
      if (c.expect.length) wordsNote += ` ${note(lang, "expected", "Expected:")} ${c.expect.slice(0, 6).join(" / ")}${c.expect.length > 6 ? " …" : ""}`;
      output = run.output;
      break;
    }
  }
  const results = [];
  if (lv.cases.length) results.push([wordsOk, wordsNote.trim()]);
  if (lv.draw) results.push(...drawGoals(strokes, lv.draw, lang));
  for (const n of lv.need) results.push([uses(tree, n), ""]);
  const labels = goalLabels(lv, profile, lang);
  const checks = labels.map((label, i) => ({ label, ok: results[i][0], note: results[i][0] ? "" : results[i][1] }));
  return {
    passed: !error && checks.every((c) => c.ok), checks,
    error: error ? friendlyError(error, profile, source, lang) : null,
    output: output.slice(0, 4000), strokes: strokes.slice(0, 3000), inputs,
  };
}
const failed = (e, profile, source, lang) => ({ passed: false, checks: [], error: friendlyError({ type: e.type || "SyntaxError", message: e.message, line: e.line || 0, hint: e.hint || "" }, profile, source, lang), output: "", strokes: [] });

export { compileProfile };
