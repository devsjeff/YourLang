// One level on its own screen: story, build (tap words or type), run, check, celebrate.
import { api } from "../../js/api.js";
import { confetti } from "../../js/fx.js";
import { setPip } from "../../js/mascot.js";
import { sfx } from "../../js/sound.js";
import { Stage } from "../../js/stage.js";
import { core, lessonLang } from "./core.js";
import {
  addLevelToday, addSeconds, awardBadges, BADGES, me, playerLevel, save,
} from "./state.js";
import { getLang, t } from "./strings.js";
import { h, ico, icon, sheet, toast } from "./ui.js";
import { speak, stopSpeaking } from "./voice.js";

const SYMBOLS = ['"', "(", ")", ",", "=", "+", "-", "*", "/", "%", "<", ">", ":", "[", "]", "."];
const DIGITS = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"];
const PAIRS = { '"': '"', "(": ")", "[": "]" };
const coarse = matchMedia("(pointer: coarse)").matches;

/** The words in a solution, in the order a learner needs them, written in their own language. */
export function tokensFor(code, profile) {
  const text = code.replace(/"[^"\n]*"|'[^'\n]*'/g, " ").replace(/#.*$/gm, " ");
  const aliases = [...new Set(Object.values(profile.words || {}).flat())]
    .filter(Boolean).sort((a, b) => b.length - a.length);
  const word = (c) => !!c && /[\p{L}\p{N}_]/u.test(c);
  const latin = (c) => /[A-Za-z]/.test(c);
  const out = [];
  const add = (x) => { if (!out.includes(x)) out.push(x); };
  let i = 0;
  while (i < text.length) {
    if (!word(text[i])) { i += 1; continue; }
    const hit = aliases.find((a) =>
      text.substr(i, a.length).toLowerCase() === a.toLowerCase()
      && !(word(text[i - 1]) && latin(a[0]))
      && !(word(text[i + a.length]) && latin(a[a.length - 1])));
    if (hit) { add(hit); i += hit.length; continue; }
    let j = i;
    while (j < text.length && word(text[j])) j += 1;
    const piece = text.slice(i, j);
    if (!/^\d+$/.test(piece)) add(piece);
    i = j;
  }
  return out.slice(0, 14);
}

export class LessonView {
  /** `lesson` is /api/lesson output, or {free: true, title, starter} for a free-play idea. */
  constructor(lesson) {
    this.lesson = lesson;
    this.free = !!lesson.free;
    this.helpUsed = 0;
    this.hintsShown = 0;
    this.kb = !coarse;
    this.run = null;
    this.tab = "out";
    this.screen = h("div", { class: "screen" });
    this.timer = setInterval(() => { if (!document.hidden) addSeconds(5); }, 5000);
    document.getElementById("app").append(this.screen);
    this.free ? this.build() : this.story();
  }

  close() {
    this.stop(true);
    stopSpeaking();
    clearInterval(this.timer);
    this.stage = null;
    this.screen.remove();
    core.refresh();
  }

  // ---------------------------------------------------------------- shared top bar
  top(extra = []) {
    const l = this.lesson;
    const pips = this.free ? null : h("div", { class: "pips" },
      Array.from({ length: l.of }, (_, i) => h("i", { class: i + 1 < l.number ? "on" : i + 1 === l.number ? "here" : "" })));
    return h("div", { class: "topbar" },
      h("button", { class: "iconbtn flat", "aria-label": t("close"), html: ico("cross"), onclick: () => this.close() }),
      h("div", { class: "title" }, h("b", { text: l.title }), this.free ? null : h("span", { class: "small muted", text: l.topic.title }), pips),
      ...extra);
  }

  readBtn(getText) {
    return h("button", { class: "iconbtn", "aria-label": t("readAloud"), html: ico("speaker"), onclick: () => speak(getText()) });
  }

  // ---------------------------------------------------------------- phase 1: story
  story() {
    const l = this.lesson;
    const pip = h("div", { class: "pip big bob", style: "margin:0 auto" });
    setPip(pip, "idle");
    this.screen.replaceChildren(
      this.top([this.readBtn(() => `${l.story}. ${l.task}`)]),
      h("div", { class: "scroll", style: "display:grid;gap:16px;align-content:start" },
        h("div", { class: "center" }, pip),
        h("div", { class: "bubble", style: "font-size:1.15rem", dir: "auto", text: l.story }),
        h("div", { class: "job" }, h("span", { html: ico("flag") }),
          h("div", {}, h("div", { class: "small", style: "opacity:.7", text: t("yourJob") }), h("div", { dir: "auto", text: l.task })))),
      h("div", { class: "dock" },
        h("button", { class: "btn go", onclick: () => { sfx.pop(); this.build(); } }, t("letsBuild"), h("span", { html: ico("next") }))));
    if (me.voice) speak(`${l.story}. ${l.task}`, { quiet: true });
  }

  // ---------------------------------------------------------------- phase 2: build
  build() {
    const l = this.lesson;
    this.ta = h("textarea", {
      spellcheck: "false", autocapitalize: "off", autocomplete: "off", autocorrect: "off", dir: "auto",
      lang: ["hi", "hn"].includes(getLang()) ? "en" : null,  // keep 0-9 looking like the digit keys
      "aria-label": t("words"), rows: "6", inputmode: this.kb ? "text" : "none",
    });
    this.ta.value = l.starter || "";
    this.ta.addEventListener("input", () => this.grow());
    this.ta.addEventListener("keydown", (e) => this.onKey(e));

    this.goalsEl = h("ul", { class: "goals" });
    this.setGoals((l.goals || []).map((label) => ({ label, ok: null, note: "" })));
    this.pipEl = h("div", { class: "pip" });
    setPip(this.pipEl, "idle");
    this.hintEl = h("div", { class: "bubble", dir: "auto", hidden: true });
    this.hintWrap = h("div", { class: "row", style: "margin-top:12px;align-items:flex-start", hidden: true }, this.pipEl, h("div", { class: "grow" }, this.hintEl));

    this.out = h("div", { class: "out empty", text: t("emptyRun") });
    this.ask = h("form", { class: "ask", hidden: true, onsubmit: (e) => this.sendAnswer(e) },
      this.askInput = h("input", { placeholder: t("sayIt"), "aria-label": t("sayIt"), autocomplete: "off" }),
      h("button", { class: "btn small blue", type: "submit" }, t("send")));
    const canvas = h("canvas");
    this.empty = h("div", { class: "empty", text: t("emptyRun") });
    this.paper = h("div", { class: "paper", hidden: true }, canvas, this.empty);
    this.segOut = h("button", { role: "tab", "aria-selected": "true", onclick: () => this.showTab("out") }, t("output"));
    this.segPic = h("button", { role: "tab", "aria-selected": "false", onclick: () => this.showTab("pic") }, t("picture"));
    this.result = h("div", { class: "result" },
      h("div", { class: "seg", role: "tablist" }, this.segOut, this.segPic),
      this.out, this.paper, this.ask);
    this.stage = new Stage(canvas, this.empty);

    const key = (label, onclick, cls = "") => h("button", { class: `key ${cls}`, onclick, "aria-label": label.length > 2 ? label : undefined }, label);
    const util = [
      h("button", { class: "key util", "aria-pressed": String(this.kb), "aria-label": "keyboard", html: ico("keyboard"), onclick: (e) => this.toggleKb(e.currentTarget) }),
      key("↵", () => this.newline(), "util"), key("⇥", () => this.put("    "), "util"), key("⌫", () => this.back(), "util"),
    ];
    const wordKeys = tokensFor(`${l.starter}\n${l.solution || ""}`, core.profile).map((w) => key(w, () => this.putWord(w), "word"));
    const symKeys = [...DIGITS, ...SYMBOLS].map((s) => key(s, () => this.tap(s)));
    this.keys1 = h("div", { class: "keys" }, ...util, ...wordKeys);
    this.keys2 = h("div", { class: "keys" }, ...symKeys);
    const tray = h("div", { class: "tray" }, wordKeys.length ? this.keys1 : h("div", { class: "keys" }, ...util), this.keys2);
    // keep the caret where it is when a key is tapped
    tray.addEventListener("pointerdown", (e) => { if (e.target.closest(".key") && !e.target.closest("[aria-pressed]")) e.preventDefault(); });

    this.runBtn = h("button", { class: "btn gold", onclick: () => this.runCode() });
    this.setRunLabel(false);
    this.checkBtn = this.free ? null : h("button", { class: "btn go", onclick: () => this.check() }, h("span", { html: ico("check") }), t("check"));
    this.hintBtn = this.free ? null : h("button", { class: "btn hintbtn", "aria-label": t("hint"), onclick: () => this.hint() }, h("span", { html: ico("bulb") }));

    this.screen.replaceChildren(
      this.top(this.free ? [] : [
        h("button", { class: "iconbtn", "aria-label": t("story"), html: ico("book"), onclick: () => this.showStory() }),
        this.readBtn(() => `${l.task}`)]),
      h("div", { class: "scroll", id: "lessonScroll" },
        this.free ? null : h("div", { class: "job" }, h("span", { html: ico("flag") }), h("div", { dir: "auto", text: l.task })),
        this.free ? null : this.goalsEl,
        this.hintWrap,
        h("div", { class: "editor" }, this.ta),
        this.result),
      tray,
      h("div", { class: "dock" }, this.hintBtn, this.runBtn, this.checkBtn));
    this.grow();
    if (l.block_tip) this.note(l.block_tip);
  }

  showStory() {
    const l = this.lesson;
    const s = sheet(h("div", { style: "display:grid;gap:12px" },
      h("div", { class: "row" }, h("div", { class: "pip", html: "" }), h("h2", { class: "display", text: l.title })),
      h("div", { class: "bubble", style: "font-size:1.1rem", dir: "auto", text: l.story }),
      h("div", { class: "row" },
        this.readBtn(() => `${l.story}. ${l.task}`),
        h("button", { class: "btn block grow", onclick: () => s.close() }, t("close")))));
    setPip(s.box.querySelector(".pip"), "idle");
  }

  note(text) {
    this.hintWrap.hidden = false;
    this.hintEl.hidden = false;
    this.hintEl.textContent = text;
  }

  // ---------------------------------------------------------------- the editor
  grow() {
    this.ta.style.height = "auto";
    this.ta.style.height = `${Math.max(150, this.ta.scrollHeight + 4)}px`;
  }

  put(text, back = 0) {
    const ta = this.ta;
    ta.setRangeText(text, ta.selectionStart, ta.selectionEnd, "end");
    if (back) ta.selectionStart = ta.selectionEnd = ta.selectionStart - back;
    ta.dispatchEvent(new Event("input"));
    sfx.click();
    if (this.kb || !coarse) ta.focus({ preventScroll: true });
  }

  tap(ch) {
    const ta = this.ta;
    const next = ta.value[ta.selectionStart];
    if ([")", "]", '"'].includes(ch) && next === ch && ta.selectionStart === ta.selectionEnd) {
      ta.selectionStart = ta.selectionEnd = ta.selectionStart + 1;
      sfx.click();
      return;
    }
    if (ch in PAIRS) this.put(ch + PAIRS[ch], 1);
    else this.put(ch);
  }

  putWord(w) {
    const before = this.ta.value[this.ta.selectionStart - 1];
    this.put(before && /[\p{L}\p{N}_]/u.test(before) ? ` ${w}` : w);
  }

  back() {
    const ta = this.ta;
    const s = ta.selectionStart, e = ta.selectionEnd;
    if (s !== e) ta.setRangeText("", s, e, "end");
    else if (s > 0) ta.setRangeText("", s - 1, s, "end");
    ta.dispatchEvent(new Event("input"));
    sfx.click();
  }

  /** New line that keeps the indent, and adds one after a line ending in a colon. */
  newline() {
    const ta = this.ta;
    const upto = ta.value.slice(0, ta.selectionStart);
    const line = upto.slice(upto.lastIndexOf("\n") + 1);
    const indent = line.match(/^ */)[0] + (/[:：]\s*$/.test(line) ? "    " : "");
    this.put(`\n${indent}`);
  }

  onKey(e) {
    if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); this.newline(); }
    else if (e.key === "Tab" && !e.shiftKey) { e.preventDefault(); this.put("    "); }
  }

  toggleKb(btn) {
    this.kb = !this.kb;
    btn.setAttribute("aria-pressed", String(this.kb));
    this.ta.inputMode = this.kb ? "text" : "none";
    if (this.kb) this.ta.focus();
    else this.ta.blur();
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
    this.out.className = "out empty";
    this.out.textContent = t("emptyRun");
    this.ask.hidden = true;
    this.stage.reset();
    this.drew = false;
    this.showTab("out");
  }

  write(text, cls = "") {
    if (this.out.classList.contains("empty")) { this.out.className = "out"; this.out.textContent = ""; }
    this.out.append(cls ? h("span", { class: cls, text }) : document.createTextNode(text));
    this.out.scrollTop = this.out.scrollHeight;
  }

  errorCard(err) {
    const card = h("div", { class: "errcard", dir: "auto" }, h("b", { text: err.title || "!" }));
    if (err.source_line?.trim()) card.append(h("div", { class: "src", text: err.source_line }));
    if (err.hint) card.append(h("div", { text: err.hint }));
    if (err.suggestion) card.append(h("div", {}, "→ ", h("code", { text: err.suggestion })));
    if (err.line) card.append(h("div", { class: "small muted", text: `#${err.line}` }));
    if (this.out.classList.contains("empty")) { this.out.className = "out"; this.out.textContent = ""; }
    this.out.append(card);
    this.showTab("out");
  }

  setRunLabel(running) {
    this.runBtn.replaceChildren(h("span", { html: ico(running ? "stop" : "play") }), running ? t("stop") : t("run"));
  }

  // ---------------------------------------------------------------- running
  async runCode() {
    if (this.run) { this.stop(); return; }
    this.clearResult();
    this.setRunLabel(true);
    sfx.run();
    const run = { id: null, source: null };
    this.run = run;
    let res;
    try {
      res = await api.run(this.ta.value, core.profile.id, false);
    } catch (err) {
      this.run = null; this.setRunLabel(false);
      this.write(`${err.message}\n`, "e");
      return;
    }
    if (this.run !== run) { if (res.run_id) api.stop(res.run_id).catch(() => {}); return; }
    if (res.error) {
      this.run = null; this.setRunLabel(false);
      sfx.oops(); setPip(this.pipEl, "oops");
      this.errorCard(res.error);
      return;
    }
    run.id = res.run_id;
    run.source = new EventSource(api.streamUrl(run.id));
    run.source.onmessage = (m) => { if (this.run === run) this.onEvent(run, JSON.parse(m.data)); };
    run.source.onerror = () => { if (this.run === run) { this.endRun(); this.write(`${t("offline")}\n`, "e"); } };
  }

  onEvent(run, ev) {
    if (ev.type === "stdout") this.write(ev.text);
    else if (ev.type === "stderr") this.write(ev.text, "e");
    else if (ev.type === "draw") {
      if (!this.drew) { this.drew = true; this.showTab("pic"); }
      this.stage.add(ev.cmd);
    } else if (ev.type === "input") {
      this.ask.hidden = false;
      this.askInput.value = "";
      this.askInput.focus();
      sfx.ask();
    } else if (ev.type === "error") {
      this.errorCard(ev.error);
      sfx.oops(); setPip(this.pipEl, "oops");
    } else if (ev.type === "exit") {
      this.endRun();
      if (ev.status === "ok") {
        sfx.done();
        if (this.out.classList.contains("empty") && !this.drew) this.write(`${t("ranOk")}\n`);
      }
    }
  }

  async sendAnswer(e) {
    e.preventDefault();
    const run = this.run;
    if (!run?.id) return;
    const text = this.askInput.value;
    this.ask.hidden = true;
    this.write(`${text}\n`, "in");
    try { await api.sendInput(run.id, text); } catch { /* the run already ended */ }
  }

  endRun() {
    this.run?.source?.close();
    this.run = null;
    this.setRunLabel(false);
    this.ask.hidden = true;
  }

  stop(silent = false) {
    const run = this.run;
    if (!run) return;
    if (run.id) api.stop(run.id).catch(() => {});
    this.endRun();
    if (!silent) this.write("■\n");
  }

  // ---------------------------------------------------------------- hints
  hint() {
    const l = this.lesson;
    sfx.click();
    if (this.hintsShown >= l.hints.length) {
      this.askAnswer();
      return;
    }
    this.hintsShown += 1;
    this.helpUsed = Math.min(2, this.helpUsed + 1);
    setPip(this.pipEl, "idle");
    this.note(`${t("hintLeft", { n: this.hintsShown, total: l.hints.length })}: ${l.hints[this.hintsShown - 1]}`);
    if (me.voice) speak(l.hints[this.hintsShown - 1], { quiet: true });
    document.getElementById("lessonScroll")?.scrollTo({ top: 0, behavior: "smooth" });
  }

  askAnswer() {
    const s = sheet(h("div", { style: "display:grid;gap:12px" },
      h("h2", { class: "display center", text: t("answer") }),
      h("p", { class: "center", text: t("answerAsk") }),
      h("div", { class: "row" },
        h("button", { class: "btn grow", onclick: () => s.close() }, t("no")),
        h("button", { class: "btn gold grow", onclick: () => { s.close(); this.helpUsed = 2; this.ta.value = this.lesson.solution; this.grow(); } }, t("yes")))));
  }

  // ---------------------------------------------------------------- checking
  setGoals(items) {
    this.goalsEl.replaceChildren(...items.map((g) => h("li", { class: g.ok === true ? "ok" : g.ok === false ? "bad" : "" },
      h("span", { class: "mark", html: g.ok === true ? ico("check") : g.ok === false ? ico("cross") : "" }),
      h("span", { dir: "auto" }, g.label, g.note ? h("span", { class: "note", text: g.note }) : null))));
  }

  async check() {
    if (this.checking) return;
    this.checking = true;
    this.stop(true);
    this.clearResult();
    this.checkBtn.disabled = true;
    let report;
    try {
      report = await api.check(this.lesson.id, this.ta.value, core.profile.id, this.helpUsed, lessonLang());
    } catch (err) {
      toast(err.message);
      this.checking = false; this.checkBtn.disabled = false;
      return;
    }
    this.checking = false;
    this.checkBtn.disabled = false;
    if (report.checks?.length) this.setGoals(report.checks);
    if (report.error) this.errorCard(report.error);
    if (report.output) this.write(report.output.endsWith("\n") ? report.output : `${report.output}\n`);
    if (report.strokes?.length) { this.stage.show(report.strokes); this.drew = true; this.showTab("pic"); }
    if (report.passed) this.win(report);
    else {
      sfx.oops(); setPip(this.pipEl, "oops");
      this.note(`${t("almost")} ${t("almostSub")}`);
      this.screen.querySelector(".editor").classList.remove("shake");
      void this.screen.offsetWidth;
      this.screen.querySelector(".editor").classList.add("shake");
      document.getElementById("lessonScroll")?.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  win(report) {
    const l = this.lesson;
    const before = core.progress[l.id] || 0;
    const got = report.stars;
    core.progress[l.id] = Math.max(before, got);
    const gain = (before === 0 ? 40 : 0) + Math.max(0, got - before) * 20;
    const levelBefore = playerLevel();
    me.xp += gain;
    if (before === 0) addLevelToday();
    const fresh = awardBadges(core.progress);
    save();
    sfx.win(); confetti();
    const pip = h("div", { class: "pip big bob", style: "margin:0 auto" });
    setPip(pip, "happy");
    const next = l.next;
    const s = sheet(h("div", { class: "win", style: "display:grid;gap:12px" },
      pip,
      h("h2", { text: t("great") }),
      h("div", { class: "stars-big" }, [1, 2, 3].map((n) => {
        const el = icon("star", n <= got ? "pop" : "off");
        el.style.animationDelay = `${n * 0.18}s`;
        return el;
      })),
      h("p", { class: "center muted", text: got === 3 ? t("gotStars", { n: 3 }) : `${t("gotStars", { n: got })} · ${t("noHintBonus")}` }),
      gain ? h("div", { class: "xp", text: t("xpGain", { n: gain }) }) : null,
      playerLevel() > levelBefore ? h("div", { class: "xp", text: `🎉 ${t("levelUp", { n: playerLevel() })}` }) : null,
      fresh.length ? h("div", { class: "row", style: "justify-content:center;gap:18px" }, fresh.map((id) => {
        const b = BADGES.find((x) => x.id === id);
        return h("div", { class: "badge" }, h("div", { class: "medal", html: ico(b.icon) }), t(b.label));
      })) : null,
      next
        ? h("button", { class: "btn go block", onclick: () => { s.close(); this.close(); core.openLesson(next); } }, t("next"), h("span", { html: ico("next") }))
        : h("button", { class: "btn go block", onclick: () => { s.close(); this.close(); } }, t("done")),
      h("div", { class: "row" },
        h("button", { class: "btn grow", onclick: () => s.close() }, t("again")),
        h("button", { class: "btn grow", onclick: () => { s.close(); this.close(); } }, t("close")))),
    { dismissible: false });
  }
}
