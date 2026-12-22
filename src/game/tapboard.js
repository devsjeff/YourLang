// The tap-to-build board: the program with holes, and big pieces to tap into them.
import { fromPython } from "../engine/words.js";
import { h } from "../lib/dom.js";
import { fly } from "../lib/fx.js";
import { sfx } from "../lib/sound.js";
import { t } from "../lib/strings.js";
import { undoBar } from "./kit.js";
import { assemble } from "./puzzles.js";

/**
 * `filled` (one entry per hole, a Python piece or null) is changed in place, so the pieces stay put
 * when the board is rebuilt in another language. Returns {el, tray, full, words, hint, markWrong, lock}.
 */
export function tapBoard({ puzzle, profile, filled, onChange = () => {} }) {
  const { gaps } = puzzle;
  const show = (py) => fromPython(py, profile);
  const emptyFrom = (from) => {
    for (let k = 0; k < gaps.length; k++) if (!filled[(from + k) % gaps.length]) return (from + k) % gaps.length;
    return -1;
  };
  let active = emptyFrom(0);
  let glow = null;            // the piece a hint is pointing at
  let wrong = new Set();
  let locked = false;
  let holes = [];             // the hole buttons now on screen
  const filledOrder = [];     // holes in the order they were filled, for Back
  const coming = new Map();   // hole -> the flight still on its way to it

  const code = h("div", { class: "tapcode", dir: "ltr" });
  const pieces = puzzle.tray.map((piece) => ({
    ...piece, el: h("button", { class: `piece ${piece.kind}`, type: "button", onclick: () => place(piece) }, show(piece.py)),
  }));
  const undo = undoBar(() => back(), () => take(gaps.map((_, i) => i)));
  // Back and Start again sit with the pieces, so they stay on screen however long the program is
  const tray = h("div", { class: "taptray", dir: "ltr" }, pieces.map((p) => p.el), undo.el);
  const el = h("div", { class: "tapboard" }, code);

  const pieceFor = (kind, py) => pieces.find((p) => p.kind === kind && p.py === py);
  const rect = (node) => node.getBoundingClientRect();
  const flight = (piece, from, to, ms) => fly(piece.el, from, to, { host: tray.closest(".screen") || document.body, ms });
  const reveal = (i) => holes[i]?.scrollIntoView({ block: "nearest" });
  const forget = (i) => { const at = filledOrder.indexOf(i); if (at >= 0) filledOrder.splice(at, 1); coming.delete(i); wrong.delete(i); };

  const hole = (i) => h("button", {
    class: `gap ${gaps[i].kind}${filled[i] ? " full" : ""}${coming.has(i) ? " coming" : ""}${i === active ? " active" : ""}${wrong.has(i) ? " wrong" : ""}`,
    type: "button", disabled: locked, "aria-label": filled[i] ? show(filled[i]) : t("gapN", { n: i + 1 }), onclick: () => tapHole(i),
  }, filled[i] ? show(filled[i]) : "?");

  function render() {
    holes = [];
    code.replaceChildren(...puzzle.lines.map((segments) => h("div", { class: "tapline" },
      segments.map((s) => (s.text !== undefined ? h("span", { text: show(s.text) }) : (holes[s.gap] = hole(s.gap)))))));
    for (const p of pieces) {
      p.el.classList.toggle("glow", glow === p.py + p.kind);
      p.el.disabled = locked;
    }
    undo.enable(!locked && filled.some(Boolean));
  }

  function changed() {
    render();
    onChange();
  }

  /** A piece flies into the chosen hole if it fits there, else into the next hole of its kind. */
  function place(piece) {
    if (locked) return;
    const fits = (i) => gaps[i]?.kind === piece.kind;
    let target = fits(active) ? active : gaps.findIndex((g, i) => fits(i) && !filled[i]);
    if (target < 0) target = gaps.findIndex((g, i) => fits(i) && wrong.has(i));
    if (target < 0) target = gaps.findIndex((g, i) => fits(i));
    filled[target] = piece.py;
    forget(target);
    filledOrder.push(target);
    glow = null;
    active = emptyFrom(target);
    const ticket = {};
    coming.set(target, ticket);
    sfx.click();
    changed();
    reveal(target);
    const source = pieceFor(piece.kind, piece.py);
    flight(source, rect(source.el), rect(holes[target])).then(() => {
      if (coming.get(target) !== ticket) return;
      coming.delete(target);
      sfx.pop();
      render();
      holes[target].classList.add("landed");
      if (!coming.size) reveal(active);
    });
  }

  /** Empty these holes: each piece flies home. */
  function take(list) {
    const gone = list.filter((i) => filled[i]).map((i) => ({ i, piece: pieceFor(gaps[i].kind, filled[i]), from: rect(holes[i]) }));
    if (locked || !gone.length) return;
    if (gone.length === 1) { reveal(gone[0].i); gone[0].from = rect(holes[gone[0].i]); }
    for (const { i } of gone) { filled[i] = null; forget(i); }
    glow = null;
    active = gone.length === 1 ? gone[0].i : emptyFrom(0);
    sfx.click();
    changed();
    for (const { piece, from } of gone) if (piece) flight(piece, from, rect(piece.el), 500);
  }

  function back() {
    const recent = filledOrder.filter((i) => filled[i]).pop();
    take([recent ?? filled.reduce((last, py, i) => (py ? i : last), -1)]);
  }

  function tapHole(i) {
    if (filled[i]) { take([i]); return; }
    active = i;
    render();
  }

  render();
  return {
    el, tray,
    full: () => filled.every(Boolean),
    words: () => assemble(puzzle, filled, show),
    /** First help points at the right piece for the next hole; asking again puts it in. */
    hint() {
      const i = gaps.findIndex((g, k) => filled[k] !== g.answer);
      if (i < 0 || locked) return;
      const piece = pieceFor(gaps[i].kind, gaps[i].answer);
      const key = piece.py + piece.kind;
      if (glow === key && active === i) { place(piece); return; }
      filled[i] = null;
      forget(i);
      active = i;
      glow = key;
      sfx.click();
      changed();
      reveal(i);
    },
    markWrong() {
      wrong = new Set(gaps.flatMap((g, i) => (filled[i] === g.answer ? [] : [i])));
      if (wrong.size) active = [...wrong][0];
      render();
      reveal(active);
    },
    lock(value) {
      locked = value;
      if (value) coming.clear();
      render();
    },
  };
}
