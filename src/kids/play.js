// One level: Pip asks for something, the child taps, real Python runs, Pip does it.
import { app } from "../app.js";
import { ART } from "../game/kit.js";
import { h, icon } from "../lib/dom.js";
import { confetti } from "../lib/fx.js";
import { sfx } from "../lib/sound.js";
import { me } from "../lib/store.js";
import { LEVELS, PIECES, PLAYGROUND, STICKERS, WORLDS, levelById } from "./levels.js";
import { cardSeen, finish, sawCard, solved, starsOf } from "./progress.js";
import { codeLines, holeCount, inkOf, picture, play } from "./run.js";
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
/** A level made on the spot (the puzzle gym). */
export function openPuzzle(level) { return new LevelScreen(level); }

class LevelScreen {
  constructor(level) {
    this.level = level;
    this.world = WORLDS[level.world];
    this.target = level.mode === "type" ? level.solution.join("\n") : "";
    this.helped = false;
    this.fails = 0;
    this.guide = !!level.hand;
    this.art = level.stage === "draw" ? picture(level) : null; // the picture to copy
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
    const stage = this.stage;
    this.art?.then((strokes) => stage.guide(strokes));
    this.say = h("p", { class: "k-ask-text", role: "status" });
    this.code = h("div", { class: "k-code", dir: "ltr" });
    this.tray = h("div", { class: `k-tray ${level.mode === "type" ? "keys" : ""}`, dir: "ltr" });
    this.goButton = level.mode === "tap" ? null : button("k-go", () => this.run(), w("go"), icon("play"), h("span", { text: w("go") }));
    this.againButton = button("k-round", () => this.again(), w("again"), icon("refresh"));
    const title = level.practice ? `🧩 ${w("puzzle", level.number)}` : level.id ? `${world.icon} ${w("level", level.id)}` : `🎪 ${w("playground")}`;
    const dots = level.id ? h("div", { class: "k-dots", "aria-hidden": "true" },
      LEVELS.slice(level.world * 10, level.world * 10 + 10).map((l) => h("i", { class: l.id === level.id ? "here" : starsOf(l.id) ? "done" : "" }))) : h("div");
    this.root = h("div", { class: "kid k-play", style: `--sky:${world.sky};--ground:${world.ground}` },
      h("header", { class: "k-bar" },
        button("k-round", () => this.leave(() => app.kidMap(level.world)), w("map"), h("span", { class: "k-emoji", text: "🗺️" })),
        h("div", { class: "k-where" }, h("b", { text: title }), dots),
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

  get task() { return L(this.level.say).replace("{n}", this.level.n); }

  ask(aloud) {
    this.say.textContent = this.task;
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
    this.badLine = 0;       // the line a mistake was found on
    this.active = level.mode === "fix" ? -1 : 0; // the hole (or wrong line) the tray is for
    this.answer = level.mode === "tap" ? []
      : level.mode === "plan" ? (level.bug ? [...level.bug] : Array(level.slots).fill(null))
        : level.mode === "fill" ? Array(holeCount(level)).fill(null)
          : level.mode === "fix" ? [null, null] : [];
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
    if (this.level.mode === "fix") return true; // running the broken code is how you find the bug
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
      const complete = this.level.mode === "plan" ? this.answer.every(Boolean) : this.level.mode === "fix" ? this.answer[1] !== null : this.ready;
      this.goButton.classList.toggle("ready", !this.busy && complete);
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
    } else if (level.mode === "fix") {
      codeLines(level, answer).forEach((text, i) => {
        const line = button(`k-line${this.active === i ? " picked" : ""}${answer[0] === i ? " swapped" : ""}`,
          () => this.tapLine(i), `${i + 1}: ${text}`, h("span", {}, paint(text || " ")));
        this.planLines[i] = line;
        this.lineEls.push(this.row(line));
      });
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
    this.lineEls[this.badLine - 1]?.classList.add("bad");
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
    } else if (level.mode === "fix") {
      // a line that starts four spaces in (inside a loop) wears an arrow, or the two would look alike
      pieces = level.choices.map((x) => {
        const el = this.piece(x.code, [h("code", {}, x.code.startsWith("    ") ? "⇥ " : null, paint(x.code.trim()))], () => this.tapFix(x.code), x.code);
        el.classList.add("line");
        return el;
      });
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

  tapLine(i) {
    if (this.busy || this.won) return;
    sfx.click();
    this.active = i;
    if (this.answer[0] !== i) this.answer = [null, null];
    this.badLine = 0;
    this.stage.reset();
    this.ask(false);
    this.render();
  }

  tapFix(code) {
    if (this.busy || this.won) return;
    if (this.active < 0) {
      sfx.oops();
      this.say.textContent = w("pickLine");
      say(this.say.textContent);
      return;
    }
    sfx.click();
    this.answer = [this.active, code];
    this.badLine = 0;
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
      const goal = this.art ? inkOf(await this.art) : null;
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
      // a line drawn where the picture has none: say so now, not after ten more taps
      if (goal && [...inkOf(result.strokes)].some((dot) => !goal.has(dot))) { this.fail("shape", false); break; }
    }
    if (this.stage !== stage) return; // "Start again" was pressed: the new screen looks after itself
    this.busy = false;
    this.render();
  }

  async run() {
    if (this.busy || this.won || !this.ready) return;
    this.busy = true;
    this.badLine = 0;
    hush();
    sfx.run();
    this.ask(false);
    this.stage.reset();
    this.render();
    const stage = this.stage;
    const answers = [];
    if (this.level.asks) {
      answers.push(await this.askCard());
      if (this.stage !== stage || !this.alive) return;
    }
    const result = await play(this.level, this.lines().join("\n"), answers);
    await wait(200);
    const pace = Math.max(8, Math.min(220, 2600 / (result.events.length || 1)));
    for (const event of result.events) {
      if (this.stage !== stage || !this.alive) return;
      this.highlight(event.line);
      await stage.apply(event, event.k === "draw" ? pace : undefined);
    }
    if (this.stage !== stage || !this.alive) return;
    this.highlight(0);
    if (result.win) { this.busy = false; return this.win(); }
    this.badLine = result.error?.line || 0;
    this.fail(result.reason, true);
    this.render();
    await wait(900);
    if (this.stage !== stage || !this.alive) return;
    this.busy = false;
    if (!this.art) stage.reset(); // a wrong drawing stays, to compare with the faint one
    if (this.level.mode === "type") this.typed = "";
    this.render();
  }

  /** input(): the program's question, and the child's answer to it. */
  askCard() {
    const question = /input\("([^"]*)"\)/.exec(this.lines().join("\n"))?.[1] || "?";
    return new Promise((resolve) => {
      const done = (value) => { sfx.pop(); shade.remove(); resolve(value); };
      const { options } = this.level.asks;
      const field = options ? null : h("input", { class: "k-name", maxlength: "20", autocomplete: "off", "aria-label": w("yourAnswer"), placeholder: w("yourAnswer"), dir: "auto" });
      const submit = () => { const value = field.value.trim(); if (value) done(value); else field.focus(); };
      field?.addEventListener("keydown", (e) => { if (e.key === "Enter") submit(); });
      const shade = this.over(
        h("div", { class: "k-big", text: "💬" }),
        h("h2", { dir: "ltr", text: question }),
        field,
        h("div", { class: "k-row" }, options
          ? options.map((o) => button("k-chip big", () => done(o), o, h("span", { text: o })))
          : button("k-go ready", submit, w("ok"), h("span", { text: w("ok") }))));
      field?.focus();
      say(question);
    });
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
    say(this.task);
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
    } else if (level.mode === "fix") {
      const [wrong, right] = level.solution;
      if (answer[0] === wrong && answer[1] === right) target = this.goButton;
      else target = this.active === wrong ? this.pieceEls.get(right) : this.planLines[wrong];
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
    const first = level.practice ? false : finish(level.id, stars);
    if (level.practice) solved();
    sfx.win();
    confetti();
    this.stage.cheer();
    if (level.launch) await this.stage.launch();
    await wait(650);
    if (!this.alive) return;

    const praise = L(PRAISE[(level.id || level.number) % PRAISE.length]);
    const last = level.id === LEVELS.length;
    const worldDone = !level.practice && level.spot === 9;
    // a certificate for the first hundred (coder), and another at the very end (super coder)
    const diploma = level.id === 100 || last;
    const note = level.note ? L(level.note) : "";
    const next = level.practice ? () => app.gym() : last ? () => app.kidMap(level.world) : () => app.level(level.id + 1);
    const onward = w(level.practice ? "nextPuzzle" : last ? "map" : worldDone ? "nextWorld" : "next");
    this.over(
      h("div", { class: "k-stars", "aria-label": `${stars} / 3` }, [1, 2, 3].map((n) => h("span", { class: n <= stars ? "" : "off", text: "⭐" }))),
      diploma ? this.certificate() : [
        level.practice ? null : h("div", { class: "k-sticker", text: STICKERS[level.id - 1] }),
        first ? h("small", { text: w("newSticker") }) : null,
        h("h2", { text: worldDone ? `🏆 ${w("done", L(world.name))}` : praise }),
      ],
      note ? h("p", { class: "k-note", text: note }) : null,
      worldDone && !last ? h("p", { class: "k-coming", text: `${WORLDS[level.world + 1].icon} ${L(WORLDS[level.world + 1].name)}` }) : null,
      h("div", { class: "k-actions" },
        button("k-round", () => this.again(), w("replay"), icon("refresh")),
        button("k-go ready", () => this.leave(next), onward, h("span", { text: onward }), icon("next"))));
    say([praise, note].filter(Boolean).join(" "));
  }

  certificate() {
    const name = h("input", { class: "k-name", value: me.name, maxlength: "30", placeholder: w("certName"), "aria-label": w("certName"), dir: "auto" });
    name.addEventListener("input", () => { me.name = name.value; });
    const { id } = this.level;
    return h("div", { class: "k-cert" }, h("div", { class: "k-big", text: id === 100 ? "🎓" : "🏆" }), h("h2", { text: w(id === 100 ? "cert" : "superCert") }), name,
      h("p", { text: w("certText", id) }), button("k-round wide", () => window.print(), w("certPrint"), h("span", { text: `🖨️ ${w("certPrint")}` })));
  }
}
