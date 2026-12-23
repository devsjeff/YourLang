// One level: Pip asks for something, the child taps, real Python runs, Pip does it.
import { app } from "../app.js";
import { ART } from "../game/kit.js";
import { h, icon } from "../lib/dom.js";
import { confetti } from "../lib/fx.js";
import { sfx } from "../lib/sound.js";
import { me } from "../lib/store.js";
import { LEVELS, PIECES, PLAYGROUND, STICKERS, WORLDS, levelById } from "./levels.js";
import { cardSeen, finish, sawCard, starsOf } from "./progress.js";
import { codeLines, holeCount, play } from "./run.js";
import { makeStage } from "./stage.js";
import { L, PRAISE, w } from "./text.js";
import { hush, say } from "./voice.js";

const PYTHON = /("[^"]*"|\b\d+\b|\b(?:for|in|if|else|def)\b|\b[A-Za-z_]\w*(?=\())/g;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let listening = null; // the one physical-keyboard listener

/** Colour a piece of Python so words, numbers and commands look different. */
export function paint(text) {
  return text.split(PYTHON).filter(Boolean).map((part) => {
    const kind = /^"/.test(part) ? "str" : /^\d+$/.test(part) ? "num" : /^(for|in|if|else|def)$/.test(part) ? "key" : /^[A-Za-z_]\w*$/.test(part) ? "fn" : "";
    // split() hands back the names before "(" too; anything else is punctuation and spaces
    return kind ? h("span", { class: `tk-${kind}`, text: part }) : document.createTextNode(part);
  });
}

const button = (cls, onclick, label, ...kids) => h("button", { class: cls, type: "button", onclick, "aria-label": label }, ...kids);

export function openLevel(id) { return new LevelScreen(id ? levelById(id) : PLAYGROUND); }

class LevelScreen {
  constructor(level) {
    this.level = level;
    this.world = WORLDS[level.world];
    this.target = level.mode === "type" ? level.solution.join("\n") : "";
    this.helped = false;
    this.fails = 0;
    this.guide = !!level.hand;
    this.build();
    this.fresh();
    listening?.abort();
    listening = new AbortController();
    document.addEventListener("keydown", (e) => this.key(e), { signal: listening.signal });
    if (level.teach && !cardSeen(this.world.id)) this.card();
    else this.ask(true);
  }

  get alive() { return this.root.isConnected; }

  // ---------------------------------------------------------------- the screen
  build() {
    const { level, world } = this;
    this.stage = makeStage(level, world);
    this.say = h("p", { class: "k-ask-text", role: "status" });
    this.code = h("div", { class: "k-code", dir: "ltr" });
    this.tray = h("div", { class: `k-tray ${level.mode === "type" ? "keys" : ""}`, dir: "ltr" });
    this.goButton = level.mode === "tap" ? null : button("k-go", () => this.run(), w("go"), icon("play"), h("span", { text: w("go") }));
    this.againButton = button("k-round", () => this.again(), w("again"), icon("refresh"));
    const dots = level.id ? h("div", { class: "k-dots", "aria-hidden": "true" },
      LEVELS.slice(level.world * 10, level.world * 10 + 10).map((l) => h("i", { class: l.id === level.id ? "here" : starsOf(l.id) ? "done" : "" }))) : h("div");
    this.root = h("div", { class: "kid k-play", style: `--sky:${world.sky};--ground:${world.ground}` },
      h("header", { class: "k-bar" },
        button("k-round", () => this.leave(() => app.kidMap(level.world)), w("map"), h("span", { class: "k-emoji", text: "🗺️" })),
        h("div", { class: "k-where" }, h("b", { text: level.id ? `${world.icon} ${w("level", level.id)}` : `🎪 ${w("playground")}` }), dots),
        level.free ? h("span", { class: "k-space" }) : button("k-round", () => this.help(), w("help"), h("span", { class: "k-emoji", text: "💡" }))),
      h("div", { class: "k-ask" },
        h("img", { src: "assets/pip.webp", alt: "" }),
        this.say,
        button("k-round", () => say(this.say.textContent), w("listen"), icon("speaker"))),
      h("main", { class: "k-main" }, this.stage.el,
        h("section", { class: "k-work" }, this.code, this.tray,
          h("div", { class: "k-actions" }, this.againButton, this.goButton))));
    document.getElementById("app").replaceChildren(this.root);
  }

  ask(aloud) {
    this.say.textContent = L(this.level.say);
    this.say.classList.remove("oops");
    if (aloud) say(this.say.textContent);
  }

  leave(next) { hush(); listening?.abort(); next(); }

  // ---------------------------------------------------------------- what the child has built
  fresh() {
    const { level } = this;
    this.busy = false;
    this.won = false;
    this.done = 0;          // tap mode: how many taps Pip has carried out
    this.seen = 0;          // tap mode: how many events have been shown
    this.typed = "";
    this.active = 0;        // fill mode: the hole the tray is for
    this.answer = level.mode === "tap" ? []
      : level.mode === "plan" ? (level.bug ? [...level.bug] : Array(level.slots).fill(null))
        : level.mode === "fill" ? Array(holeCount(level)).fill(null) : [];
    this.stage.reset();
    this.render();
  }

  again() {
    if (this.busy && this.level.mode !== "tap") return;
    sfx.click();
    hush();
    this.build();
    this.fresh();
    this.ask(false);
  }

  get ready() {
    if (this.level.mode === "plan") return this.answer.some(Boolean);
    if (this.level.mode === "fill") return this.answer.every((x) => x !== null);
    return this.typed === this.target;
  }

  lines() {
    if (this.level.mode === "type") return this.typed ? this.typed.split("\n") : [];
    return codeLines(this.level, this.answer);
  }

  // ---------------------------------------------------------------- drawing the code and the pieces
  render() {
    this.holes = [];
    this.planLines = [];
    this.lineEls = [];
    this.pieceEls = new Map();
    this.renderCode();
    this.renderTray();
    if (this.goButton) {
      this.goButton.disabled = this.busy || !this.ready;
      this.goButton.classList.toggle("ready", !this.busy && (this.level.mode === "plan" ? this.answer.every(Boolean) : this.ready));
    }
    if (this.guide && !this.busy && !this.won) this.point();
  }

  row(children, cls = "") {
    // one box for the whole line: directly in a flex row, the spaces that indent Python would vanish
    const li = h("li", { class: cls }, h("span", { class: "k-src" }, children));
    this.list.append(li);
    return li;
  }

  renderCode() {
    const { level, answer } = this;
    this.list = h("ol");
    if (level.mode === "tap") {
      for (const id of answer) this.lineEls.push(this.row(paint(PIECES[id].code)));
      if (!answer.length) this.list.append(h("li", { class: "k-empty", text: w("empty") }));
    } else if (level.mode === "plan") {
      for (const line of level.prelude || []) this.lineEls.push(this.row(paint(line || " "), "fixed"));
      answer.forEach((id, i) => {
        const line = id
          ? button("k-line", () => this.removeLine(i), `✕ ${PIECES[id].code}`, h("span", {}, paint(PIECES[id].code)), h("span", { class: "k-x", text: "✕" }))
          : button("k-line empty", () => {}, String(i + 1), h("span", { text: "…" }));
        this.planLines[i] = line;
        const li = this.row(line);
        if (id) this.lineEls.push(li);
      });
    } else if (level.mode === "fill") {
      let hole = 0;
      for (const text of level.code) {
        const parts = text.split("?");
        const nodes = [];
        parts.forEach((part, i) => {
          if (i) {
            const n = hole++;
            const value = answer[n];
            const gap = button(`k-hole${value !== null ? " full" : ""}${n === this.active && value === null ? " active" : ""}`,
              () => this.tapHole(n), `? ${n + 1}`, value === null ? "?" : paint(value));
            this.holes[n] = gap;
            nodes.push(gap);
          }
          nodes.push(...paint(part));
        });
        this.lineEls.push(this.row(nodes.length ? nodes : " "));
      }
    } else {
      const typed = this.typed.split("\n");
      this.target.split("\n").forEach((line, i) => {
        const have = i < typed.length ? typed[i] : "";
        const current = !this.won && i === typed.length - 1 && this.typed !== this.target;
        this.lineEls.push(this.row([h("span", { class: "k-typed" }, paint(have)), current ? h("span", { class: "k-caret" }) : null,
          h("span", { class: "k-ghost", text: line.slice(have.length) })]));
      });
    }
    this.code.replaceChildren(h("div", { class: "k-code-title" }, h("span", { text: "🐍" }), h("span", { text: w("python") })), this.list);
    this.code.classList.toggle("long", this.list.childElementCount > 5);
    // keep the line the child is working on in sight
    const here = level.mode === "tap" ? this.list.lastElementChild
      : this.holes[this.active]?.closest("li") || this.list.querySelector(".k-caret")?.closest("li");
    if (here) this.show(here);
  }

  /** Scroll the code box (never the page) until `li` is in it. */
  show(li) {
    const box = this.code.getBoundingClientRect();
    const line = li.getBoundingClientRect();
    if (line.bottom > box.bottom - 6) this.code.scrollTop += line.bottom - box.bottom + 6;
    else if (line.top < box.top + 4) this.code.scrollTop -= box.top + 4 - line.top;
  }

  piece(key, kids, onclick, label) {
    const el = button("k-piece", onclick, label, ...kids);
    this.pieceEls.set(key, el);
    return el;
  }

  renderTray() {
    const { level } = this;
    let pieces = [];
    if (level.mode === "tap" || level.mode === "plan") {
      pieces = level.pieces.map((id) => {
        const p = PIECES[id];
        const face = p.art ? h("span", { class: `k-face ${p.art}`, html: ART[p.art] }) : h("span", { class: "k-face", text: p.emoji });
        const el = this.piece(id, [face, h("b", { text: L(p.name) }), h("code", { text: p.code })], () => this.tapPiece(id), L(p.name));
        el.classList.add(`p-${id}`);
        return el;
      });
    } else if (level.mode === "fill") {
      const choices = level.holes[this.active] || [];
      pieces = choices.map((x) => this.piece(x.code, [
        x.icon ? h("span", { class: `k-face${/^●+$/.test(x.icon) ? " dots" : ""}`, text: x.icon }) : null,
        h("code", {}, paint(x.code))], () => this.tapChoice(x.code), x.code));
    } else {
      const needed = new Set(this.target.replace(/\n */g, ""));
      // a few spare letters on the short words, so there is something to look for
      const extra = needed.size < 10 ? "aeiost" : "";
      const keys = [...new Set([...needed, ...extra])].sort((a, b) => {
        const rank = (c) => (/[a-z]/i.test(c) ? 0 : /\d/.test(c) ? 1 : 2);
        return rank(a) - rank(b) || a.localeCompare(b);
      });
      pieces = keys.map((c) => this.piece(c, [h("code", { text: c === " " ? "␣" : c })], () => this.press(c), c === " " ? "space" : c));
    }
    this.tray.replaceChildren(...pieces);
    if (level.mode === "type" && this.typed !== this.target) this.pieceEls.get(this.target[this.typed.length])?.classList.add("glow");
  }

  // ---------------------------------------------------------------- the child taps
  tapPiece(id) {
    if (this.won) return;
    const piece = PIECES[id];
    if (this.level.mode === "tap") {
      if (this.answer.length > 40) return this.again();
      sfx.click();
      this.answer.push(id);
      if (!piece.code.startsWith("print")) say(L(piece.name), { pip: true });
      this.pump();
      return;
    }
    if (this.busy) return;
    const i = this.answer.indexOf(null);
    if (i < 0) { this.goButton.classList.add("ready"); return; }
    sfx.click();
    say(L(piece.name), { pip: true });
    this.answer[i] = id;
    this.stage.reset();
    this.ask(false);
    this.render();
  }

  removeLine(i) {
    if (this.busy || this.won) return;
    sfx.click();
    this.answer[i] = null;
    this.stage.reset();
    this.ask(false);
    this.render();
  }

  tapChoice(code) {
    if (this.busy || this.won) return;
    sfx.click();
    say(code.replace(/["()]+/g, " "), { pip: true });
    this.answer[this.active] = code;
    const next = this.answer.indexOf(null);
    if (next >= 0) this.active = next;
    this.stage.reset();
    this.ask(false);
    this.render();
  }

  tapHole(n) {
    if (this.busy || this.won) return;
    sfx.click();
    this.answer[n] = null;
    this.active = n;
    this.stage.reset();
    this.render();
  }

  press(c) {
    if (this.busy || this.won || this.level.mode !== "type" || this.typed === this.target) return;
    if (c !== this.target[this.typed.length]) {
      sfx.oops();
      const key = this.pieceEls.get(c);
      key?.classList.remove("no"); void key?.offsetWidth; key?.classList.add("no");
      return;
    }
    sfx.type();
    this.typed += c;
    // a finished line takes the Enter and the spaces for the next one by itself
    const auto = this.target.slice(this.typed.length).match(/^\n */);
    if (auto) this.typed += auto[0];
    this.render();
  }

  key(e) {
    if (!this.alive || this.won || e.ctrlKey || e.metaKey || e.altKey || document.querySelector(".k-over")) return;
    if (this.level.mode === "type" && e.key.length === 1) { e.preventDefault(); this.press(e.key === "'" ? '"' : e.key.toLowerCase()); return; }
    const id = { ArrowRight: "right", ArrowLeft: "left", ArrowUp: "up", ArrowDown: "down" }[e.key];
    if (id && this.level.pieces?.includes(id)) { e.preventDefault(); this.tapPiece(id); }
    else if (e.key === "Enter" && this.goButton && !this.goButton.disabled && e.target === document.body) this.run();
  }

  // ---------------------------------------------------------------- running it
  highlight(line) {
    this.lineEls.forEach((li, i) => li.classList.toggle("now", i === line - 1));
    const li = this.lineEls[line - 1];
    if (li) this.show(li);
  }

  /** Tap mode: carry out the taps one at a time, however fast they came. */
  async pump() {
    this.render();
    if (this.busy) return;
    this.busy = true;
    const stage = this.stage;
    while (this.done < this.answer.length && !this.won && this.stage === stage && this.alive) {
      const upto = this.answer.slice(0, this.done + 1);
      const result = await play(this.level, codeLines(this.level, upto).join("\n"));
      if (this.stage !== stage || !this.alive) return;
      const bumped = result.reason === "bump" || result.reason === "water";
      for (const event of result.events.slice(this.seen)) {
        this.highlight(event.line);
        await stage.apply(event);
        if (this.stage !== stage || !this.alive) return;
      }
      if (bumped) {
        this.answer.splice(this.done);
        this.fail(result.reason, false);
        break;
      }
      this.done += 1;
      this.seen = result.events.length;
      if (result.win) { this.busy = false; return this.win(); }
    }
    if (this.stage !== stage) return; // "Start again" was pressed: the new screen looks after itself
    this.busy = false;
    this.render();
  }

  async run() {
    if (this.busy || this.won || !this.ready) return;
    this.busy = true;
    hush();
    sfx.run();
    this.ask(false);
    this.stage.reset();
    this.render();
    const stage = this.stage;
    const result = await play(this.level, this.lines().join("\n"));
    await wait(200);
    for (const event of result.events) {
      if (this.stage !== stage || !this.alive) return;
      this.highlight(event.line);
      await stage.apply(event);
    }
    if (this.stage !== stage || !this.alive) return;
    this.highlight(0);
    if (result.win) { this.busy = false; return this.win(); }
    this.fail(result.reason, true);
    await wait(900);
    if (this.stage !== stage || !this.alive) return;
    this.busy = false;
    stage.reset();
    if (this.level.mode === "type") this.typed = "";
    this.render();
  }

  /** Nothing is ever lost: say what happened, and after two tries show the way. */
  fail(reason, counts) {
    if (counts || this.level.mode === "tap") this.fails += 1;
    if (this.fails >= 2) this.guide = true;
    this.say.textContent = w(reason) || w("wrong");
    this.say.classList.add("oops");
    say(this.say.textContent);
    if (counts) sfx.oops();
  }

  // ---------------------------------------------------------------- the pointing hand
  help() {
    if (this.won) return;
    sfx.click();
    this.helped = true;
    this.guide = true;
    say(L(this.level.say));
    if (!this.busy) this.render();
  }

  point() {
    this.root.querySelectorAll(".k-point").forEach((el) => el.classList.remove("k-point"));
    const { level, answer } = this;
    let target = null;
    if (level.mode === "tap") {
      const onTrack = answer.every((id, i) => id === level.solution[i]);
      target = onTrack ? this.pieceEls.get(level.solution[answer.length]) : this.againButton;
    } else if (level.mode === "plan") {
      const i = level.solution.findIndex((id, n) => answer[n] !== id);
      target = i < 0 ? this.goButton : answer[i] ? this.planLines[i] : this.pieceEls.get(level.solution[i]);
    } else if (level.mode === "fill") {
      const i = level.solution.findIndex((code, n) => answer[n] !== code);
      if (i < 0 || (level.many && this.ready)) target = this.goButton;
      else if (answer[i] !== null) target = this.holes[i];
      else if (i !== this.active) target = this.holes[i];
      else target = this.pieceEls.get(level.solution[i]);
    } else if (this.ready) target = this.goButton; // while typing, the next key glows instead
    target?.classList.add("k-point");
  }

  // ---------------------------------------------------------------- cards over the screen
  over(...children) {
    const box = h("div", { class: "k-card", role: "dialog", "aria-modal": "true" }, ...children);
    const shade = h("div", { class: "k-over" }, box);
    this.root.append(shade);
    box.querySelector(".k-go")?.focus({ preventScroll: true });
    return shade;
  }

  /** A new idea, shown once before the first level that uses it. */
  card() {
    const { teach } = this.world;
    const start = () => { sfx.pop(); sawCard(this.world.id); shade.remove(); this.ask(true); };
    const shade = this.over(
      h("div", { class: "k-big", text: teach.icon }),
      h("h2", { text: L(this.world.idea) }),
      h("pre", { class: "k-sample", dir: "ltr" }, paint(teach.code)),
      h("p", { text: L(teach.say) }),
      h("div", { class: "k-actions" },
        button("k-round", () => say(L(teach.say)), w("listen"), icon("speaker")),
        button("k-go", start, w("tryIt"), h("span", { text: w("tryIt") }), icon("next"))));
    this.ask(false);
    say(L(teach.say));
  }

  async win() {
    const { level, world } = this;
    this.won = true;
    this.render();
    const stars = this.fails || this.helped ? 2 : 3;
    const first = finish(level.id, stars);
    sfx.win();
    confetti();
    this.stage.cheer();
    if (level.launch) await this.stage.launch();
    await wait(650);
    if (!this.alive) return;

    const praise = L(PRAISE[level.id % PRAISE.length]);
    const last = level.id === LEVELS.length;
    const worldDone = level.spot === 9;
    const note = level.note ? L(level.note) : "";
    const next = last ? () => app.kidMap(level.world) : () => app.level(level.id + 1);
    this.over(
      h("div", { class: "k-stars", "aria-label": `${stars} / 3` }, [1, 2, 3].map((n) => h("span", { class: n <= stars ? "" : "off", text: "⭐" }))),
      last ? this.certificate() : [
        h("div", { class: "k-sticker", text: STICKERS[level.id - 1] }),
        first ? h("small", { text: w("newSticker") }) : null,
        h("h2", { text: worldDone ? `🏆 ${w("done", L(world.name))}` : praise }),
      ],
      note ? h("p", { class: "k-note", text: note }) : null,
      worldDone && !last ? h("p", { class: "k-coming", text: `${WORLDS[level.world + 1].icon} ${L(WORLDS[level.world + 1].name)}` }) : null,
      h("div", { class: "k-actions" },
        button("k-round", () => this.again(), w("replay"), icon("refresh")),
        button("k-go ready", () => this.leave(next), w(last ? "map" : worldDone ? "nextWorld" : "next"),
          h("span", { text: w(last ? "map" : worldDone ? "nextWorld" : "next") }), icon("next"))));
    say([praise, note].filter(Boolean).join(" "));
  }

  certificate() {
    const name = h("input", { class: "k-name", value: me.name, maxlength: "30", placeholder: w("certName"), "aria-label": w("certName"), dir: "auto" });
    name.addEventListener("input", () => { me.name = name.value; });
    return h("div", { class: "k-cert" }, h("div", { class: "k-big", text: "🎓" }), h("h2", { text: w("cert") }), name,
      h("p", { text: w("certText") }), button("k-round wide", () => window.print(), w("certPrint"), h("span", { text: `🖨️ ${w("certPrint")}` })));
  }
}
