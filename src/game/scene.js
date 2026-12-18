// The beach: a grid with grass, rocks, stars and a flag, and Pip walking on it.
import { sfx } from "../lib/sound.js";
import { h } from "../lib/dom.js";
import { pipSvg } from "../lib/mascot.js";
import { parseLevel } from "./world.js";

const ROCK = `<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M5 31c-2-9 3-18 11-20 8-3 17 1 19 9 2 5 1 9-2 11z" fill="#9aa3b5" stroke="#26204d" stroke-width="2.5" stroke-linejoin="round"/><path d="M13 17c3-3 7-4 10-3" fill="none" stroke="#fff" stroke-width="2.5" stroke-linecap="round" opacity=".7"/></svg>`;
const STAR = `<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M20 4l4.8 10 10.7 1.4-7.9 7.4 2 10.8L20 28.300 10.400 33.600l2-10.800L4.500 15.400 15.200 14z" fill="#ffc933" stroke="#26204d" stroke-width="2.5" stroke-linejoin="round"/></svg>`;
const FLAG = `<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M11 36V5" stroke="#26204d" stroke-width="3" stroke-linecap="round"/><path d="M12 6c7-3 11 3 18 0v13c-7 3-11-3-18 0z" fill="#ff6a55" stroke="#26204d" stroke-width="2.5" stroke-linejoin="round"/><ellipse cx="11" cy="36" rx="7" ry="2.500" fill="#26204d" opacity=".25"/></svg>`;

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

export class Scene {
  constructor(level, { small = false } = {}) {
    this.level = level;
    this.grid = parseLevel(level);
    this.token = 0;
    const { w, h: rows } = this.grid;
    this.board = h("div", { class: "board", style: `--w:${w};--h:${rows}` });
    this.tiles = h("div", { class: "tiles" });
    this.bubble = h("div", { class: "say", hidden: true });
    this.sprite = h("div", { class: "pip-sprite", html: pipSvg("idle") });
    this.pip = h("div", { class: "pip-actor" }, this.bubble, this.sprite, h("i", { class: "face" }));
    this.items = new Map();
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < w; x++) {
        const tile = h("div", { class: `tile ${(x + y) % 2 ? "b" : "a"}`, style: `grid-column:${x + 1};grid-row:${y + 1}` });
        const key = `${x},${y}`;
        if (this.grid.rocks.has(key)) tile.append(h("span", { class: "thing rock", html: ROCK }));
        if (this.grid.stars.has(key)) { const s = h("span", { class: "thing star", html: STAR }); this.items.set(key, s); tile.append(s); }
        if (this.grid.flag && this.grid.flag.x === x && this.grid.flag.y === y) tile.append(h("span", { class: "thing flag", html: FLAG }));
        this.tiles.append(tile);
      }
    }
    this.board.append(this.tiles, this.pip);
    this.el = h("div", { class: `scene${small ? " small" : ""}` }, this.board);
    this.ro = new ResizeObserver(() => this.fit());
    this.ro.observe(this.el);
    this.reset();
  }

  /** Size the squares to the space we have. */
  fit() {
    const box = this.el.getBoundingClientRect();
    if (!box.width) return;
    const wide = window.innerWidth >= 860;
    const room = Math.max(160, window.innerHeight * (this.el.classList.contains("small") ? 0.26 : wide ? 0.6 : 0.36));
    const cell = Math.floor(Math.min((box.width - 14) / this.grid.w, room / this.grid.h, wide ? 120 : 92));
    this.board.style.setProperty("--cell", `${Math.max(28, cell)}px`);
  }

  destroy() { this.token += 1; this.ro.disconnect(); }

  place(x, y, d) {
    this.pip.style.setProperty("--px", x);
    this.pip.style.setProperty("--py", y);
    this.pip.dataset.d = String(d);
  }

  /** Back to the start, with every star in place. */
  reset() {
    this.token += 1;
    const { start, dir } = this.grid;
    this.pip.classList.add("jump");
    this.place(start.x, start.y, dir);
    this.bubble.hidden = true;
    for (const [key, el] of this.items) { el.classList.remove("got"); el.hidden = false; void key; }
    this.sprite.innerHTML = pipSvg("idle");
    setTimeout(() => this.pip.classList.remove("jump"), 20);
    this.fit();
  }

  mood(m) { this.sprite.innerHTML = pipSvg(m); }

  /** Play the frames one at a time. Resolves when finished, or at once if reset in the meantime. */
  async play(frames, { pace = 1 } = {}) {
    const token = ++this.token;
    const ok = () => token === this.token;
    for (const f of frames) {
      if (!ok()) return false;
      if (f.k === "move") {
        this.place(f.x, f.y, f.d);
        this.pip.classList.remove("hop"); void this.pip.offsetWidth; this.pip.classList.add("hop");
        sfx.step();
        await wait(300 * pace);
        if (f.star) { const el = this.items.get(`${f.x},${f.y}`); el?.classList.add("got"); sfx.pop(); await wait(160 * pace); }
      } else if (f.k === "turn") {
        this.place(f.x, f.y, f.d);
        sfx.click();
        await wait(230 * pace);
      } else if (f.k === "bump") {
        this.place(f.x, f.y, f.d);
        this.pip.classList.remove("bump"); void this.pip.offsetWidth; this.pip.classList.add("bump");
        this.mood("oops");
        sfx.oops();
        await wait(520 * pace);
      } else if (f.k === "say") {
        this.bubble.textContent = f.text;
        this.bubble.hidden = false;
        sfx.ask();
        await wait(Math.min(1800, 700 + f.text.length * 60) * pace);
        if (ok()) this.bubble.hidden = true;
      }
    }
    return ok();
  }
}
