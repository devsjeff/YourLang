// The four tabs: Adventure (the map), Make, Stars and Me.
import { app } from "../app.js";
import { EXAMPLES, TOPICS, exampleTitle, levelText, topicText } from "../engine/course.js";
import { configureSound, sfx } from "../lib/sound.js";
import { h, ico, sheet, toast } from "../lib/dom.js";
import { LANGS, getLang, langMeta, t } from "../lib/strings.js";
import {
  BADGES, DAILY_GOAL, FREE_TOPICS, SUMMIT_LEVELS, XP_PER_LEVEL, beachDone, doneCount, lastWeek, levelsToday, me, peakDone, playerLevel,
  pyCount, resetAll, save, streak, totalStars, xpIntoLevel,
} from "../lib/store.js";
import { isLocked } from "./peak.js";
import { ICON_BEACH, ICON_PEAK, ICON_WORK } from "./intro.js";
import { pip } from "./parts.js";
import { openParent, openPlus } from "./sheets.js";
import { openWordsEditor } from "./wordsEditor.js";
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

// ---------------------------------------------------------------- Adventure
function node({ label, state, stars = 0, onclick, text }) {
  return h("button", { class: `node ${state}`, type: "button", "aria-label": label, onclick },
    h("span", { class: "dot", html: state === "locked" ? ico("lock") : state === "done" ? ico("check") : "" }, state === "locked" || state === "done" ? null : text),
    h("span", { class: "stars", html: [1, 2, 3].map((n) => ico("star", n <= stars ? "" : "off")).join("") }),
    h("span", { class: "name", text: label }));
}

export function mapScreen() {
  const s = streak();
  const done = levelsToday();
  const ratio = Math.min(1, done / DAILY_GOAL);
  const go = nextStep();
  const C = 2 * Math.PI * 27;
  const workshopOpen = !!me.beach.b6 || !!me.custom;
  const peakOpen = !!me.custom;

  const topbar = h("div", { class: "row between" },
    h("span", { class: "chip fire", html: `${ico("flame")}<span>${s}</span>` }),
    h("span", { class: "chip star", html: `${ico("star")}<span>${totalStars()}</span>` }),
    me.plus ? h("span", { class: "tag", text: "Plus" }) : h("button", { class: "btn small gold", type: "button", onclick: openPlus }, h("span", { html: ico("crown") }), t("plusTag")));

  const hero = h("div", { class: "hero" }, pip("idle", "hero-pip bob"),
    h("div", { class: "grow" },
      h("h1", { class: "display", text: s > 0 ? t("streakDays", { n: s }) : t("hello") }),
      go ? h("button", { class: "btn go", type: "button", onclick: () => runStep(go) }, h("span", { html: ico("play") }), `${t("continueAdv")}`) : h("p", { class: "muted", text: t("summitDone") }),
      go ? h("p", { class: "small muted next-label", text: go.label }) : null));

  const goal = h("div", { class: "card goal" },
    h("div", { class: "ring" },
      h("div", { class: "ringsvg", html: `<svg viewBox="0 0 64 64"><circle class="track" cx="32" cy="32" r="27" fill="none" stroke-width="8"/><circle class="bar" cx="32" cy="32" r="27" fill="none" stroke-width="8" stroke-linecap="round" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - ratio)}"/></svg>` }),
      h("b", { text: `${Math.min(done, DAILY_GOAL)}/${DAILY_GOAL}` })),
    h("div", { class: "grow" }, h("b", { text: t("goalTitle") }), h("div", { class: "muted small", text: t("goalCount", { done: Math.min(done, DAILY_GOAL), goal: DAILY_GOAL }) })));

  // Island 1: Robot Beach
  const nextBeach = BEACH.findIndex((l) => !me.beach[l.id]);
  const beach = h("section", { class: "island beach" },
    h("div", { class: "banner" }, h("div", { class: "art", html: ICON_BEACH }), h("div", { class: "grow" }, h("h2", { text: t("isl1") }), h("p", { text: t("isl1d") })), h("b", { class: "count", text: `${beachDone()}/${BEACH.length}` })),
    h("div", { class: "path" }, BEACH.map((lv, i) => node({
      label: t(`b${i + 1}t`), text: String(i + 1), stars: me.beach[lv.id] || 0,
      state: me.beach[lv.id] ? "done" : i === nextBeach ? "next" : "open", onclick: () => app.beach(i),
    }))));

  // Island 2: Word Workshop
  const workshop = h("section", { class: `island work${workshopOpen ? "" : " locked"}` },
    h("div", { class: "banner" }, h("div", { class: "art", html: ICON_WORK }), h("div", { class: "grow" }, h("h2", { text: t("isl2") }), h("p", { text: workshopOpen ? t("isl2d") : t("wsLocked") })),
      me.custom ? h("b", { class: "count", html: ico("check") }) : (workshopOpen ? null : h("span", { class: "lockico", html: ico("lock") }))),
    workshopOpen ? h("div", { class: "wsbody" },
      me.custom
        ? h("div", { class: "mylang" }, h("div", { class: "lang-badge", style: `background:${me.custom.color}`, text: ([...me.custom.name][0] || "?").toUpperCase() }),
          h("div", { class: "grow" }, h("b", { text: me.custom.name }), h("div", { class: "small muted", text: t("myLangSub") })),
          h("button", { class: "btn small", type: "button", onclick: () => app.workshop(2) }, h("span", { html: ico("pencil") }), t("myWords")))
        : h("button", { class: "btn go block", type: "button", onclick: () => app.workshop(1) }, h("span", { html: ico("wand") }), t("wTitle"))) : null);

  // Island 3: Python Peak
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
  const peak = h("section", { class: `island peak${peakOpen ? "" : " locked"}` },
    h("div", { class: "banner" }, h("div", { class: "art", html: ICON_PEAK }), h("div", { class: "grow" }, h("h2", { text: t("isl3") }), h("p", { text: peakOpen ? t("isl3d") : t("peakLocked2") })),
      peakOpen ? h("b", { class: "count", text: `${peakDone()}/40` }) : h("span", { class: "lockico", html: ico("lock") })),
    peakOpen ? [summit, ...topics] : null);

  const upsell = me.plus ? null : h("div", { class: "upsell" }, h("h3", { text: t("plusTitle") }), h("p", { text: t("plusLead") }),
    h("button", { class: "btn gold block", type: "button", onclick: openPlus }, h("span", { html: ico("crown") }), t("trial")));

  return h("div", { class: "scroll" }, topbar, hero, goal, beach, workshop, peak, upsell);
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
      link(t("myWords"), "code", me.custom?.name || "", () => (me.custom ? openWordsEditor(() => app.refresh()) : toast(t("wsLocked")))),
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
