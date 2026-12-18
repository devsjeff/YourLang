// Word Workshop: see that blocks are Python, then choose your own words and name your language.
import { app } from "../app.js";
import { confetti } from "../lib/fx.js";
import { sfx } from "../lib/sound.js";
import { h, ico, sheet, toast } from "../lib/dom.js";
import { clean, compileProfile, fromPython, toPython, validateProfile } from "../engine/words.js";
import { friendlyError } from "../engine/friendly.js";
import { getLang, t } from "../lib/strings.js";
import {
  addLevelToday, awardBadges, baseProfile, me, mergeWords, playerLevel, presetForLang, save,
} from "../lib/store.js";
import { CodeBox } from "./editor.js";
import { badgeRow, pip, topbar } from "./parts.js";
import { Scene } from "./scene.js";
import { SUGGEST } from "./suggest.js";
import { checkWord, takenWords } from "./wordcheck.js";
import { WORKSHOP_LEVEL, playProgram } from "./world.js";

const COMMANDS = [
  { py: "forward", kind: "walk", code: "forward()" },
  { py: "turn_left", kind: "left", code: "turn_left()" },
  { py: "turn_right", kind: "right", code: "turn_right()" },
  { py: "print", kind: "say", code: 'print("Hello")' },
];
const LABEL = { walk: "blkWalk", left: "blkLeft", right: "blkRight", say: "blkSay" };
const COLORS = ["#ff6a55", "#ffc933", "#2fcf9a", "#2d8cff", "#8b5cf6", "#ff7eb6"];
const EXAMPLE = 'forward()\nforward()\nforward()\nturn_left()\nforward()\nprint("Hi")';

export class Workshop {
  constructor(step = 1) {
    this.step = me.custom && step === 1 ? 2 : step;
    this.base = presetForLang();
    this.baseWords = baseProfile().words;
    this.ci = !!this.base.options.case_insensitive;
    const current = me.custom?.words || {};
    this.picks = Object.fromEntries(COMMANDS.map((c) => [c.py, (current[c.py] || this.baseWords[c.py] || [c.py])[0]]));
    this.name = me.custom?.name || "";
    this.color = me.custom?.color || COLORS[0];
    this.screen = h("div", { class: "screen workshop" });
    document.getElementById("app").replaceChildren(this.screen);
    this.draw();
  }

  close() { this.scene?.destroy(); app.home("map"); }

  /** The words as chosen so far, merged into the learner's language pack. */
  candidateData() {
    return { ...this.base, id: "mine", words: { ...this.baseWords, ...mergeWords(this.baseWords, this.picks) } };
  }
  candidate() { return compileProfile(this.candidateData()); }

  problems() {
    const words = this.candidateData().words;
    const out = {};
    const partner = {};
    for (const c of COMMANDS) {
      // Check each command against every OTHER command's words.
      const taken = takenWords(words, this.ci, [c.py]);
      const pick = this.picks[c.py] || "";
      const m = checkWord(c.py, pick, taken, this.ci);
      if (!m) continue;
      out[c.py] = m;
      const w = clean(pick);
      partner[c.py] = taken.get(this.ci ? w.toLowerCase() : w);
    }
    // When two commands share a word, blame the one the learner just changed, not the other one.
    const edited = this.lastEdited;
    if (edited && out[edited]) for (const py of Object.keys(out)) if (py !== edited && partner[py] === edited) delete out[py];
    return out;
  }

  draw() {
    this.scene?.destroy(); this.scene = null;
    const body = [this.step1, this.step2, this.step3, this.step4][this.step - 1].call(this);
    this.screen.replaceChildren(
      topbar({ title: t("wTitle"), sub: t("wStep", { n: this.step }), onBack: () => this.close() }),
      h("div", { class: "dots padded" }, [1, 2, 3, 4].map((n) => h("i", { class: n === this.step ? "here" : n < this.step ? "on" : "" }))),
      h("div", { class: "scroll" }, body.el),
      h("div", { class: "dock" },
        this.step > 1 ? h("button", { class: "btn", type: "button", "aria-label": t("back"), "data-i": "back", html: ico("back"), onclick: () => { this.step -= 1; sfx.click(); this.draw(); } }) : null,
        body.action));
    body.after?.();
  }

  go(n) { this.step = n; sfx.pop(); this.draw(); }

  // ---- 1: the secret code
  step1() {
    let decoded = false;
    const after = h("p", { class: "lead pop-in", hidden: true, text: t("w1After") });
    const rows = COMMANDS.map((c) => h("div", { class: "drow" },
      h("div", { class: `blk k-${c.kind} chip` }, h("span", { class: "nm", text: t(LABEL[c.kind]) })),
      h("span", { class: "arrow", html: ico("next") }),
      h("code", { class: "secret", dir: "ltr", text: "• • •" })));
    const next = h("button", { class: "btn go grow", type: "button", disabled: true, onclick: () => this.go(2) }, t("next2"), h("span", { html: ico("next") }));
    const decode = h("button", { class: "btn gold", type: "button", onclick: async () => {
      if (decoded) return;
      decoded = true; decode.disabled = true; sfx.run();
      for (let i = 0; i < COMMANDS.length; i++) {
        await new Promise((r) => setTimeout(r, 380));
        const code = rows[i].querySelector(".secret");
        code.textContent = COMMANDS[i].code; code.classList.add("revealed"); sfx.pop();
      }
      after.hidden = false; next.disabled = false; me.workshop.decoded = true; save();
    } }, h("span", { html: ico("wand") }), t("w1Btn"));
    return { el: h("div", { class: "stack center" }, pip("idle", "big bob"), h("h1", { class: "display", text: t("w1Title") }), h("p", { class: "lead", text: t("w1Text") }), h("div", { class: "decoder" }, rows), decode, after), action: next };
  }

  // ---- 2: choose the words
  step2() {
    const sug = SUGGEST[getLang()] || SUGGEST.en;
    const next = h("button", { class: "btn go grow", type: "button", onclick: () => this.go(3) }, t("next2"), h("span", { html: ico("next") }));
    const cards = [];
    const refresh = () => {
      const bad = this.problems();
      cards.forEach(({ c, input, note }) => {
        const msg = bad[c.py];
        input.classList.toggle("bad", !!msg);
        note.textContent = msg || t("wordOk");
        note.className = `note ${msg ? "bad" : "good"}`;
      });
      next.disabled = Object.keys(bad).length > 0;
    };
    const list = COMMANDS.map((c) => {
      const input = h("input", { class: "wordin", value: this.picks[c.py], "aria-label": `${t(`cmd${c.py}`)}`, spellcheck: "false", autocomplete: "off", dir: "auto", maxlength: "30" });
      const note = h("div", { class: "note" });
      input.addEventListener("input", () => { this.picks[c.py] = input.value.trim(); this.lastEdited = c.py; refresh(); });
      const ideas = [...new Set([...(sug[c.py] || []), ...(this.baseWords[c.py] || [])])].slice(0, 5);
      const chips = h("div", { class: "ideas" }, ideas.map((w) => h("button", { class: "chip", type: "button", onclick: () => { input.value = w; this.picks[c.py] = w; this.lastEdited = c.py; sfx.click(); refresh(); } }, w)));
      cards.push({ c, input, note });
      return h("div", { class: "wcard" },
        h("div", { class: "whead" }, h("div", { class: `blk k-${c.kind} chip` }, h("span", { class: "nm", text: t(`cmd${c.py}`) })), h("code", { class: "pyword", dir: "ltr", text: c.code })),
        h("label", { class: "flabel", text: t("yourWord") }), input, note,
        h("div", { class: "flabel small", text: t("ideas") }), chips);
    });
    return { el: h("div", { class: "stack" }, h("h1", { class: "display center", text: t("w2Title") }), h("p", { class: "lead center", text: t("w2Text") }), ...list), action: next, after: refresh };
  }

  // ---- 3: test it
  step3() {
    const profile = this.candidate();
    this.scene = new Scene(WORKSHOP_LEVEL);
    const words = COMMANDS.map((c) => ({ label: profile.reverse[c.py], py: c.py }));
    const box = new CodeBox({ value: "", words, rows: 7, label: t("w3Title") });
    const msg = h("div", { class: "bubble", dir: "auto", text: t("w3Text") });
    const next = h("button", { class: "btn go grow", type: "button", onclick: () => this.go(4) }, t("next2"), h("span", { html: ico("next") }));
    next.disabled = true;
    const run = h("button", { class: "btn gold grow", type: "button", onclick: async () => {
      run.disabled = true; this.scene.reset(); sfx.run();
      const r = await playProgram(WORKSHOP_LEVEL, toPython(box.value, profile));
      const played = await this.scene.play(r.frames);
      run.disabled = false;
      if (!played) return;
      if (r.win) { msg.textContent = t("w3Ok"); msg.className = "bubble good"; sfx.win(); confetti(); this.scene.mood("happy"); next.disabled = false; me.workshop.tested = true; save(); }
      else {
        sfx.oops(); this.scene.mood("oops");
        if (r.error) { const f = friendlyError(r.error, profile, box.value, getLang()); msg.textContent = `${f.title}. ${f.hint}${f.suggestion ? `  → ${f.suggestion}` : ""}`; }
        else msg.textContent = `${t("w3Fail")} ${t({ bump: "bump", short: "short", say: "noSay" }[r.reason] || "short")}`;
        msg.className = "bubble bad";
        setTimeout(() => this.scene.reset(), 900);
      }
    } }, h("span", { html: ico("play") }), t("w3Run"));
    const example = h("button", { class: "btn ghost small", type: "button", onclick: () => { box.value = fromPython(EXAMPLE, profile); sfx.pop(); } }, h("span", { html: ico("bulb") }), t("hint"));
    return { el: h("div", { class: "stack" }, h("h1", { class: "display center", text: t("w3Title") }), msg, this.scene.el, box.el, box.tray, example), action: h("div", { class: "row grow" }, run, next), after: () => this.scene.fit() };
  }

  // ---- 4: name it
  step4() {
    const input = h("input", { class: "wordin big", value: this.name, placeholder: t("w4Ph"), maxlength: "24", "aria-label": t("w4Title"), autocomplete: "off", dir: "auto" });
    const badge = h("div", { class: "lang-badge" });
    const paint = () => { badge.textContent = ([...(this.name || t("w4Ph"))][0] || "?").toUpperCase(); badge.style.background = this.color; };
    input.addEventListener("input", () => { this.name = input.value.trim(); paint(); create.disabled = !this.name; });
    const swatches = h("div", { class: "swatches", role: "radiogroup", "aria-label": t("w4Color") }, COLORS.map((c) => h("button", { class: "swatch", type: "button", style: `background:${c}`, "aria-checked": String(c === this.color), role: "radio", "aria-label": c,
      onclick: (e) => { this.color = c; swatches.querySelectorAll(".swatch").forEach((s) => s.setAttribute("aria-checked", String(s === e.currentTarget))); paint(); sfx.click(); } })));
    const create = h("button", { class: "btn go grow", type: "button", disabled: !this.name, onclick: () => this.create() }, h("span", { html: ico("wand") }), t("w4Btn"));
    return { el: h("div", { class: "stack center" }, badge, h("h1", { class: "display", text: t("w4Title") }), h("p", { class: "lead", text: t("w4Text") }), input, h("div", { class: "flabel", text: t("w4Color") }), swatches), action: create, after: paint };
  }

  create() {
    const first = !me.custom;
    me.custom = { name: this.name, color: this.color, words: mergeWords(this.baseWords, this.picks) };
    const issues = validateProfile(this.candidate());
    if (issues.length) { toast(t("wordsFix", { n: issues.length })); return; }
    const before = playerLevel();
    if (first) { me.xp += 100; addLevelToday(); }
    const fresh = awardBadges();
    save();
    sfx.win(); confetti();
    const s = sheet(h("div", { class: "win stack" },
      h("div", { class: "lang-badge big", style: `background:${this.color}`, text: ([...this.name][0] || "?").toUpperCase() }),
      h("h2", { class: "display", text: t("w4Born", { name: this.name }) }),
      h("p", { class: "center", text: t("w4Done") }),
      first ? h("div", { class: "xp", text: t("xpGain", { n: 100 }) }) : null,
      playerLevel() > before ? h("div", { class: "xp", text: t("levelUp", { n: playerLevel() }) }) : null,
      badgeRow(fresh),
      h("button", { class: "btn go block", onclick: () => { s.close(); app.home("map"); } }, t("toPeak"), h("span", { html: ico("next") }))), { dismissible: false });
  }
}
