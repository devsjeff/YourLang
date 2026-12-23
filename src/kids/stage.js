// What the child watches: Pip on a map of squares, or Pip on a little stage with a friend.
// It plays the events that run.js got from the real Python program, one after another.
import { h } from "../lib/dom.js";
import { sfx } from "../lib/sound.js";
import { parseMap } from "./run.js";
import { say } from "./voice.js";

const ITEMS = { "*": "⭐", a: "🍎" };
// pen colour names, made bright enough to see on the dark drawing floor
const INK = { "": "#ffffff", white: "#ffffff", red: "#ff5d62", orange: "#ff9f1c", yellow: "#ffd60a", green: "#3ddc84", blue: "#4cc9f0", pink: "#ff70a6", purple: "#b388ff" };
export const inkColour = (name) => INK[name] ?? name;

const svg = (tag, attrs = {}) => {
  const el = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  return el;
};

/** One drawing command as an SVG shape. Python's y goes up, the screen's goes down. */
function shape(s) {
  const colour = inkColour(s.c);
  if (s.op === "line") return svg("line", { x1: s.x1, y1: -s.y1, x2: s.x2, y2: -s.y2, stroke: colour, "stroke-width": s.w + 2, "stroke-linecap": "round", pathLength: 1 });
  if (s.op === "circle") return svg("circle", { cx: s.x, cy: -s.y, r: s.r, fill: "none", stroke: colour, "stroke-width": s.w + 2 });
  if (s.op === "dot") return svg("circle", { cx: s.x, cy: -s.y, r: s.r, fill: colour });
  return null;
}

/** A square window on the drawing that holds all of it, with room around. */
function frame(strokes, least) {
  let lo = { x: -least, y: -least }, hi = { x: least, y: least };
  const see = (x, y, r = 0) => {
    lo = { x: Math.min(lo.x, x - r), y: Math.min(lo.y, -y - r) };
    hi = { x: Math.max(hi.x, x + r), y: Math.max(hi.y, -y + r) };
  };
  for (const s of strokes) {
    if (s.op === "line") { see(s.x1, s.y1); see(s.x2, s.y2); }
    else if (s.op === "circle" || s.op === "dot") see(s.x, s.y, s.r);
  }
  const size = Math.max(hi.x - lo.x, hi.y - lo.y) + 60;
  return `${(lo.x + hi.x - size) / 2} ${(lo.y + hi.y - size) / 2} ${size} ${size}`;
}
const ACT_EMOJI = { jump: "✨", clap: "👏", spin: "🌀" };
const ROCK = `<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M5 31c-2-9 3-18 11-20 8-3 17 1 19 9 2 5 1 9-2 11z" fill="#9aa3b5" stroke="#26204d" stroke-width="2.5" stroke-linejoin="round"/><path d="M13 17c3-3 7-4 10-3" fill="none" stroke="#fff" stroke-width="2.5" stroke-linecap="round" opacity=".7"/></svg>`;

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const restart = (el, cls) => { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); };
const pipImg = () => h("img", { src: "assets/pip.webp", alt: "Pip", draggable: "false" });

export function makeStage(level, world) {
  const grid = level.map ? parseMap(level.map) : null;
  const drawing = level.stage === "draw" || level.stage === "studio";
  const el = h("div", { class: `k-stage ${world.id} ${drawing ? "k-ondraw" : grid ? "k-onmap" : "k-onshow"}`, style: `--sky:${world.sky};--ground:${world.ground}`, dir: "ltr" },
    (world.deco || []).map((d) => h("span", { class: "k-deco", "aria-hidden": "true", text: d })));
  const bubble = h("div", { class: "k-speech", hidden: true, "aria-live": "polite" });
  const boxes = h("div", { class: "k-boxes-row" });
  const pip = h("div", { class: "k-actor" }, h("div", { class: "k-actor-body" }, pipImg()), h("span", { class: "k-burst" }));
  const items = new Map();
  let friend = null, board = null;

  const friendEl = () => h("div", { class: "k-friend" },
    level.want ? h("span", { class: "k-want", text: level.want }) : null,
    h("span", { class: "k-friend-face", text: level.friend }));

  // a drawing floor: the faint picture to copy, the child's lines, and a pen that shows which way it faces
  let canvas, guides, ink, pen;
  if (drawing) {
    canvas = svg("svg", { viewBox: "-140 -140 280 280", role: "img", "aria-label": "drawing" });
    guides = svg("g", { class: "k-guide" });
    ink = svg("g", { class: "k-ink" });
    pen = svg("g", { class: "k-pen" });
    pen.append(svg("path", { d: "M17 0 L-9 -11 L-4 0 L-9 11 Z" }));
    canvas.append(guides, ink, pen);
    el.append(canvas, bubble, boxes);
  } else if (grid) {
    board = h("div", { class: "k-grid", style: `--w:${grid.w};--h:${grid.h}` });
    for (let y = 0; y < grid.h; y++) {
      for (let x = 0; x < grid.w; x++) {
        const key = `${x},${y}`;
        const tile = h("div", { class: `k-tile${(x + y) % 2 ? " alt" : ""}${grid.water.has(key) ? " water" : ""}`, style: `grid-column:${x + 1};grid-row:${y + 1}` });
        if (grid.rocks.has(key)) tile.append(h("span", { class: "k-rock", html: ROCK }));
        if (grid.water.has(key)) tile.append(h("span", { class: "k-wave", text: "〰️" }));
        if (grid.items.has(key)) {
          const item = h("span", { class: "k-item", text: ITEMS[grid.items.get(key)] || "⭐" });
          items.set(key, item);
          tile.append(item);
        }
        if (grid.friend && grid.friend.x === x && grid.friend.y === y) {
          friend = h("span", { class: "k-goal", text: level.friend || "🚩" });
          tile.append(friend);
        }
        board.append(tile);
      }
    }
    board.append(pip);
    el.append(board, bubble, boxes);
  } else {
    friend = level.friend ? friendEl() : null;
    el.append(
      level.items ? h("div", { class: "k-items", text: level.items }) : h("div"),
      h("div", { class: "k-sayrow" }, bubble),
      h("div", { class: "k-cast" }, pip, friend),
      boxes);
  }
  if (level.weather) {
    const drop = { rain: "💧", snow: "❄️", sun: "☀️" }[level.weather];
    el.append(h("div", { class: `k-weather ${level.weather}`, "aria-hidden": "true" },
      Array.from({ length: level.weather === "sun" ? 1 : 14 }, (_, i) => h("i", { style: `--i:${i}`, text: drop }))));
  }

  const place = (x, y) => { pip.style.setProperty("--x", x); pip.style.setProperty("--y", y); };
  const point = (x, y, heading) => pen.setAttribute("transform", `translate(${x} ${-y}) rotate(${-heading})`);
  let spot = { x: 0, y: 0, a: 90 };
  const boxEls = new Map();

  function reset() {
    if (drawing) { ink.replaceChildren(); spot = { x: 0, y: 0, a: 90 }; point(0, 0, 90); }
    if (grid) place(grid.start.x, grid.start.y);
    pip.className = "k-actor";
    bubble.hidden = true;
    bubble.replaceChildren();
    boxes.replaceChildren();
    boxEls.clear();
    for (const item of items.values()) item.classList.remove("got");
    friend?.classList.remove("happy", "launch");
  }

  function setBox(name, value) {
    let box = boxEls.get(name);
    if (!box) {
      box = h("div", { class: "k-var" });
      boxEls.set(name, box);
      boxes.append(box);
    }
    const list = Array.isArray(value), pairs = value?.pairs;
    box.classList.toggle("train", list);
    box.classList.toggle("dict", !!pairs);
    box.replaceChildren(
      h("div", { class: "k-var-values" }, pairs
        ? pairs.map(([k, v]) => h("div", { class: "k-pair" }, h("span", { text: k }), h("i", { text: "→" }), h("span", { class: "k-wagon", text: v })))
        : list
          ? [h("span", { class: "k-engine", text: "🚂" }), value.map((v) => h("span", { class: "k-wagon", text: v }))]
          : h("span", { class: "k-wagon", text: value })),
      h("b", { text: name }));
    restart(box, "pop");
  }

  /** Show one event. Resolves when Pip has finished doing it. `ms` paces the drawing. */
  async function apply(event, ms = 220) {
    if (event.k === "draw") {
      if (!drawing) return;
      const s = event.cmd;
      const mark = shape(s);
      if (mark) { ink.append(mark); mark.style.animationDuration = `${ms}ms`; }
      if (s.op === "line") spot = { x: s.x2, y: s.y2, a: s.a };
      else if (s.op === "move") spot = { x: s.x, y: s.y, a: s.a };
      else if (s.op === "turn") spot = { ...spot, a: s.a };
      point(spot.x, spot.y, spot.a);
      if (ms > 40) { if (s.op === "line") sfx.type(); await wait(ms); }
      else if (ink.childElementCount % 6 === 0) await wait(16);
    } else if (event.k === "ask") {
      bubble.hidden = false;
      bubble.append(h("span", { class: "k-word", text: event.text }), h("span", { class: "k-word you", text: event.answer }));
      await say(event.text);
    } else if (event.k === "move") {
      if (event.dir === "left") pip.classList.add("back");
      if (event.dir === "right") pip.classList.remove("back");
      place(event.x, event.y);
      restart(pip, "hop");
      sfx.step();
      await wait(380);
    } else if (event.k === "bump") {
      pip.dataset.toward = event.dir;
      restart(pip, "bump");
      sfx.oops();
      pip.querySelector(".k-burst").textContent = event.water ? "💦" : "💫";
      restart(pip, "burst");
      await wait(620);
    } else if (event.k === "take") {
      items.get(`${event.x},${event.y}`)?.classList.add("got");
      sfx.pop();
      await wait(220);
    } else if (event.k === "act") {
      restart(pip, `do-${event.name}`);
      pip.querySelector(".k-burst").textContent = ACT_EMOJI[event.name];
      restart(pip, "burst");
      if (event.name === "jump") sfx.pop();
      else if (event.name === "clap") { sfx.step(); setTimeout(sfx.step, 140); }
      else sfx.run();
      await wait(650);
    } else if (event.k === "say") {
      bubble.hidden = false;
      const word = h("span", { class: "k-word", text: event.text });
      bubble.append(word);
      while (bubble.childElementCount > 6) bubble.firstChild.remove();
      restart(pip, "talk");
      friend?.classList.add("happy");
      await say(event.text, { pip: true });
      await wait(120);
    } else if (event.k === "box") {
      setBox(event.name, event.value);
      sfx.click();
      await wait(550);
    }
  }

  /** The picture to copy, shown faintly. */
  function guide(strokes, least = 60) {
    if (!drawing) return;
    canvas.setAttribute("viewBox", frame(strokes, least));
    guides.replaceChildren(...strokes.map(shape).filter(Boolean));
  }
  /** Free drawing has nothing to copy: only make room for what is about to be drawn. */
  const fit = (strokes) => canvas?.setAttribute("viewBox", frame(strokes, 140));

  reset();
  return {
    el, reset, apply, guide, fit,
    cheer: () => { restart(pip, "cheer"); friend?.classList.add("happy"); },
    async launch() { friend?.classList.add("launch"); sfx.run(); await wait(1300); },
  };
}
