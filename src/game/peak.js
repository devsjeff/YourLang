// Python Peak: one real lesson. Story, tap the pieces (or type) in your own words or real Python,
// run it, check it, celebrate.
import { app } from "../app.js";
import { friendlyError } from "../engine/friendly.js";
import { TOPICS, commentsIn, grade, present, topicText } from "../engine/course.js";
import { runProgram } from "../engine/pyrun.js";
import { fromPython, toPython } from "../engine/words.js";
import { confetti } from "../lib/fx.js";
import { h, ico, sheet } from "../lib/dom.js";
import { setPip } from "../lib/mascot.js";
import { sfx } from "../lib/sound.js";
import { Stage } from "../lib/stage.js";
import {
  FREE_TOPICS, activeProfile, addLevelToday, addSeconds, awardBadges, me, myProfile, playerLevel, save,
} from "../lib/store.js";
import { getLang, t } from "../lib/strings.js";
import { speak, stopSpeaking } from "../lib/voice.js";
import { CodeBox, textsIn, tokensFor } from "./editor.js";
import { badgeRow, codeCard, pip, starRow, topbar } from "./parts.js";
import { puzzleFor } from "./puzzles.js";
import { tapBoard } from "./tapboard.js";

const lessonLang = () => (["hi", "zh"].includes(getLang()) ? getLang() : null);
export const topicOf = (id) => TOPICS.find((x) => x.levels.some((l) => l.id === id));
export const isLocked = (id) => !me.plus && !FREE_TOPICS.includes(topicOf(id)?.id);

export class PeakView {
  /** A level id, or {free: true, title, code} for a free-coding idea. */
  constructor(target) {
    this.free = typeof target === "object";
    this.id = this.free ? null : target;
    this.freeIdea = this.free ? target : null;
    this.helpUsed = 0;
    this.hintsShown = 0;
    this.runState = null;
    this.tab = "out";
    this.screen = h("div", { class: "screen peak" });
    this.timer = setInterval(() => { if (!document.hidden) addSeconds(5); }, 5000);
    document.getElementById("app").replaceChildren(this.screen);
    this.load();
    this.free ? this.build(this.view.starter) : this.story();
  }

  profile() { return activeProfile(); }

  /** Lessons are tapped together; typing is a choice, and free ideas are always typed. */
  tapping() { return !this.free && !me.typing && !!puzzleFor(this.id); }

  /** Everything the level shows, in the learner's words (or Python's, in real Python mode). */
  load() {
    const profile = this.profile();
    if (this.free) {
      const ex = this.freeIdea;
      this.view = { title: ex.title, starter: commentsIn(lessonLang(), fromPython(ex.code, profile)), solution: "", hints: [], goals: [], blockTip: "", story: "", task: "", of: 1, number: 1 };
    } else this.view = present(this.id, profile, lessonLang());
  }

  close(goHome = true) {
    this.stopRun(true);
    stopSpeaking();
    clearInterval(this.timer);
    this.stage = null;
    if (goHome) app.home(this.free ? "make" : "peak");
  }

  top(extra = []) {
    const v = this.view;
    const topic = this.free ? null : topicOf(this.id);
    const pips = this.free ? null : h("div", { class: "pips" }, Array.from({ length: v.of }, (_, i) => h("i", { class: i + 1 < v.number ? "on" : i + 1 === v.number ? "here" : "" })));
    return h("header", { class: "topbar" },
      h("button", { class: "iconbtn", type: "button", "aria-label": t("close"), "data-i": "back", html: ico("back"), onclick: () => this.close() }),
      h("div", { class: "title" }, h("b", { text: v.title }), this.free ? null : h("span", { class: "small", text: topicText(lessonLang(), topic, "title") }), pips),
      ...extra);
  }

  readBtn(getText) { return h("button", { class: "iconbtn", type: "button", "aria-label": t("readAloud"), html: ico("speaker"), onclick: () => speak(getText()) }); }

  // ---------------------------------------------------------------- phase 1: story
  story() {
    const v = this.view;
    const mascot = pip("idle", "big bob");
    this.screen.replaceChildren(
      this.top([this.readBtn(() => `${v.story}. ${v.task}`)]),
      h("div", { class: "scroll stack" },
        h("div", { class: "center" }, mascot),
        h("div", { class: "bubble big", dir: "auto", text: v.story }),
        h("div", { class: "job" }, h("span", { html: ico("flag") }), h("div", {}, h("div", { class: "small", text: t("yourJob") }), h("div", { dir: "auto", text: v.task })))),
      h("div", { class: "dock" }, h("button", { class: "btn go grow", type: "button", onclick: () => { sfx.pop(); this.build(v.starter); } }, t("letsBuild"), h("span", { html: ico("next") }))));
    if (me.voice) speak(`${v.story}. ${v.task}`, { quiet: true });
  }

  // ---------------------------------------------------------------- phase 2: build
  build(code) {
    const v = this.view;
    const profile = this.profile();
    const tap = this.tapping();
    if (tap) {
      const puzzle = puzzleFor(this.id);
      this.filled ||= puzzle.gaps.map(() => null);
      const board = tapBoard({ puzzle, profile, filled: this.filled, onChange: () => this.built() });
      this.board = board;
      this.box = { get value() { return board.words(); }, el: board.el, tray: board.tray };
    } else {
      this.board = null;
      this.box = new CodeBox({ value: code, words: tokensFor(`${v.starter}\n${v.solution || ""}`, profile), texts: textsIn(v.solution || ""), label: t("words") });
    }
    this.goalsEl = h("ul", { class: "goals", hidden: true });
    this.setGoals(v.goals.map((label) => ({ label, ok: null, note: "" })));
    this.pipEl = pip("idle", "mini");
    this.hintEl = h("div", { class: "bubble", dir: "auto", hidden: true });
    this.hintWrap = h("div", { class: "talk", hidden: true }, this.pipEl, this.hintEl);

    this.out = h("div", { class: "out empty", text: t("emptyRun") });
    this.askInput = h("input", { placeholder: t("sayIt"), "aria-label": t("sayIt"), autocomplete: "off" });
    this.ask = h("form", { class: "ask", hidden: true, onsubmit: (e) => { e.preventDefault(); this.answer(); } }, this.askInput, h("button", { class: "btn small blue", type: "submit" }, t("send")));
    const canvas = h("canvas");
    this.empty = h("div", { class: "empty", text: t("emptyRun") });
    this.paper = h("div", { class: "paper", hidden: true }, canvas, this.empty);
    this.segOut = h("button", { role: "tab", type: "button", "aria-selected": "true", onclick: () => this.showTab("out") }, t("output"));
    this.segPic = h("button", { role: "tab", type: "button", "aria-selected": "false", onclick: () => this.showTab("pic") }, t("picture"));
    this.result = h("div", { class: "result", hidden: true }, h("div", { class: "seg", role: "tablist" }, this.segOut, this.segPic), this.out, this.paper, this.ask);
    this.stage = new Stage(canvas, this.empty);

    const asks = !tap && /\binput\s*\(/.test(toPython(`${v.starter}\n${v.solution || ""}`, profile));
    this.runBtn = h("button", { class: `btn gold grow${this.free || asks ? "" : " gone"}`, type: "button", onclick: () => this.runCode() });
    this.setRunLabel(false);
    this.checkBtn = this.free ? null : h("button", { class: "btn go grow big", type: "button", disabled: tap && !this.board.full(), onclick: () => this.check() }, h("span", { html: ico(asks ? "check" : "play") }), t(asks ? "check" : "go"));
    const typeBtn = this.free ? null : h("button", {
      class: "iconbtn", type: "button", "aria-label": t(tap ? "typeMyself" : "tapPieces"), title: t(tap ? "typeMyself" : "tapPieces"),
      "aria-pressed": String(!tap), html: ico("keyboard"), onclick: () => { me.typing = !me.typing; save(); this.stopRun(true); this.build(this.view.starter); },
    });
    this.hintBtn = this.free ? null : h("button", { class: "btn", type: "button", "aria-label": t("hint"), onclick: () => this.hint() }, h("span", { html: ico("bulb") }));

    this.screen.replaceChildren(
      this.top(this.free ? [] : [typeBtn, this.readBtn(() => `${v.story}. ${v.task}`)]),
      h("div", { class: "scroll", id: "lessonScroll" },
        this.free ? null : h("div", { class: "job" }, h("span", { html: ico("flag") }), h("div", { dir: "auto", text: v.task })),
        this.free ? null : this.goalsEl,
        this.hintWrap,
        me.mode === "python" || Object.keys(me.progress).length >= 3 ? h("div", { class: "modebar" }, this.modeToggle()) : null,
        tap ? h("p", { class: "taphelp", text: t("tapBuild") }) : null,
        this.box.el,
        this.result),
      this.box.tray,
      h("div", { class: "dock" }, this.hintBtn, this.runBtn, this.checkBtn));
    if (v.blockTip && !tap) this.note(v.blockTip);
    if (me.mode === "python") this.note(t("pyModeText"));
  }

  /** A piece moved: Go works only once every hole has one. */
  built() {
    this.checkBtn.disabled = !this.board.full();
    this.hintWrap.hidden = true;
  }

  /** My words | Python: the same program, written two ways. */
  modeToggle() {
    const py = me.mode === "python";
    const on = (b) => (b ? "true" : "false");
    return h("div", { class: "seg tiny", role: "tablist", "aria-label": t("pyMode") },
      h("button", { type: "button", role: "tab", "aria-selected": on(!py), onclick: () => this.setMode("words") }, t("viewWords")),
      h("button", { type: "button", role: "tab", "aria-selected": on(py), onclick: () => this.setMode("python") }, t("viewPython")));
  }

  setMode(mode) {
    if (me.mode === mode) return;
    const was = this.profile();
    const code = this.box ? this.box.value : "";
    const python = this.board ? "" : toPython(code, was);
    me.mode = mode; save();
    this.stopRun(true);
    this.load();
    const next = this.profile();
    const converted = fromPython(python, next);
    sfx.pop();
    this.build(converted);
    if (mode === "python") { this.helpUsedBeforePy = true; confetti(); }
  }

  note(text) {
    this.hintWrap.hidden = false;
    this.hintEl.hidden = false;
    this.hintEl.textContent = text;
  }

  // ---------------------------------------------------------------- results
  showTab(which) {
    this.tab = which;
    this.segOut.setAttribute("aria-selected", String(which === "out"));
    this.segPic.setAttribute("aria-selected", String(which === "pic"));
    this.out.hidden = which !== "out";
    this.paper.hidden = which !== "pic";
    if (which === "pic") this.stage?.refresh();
  }

  clearResult() {
    this.result.hidden = false;
    this.out.className = "out empty";
    this.out.textContent = t("emptyRun");
    this.ask.hidden = true;
    this.stage.reset();
    this.drew = false;
    this.showTab("out");
  }

  /** Bring the output into view: on a phone the tray covers most of the screen. */
  reveal() { this.result?.scrollIntoView({ block: "nearest", behavior: "smooth" }); }

  write(text, cls = "") {
    if (this.out.classList.contains("empty")) { this.out.className = "out"; this.out.textContent = ""; }
    this.out.append(cls ? h("span", { class: cls, text }) : document.createTextNode(text));
    this.out.scrollTop = this.out.scrollHeight;
  }

  errorCard(err) {
    const src = this.box.value.split("\n")[(err.line || 0) - 1];
    const card = h("div", { class: "errcard", dir: "auto" }, h("b", { text: err.title || "!" }));
    if (src?.trim()) card.append(h("div", { class: "src", dir: "ltr", text: src }));
    if (err.hint) card.append(h("div", { text: err.hint }));
    if (err.suggestion) card.append(h("div", {}, `${err.didYouMean || ""} `, h("code", { text: err.suggestion }), " ?"));
    if (err.line) card.append(h("div", { class: "small muted", text: `${err.lineWord || "line"} ${err.line}` }));
    if (this.out.classList.contains("empty")) { this.out.className = "out"; this.out.textContent = ""; }
    this.out.append(card);
    this.showTab("out");
    this.reveal();
  }

  setRunLabel(running) {
    this.runBtn.replaceChildren(h("span", { html: ico(running ? "stop" : "play") }), running ? t("stop") : t("run"));
  }

  // ---------------------------------------------------------------- running (in this browser)
  async runCode() {
    if (this.runState) { this.stopRun(); return; }
    this.clearResult();
    this.setRunLabel(true);
    sfx.run();
    this.reveal();
    const profile = this.profile();
    const source = this.box.value;
    const state = { stop: false, resolve: null };
    this.runState = state;
    const result = await runProgram(toPython(source, profile), {
      shouldStop: () => state.stop,
      onOutput: (text) => this.write(text),
      onDraw: (cmd) => { if (!this.drew) { this.drew = true; this.showTab("pic"); } this.stage.add(cmd); },
      onInput: () => new Promise((resolve) => { state.resolve = resolve; this.ask.hidden = false; this.askInput.value = ""; this.askInput.focus(); sfx.ask(); this.reveal(); }),
    });
    if (this.runState !== state) return;
    this.runState = null;
    this.setRunLabel(false);
    this.ask.hidden = true;
    if (result.status === "error" || result.status === "timeout" || result.status === "output_limit") {
      this.errorCard(friendlyError(result.error, profile, source, getLang()));
      sfx.oops(); setPip(this.pipEl, "oops");
    } else if (result.status === "ok") {
      sfx.done();
      if (this.out.classList.contains("empty") && !this.drew) this.write(`${t("ranOk")}\n`);
    }
  }

  answer() {
    const state = this.runState;
    if (!state?.resolve) return;
    const text = this.askInput.value;
    this.ask.hidden = true;
    this.write(`${text}\n`, "in");
    const r = state.resolve; state.resolve = null;
    r(text);
  }

  stopRun(silent = false) {
    const state = this.runState;
    if (!state) return;
    state.stop = true;
    state.resolve?.(null);
    this.runState = null;
    this.setRunLabel(false);
    this.ask.hidden = true;
    if (!silent) this.write("■\n");
  }

  // ---------------------------------------------------------------- hints
  hint() {
    const v = this.view;
    sfx.click();
    if (this.board) {
      this.helpUsed = Math.min(2, this.helpUsed + 1);
      this.board.hint();
      return;
    }
    if (this.hintsShown >= v.hints.length) { this.askAnswer(); return; }
    this.hintsShown += 1;
    this.helpUsed = Math.min(2, this.helpUsed + 1);
    setPip(this.pipEl, "idle");
    this.note(`${t("hintLeft", { n: this.hintsShown, total: v.hints.length })}: ${v.hints[this.hintsShown - 1]}`);
    if (me.voice) speak(v.hints[this.hintsShown - 1], { quiet: true });
    document.getElementById("lessonScroll")?.scrollTo({ top: 0, behavior: "smooth" });
  }

  askAnswer() {
    const s = sheet(h("div", { class: "stack" },
      h("h2", { class: "display center", text: t("answer") }), h("p", { class: "center", text: t("answerAsk") }),
      h("div", { class: "row" },
        h("button", { class: "btn grow", onclick: () => s.close() }, t("no")),
        h("button", { class: "btn gold grow", onclick: () => { s.close(); this.helpUsed = 2; this.box.value = this.view.solution; } }, t("yes")))));
  }

  // ---------------------------------------------------------------- checking
  setGoals(items) {
    this.goalsEl.replaceChildren(...items.map((g) => h("li", { class: g.ok === true ? "ok" : g.ok === false ? "bad" : "" },
      h("span", { class: "mark", html: g.ok === true ? ico("check") : g.ok === false ? ico("cross") : "" }),
      h("span", { dir: "auto" }, g.label, g.note ? h("span", { class: "note", text: g.note }) : null))));
  }

  async check() {
    if (this.checking || (this.board && !this.board.full())) return;
    this.checking = true;
    this.stopRun(true);
    this.clearResult();
    this.checkBtn.disabled = true;
    const board = this.board;
    board?.lock(true);
    const profile = this.profile();
    const code = this.box.value;
    const report = await grade(this.id, profile, code, lessonLang());
    if (board && !report.error) await this.transcript(toPython(code, profile), report.inputs);
    else if (report.output) this.write(report.output.endsWith("\n") ? report.output : `${report.output}\n`);
    if (report.error) this.errorCard(report.error);
    const drawing = report.strokes?.length ? this.draw(report.strokes, !!board) : 0;
    if (board) this.reveal();
    else if (report.checks?.length) { this.setGoals(report.checks); this.goalsEl.hidden = false; }
    this.checking = false;
    this.checkBtn.disabled = false;
    if (report.passed) {
      this.win(Math.max(1, 3 - this.helpUsed), code, board ? Math.max(900, drawing) : 0);
      return;
    }
    board?.lock(false);
    sfx.oops(); setPip(this.pipEl, "oops");
    board?.markWrong();
    this.note(board ? t("tapFix") : `${t("almost")} ${t("almostSub")}`);
    const ed = this.box.el;
    ed.classList.remove("shake"); void ed.offsetWidth; ed.classList.add("shake");
    document.getElementById("lessonScroll")?.scrollTo({ top: 0, behavior: "smooth" });
  }

  /** Run it once more for the screen, so questions and the answers given to them can be seen. */
  async transcript(python, inputs = []) {
    const queue = [...inputs];
    const result = await runProgram(python, {
      maxSteps: 400000,
      onOutput: (text) => { if (this.out.textContent.length < 4000) this.write(text); },
      onDraw: () => {},
      onInput: async () => { const answer = queue.shift() ?? null; if (answer !== null) this.write(`${answer}\n`, "in"); return answer; },
    });
    if (result.status === "ok" && this.out.classList.contains("empty")) this.write(`${t("ranOk")}\n`);
  }

  /** Show the pen's picture, drawn line by line when asked. Returns how long that takes, in ms. */
  draw(strokes, animated) {
    this.drew = true;
    this.showTab("pic");
    if (!animated) { this.stage.show(strokes); return 0; }
    const length = strokes.reduce((n, c) => n + (c.op === "line" ? Math.hypot(c.x2 - c.x1, c.y2 - c.y1) : c.op === "circle" ? Math.min(2 * Math.PI * c.r, 220) : 8), 0);
    const speed = length > 900 ? "fast" : "normal";
    this.stage.reset();
    this.stage.speed = speed;
    for (const stroke of strokes) this.stage.add(stroke);
    return Math.min(3200, (length / (speed === "fast" ? 1600 : 420)) * 1000 + 600);
  }

  win(got, code, delay = 0) {
    const id = this.id;
    const before = me.progress[id] || 0;
    me.progress[id] = Math.max(before, got);
    const gain = (before === 0 ? 40 : 0) + Math.max(0, got - before) * 20;
    const levelBefore = playerLevel();
    me.xp += gain;
    if (before === 0) addLevelToday();
    if (me.mode === "python") me.pyDone[id] = true;
    const fresh = awardBadges();
    save();
    const celebrate = () => {
      this.board?.lock(false);
      sfx.win(); confetti();
      const next = this.view.next;
      const locked = next && isLocked(next);
      const python = me.mode === "python" ? null : toPython(code, myProfile());
      const mascot = pip("happy", "big bob");
      const s = sheet(h("div", { class: "win stack" },
        mascot,
        h("h2", { class: "display", text: t("great") }),
        starRow(got, true, true),
        h("p", { class: "center muted", text: got === 3 ? t("gotStars", { n: 3 }) : `${t("gotStars", { n: got })} · ${t("noHintBonus")}` }),
        gain ? h("div", { class: "xp", text: t("xpGain", { n: gain }) }) : null,
        playerLevel() > levelBefore ? h("div", { class: "xp", text: t("levelUp", { n: playerLevel() }) }) : null,
        python ? codeCard(t("winPython"), python.trim(), "py") : null,
        badgeRow(fresh),
        next
          ? h("button", { class: "btn go block", onclick: () => { s.close(); this.close(false); if (locked) { app.home("map"); app.plus(); } else app.lesson(next); } }, t("next"), h("span", { html: ico("next") }))
          : h("button", { class: "btn go block", onclick: () => { s.close(); this.close(); } }, t("done")),
        h("div", { class: "row" },
          h("button", { class: "btn grow", onclick: () => s.close() }, t("again")),
          h("button", { class: "btn grow", onclick: () => { s.close(); this.close(); } }, t("close")))), { dismissible: false });
    };
    if (delay) setTimeout(() => { if (this.screen.isConnected) celebrate(); }, delay);
    else celebrate();
  }
}

