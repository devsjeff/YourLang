// The pieces every child-facing screen is built from: the हिन्दी / English switch,
// big picture buttons, and the "tap a block into a box" deck.
import { h, icon } from "../lib/dom.js";
import { sfx } from "../lib/sound.js";
import { LANGS, getLang, t } from "../lib/strings.js";

export const button = (cls, fn, ...kids) => h("button", { class: cls, type: "button", onclick: fn }, ...kids);
export const tool = (name, label, fn) => h("button", { class: "is-tool", type: "button", title: label, "aria-label": label, onclick: fn }, icon(name));
export const art = (name) => h("span", { class: "is-icon", html: ART[name] || "", "aria-hidden": "true" });

export const brand = () => h("div", { class: "is-brand", dir: "ltr" },
  h("img", { src: "assets/pip.webp", alt: "" }), h("span", {}, "Your", h("b", {}, "Lang")));

/** Two big choices, हिन्दी and English; the other languages sit behind the globe. */
export function langSwitch(onPick) {
  const now = getLang();
  const pick = (code) => { if (code !== getLang()) { sfx.click(); onPick(code); } };
  const main = [["hi", "हिन्दी"], ["en", "English"]];
  const other = !main.some(([code]) => code === now);
  return h("div", { class: "lang-switch", role: "group", "aria-label": t("pickLang") },
    main.map(([code, name]) => h("button", {
      type: "button", lang: code, "aria-pressed": String(code === now), onclick: () => pick(code),
    }, name)),
    h("label", { class: `lang-more${other ? " on" : ""}` }, icon("globe"),
      h("select", { "aria-label": t("pickLang"), onchange: (e) => pick(e.target.value) },
        LANGS.map((l) => h("option", { value: l.code, lang: l.code === "hn" ? "hi-Latn" : l.code, selected: l.code === now }, l.native)))));
}

// Pointer capture gives a touch drag and a mouse drag the same hit target.
// Native button clicks (including Space and Enter) still add blocks without dragging.
export function draggable(block, slots, onDrop) {
  block.addEventListener("pointerdown", (e) => {
    if (!e.isPrimary || e.button !== 0) return;
    block.setPointerCapture(e.pointerId);
    let ghost, target;
    const events = new AbortController();
    const listen = (name, fn) => block.addEventListener(name, fn, { signal: events.signal });
    listen("pointermove", (move) => {
      if (move.pointerId !== e.pointerId) return;
      if (!ghost && Math.hypot(move.clientX - e.clientX, move.clientY - e.clientY) < 7) return;
      if (!ghost) {
        ghost = block.cloneNode(true);
        ghost.classList.add("is-ghost");
        ghost.inert = true;
        ghost.style.width = block.offsetWidth + "px";
        block.closest(".island-game").append(ghost);
      }
      ghost.style.left = move.clientX + "px";
      ghost.style.top = move.clientY + "px";
      target = document.elementFromPoint(move.clientX, move.clientY)?.closest(".is-slot");
      slots.forEach((slot) => slot.classList.toggle("is-over", slot === target));
    });
    const end = (event) => {
      if (event.pointerId !== e.pointerId) return;
      events.abort();
      if (!ghost) return;
      ghost.remove();
      slots.forEach((slot) => slot.classList.remove("is-over"));
      if (event.type !== "pointerup") return;
      // Ignore only the synthetic click immediately following this drag.
      const skip = (click) => click.stopImmediatePropagation();
      block.addEventListener("click", skip, { capture: true, once: true });
      setTimeout(() => block.removeEventListener("click", skip, true), 0);
      if (slots.includes(target)) onDrop(slots.indexOf(target));
    };
    listen("pointerup", end);
    listen("lostpointercapture", end);
    listen("pointercancel", end);
  });
}

/**
 * Block buttons on top, numbered boxes below.
 *   kinds     block names, e.g. ["up", "right"]
 *   program   an array with one entry per box (null = empty); it is changed in place
 *   name      (kind) => the word printed on that block
 *   suggest   (box) => the block an empty box fills with when tapped (optional)
 */
export function slotDeck({ kinds, program, name, suggest, onChange = () => {} }) {
  let locked = false;
  const slots = [];
  const place = (kind, i) => {
    if (locked || i < 0) return;
    program[i] = kind;
    sfx.click();
    render();
    onChange();
  };
  const palette = h("div", { class: `is-palette n${kinds.length}` }, kinds.map((kind) => {
    const block = button(`is-piece ${kind}`, () => place(kind, program.indexOf(null)), art(kind), h("span", { dir: "auto" }, name(kind)));
    draggable(block, slots, (i) => place(kind, i));
    return block;
  }));
  program.forEach((_, i) => slots.push(button("is-slot", () => {
    if (program[i]) place(null, i);
    else if (suggest) place(suggest(i), i);
  })));
  const row = h("div", { class: `is-boxes n${program.length}`, dir: "ltr" }, slots);

  function render() {
    slots.forEach((slot, i) => {
      const kind = program[i];
      slot.className = "is-slot" + (kind ? ` is-piece ${kind}` : i === program.indexOf(null) ? " next" : "");
      slot.setAttribute("aria-label", `${i + 1}. ${kind ? t("remove", { word: name(kind) }) : t("tapSlot")}`);
      slot.replaceChildren(...(kind ? [art(kind), h("span", { dir: "auto" }, name(kind))] : [h("b", {}, String(i + 1))]));
    });
  }
  render();

  return {
    palette, row, slots, render,
    get full() { return program.every(Boolean); },
    lock(value) { locked = value; [...palette.children, ...slots].forEach((el) => { el.disabled = value; }); },
  };
}

const arrow = (turn) => `<path d="M4 12h15m-7-7 7 7-7 7" stroke-width="3.4" transform="rotate(${turn} 12 12)"/>`;
export const ART = Object.fromEntries(Object.entries({
  walk: arrow(0),
  right: arrow(0),
  down: arrow(90),
  left: arrow(180),
  up: arrow(270),
  say: '<path d="M5 18a8 8 0 0 1-2-6V9a7 7 0 0 1 7-6h5a7 7 0 0 1 7 7v2a7 7 0 0 1-7 6h-4l-5 3Z"/><path d="M8 11h.1m4 0h.1m4 0h.1" stroke-width="2.7"/>',
}).map(([key, paths]) => [key, `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${paths}</svg>`]));
