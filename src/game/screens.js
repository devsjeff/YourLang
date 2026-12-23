// The four tabs: Adventure (the map), Make, Stars and Me.
import { app } from "../app.js";
import { EXAMPLES, TOPICS, exampleTitle, levelText, topicText } from "../engine/course.js";
import { configureSound, sfx } from "../lib/sound.js";
import { h, ico, icon, sheet, toast } from "../lib/dom.js";
import { LANGS, getLang, langMeta, t } from "../lib/strings.js";
import {
  BADGES, FREE_TOPICS, SUMMIT_LEVELS, XP_PER_LEVEL, beachDone, doneCount, lastWeek, me, peakDone, playerLevel,
  pyCount, resetAll, save, streak, totalStars, xpIntoLevel,
} from "../lib/store.js";
import { isLocked } from "./peak.js";
import { ICON_BEACH, ICON_PEAK, ICON_WORK } from "./islands.js";
import { brand, langSwitch } from "./kit.js";
import { pip } from "./parts.js";
import { openParent, openPlus } from "./sheets.js";
import { openWordsEditor } from "./wordsEditor.js";
import { L } from "../kids/text.js";
import { BEACH } from "./world.js";

const COLOURS = { tomato: "var(--coral)", cobalt: "var(--ocean)", marigold: "var(--sun)", leaf: "var(--mint)", plum: "var(--grape)" };
const locale = () => (getLang() === "hn" ? "en-IN" : langMeta().voice);
const lessonLang = () => (["hi", "zh"].includes(getLang()) ? getLang() : null);
const levelTitle = (lv) => levelText(lessonLang(), lv.id).title || lv.title;

/** What to do next, in order: beach, workshop, then Python Peak. */
export function nextStep() {
  const b = BEACH.findIndex((l) => !me.beach[l.id]);
  if (b >= 0) return { kind: "beach", index: b, label: `${t("isl1")} · ${t("beachN", { n: b + 1 })}` };
  if (!me.custom) return { kind: "workshop", label: t("isl2") };
  for (const topic of TOPICS) {
    if (!me.plus && !FREE_TOPICS.includes(topic.id)) continue;
    const lv = topic.levels.find((l) => !me.progress[l.id]);
    if (lv) return { kind: "lesson", id: lv.id, label: `${t("isl3")} · ${levelTitle(lv)}` };
  }
  return null;
}
export const runStep = (s) => (s.kind === "beach" ? app.beach(s.index) : s.kind === "workshop" ? app.workshop(1) : app.lesson(s.id));

// ---------------------------------------------------------------- Home
function node({ label, state, stars = 0, onclick, text }) {
  return h("button", { class: `node ${state}`, type: "button", "aria-label": label, onclick },
    h("span", { class: "dot", html: state === "locked" ? ico("lock") : state === "done" ? ico("check") : "" }, state === "locked" || state === "done" ? null : text),
    h("span", { class: "stars", html: [1, 2, 3].map((n) => ico("star", n <= stars ? "" : "off")).join("") }),
    h("span", { class: "name", text: label }));
}

/** One big Play button and the three islands. Everything else lives behind "More". */
export function mapScreen(changeLang) {
  const go = nextStep();
  const workshopOpen = !!me.beach.b6 || !!me.custom || !!me.firstWord;
  const peakOpen = !!me.custom;
  const nextBeach = BEACH.findIndex((l) => !me.beach[l.id]);

  const levels = h("div", { class: "path home-levels", hidden: true }, BEACH.map((lv, i) => node({
    label: t(`b${i + 1}t`), text: String(i + 1), stars: me.beach[lv.id] || 0,
    state: me.beach[lv.id] ? "done" : i === nextBeach ? "next" : "open", onclick: () => app.beach(i),
  })));

  const island = (cls, art, title, count, open, onclick, attrs = {}) => h("button", {
    class: `home-isle ${cls}${open ? "" : " locked"}`, type: "button", onclick, ...attrs,
  }, h("span", { class: "art", html: art }), h("b", { text: title }),
  h("span", { class: "count" }, open ? count : h("span", { html: ico("lock") })));

  const beach = island("beach", ICON_BEACH, t("isl1"), `${beachDone()}/${BEACH.length}`, true, (e) => {
    levels.hidden = !levels.hidden;
    e.currentTarget.setAttribute("aria-expanded", String(!levels.hidden));
    sfx.click();
  }, { "aria-expanded": "false" });
  const work = island("work", ICON_WORK, t("isl2"), me.custom ? h("span", { html: ico("check") }) : h("span", { html: ico("next") }), workshopOpen,
    () => (workshopOpen ? app.workshop(1) : toast(t("wsLocked"))));
  const peak = island("peak", ICON_PEAK, t("isl3"), `${peakDone()}/40`, peakOpen,
    () => (peakOpen ? app.home("peak") : toast(t("peakLocked2"))));

  return h("div", { class: "island-game home" },
    h("header", { class: "is-top" }, brand(), langSwitch(changeLang)),
    h("main", { class: "is-main" },
      h("div", { class: "home-hero" },
        h("img", { src: "assets/pip.webp", alt: "" }),
        h("h1", { text: go ? t("homeTitle") : t("summitDone") }),
        go ? h("button", { class: "is-run home-play", type: "button", onclick: () => runStep(go) }, icon("play"), t("playNow")) : null,
        go ? h("p", { class: "is-tip", text: go.label }) : null),
      h("div", { class: "home-isles" }, beach, levels, work, peak),
      h("button", { class: "home-more", type: "button", onclick: openMore }, t("more"))));
}

/** The grown-up and extra things, one tap away. */
function openMore() {
  const row = (label, iconName, onclick) => h("button", { class: "item", type: "button", onclick: () => { s.close(); onclick(); } },
    h("span", { html: ico(iconName) }), h("span", { class: "k", text: label }), h("span", { html: ico("next"), "data-i": "next" }));
  const s = sheet(h("div", { class: "stack" },
    h("div", { class: "list" },
      row(t("tabStars"), "star", () => app.home("stars")),
      row(t("tabMake"), "wand", () => app.home("make")),
      row(t("tabMe"), "person", () => app.home("me")),
      row(t("introAgain"), "play", () => app.intro()),
      row(L(["100-level game for little kids", "छोटे बच्चों का 100 लेवल वाला खेल"]), "star", () => app.welcome()),
      document.body.dataset.classroom ? row(t("classroom"), "code", () => location.assign(document.body.dataset.classroom)) : null),
    h("button", { class: "btn block", type: "button", onclick: () => s.close() }, t("close"))));
}

// ---------------------------------------------------------------- Python Peak
export function peakScreen() {
  const go = nextStep();
  const summit = h("div", { class: "summit" }, h("b", { text: t("summit") }), h("span", { text: `${t("summitText", { n: SUMMIT_LEVELS })} (${Math.min(pyCount(), SUMMIT_LEVELS)}/${SUMMIT_LEVELS})` }),
    h("div", { class: "bar" }, h("i", { style: `width:${Math.min(100, (pyCount() / SUMMIT_LEVELS) * 100)}%` })));
  const topics = TOPICS.map((topic) => {
    const lockedTopic = !me.plus && !FREE_TOPICS.includes(topic.id);
    const got = topic.levels.filter((l) => me.progress[l.id]).length;
    const nextId = go?.kind === "lesson" ? go.id : null;
    return h("div", { class: "topic" },
      h("div", { class: "topic-head", style: `background:${COLOURS[topic.color] || "var(--ocean)"}` },
        h("span", { html: ico(topic.icon) }),
        h("div", { class: "grow" }, h("h3", { text: topicText(lessonLang(), topic, "title") }), h("p", { text: topicText(lessonLang(), topic, "blurb") })),
        lockedTopic ? h("span", { class: "tag", text: t("plusTag") }) : h("b", { text: t("levelsDone", { done: got, total: topic.levels.length }) })),
      h("div", { class: "path small" }, topic.levels.map((lv, i) => {
        const locked = isLocked(lv.id);
        return node({
          label: levelTitle(lv), text: String(i + 1), stars: me.progress[lv.id] || 0,
          state: locked ? "locked" : me.progress[lv.id] ? "done" : lv.id === nextId ? "next" : "open",
          onclick: () => (locked ? openPlus() : app.lesson(lv.id)),
        });
      })));
  });
  return h("div", { class: "scroll" }, summit, ...topics);
}

// ---------------------------------------------------------------- Make
export function makeScreen() {
  const box = h("div", { class: "list" }, EXAMPLES.map((ex, i) => {
    const locked = !me.plus && i >= 4;
    return h("button", { class: "item", type: "button", onclick: () => (locked ? openPlus() : (sfx.pop(), app.free({ ...ex, title: exampleTitle(lessonLang(), ex) }))) },
      h("span", { html: ico(locked ? "lock" : "spark") }), h("span", { class: "k", text: exampleTitle(lessonLang(), ex) }),
      locked ? h("span", { class: "tag", text: t("plusTag") }) : h("span", { html: ico("play") }));
  }));
  return h("div", { class: "scroll" },
    h("div", { class: "hero" }, pip("happy", "hero-pip bob"), h("div", { class: "grow" }, h("h1", { class: "display", text: t("makeTitle") }), h("p", { class: "muted", text: t("makeSub") }))),
    box);
}

// ---------------------------------------------------------------- Stars
export function starsScreen() {
  const stat = (label, value, color) => h("div", { class: "stat" }, h("b", { text: String(value), style: color ? `color:${color}` : "" }), h("span", { class: "muted small", text: label }));
  const week = lastWeek(locale());
  const earned = new Set(me.badges);
  return h("div", { class: "scroll" },
    h("div", { class: "hero" }, pip("happy", "hero-pip bob"), h("div", { class: "grow" }, h("h1", { class: "display", text: t("starsTitle") }), h("p", { class: "muted", text: t("levelUp", { n: playerLevel() }) }),
      h("div", { class: "xpbar" }, h("i", { style: `width:${(xpIntoLevel() / XP_PER_LEVEL) * 100}%` })))),
    h("div", { class: "stats" }, stat(t("stars"), totalStars(), "var(--gold)"), stat(t("levels"), `${doneCount()}/${BEACH.length + 40}`), stat(t("xp"), me.xp, "var(--mint)"), stat(t("streak"), streak(), "var(--coral)")),
    h("h2", { class: "sec", text: t("thisWeek") }),
    h("div", { class: "week" }, week.map((d) => h("div", {}, h("i", { class: d.on ? "on" : "", html: d.on ? ico("check") : "" }), d.label))),
    h("h2", { class: "sec", text: t("badges") }),
    h("div", { class: "badges" }, BADGES.map((b) => h("div", { class: `badge ${earned.has(b.id) ? "" : "off"}` }, h("div", { class: "medal", html: ico(earned.has(b.id) ? b.icon : "lock") }), t(b.label)))));
}

// ---------------------------------------------------------------- Me
export function meScreen(changeLang) {
  const toggle = (label, icon_, on, onChange) => h("div", { class: "item" }, h("span", { html: ico(icon_) }), h("span", { class: "k", text: label }),
    h("button", { class: "switch", type: "button", role: "switch", "aria-checked": String(on), "aria-label": label, onclick: (e) => {
      const next = e.currentTarget.getAttribute("aria-checked") !== "true";
      e.currentTarget.setAttribute("aria-checked", String(next));
      onChange(next);
    } }));
  const link = (label, icon_, value, onclick) => h("button", { class: "item", type: "button", onclick }, h("span", { html: ico(icon_) }), h("span", { class: "k", text: label }),
    value ? h("span", { class: "v", text: value }) : null, h("span", { html: ico("next"), "data-i": "next" }));
  return h("div", { class: "scroll" },
    h("div", { class: "hero" }, pip("idle", "hero-pip bob"), h("div", { class: "grow" }, h("h1", { class: "display", text: t("meTitle") }), h("p", { class: "muted", text: me.plus ? t("planPlus") : t("planFree") }))),
    me.plus ? null : h("button", { class: "btn gold block", type: "button", onclick: openPlus }, h("span", { html: ico("crown") }), t("plusTitle")),
    h("div", { class: "list" },
      link(t("appLang"), "globe", langMeta().native, () => pickLanguage(changeLang)),
      link(t("myWords"), "code", me.custom?.name || me.firstWord || "", () => (me.custom ? openWordsEditor(() => app.refresh()) : me.firstWord || me.beach.b6 ? app.workshop(1) : toast(t("wsLocked")))),
      toggle(t("sound"), "speaker", me.sound, (v) => { me.sound = v; configureSound({ on: v }); save(); if (v) sfx.pop(); }),
      toggle(t("voice"), "book", me.voice, (v) => { me.voice = v; save(); }),
      toggle(t("dark"), "moon", document.documentElement.dataset.theme === "night", (v) => { me.dark = v; save(); document.documentElement.dataset.theme = v ? "night" : "day"; }),
      link(t("introAgain"), "play", "", () => app.intro()),
      link(t("parent"), "shield", "", openParent),
      link(t("reset"), "trash", "", () => confirmReset())),
    h("p", { class: "note-box", text: t("about") }));
}

function confirmReset() {
  const s = sheet(h("div", { class: "stack" },
    h("h2", { class: "display center", text: t("reset") }), h("p", { class: "center", text: t("resetAsk") }),
    h("div", { class: "row" },
      h("button", { class: "btn grow", type: "button", onclick: () => s.close() }, t("no")),
      h("button", { class: "btn coral grow", type: "button", onclick: () => { resetAll(); s.close(); app.refresh(); toast(t("done")); } }, t("yes")))));
}

export function pickLanguage(onPick) {
  const s = sheet(h("div", { class: "stack" },
    h("h2", { class: "display center", text: t("pickLang") }),
    h("div", { class: "langs" }, LANGS.map((l) => h("button", { class: "lang", type: "button", "aria-pressed": String(l.code === getLang()), lang: l.code === "hn" ? "hi-Latn" : l.code,
      onclick: () => { s.close(); onPick(l.code); } }, l.native)))));
}
