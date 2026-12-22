// Word Workshop: one command at a time the child picks a word, plays a short puzzle with
// their own words on the blocks, and names their language.
import { app } from "../app.js";
import { confetti } from "../lib/fx.js";
import { sfx } from "../lib/sound.js";
import { h, icon, sheet, toast } from "../lib/dom.js";
import { clean, compileProfile, fromPython, validateProfile } from "../engine/words.js";
import { getLang, t } from "../lib/strings.js";
import { speak, stopSpeaking } from "../lib/voice.js";
import {
  addLevelToday, awardBadges, baseProfile, me, mergeWords, playerLevel, presetForLang, save,
} from "../lib/store.js";
import { ORDER } from "../engine/course.js";
import { toBlocks } from "./beach.js";
import { art, button, flyWord, slotDeck, tool } from "./kit.js";
import { badgeRow, pip } from "./parts.js";
import { Scene } from "./scene.js";
import { SUGGEST } from "./suggest.js";
import { checkWord, takenWords } from "./wordcheck.js";
import { WORKSHOP_LEVEL, blocksToPython, playProgram } from "./world.js";

export const COMMANDS = [
  { py: "up", kind: "up" },
  { py: "down", kind: "down" },
  { py: "left", kind: "left" },
  { py: "right", kind: "right" },
  { py: "print", kind: "say" },
];
const COLORS = ["#ff6a55", "#ffc933", "#2fcf9a", "#2d8cff", "#8b5cf6", "#ff7eb6"];
const TRY = COMMANDS.length;
const NAME = TRY + 1;

export class Workshop {
  constructor() {
    this.step = 0;
    this.base = presetForLang();
    this.baseWords = { ...baseProfile().words, ...me.custom?.words };
    this.ci = !!this.base.options.case_insensitive;
    const current = me.custom?.words || (me.firstWord ? { print: [me.firstWord] } : {});
    this.picks = Object.fromEntries(COMMANDS.map((c) => [c.py, (current[c.py] || this.baseWords[c.py] || [c.py])[0]]));
    this.name = me.custom?.name || t("w4Ph");
    this.color = me.custom?.color || COLORS[4];
    this.program = Array(WORKSHOP_LEVEL.max).fill(null);
    this.root = h("div", { class: "island-game" });
    document.getElementById("app").replaceChildren(this.root);
    this.draw();
  }

  close() {
    stopSpeaking();
    this.scene?.destroy();
    app.home("map");
  }

  /** The words as chosen so far, merged into the learner's language pack. */
  candidateData() {
    return { ...this.base, id: "mine", words: { ...this.baseWords, ...mergeWords(this.baseWords, this.picks) } };
  }
  candidate() { return compileProfile(this.candidateData()); }

  /** What is wrong with the word chosen for one command, or "". */
  problem(py) {
    const taken = takenWords(this.candidateData().words, this.ci, [py]);
    return checkWord(py, clean(this.picks[py] || ""), taken, this.ci);
  }

  go(step) {
    stopSpeaking();
    sfx.pop();
    this.step = step;
    this.draw();
  }

  draw() {
    this.scene?.destroy();
    this.scene = null;
    const view = this.step === TRY ? this.tryIt() : this.step === NAME ? this.nameIt() : this.pickWord(COMMANDS[this.step]);
    const header = h("header", { class: "is-top" },
      tool("back", t("back"), () => (this.step ? this.go(this.step - 1) : this.close())),
      h("div", { class: "is-dots", role: "img", "aria-label": t("isl2") },
        Array.from({ length: NAME + 1 }, (_, i) => h("i", { class: i === this.step ? "here" : i < this.step ? "done" : "" }))),
      tool("cross", t("close"), () => this.close()));
    const title = h("h1", { text: view.title, tabindex: "-1" });
    this.root.replaceChildren(header, h("main", { class: "is-main" },
      h("div", { class: "is-objective" }, h("div", {}, title, view.tip),
        tool("speaker", t("readAloud"), () => speak(`${view.title} ${view.tip.textContent}`))),
      h("div", { class: `is-game${view.board ? "" : " is-single"}` }, view.board || null, view.deck)));
    this.scene?.fit();
    title.focus({ preventScroll: true });
    this.root.scrollTop = 0;
    if (me.voice) speak(`${view.title} ${view.tip.textContent}`, { quiet: true });
  }

  // ---- one command, one word
  pickWord(c) {
    const ideas = [...new Set([this.baseWords[c.py]?.[0] || c.py, ...((SUGGEST[getLang()] || SUGGEST.en)[c.py] || [])])].slice(0, 3);
    const tip = h("p", { class: "is-tip", text: t("wPickTip") });
    const input = h("input", {
      id: "is-word", class: "is-field", dir: "auto", type: "text", value: this.picks[c.py],
      spellcheck: "false", autocomplete: "off", maxlength: "24",
    });
    const error = h("span", { class: "is-error", role: "status" });
    const next = button("is-run", () => { if (!next.disabled) this.go(this.step + 1); }, t("next2"), icon("next"));
    const chips = ideas.map((word) => button("is-choice big", (e) => {
      const chip = e.currentTarget;
      input.value = word;
      sfx.click();
      update();
      flyWord(chip, input, this.root);
    }, h("span", { dir: "auto" }, word)));
    const update = () => {
      this.picks[c.py] = input.value.trim();
      const message = this.problem(c.py);
      error.textContent = message;
      input.setAttribute("aria-invalid", String(!!message));
      next.disabled = !!message;
      chips.forEach((chip) => chip.setAttribute("aria-pressed", String(chip.textContent === input.value)));
    };
    input.addEventListener("input", update);
    input.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.isComposing) next.click(); });
    update();
    const deck = h("section", { class: "is-deck" },
      h("div", { class: "is-content" },
        h("div", { class: `is-command is-piece ${c.kind}` }, art(c.kind), t(`cmd${c.py}`)),
        h("div", { class: "is-suggestions center" }, chips),
        h("label", { class: "is-own", for: "is-word", text: t("ownWord") }),
        input, error),
      h("div", { class: "is-actions" }, next));
    return { title: t("wPick"), tip, deck };
  }

  // ---- try the words in a puzzle
  tryIt() {
    const scene = this.scene = new Scene(WORKSHOP_LEVEL);
    const profile = this.candidate();
    const tip = h("p", { class: "is-tip", role: "status", text: t("w3Text") });
    const mine = h("code", { dir: "ltr" });
    const code = h("div", { class: "is-code" }, h("span", { text: t("viewWords") }), mine);
    const run = button("is-run", () => play(), icon("play"), t("go"));
    let busy = false;
    let won = false;
    const show = () => {
      mine.textContent = fromPython(blocksToPython(toBlocks(this.program)), profile) || "…";
      run.disabled = !this.program.some(Boolean);
    };
    const panel = slotDeck({
      kinds: WORKSHOP_LEVEL.blocks, program: this.program,
      name: (kind) => this.picks[kind === "say" ? "print" : kind],
      onChange: () => {
        scene.reset();
        tip.textContent = t("w3Text");
        tip.classList.remove("oops");
        show();
      },
    });
    show();
    const content = h("div", { class: "is-content" }, panel.palette, panel.row, code);
    const deck = h("section", { class: "is-deck" }, content, h("div", { class: "is-actions" }, run));
    const play = async () => {
      if (won) return this.go(NAME);
      if (busy) return;
      busy = true;
      stopSpeaking();
      scene.reset();
      scene.el.scrollIntoView({ block: "nearest" });
      run.disabled = true;
      panel.lock(true);
      sfx.run();
      const result = await playProgram(WORKSHOP_LEVEL, blocksToPython(toBlocks(this.program)));
      const played = await scene.play(result.frames);
      busy = false;
      if (!played || !content.isConnected) return;
      run.disabled = false;
      if (result.win) {
        won = true;
        scene.mood("happy");
        sfx.win();
        confetti();
        tip.textContent = t("w3Ok");
        run.replaceChildren(t("next2"), icon("next"));
        if (me.voice) speak(tip.textContent, { quiet: true });
        return;
      }
      panel.lock(false);
      sfx.oops();
      scene.mood("oops");
      tip.textContent = `${t({ bump: "bump", say: "noSay" }[result.reason] || "short")} ${t("tryAgain")}`;
      tip.classList.add("oops");
      setTimeout(() => { if (!busy && content.isConnected) scene.reset(); }, 900);
    };
    return { title: t("w3Title"), tip, board: h("div", { class: "is-board", dir: "ltr" }, scene.el), deck };
  }

  // ---- name the language
  nameIt() {
    const tip = h("p", { class: "is-tip", text: t("w4Text") });
    const input = h("input", { id: "is-name", class: "is-field big", value: this.name, placeholder: t("w4Ph"), maxlength: "24", dir: "auto", "aria-label": t("myLangName") });
    const create = button("is-run", () => this.create(), icon("wand"), t("w4Btn"));
    input.addEventListener("input", () => { this.name = input.value.trim(); create.disabled = !this.name; });
    create.disabled = !this.name;
    const swatches = h("div", { class: "swatches" }, COLORS.map((color) => h("button", {
      class: "swatch", type: "button", style: `background:${color}`, "aria-label": color, "aria-pressed": String(color === this.color),
      onclick: (e) => { this.color = color; sfx.click(); [...swatches.children].forEach((s) => s.setAttribute("aria-pressed", String(s === e.currentTarget))); },
    })));
    const deck = h("section", { class: "is-deck" },
      h("div", { class: "is-content" }, input, swatches),
      h("div", { class: "is-actions" }, create));
    return { title: t("w4Title"), tip, deck };
  }

  create() {
    const first = !me.custom;
    const issues = validateProfile(this.candidate());
    if (issues.length) { toast(t("wordsFix", { n: issues.length })); return; }
    me.custom = { name: this.name, color: this.color, words: { ...me.custom?.words, ...mergeWords(this.baseWords, this.picks) } };
    me.firstWord = null;
    const before = playerLevel();
    if (first) { me.xp += 100; addLevelToday(); }
    const fresh = awardBadges();
    save();
    sfx.win();
    confetti();
    const s = sheet(h("div", { class: "win stack" },
      pip("happy", "big bob"),
      h("h2", { class: "display", text: t("w4Born", { name: this.name }) }),
      h("p", { class: "center", text: t("w4Done") }),
      first ? h("div", { class: "xp", text: t("xpGain", { n: 100 }) }) : null,
      playerLevel() > before ? h("div", { class: "xp", text: t("levelUp", { n: playerLevel() }) }) : null,
      badgeRow(fresh),
      h("button", { class: "btn go block", onclick: () => { s.close(); this.scene?.destroy(); app.lesson(ORDER[0]); } }, t("toPeak"), h("span", {}, icon("next"))),
      h("button", { class: "btn block", onclick: () => { s.close(); this.close(); } }, t("done"))), { dismissible: false });
  }
}
