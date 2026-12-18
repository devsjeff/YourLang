// The drag-and-drop block editor. Tap a block to add it, or drag it into place.
// Drag a block out of the list to throw it away. Every block is really a line of Python.
import { sfx } from "../lib/sound.js";
import { h, ico, toast } from "../lib/dom.js";
import { t } from "../lib/strings.js";
import { countBlocks } from "./world.js";

const LABEL = { walk: "blkWalk", left: "blkLeft", right: "blkRight", repeat: "blkRepeat", say: "blkSay" };

export class BlockEditor {
  /** opts: {allowed: ["walk",...], max, onChange(prog)} */
  constructor({ allowed, max = 99, onChange = () => {} }) {
    this.allowed = allowed;
    this.max = max;
    this.onChange = onChange;
    this.prog = [];
    this.active = this.prog;
    this.drag = null;

    this.listEl = h("div", { class: "bk-list root" });
    this.counter = h("span", { class: "bk-count" });
    this.trash = h("button", { class: "bk-trash", type: "button", "aria-label": t("blkReset"), onclick: () => this.clear() }, h("span", { html: ico("trash") }), h("span", { text: t("blkReset") }));
    this.work = h("div", { class: "bk-work" },
      h("div", { class: "bk-hat" }, h("span", { html: ico("play") }), t("blkStart")),
      this.listEl);
    this.palette = h("div", { class: "bk-palette", "aria-label": t("tapAdd") },
      allowed.map((kind) => this.paletteBlock(kind)));
    this.el = h("div", { class: "bk" },
      h("div", { class: "bk-bar" }, this.counter, this.trash),
      this.work, this.palette);
    this.render();
  }

  get used() { return countBlocks(this.prog); }

  setProgram(list) {
    this.prog = JSON.parse(JSON.stringify(list));
    this.active = this.prog;
    this.render();
    this.onChange(this.prog);
  }

  clear() {
    if (!this.prog.length) return;
    this.prog = [];
    this.active = this.prog;
    sfx.pop();
    this.render();
    this.onChange(this.prog);
  }

  newBlock(kind) {
    if (kind === "repeat") return { k: "repeat", n: 3, body: [] };
    if (kind === "say") return { k: "say", text: t("sayText") };
    return { k: kind };
  }

  // ---------------------------------------------------------------- the palette
  paletteBlock(kind) {
    const el = h("button", { class: `blk k-${kind} pal`, type: "button", "data-kind": kind, "aria-label": `${t(LABEL[kind])}` },
      h("span", { class: "ic", html: this.glyph(kind) }), h("span", { text: t(LABEL[kind]) }));
    el.addEventListener("pointerdown", (e) => this.begin(e, el, { kind, from: null }));
    el.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); this.add(kind); } });
    return el;
  }

  glyph(kind) {
    const g = {
      walk: '<path d="M12 20V5M6 11l6-6 6 6"/>',
      left: '<path d="M9 18H14a5 5 0 0 0 0-10H6M10 4L5.500 8 10 12"/>',
      right: '<path d="M15 18H10a5 5 0 0 1 0-10h8M14 4l4.500 4-4.500 4"/>',
      repeat: '<path d="M17 3l3 3-3 3M20 6H9a5 5 0 0 0-5 5M7 21l-3-3 3-3M4 18h11a5 5 0 0 0 5-5"/>',
      say: '<path d="M4 5h16v11H11l-5 4v-4H4z"/>',
    }[kind];
    return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${g}</svg>`;
  }

  // ---------------------------------------------------------------- changing the program
  add(kind, list = this.active, index = list.length) {
    if (this.used + 1 > this.max) { this.tooMany(); return false; }
    list.splice(index, 0, this.newBlock(kind));
    sfx.pop();
    this.changed();
    return true;
  }

  tooMany() {
    sfx.oops();
    toast(t("tooMany"));
    this.counter.classList.remove("shake"); void this.counter.offsetWidth; this.counter.classList.add("shake");
  }

  changed() {
    this.render();
    this.onChange(this.prog);
  }

  // ---------------------------------------------------------------- drawing the list
  render() {
    if (!this.contains(this.prog, this.active)) this.active = this.prog;
    this.listEl.replaceChildren(...this.renderList(this.prog, true));
    this.counter.textContent = this.max < 99 ? t("maxBlocks", { used: this.used, max: this.max }) : t("beachN", { n: this.used });
    this.counter.hidden = this.max >= 99;
    this.counter.classList.toggle("full", this.used >= this.max);
    for (const b of this.palette.children) b.classList.toggle("off", this.used >= this.max);
    this.trash.hidden = this.prog.length === 0;
  }

  contains(list, target) {
    if (list === target) return true;
    return list.some((b) => b.k === "repeat" && this.contains(b.body, target));
  }

  renderList(list, root = false) {
    const out = [];
    const slot = (i) => {
      const s = h("div", { class: "slot" });
      s._list = list; s._index = i;
      return s;
    };
    list.forEach((block, i) => { out.push(slot(i), this.renderBlock(block, list)); });
    out.push(slot(list.length));
    if (!list.length) out.push(h("div", { class: "bk-empty", text: root ? t("tapAdd") : "" }));
    return out;
  }

  renderBlock(block, parent) {
    const del = h("button", { class: "bk-x", type: "button", "aria-label": t("delBlock"), onclick: (e) => { e.stopPropagation(); parent.splice(parent.indexOf(block), 1); sfx.click(); this.changed(); } }, "×");
    const head = h("div", { class: "blk-head" }, h("span", { class: "ic", html: this.glyph(block.k) }), h("span", { class: "nm", text: t(LABEL[block.k]) }));
    let el;
    if (block.k === "repeat") {
      const inner = h("div", { class: `bk-list inner${this.active === block.body ? " active" : ""}` }, ...this.renderList(block.body));
      inner.addEventListener("pointerdown", (e) => { if (e.target === inner || e.target.classList.contains("bk-empty")) { this.active = block.body; this.render(); } });
      const stepper = h("span", { class: "stepper" },
        h("button", { type: "button", "aria-label": "−", onclick: (e) => { e.stopPropagation(); block.n = Math.max(1, block.n - 1); sfx.click(); this.changed(); } }, "−"),
        h("b", { text: String(block.n) }),
        h("button", { type: "button", "aria-label": "+", onclick: (e) => { e.stopPropagation(); block.n = Math.min(12, block.n + 1); sfx.click(); this.changed(); } }, "+"),
        h("span", { text: t("blkTimes") }));
      head.append(stepper);
      el = h("div", { class: "blk k-repeat placed" }, h("div", { class: "blk-row" }, head, del), inner, h("div", { class: "blk-foot" }));
    } else if (block.k === "say") {
      const input = h("input", { class: "say-in", value: block.text, maxlength: "24", "aria-label": t("blkSay"), spellcheck: "false" });
      input.addEventListener("input", () => { block.text = input.value; this.onChange(this.prog); });
      input.addEventListener("pointerdown", (e) => e.stopPropagation());
      head.append(input);
      el = h("div", { class: "blk k-say placed" }, h("div", { class: "blk-row" }, head, del));
    } else {
      el = h("div", { class: `blk k-${block.k} placed` }, h("div", { class: "blk-row" }, head, del));
    }
    el._block = block; el._parent = parent;
    el.addEventListener("pointerdown", (e) => {
      if (e.target.closest("button, input")) return;
      this.begin(e, el, { block, from: parent });
    });
    return el;
  }

  // ---------------------------------------------------------------- dragging
  begin(e, el, info) {
    if (e.button > 0) return;
    this.drag = { ...info, el, x0: e.clientX, y0: e.clientY, moved: false, ghost: null, target: null, id: e.pointerId };
    const move = (ev) => this.move(ev);
    const up = (ev) => { window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); window.removeEventListener("pointercancel", up); this.end(ev); };
    window.addEventListener("pointermove", move, { passive: false });
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
  }

  move(e) {
    const d = this.drag;
    if (!d) return;
    if (!d.moved) {
      if (Math.hypot(e.clientX - d.x0, e.clientY - d.y0) < 7) return;
      d.moved = true;
      const kind = d.kind || d.block.k;
      d.ghost = h("div", { class: `blk k-${kind} ghost` }, h("span", { class: "ic", html: this.glyph(kind) }), h("span", { text: t(LABEL[kind]) }));
      document.body.append(d.ghost);
      this.el.classList.add("dragging");
      d.el.classList.add("lifted");
      sfx.click();
    }
    e.preventDefault();
    d.ghost.style.transform = `translate(${e.clientX - 40}px, ${e.clientY - 24}px)`;
    // the nearest drop spot within reach, never inside the block being moved
    let best = null, bestDist = 56;
    for (const s of this.listEl.querySelectorAll(".slot")) {
      if (d.block && d.el.contains(s)) continue;
      const r = s.getBoundingClientRect();
      const inside = e.clientX > r.left - 40 && e.clientX < r.right + 40;
      const dist = Math.abs(e.clientY - (r.top + r.height / 2));
      if (inside && dist < bestDist) { best = s; bestDist = dist; }
    }
    if (d.target !== best) {
      d.target?.classList.remove("hot");
      best?.classList.add("hot");
      d.target = best;
    }
  }

  end(e) {
    const d = this.drag;
    this.drag = null;
    if (!d) return;
    d.ghost?.remove();
    this.el.classList.remove("dragging");
    d.el.classList.remove("lifted");
    d.target?.classList.remove("hot");
    if (!d.moved) { if (d.kind) this.add(d.kind); return; }   // a tap on the palette
    if (d.target) {
      const list = d.target._list;
      let index = d.target._index;
      if (d.kind) { this.add(d.kind, list, index); return; }
      const from = d.from;
      const old = from.indexOf(d.block);
      from.splice(old, 1);
      if (from === list && old < index) index -= 1;
      list.splice(index, 0, d.block);
      sfx.pop();
      this.changed();
    } else if (d.block) {
      // dropped away from the list: throw it away
      const r = this.work.getBoundingClientRect();
      const outside = e.clientY < r.top - 10 || e.clientY > r.bottom + 10 || e.clientX < r.left - 10 || e.clientX > r.right + 10;
      if (outside) { d.from.splice(d.from.indexOf(d.block), 1); sfx.click(); this.changed(); }
    }
  }
}

