// One level: Pip asks for something, the child taps, real Python runs, Pip does it.
import { app } from "../app.js";
import { ART } from "../game/kit.js";
import { h, icon } from "../lib/dom.js";
import { confetti } from "../lib/fx.js";
import { sfx } from "../lib/sound.js";
import { me } from "../lib/store.js";
import { animalArt, animalIn, onlyPictures } from "./animals.js";
import { ideaCard } from "./demo.js";
import { follow, hint, paint } from "./lines.js";
import { CODER_LEVEL, LEVELS, PIECES, PLAYGROUND, STICKERS, WORLDS, levelById } from "./levels.js";
import { cardSeen, finish, nextId, sawCard, solved, starsOf } from "./progress.js";
import { codeLines, holeCount, inkOf, picture, play } from "./run.js";
import { makeStage, sing } from "./stage.js";
import { L, PRAISE, w } from "./text.js";
import { hush, say } from "./voice.js";

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let listening = null; // the one physical-keyboard listener

const button = (cls, onclick, label, ...kids) => h("button", { class: cls, type: "button", onclick, "aria-label": label }, ...kids);
// a picture for each way of going wrong, shown beside the sentence for those who cannot read it yet
const MARKS = { bump: "💥", water: "💦", short: "🚩", wrong: "🤔", shape: "✏️", quotes: "💬", spell: "🔤", syntax: "❗", index: "🚃", key: "📖", error: "❓", emptyLoop: "🔁", tooLong: "⏳" };

/** Something said or done, as a little picture card. */
const word = (text) => {
  const beast = !onlyPictures(text) && animalIn(text);
  const art = beast ? animalArt(beast) : "";
  return h("span", { class: "k-card-word", dir: "ltr" }, art ? h("span", { class: "k-mini", html: art }) : null, text);
};
const deed = (name) => h("span", { class: "k-card-word" }, `${PIECES[name].emoji} ${L(PIECES[name].name)}`);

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
    else this.begin();
  }

  /** Pip asks; in a song level the song then plays. */
  async begin() {
    this.ask(false);
    const spoken = say(this.task);
    if (!this.level.song) return;
    const stage = this.stage;
    await spoken;
    if (this.stage === stage && this.alive && !this.busy && !this.won && !document.querySelector(".k-over")) await this.hear();
  }

  /** The song a song level wants copied: the calls of its answer, without showing the code. */
  async hear() {
    if (this.singing) return;
    this.singing = true;
    hush();
    await this.stage.chorus(this.level.solution.map((id) => PIECES[id].animal));
    this.singing = false;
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
    // the turtle runs the same code one line at a time, and Pip says what each line does
    this.slowButton = button("k-round", () => (level.mode === "tap" ? this.replay() : this.run(true)), w("slow"), h("span", { class: "k-emoji", text: "🐢" }));
    this.singing = false;
    if (level.song) stage.el.prepend(button("k-hear", () => this.hear(), w("hear"), h("span", { text: `🎵 ${w("hear")}` })));
    const title = level.practice ? `🧩 ${w("puzzle", level.number)}` : level.id ? `${world.icon} ${w("level", level.id)}` : `🎪 ${w("playground")}`;
    const dots = level.id ? h("div", { class: "k-dots", "aria-hidden": "true" },
      LEVELS.slice(level.world * 10, level.world * 10 + 10).map((l) => h("i", { class: l.id === level.id ? "here" : starsOf(l.id) ? "done" : "" }))) : h("div");
    this.root = h("div", { class: "kid k-play", style: `--sky:${world.sky};--ground:${world.ground}` },
      h("header", { class: "k-bar" },
        button("k-round", () => this.leave(() => app.kidMap(level.world)), w("map"), h("span", { class: "k-emoji", text: "🗺️" })),
        h("div", { class: "k-where" }, h("b", { text: title }), dots),
        // the word this world is about can be watched again, any time
        this.bookButton = world.teach && level.id ? button("k-round", () => { hush(); ideaCard(this.root, world, { label: w("ok"), done: () => {} }); }, w("wordBook"), h("span", { class: "k-emoji", text: "📖" })) : null,
        level.free ? h("span", { class: "k-space" }) : button("k-round", () => this.help(), w("help"), h("span", { class: "k-emoji", text: "💡" }))),
      h("div", { class: "k-ask" },
        h("img", { src: "assets/pip.webp", alt: "" }),
        this.say,
        button("k-round", () => say(this.say.textContent), w("listen"), icon("speaker"))),
      h("main", { class: "k-main" }, this.stage.el,
        h("section", { class: "k-work" }, this.code, this.tray,
          h("div", { class: "k-actions" }, this.againButton, this.goButton, this.slowButton))));
    document.getElementById("app").replaceChildren(this.root);
  }

  get task() { return L(this.level.say).replace("{n}", this.level.n); }

  ask(aloud) {
    this.speech(this.task);
    this.clearWhy();
    if (aloud) say(this.say.textContent);
  }

  /** The words in Pip's bubble, with a picture in front when there is one for them. */
  speech(text, mark, oops = false) {
    this.say.textContent = text;
    if (mark) this.say.dataset.mark = mark;
    else delete this.say.dataset.mark;
    this.say.classList.toggle("oops", oops);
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
    if (this.level.mode === "tap") return this.answer.length > 0;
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
    this.slowButton.disabled = this.busy || this.won || !this.ready;
    if (this.bookButton) this.bookButton.disabled = this.busy; // the card would talk over a run
    if (this.goButton) {
      this.goButton.disabled = this.busy || !this.ready;
      const complete = this.level.mode === "plan" ? this.answer.every(Boolean) : this.level.mode === "fix" ? this.answer[1] !== null : this.ready;
      this.goButton.classList.toggle("ready", !this.busy && complete);
    }
    if (this.guide && !this.busy && !this.won) this.point();
  }

  row(children, cls = "", code = "") {
    // one box for the whole line: directly in a flex row, the spaces that indent Python would vanish
    const li = h("li", { class: cls }, h("span", { class: "k-src" }, children), hint(code));
    this.list.append(li);
    return li;
  }

  renderCode() {
    const { level, answer } = this;
    this.list = h("ol");
    if (level.mode === "tap") {
      for (const id of answer) this.lineEls.push(this.row(paint(PIECES[id].code), "", PIECES[id].code));
      if (!answer.length) this.list.append(h("li", { class: "k-empty", text: w("empty") }));
    } else if (level.mode === "plan") {
      for (const line of level.prelude || []) this.lineEls.push(this.row(paint(line || " "), "fixed", line));
      answer.forEach((id, i) => {
        const line = id
          ? button("k-line", () => this.removeLine(i), `✕ ${PIECES[id].code}`, h("span", {}, paint(PIECES[id].code)), h("span", { class: "k-x", text: "✕" }))
          : button("k-line empty", () => {}, String(i + 1), h("span", { text: "…" }));
        this.planLines[i] = line;
        const li = this.row(line, "", id ? PIECES[id].code : "");
        if (id) this.lineEls.push(li);
      });
    } else if (level.mode === "fill") {
      let hole = 0;
      const filled = codeLines(level, answer);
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
        this.lineEls.push(this.row(nodes.length ? nodes : " ", "", filled[this.lineEls.length]));
      }
    } else if (level.mode === "fix") {
      codeLines(level, answer).forEach((text, i) => {
        const line = button(`k-line${this.active === i ? " picked" : ""}${answer[0] === i ? " swapped" : ""}`,
          () => this.tapLine(i), `${i + 1}: ${text}`, h("span", {}, paint(text || " ")));
        this.planLines[i] = line;
        this.lineEls.push(this.row(line, "", text));
      });
    } else {
      const typed = this.typed.split("\n");
      this.target.split("\n").forEach((line, i) => {
        const have = i < typed.length ? typed[i] : "";
        const current = !this.won && i === typed.length - 1 && this.typed !== this.target;
        this.lineEls.push(this.row([h("span", { class: "k-typed" }, paint(have)), current ? h("span", { class: "k-caret" }) : null,
          h("span", { class: "k-ghost", text: line.slice(have.length) })], "", line));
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
        const face = p.animal ? h("span", { class: "k-face beast", html: animalArt(p.animal) })
          : p.art ? h("span", { class: `k-face ${p.art}`, html: ART[p.art] }) : h("span", { class: "k-face", text: p.emoji });
        const el = this.piece(id, [face, h("b", { text: L(p.name) }), h("code", { text: p.code })], () => this.tapPiece(id), L(p.name));
        el.classList.add(`p-${id}`);
        return el;
      });
    } else if (level.mode === "fill") {
      const choices = level.holes[this.active] || [];
      pieces = choices.map((x) => this.piece(x.code, [this.choiceFace(x),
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

  /** The picture on a choice: a drawn animal if that is what it shows, or its emoji. */
  choiceFace(x) {
    const beast = x.icon && animalIn(x.icon);
    const art = beast ? animalArt(beast) : "";
    if (art) return h("span", { class: "k-face beast", html: art });
    return x.icon ? h("span", { class: `k-face${/^●+$/.test(x.icon) ? " dots" : ""}`, text: x.icon }) : null;
  }

  // ---------------------------------------------------------------- the child taps
  tapPiece(id) {
    if (this.won) return;
    this.clearWhy();
    const piece = PIECES[id];
    if (this.level.mode === "tap") {
      if (this.answer.length > 40) return this.again();
      sfx.click();
      this.answer.push(id);
      if (!piece.code.startsWith("print")) say(L(piece.name), { pip: true });
      this.pump(); // a print is heard when Pip runs it
      return;
    }
    if (this.busy) return;
    const i = this.answer.indexOf(null);
    if (i < 0) { this.goButton.classList.add("ready"); return; }
    sfx.click();
    this.answer[i] = id;
    if (piece.animal) { hush(); this.stage.call(piece.animal); }
    else say(L(piece.name), { pip: true });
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
    const beast = animalIn(code);
    if (beast) { hush(); this.stage.call(beast); }
    else say(code.replace(/["()]+/g, " "), { pip: true });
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
      this.speech(w("pickLine"), "👆");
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

  /** Run through what has been written, slowly or not. */
  async run(slow = false) {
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
    const code = this.lines();
    const result = await play(this.level, code.join("\n"), answers, { trace: slow });
    await wait(200);
    if (slow) await this.walk(result.events, code, stage);
    else {
      const pace = Math.max(8, Math.min(220, 2600 / (result.events.length || 1)));
      for (const event of result.events) {
        if (this.stage !== stage || !this.alive) return;
        this.highlight(event.line);
        await stage.apply(event, event.k === "draw" ? pace : undefined);
      }
    }
    if (this.stage !== stage || !this.alive) return;
    this.highlight(0);
    if (result.win) { this.busy = false; return this.win(); }
    // the line to look at: where Python stopped, or where Pip bumped
    this.badLine = result.error?.line || result.events.find((event) => event.k === "bump")?.line || 0;
    this.fail(result.reason, true);
    this.why(result);
    this.render();
    await wait(900);
    if (this.stage !== stage || !this.alive) return;
    this.busy = false;
    if (!this.art) stage.reset(); // a wrong drawing stays, to compare with the faint one
    if (this.level.mode === "type") this.typed = "";
    this.render();
  }

  /** One line at a time: it lights up, Pip says what it does, and then does it. */
  walk(events, code, stage) {
    return follow(events, {
      stage, code,
      light: (i) => this.highlight(i + 1),
      tell: async ({ mark, words }, again) => {
        this.speech(words, mark);
        if (again) await wait(180);
        else await Promise.all([say(words), wait(800)]);
      },
      alive: () => this.stage === stage && this.alive,
    });
  }

  /** Tap mode: what has been tapped so far, once more and slowly. */
  async replay() {
    if (this.busy || this.won || !this.done) return;
    this.busy = true;
    hush();
    this.stage.reset();
    this.render();
    const stage = this.stage;
    const code = codeLines(this.level, this.answer.slice(0, this.done));
    const result = await play(this.level, code.join("\n"), [], { trace: true });
    if (!await this.walk(result.events, code, stage)) return;
    this.highlight(0);
    this.busy = false;
    this.ask(false);
    this.pump(); // anything tapped while the turtle was walking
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
    this.speech(w(reason) || w("wrong"), MARKS[reason] || MARKS.wrong, true);
    say(this.say.textContent);
    if (counts) sfx.oops();
  }

  /** Show what was wanted beside what happened, so that the child can see the difference. */
  why({ reason, said, acts }) {
    const { goal = {}, mode } = this.level;
    this.clearWhy();
    if (reason === "short") return this.stage.beckon();
    let rows = null;
    // with taps, only the last things said or done count
    const last = (list, want) => (mode === "tap" ? list.slice(-want.length) : list);
    if (reason === "wrong" && goal.said) {
      rows = [[w("wants"), [...(goal.did || []).map(deed), ...goal.said.map(word)]],
        [w("made"), [...(goal.did ? last(acts, goal.did).map(deed) : []), ...last(said, goal.said).map(word)]]];
    } else if (reason === "wrong" && goal.did) {
      rows = [[w("wants"), goal.did.map(deed)], [w("made"), last(acts, goal.did).map(deed)]];
    } else if (reason === "quotes") {
      // the word without its marks, and the same line with them
      const bare = /print\(\s*([A-Za-z_]\w*)\s*\)/.exec(this.lines().join("\n"));
      if (bare) rows = [["❌", [h("code", { dir: "ltr" }, paint(bare[0]))]], ["✅", [h("code", { dir: "ltr" }, paint(`print("${bare[1]}")`))]]];
    }
    if (!rows) return;
    this.whyBox = h("div", { class: "k-why" }, rows.map(([label, cards]) =>
      h("div", { class: "k-why-row" }, h("b", { text: label }), h("div", {}, cards.length ? cards : h("span", { class: "k-card-word", text: "…" })))));
    this.stage.el.append(this.whyBox);
  }

  clearWhy() {
    this.whyBox?.remove();
    this.whyBox = null;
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
    if (level.mode === "tap" && level.goal?.said) {
      // only what was said last counts, so a wrong animal is no reason to start again
      let got = Math.min(answer.length, level.solution.length - 1);
      while (got && !answer.slice(-got).every((id, i) => id === level.solution[i])) got -= 1;
      target = this.pieceEls.get(level.solution[got]);
    } else if (level.mode === "tap") {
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
    this.ask(false);
    ideaCard(this.root, this.world, { label: w("tryIt"), done: () => { sawCard(this.world.id); this.begin(); } });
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
    // a certificate after the typing world (coder), and another at the very end (super coder)
    const diploma = level.id === CODER_LEVEL || last;
    const note = level.note ? L(level.note) : "";
    // a world already finished (before new ones were added in front of it) is stepped over
    const after = worldDone && starsOf(level.id + 1) ? nextId() : level.id + 1;
    const next = level.practice ? () => app.gym() : last ? () => app.kidMap(level.world) : () => app.level(after);
    const onward = w(level.practice ? "nextPuzzle" : last ? "map" : worldDone ? "nextWorld" : "next");
    const shade = this.over(
      h("div", { class: "k-stars", "aria-label": `${stars} / 3` }, [1, 2, 3].map((n) => h("span", { class: n <= stars ? "" : "off", text: "⭐" }))),
      diploma ? this.certificate() : [
        level.practice ? null : this.sticker(STICKERS[level.id - 1]),
        first ? h("small", { text: w("newSticker") }) : null,
        h("h2", { text: worldDone ? `🏆 ${w("done", L(world.name))}` : praise }),
      ],
      note ? h("p", { class: "k-note", text: note }) : null,
      worldDone && !last ? h("p", { class: "k-coming", text: `${WORLDS[level.world + 1].icon} ${L(WORLDS[level.world + 1].name)}` }) : null,
      h("div", { class: "k-actions" },
        button("k-round", () => this.again(), w("replay"), icon("refresh")),
        button("k-go ready", () => this.leave(next), onward, h("span", { text: onward }), icon("next"))));
    if (worldDone) shade.prepend(h("div", { class: "k-balloons", "aria-hidden": "true" }, Array.from({ length: 9 }, (_, i) => h("i", { style: `--i:${i}`, text: "🎈" }))));
    say([praise, note].filter(Boolean).join(" "));
  }

  /** The level's sticker. An animal one calls when tapped. */
  sticker(mark) {
    const beast = animalIn(mark);
    const el = h("div", { class: "k-sticker", text: mark });
    if (beast) el.addEventListener("click", () => sing(null, beast));
    return el;
  }

  certificate() {
    const name = h("input", { class: "k-name", value: me.name, maxlength: "30", placeholder: w("certName"), "aria-label": w("certName"), dir: "auto" });
    name.addEventListener("input", () => { me.name = name.value; });
    const { id } = this.level;
    const coder = id === CODER_LEVEL;
    return h("div", { class: "k-cert" }, h("div", { class: "k-big", text: coder ? "🎓" : "🏆" }), h("h2", { text: w(coder ? "cert" : "superCert") }), name,
      h("p", { text: w("certText", id) }), button("k-round wide", () => window.print(), w("certPrint"), h("span", { text: `🖨️ ${w("certPrint")}` })));
  }
}
