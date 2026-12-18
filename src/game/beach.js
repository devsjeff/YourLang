// One Robot Beach level: Pip, the beach, and the blocks.
import { app } from "../app.js";
import { confetti } from "../lib/fx.js";
import { sfx } from "../lib/sound.js";
import { h, ico, sheet, toast } from "../lib/dom.js";
import { fromPython } from "../engine/words.js";
import { t } from "../lib/strings.js";
import { speak, stopSpeaking } from "../lib/voice.js";
import {
  addLevelToday, awardBadges, baseProfile, me, myProfile, playerLevel, save,
} from "../lib/store.js";
import { BlockEditor } from "./blocks.js";
import { badgeRow, codeCard, pip, starRow, topbar } from "./parts.js";
import { Scene } from "./scene.js";
import { BEACH, blocksToPython, countBlocks, playProgram, starsFor } from "./world.js";

const REASON = { bump: "bump", short: "short", stars: "missedStars", say: "noSay" };

export class BeachLevel {
  constructor(index) {
    this.index = index;
    this.level = BEACH[index];
    this.busy = false;
    this.screen = h("div", { class: "screen beach" });
    document.getElementById("app").replaceChildren(this.screen);
    this.build();
  }

  title() { return t(`b${this.index + 1}t`); }
  task() { return t(`b${this.index + 1}`); }

  close() {
    stopSpeaking();
    this.scene?.destroy();
    app.home("map");
  }

  build() {
    const lv = this.level;
    this.scene = new Scene(lv);
    this.editor = new BlockEditor({ allowed: lv.blocks, max: lv.max, onChange: () => { this.scene.reset(); this.feedback(null); } });
    this.mascot = pip("idle", "mini bob");
    this.say = h("div", { class: "bubble", dir: "auto", text: this.task() });
    this.go = h("button", { class: "btn go big", type: "button", onclick: () => this.run() }, h("span", { html: ico("play") }), t("go"));
    this.peekBtn = h("button", { class: "btn ghost", type: "button", onclick: () => this.peek() }, h("span", { html: ico("code") }), t("peek"));
    this.screen.replaceChildren(
      topbar({
        title: this.title(), sub: t("beachN", { n: this.index + 1 }), onBack: () => this.close(),
        right: [h("button", { class: "iconbtn", type: "button", "aria-label": "read aloud", html: ico("speaker"), onclick: () => speak(`${this.title()}. ${this.task()}`) })],
      }),
      h("div", { class: "scroll beach-body" },
        h("div", { class: "talk" }, this.mascot, this.say),
        h("div", { class: "playfield" }, this.scene.el, this.editor.el)),
      h("div", { class: "dock" }, this.peekBtn, this.go));
    this.scene.fit();
    if (me.voice) speak(`${this.title()}. ${this.task()}`);
  }

  feedback(text, good = false) {
    this.say.textContent = text ?? this.task();
    this.say.classList.toggle("bad", !!text && !good);
  }

  /** Show the blocks as the code they really are. */
  peek() {
    const python = blocksToPython(this.editor.prog) || "# (add some blocks first)";
    const mine = me.custom ? myProfile() : baseProfile();
    const s = sheet(h("div", { class: "stack" },
      h("h2", { class: "display center", text: t("peekTitle") }),
      codeCard(t("peekMine", { lang: mine.native }), fromPython(python, mine), "mine"),
      codeCard(t("peekPy"), python, "py"),
      h("p", { class: "center muted", text: t("peekText") }),
      h("button", { class: "btn block", onclick: () => s.close() }, t("close"))));
  }

  async run() {
    if (this.busy) return;
    if (!this.editor.prog.length) {
      sfx.oops(); toast(t("emptyProg"));
      this.editor.el.classList.remove("shake"); void this.editor.el.offsetWidth; this.editor.el.classList.add("shake");
      return;
    }
    this.busy = true;
    this.go.disabled = true;
    this.scene.reset();
    sfx.run();
    const result = await playProgram(this.level, blocksToPython(this.editor.prog));
    const played = await this.scene.play(result.frames);
    this.busy = false;
    this.go.disabled = false;
    if (!played) return;
    if (result.win) return this.win();
    sfx.oops();
    this.scene.mood("oops");
    const key = REASON[result.reason];
    this.feedback(key ? t(key, { n: result.missed }) : result.error?.message || t("short"));
    setTimeout(() => { this.scene.reset(); }, 900);
  }

  win() {
    const lv = this.level;
    const used = countBlocks(this.editor.prog);
    const got = starsFor(lv, used);
    const before = me.beach[lv.id] || 0;
    me.beach[lv.id] = Math.max(before, got);
    const gain = (before === 0 ? 50 : 0) + Math.max(0, got - before) * 20;
    const levelBefore = playerLevel();
    me.xp += gain;
    if (before === 0) addLevelToday();
    const fresh = awardBadges();
    save();
    sfx.win(); confetti();
    this.scene.mood("happy");
    const last = this.index === BEACH.length - 1;
    const mascot = pip("happy", "big bob");
    const s = sheet(h("div", { class: "win stack" },
      mascot,
      h("h2", { class: "display", text: last ? t("beachDone") : used <= lv.par ? t("perfect") : t("great") }),
      starRow(got, true, true),
      h("p", { class: "center muted", text: t("blocksUsed", { n: used }) }),
      last ? h("p", { class: "center", text: t("beachDoneText") }) : null,
      gain ? h("div", { class: "xp", text: t("xpGain", { n: gain }) }) : null,
      playerLevel() > levelBefore ? h("div", { class: "xp", text: t("levelUp", { n: playerLevel() }) }) : null,
      badgeRow(fresh),
      last
        ? h("button", { class: "btn go block", onclick: () => { s.close(); this.scene.destroy(); app.workshop(1); } }, t("toWorkshop"), h("span", { html: ico("next") }))
        : h("button", { class: "btn go block", onclick: () => { s.close(); this.scene.destroy(); app.beach(this.index + 1); } }, t("next"), h("span", { html: ico("next") })),
      h("div", { class: "row" },
        h("button", { class: "btn grow", onclick: () => { s.close(); this.scene.reset(); this.feedback(null); } }, t("replay")),
        h("button", { class: "btn grow", onclick: () => { s.close(); this.close(); } }, t("close")))),
    { dismissible: false });
  }
}
