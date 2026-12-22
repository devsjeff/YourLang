// One Robot Beach level: a short task, the beach, arrow blocks and boxes to fill.
import { app } from "../app.js";
import { confetti } from "../lib/fx.js";
import { sfx } from "../lib/sound.js";
import { h, icon } from "../lib/dom.js";
import { fromPython } from "../engine/words.js";
import { getLang, setLang, t } from "../lib/strings.js";
import { speak, stopSpeaking } from "../lib/voice.js";
import { addLevelToday, awardBadges, me, myProfile, playerLevel, save } from "../lib/store.js";
import { button, langSwitch, slotDeck, tool } from "./kit.js";
import { badgeRow, starRow } from "./parts.js";
import { Scene } from "./scene.js";
import { BEACH, blocksToPython, countBlocks, playProgram, starsFor } from "./world.js";

export const BLOCK_NAME = { up: "blkUp", down: "blkDown", left: "blkLeftMove", right: "blkRightMove", say: "blkSay" };
const REASON = { bump: "bump", short: "short", stars: "missedStars", say: "noSay" };
// Only the levels that bring something new explain it; the others need just their task.
const TIP = { b1: "tipTap", b7: "tipSay" };

/** The program the boxes spell out. */
export const toBlocks = (program) => program.filter(Boolean).map((k) => (k === "say" ? { k, text: t("sayText") } : { k }));

export class BeachLevel {
  constructor(index) {
    this.index = index;
    this.level = BEACH[index];
    this.program = Array(this.level.max).fill(null);
    this.root = h("div", { class: "island-game" });
    document.getElementById("app").replaceChildren(this.root);
    this.draw();
    if (me.voice) speak(`${this.task()} ${this.tip()}`, { quiet: true });
  }

  task() { return t(`b${this.index + 1}`); }
  tip() { return TIP[this.level.id] ? t(TIP[this.level.id]) : ""; }

  leave(next) {
    stopSpeaking();
    this.scene?.destroy();
    next();
  }

  draw() {
    this.scene?.destroy();
    const scene = this.scene = new Scene(this.level);
    let busy = false;
    const tip = h("p", { class: "is-tip", role: "status", text: this.tip() });
    const title = h("h1", { text: this.task(), tabindex: "-1" });
    const dots = h("div", { class: "is-dots", role: "img", "aria-label": t("beachN", { n: this.index + 1 }) },
      BEACH.map((lv, i) => h("i", { class: i === this.index ? "here" : me.beach[lv.id] ? "done" : "" })));
    const header = h("header", { class: "is-top" },
      tool("back", t("back"), () => this.leave(() => app.home("map"))),
      dots,
      langSwitch((code) => {
        if (busy) return;
        stopSpeaking();
        setLang(code);
        me.lang = getLang();
        save();
        this.draw();
      }));

    const go = button("is-run", () => run(), icon("play"), t("go"));
    const calm = () => {
      scene.reset();
      tip.textContent = this.tip();
      tip.classList.remove("oops");
      go.disabled = !this.program.some(Boolean);
      go.classList.toggle("ready", this.program.every(Boolean));
    };
    const panel = slotDeck({ kinds: this.level.blocks, program: this.program, name: (k) => t(BLOCK_NAME[k]), onChange: calm });
    const content = h("div", { class: "is-content" }, panel.palette, panel.row);
    const deck = h("section", { class: "is-deck" }, content, h("div", { class: "is-actions" }, go));
    go.disabled = !this.program.some(Boolean);

    this.root.replaceChildren(header, h("main", { class: "is-main" },
      h("div", { class: "is-objective" }, h("div", {}, title, tip),
        tool("speaker", t("readAloud"), () => speak(`${title.textContent} ${tip.textContent}`))),
      h("div", { class: "is-game" }, h("div", { class: "is-board", dir: "ltr" }, scene.el), deck)));
    scene.fit();

    const run = async () => {
      if (busy) return;
      busy = true;
      stopSpeaking();
      scene.reset();
      tip.textContent = this.tip();
      tip.classList.remove("oops");
      scene.el.scrollIntoView({ block: "nearest" });
      go.disabled = true;
      panel.lock(true);
      sfx.run();
      const python = blocksToPython(toBlocks(this.program));
      const result = await playProgram(this.level, python);
      const played = await scene.play(result.frames);
      busy = false;
      if (!played || !this.root.isConnected || !content.isConnected) return;
      if (result.win) { this.win(content, deck, python); return; }
      panel.lock(false);
      go.disabled = false;
      sfx.oops();
      scene.mood("oops");
      tip.textContent = `${t(REASON[result.reason] || "short", { n: result.missed })} ${t("tryAgain")}`;
      tip.classList.add("oops");
      if (me.voice) speak(tip.textContent, { quiet: true });
      setTimeout(() => { if (!busy && content.isConnected) scene.reset(); }, 900);
    };
  }

  win(content, deck, python) {
    const lv = this.level;
    const got = starsFor(lv, countBlocks(toBlocks(this.program)));
    const before = me.beach[lv.id] || 0;
    me.beach[lv.id] = Math.max(before, got);
    const gain = (before === 0 ? 50 : 0) + Math.max(0, got - before) * 20;
    const levelBefore = playerLevel();
    me.xp += gain;
    if (before === 0) addLevelToday();
    const fresh = awardBadges();
    save();
    sfx.win();
    confetti();
    this.scene.mood("happy");

    const last = this.index === BEACH.length - 1;
    const next = button("is-run", () => this.leave(() => (last ? app.workshop(1) : app.beach(this.index + 1))),
      t(last ? "toWorkshop" : "next"), icon("next"));
    content.replaceChildren(
      h("div", { class: "is-win", role: "status" },
        starRow(got, true, true),
        h("h2", { text: t(last ? "beachDone" : "great") }),
        playerLevel() > levelBefore ? h("p", { text: t("levelUp", { n: playerLevel() }) }) : null,
        badgeRow(fresh)),
      // The blocks were code all along: show it in the child's own words.
      h("div", { class: "is-code" }, h("span", { text: t("youWrote") }), h("code", { dir: "ltr", text: fromPython(python, myProfile()) })));
    deck.querySelector(".is-actions").replaceChildren(
      tool("refresh", t("replay"), () => { this.program.fill(null); this.draw(); }), next);
    next.focus({ preventScroll: true });
    next.scrollIntoView({ block: "nearest", behavior: "smooth" });
    if (me.voice) speak(t("great"), { quiet: true });
  }
}
