// The four tabs: Learn, Make, Stars and Me.
import { api } from "../../js/api.js";
import { setPip } from "../../js/mascot.js";
import { configureSound, sfx } from "../../js/sound.js";
import { allLevels, core, finished, isFreeTopic, isLocked, nextLevel, stars } from "./core.js";
import { LessonView } from "./lesson.js";
import { openParent, openPlus } from "./sheets.js";
import {
  BADGES, DAILY_GOAL, lastWeek, levelsToday, me, playerLevel, resetLocal, save, streak, xpIntoLevel, XP_PER_LEVEL,
} from "./state.js";
import { LANGS, getLang, langMeta, t } from "./strings.js";
import { h, ico, icon, sheet, toast } from "./ui.js";

const COLOURS = { tomato: "var(--tomato)", cobalt: "var(--cobalt)", marigold: "var(--gold)", leaf: "var(--leaf)", plum: "var(--plum)" };
const locale = () => (getLang() === "hn" ? "en-IN" : langMeta().voice);

function pip(mood = "idle", cls = "") {
  const el = h("div", { class: `pip ${cls}` });
  setPip(el, mood);
  return el;
}

// ---------------------------------------------------------------- Learn
export function learnScreen() {
  const s = streak();
  const done = levelsToday();
  const ratio = Math.min(1, done / DAILY_GOAL);
  const go = nextLevel();
  const C = 2 * Math.PI * 27;

  const topbar = h("div", { class: "row", style: "justify-content:space-between;margin-bottom:6px" },
    h("span", { class: "chip fire", html: `${ico("flame")}<span>${s}</span>` }),
    h("span", { class: "chip star", html: `${ico("star")}<span>${stars()}</span>` }),
    me.plus ? h("span", { class: "tag", text: "Plus" })
      : h("button", { class: "btn small gold", onclick: openPlus }, h("span", { html: ico("crown") }), t("plusTag")));

  const hero = h("div", { class: "hero" }, pip("idle", "bob"),
    h("div", { class: "grow" }, h("h1", { text: s > 0 ? t("streakDays", { n: s }) : t("hello") }),
      h("p", { class: "muted", text: s > 0 ? t("keepGoing") : t("streakStart") })));

  const goal = h("div", { class: "card goal" },
    h("div", { class: "ring" },
      h("div", { html: `<svg viewBox="0 0 64 64"><circle class="track" cx="32" cy="32" r="27" fill="none" stroke-width="8"/><circle class="bar" cx="32" cy="32" r="27" fill="none" stroke-width="8" stroke-linecap="round" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - ratio)}"/></svg>`, style: "width:100%;height:100%" }),
      h("b", { text: `${Math.min(done, DAILY_GOAL)}/${DAILY_GOAL}` })),
    h("div", { class: "grow" }, h("b", { text: t("goalTitle") }), h("div", { class: "muted small", text: t("goalCount", { done: Math.min(done, DAILY_GOAL), goal: DAILY_GOAL }) })),
    go ? h("button", { class: "btn go small", onclick: () => core.openLesson(go.id) }, t("continue"), h("span", { html: ico("next") })) : null);

  const topics = core.topics.map((topic) => {
    const lockedTopic = !me.plus && !isFreeTopic(topic.id);
    const got = topic.levels.filter((l) => core.progress[l.id]).length;
    const next = go && topic.levels.some((l) => l.id === go.id) ? go.id : null;
    return h("section", { class: "topic" },
      h("div", { class: `topic-head ${topic.color === "marigold" ? "gold" : ""}`, style: `background:${COLOURS[topic.color] || "var(--cobalt)"}` },
        h("span", { html: ico(topic.icon) }),
        h("div", { class: "grow" }, h("h2", { text: topic.title }), h("p", { text: topic.blurb })),
        lockedTopic ? h("span", { class: "tag", text: t("plusTag") }) : h("b", { text: t("levelsDone", { done: got, total: topic.levels.length }) })),
      h("div", { class: "levels" }, topic.levels.map((lv, i) => {
        const st = core.progress[lv.id] || 0;
        const locked = isLocked(lv.id);
        const cls = locked ? "locked" : st ? "done" : lv.id === next ? "next" : "";
        return h("button", { class: `lv ${cls}`, "aria-label": `${lv.title}${locked ? ` – ${t("locked")}` : ""}`, onclick: () => (locked ? openPlus() : core.openLesson(lv.id)) },
          h("span", { class: "dot", html: locked ? ico("lock") : st ? ico("check") : String(i + 1) }),
          h("span", { class: "stars", html: [1, 2, 3].map((n) => ico("star", n <= st ? "" : "off")).join("") }),
          h("span", { class: "name", text: lv.title }));
      })));
  });

  const upsell = me.plus ? null : h("div", { class: "upsell" },
    h("h3", { text: t("plusTitle") }), h("p", { text: t("plusLead") }),
    h("button", { class: "btn gold block", onclick: openPlus }, h("span", { html: ico("crown") }), t("trial")));

  return h("div", { class: "scroll" }, topbar, hero, goal, ...topics, upsell);
}

// ---------------------------------------------------------------- Make
let examples = null;
let examplesFor = "";

export function makeScreen(rerender) {
  const box = h("div", { class: "examples" }, h("div", { class: "spin" }));
  const wrap = h("div", { class: "scroll" },
    h("div", { class: "hero" }, pip("happy", "bob"), h("div", { class: "grow" }, h("h1", { class: "display", text: t("makeTitle") }), h("p", { class: "muted", text: t("makeSub") }))),
    box,
    h("a", { class: "item", href: "/studio", style: "margin-top:16px;text-decoration:none;color:inherit" }, h("span", { html: ico("code") }),
      h("span", { class: "k" }, t("studio"), h("div", { class: "small muted", text: t("studioSub") })), h("span", { html: ico("next") })));

  const paint = () => {
    box.replaceChildren(...examples.map((ex, i) => {
      const locked = !me.plus && i >= 4;
      return h("button", { class: "item", onclick: () => (locked ? openPlus() : openIdea(ex)) },
        h("span", { html: ico(locked ? "lock" : "spark") }), h("span", { class: "k", text: ex.title }),
        locked ? h("span", { class: "tag", text: t("plusTag") }) : h("span", { html: ico("play") }));
    }));
  };
  const key = `${core.profile.id}|${langMeta().lesson}`;
  if (examples && examplesFor === key) paint();
  else api.examples(core.profile.id, langMeta().lesson).then((res) => { examples = res.examples; examplesFor = key; paint(); })
    .catch((e) => { box.replaceChildren(h("p", { class: "muted", text: e.message })); });
  void rerender;
  return wrap;
}

function openIdea(ex) {
  sfx.pop();
  new LessonView({ free: true, title: ex.title, starter: ex.code, solution: "", hints: [], goals: [], block_tip: "" });
}

// ---------------------------------------------------------------- Stars
export function starsScreen() {
  const stat = (label, value, color) => h("div", { class: "stat" }, h("b", { text: String(value), style: color ? `color:${color}` : "" }), h("span", { class: "muted small", text: label }));
  const week = lastWeek(locale());
  const earned = new Set(me.badges);
  return h("div", { class: "scroll" },
    h("div", { class: "hero" }, pip("happy", "bob"), h("div", { class: "grow" }, h("h1", { class: "display", text: t("starsTitle") }), h("p", { class: "muted", text: t("levelUp", { n: playerLevel() }) }),
      h("div", { style: "height:10px;border:2.5px solid var(--line);border-radius:6px;background:var(--card-2);margin-top:6px;overflow:hidden" }, h("div", { style: `height:100%;width:${(xpIntoLevel() / XP_PER_LEVEL) * 100}%;background:var(--leaf)` })))),
    h("div", { class: "stats" }, stat(t("stars"), stars(), "var(--gold)"), stat(t("levels"), `${finished()}/${allLevels().length}`), stat(t("xp"), me.xp, "var(--leaf)"), stat(t("streak"), streak(), "var(--tomato)")),
    h("h2", { class: "sec", text: t("thisWeek") }),
    h("div", { class: "week" }, week.map((d) => h("div", {}, h("i", { class: d.on ? "on" : "", html: d.on ? ico("check") : "" }), d.label))),
    h("h2", { class: "sec", text: t("badges") }),
    h("div", { class: "badges" }, BADGES.map((b) => h("div", { class: `badge ${earned.has(b.id) ? "" : "off"}` },
      h("div", { class: "medal", html: ico(earned.has(b.id) ? b.icon : "lock") }), t(b.label)))));
}

// ---------------------------------------------------------------- Me
export function meScreen(rerender, changeLang, changeWords) {
  const toggle = (label, icon_, on, onChange) => h("div", { class: "item" }, h("span", { html: ico(icon_) }), h("span", { class: "k", text: label }),
    h("button", { class: "switch", role: "switch", "aria-checked": String(on), "aria-label": label, onclick: (e) => {
      const next = e.currentTarget.getAttribute("aria-checked") !== "true";
      e.currentTarget.setAttribute("aria-checked", String(next));
      onChange(next);
    } }));
  const link = (label, icon_, value, onclick) => h("button", { class: "item", onclick }, h("span", { html: ico(icon_) }), h("span", { class: "k", text: label }),
    value ? h("span", { class: "v", text: value }) : null, h("span", { html: ico("next") }));

  const wordsName = me.words === "python" ? "Python" : core.profile.native || core.profile.name;
  return h("div", { class: "scroll" },
    h("div", { class: "hero" }, pip("idle", "bob"), h("div", { class: "grow" }, h("h1", { class: "display", text: t("meTitle") }), h("p", { class: "muted", text: me.plus ? t("planPlus") : t("planFree") }))),
    me.plus ? null : h("button", { class: "btn primary block", style: "margin-top:12px", onclick: openPlus }, h("span", { html: ico("crown") }), t("plusTitle")),
    h("div", { class: "list" },
      link(t("appLang"), "globe", langMeta().native, () => pickLanguage(changeLang)),
      link(t("codeWords"), "code", wordsName, () => pickWords(changeWords)),
      toggle(t("sound"), "speaker", me.sound, (v) => { me.sound = v; configureSound({ on: v }); save(); if (v) sfx.pop(); }),
      toggle(t("voice"), "book", me.voice, (v) => { me.voice = v; save(); }),
      toggle(t("dark"), "moon", document.documentElement.dataset.theme === "night", (v) => {
        me.dark = v; save(); document.documentElement.dataset.theme = v ? "night" : "paper";
      }),
      link(t("parent"), "shield", "", openParent),
      link(t("studio"), "code", "", () => { location.href = "/studio"; }),
      link(t("reset"), "trash", "", () => confirmReset(rerender))),
    h("p", { class: "note-box", style: "margin-top:16px", text: t("about") }));
}

function confirmReset(rerender) {
  const s = sheet(h("div", { style: "display:grid;gap:12px" },
    h("h2", { class: "display center", text: t("reset") }), h("p", { class: "center", text: t("resetAsk") }),
    h("div", { class: "row" },
      h("button", { class: "btn grow", onclick: () => s.close() }, t("no")),
      h("button", { class: "btn primary grow", onclick: async () => {
        try { await api.clearProgress(); } catch (e) { toast(e.message); }
        core.progress = {}; resetLocal(); s.close(); rerender(); toast(t("done"));
      } }, t("yes")))));
}

export function pickLanguage(onPick) {
  const s = sheet(h("div", { style: "display:grid;gap:12px" },
    h("h2", { class: "display center", text: t("pickLang") }),
    h("div", { class: "langs" }, LANGS.map((l) => h("button", { class: "lang", "aria-pressed": String(l.code === getLang()), lang: l.code === "hn" ? "hi-Latn" : l.code,
      onclick: () => { s.close(); onPick(l.code); } }, l.native)))));
}

function pickWords(onPick) {
  const rows = [{ id: "python", label: "Python", sub: t("wordsPythonDesc") },
    ...core.profiles.filter((p) => p.id !== "python").map((p) => ({ id: p.id, label: p.native || p.name, sub: p.name }))];
  const s = sheet(h("div", { style: "display:grid;gap:10px" },
    h("h2", { class: "display center", text: t("codeWords") }),
    h("div", { class: "list", style: "margin:0" }, rows.map((r) => h("button", { class: "item", "aria-pressed": String((me.words === "python" ? "python" : core.profile.id) === r.id),
      onclick: () => { s.close(); onPick(r.id); } }, h("span", { class: "k" }, r.label, h("div", { class: "small muted", text: r.sub })),
      (me.words === "python" ? "python" : core.profile.id) === r.id ? h("span", { html: ico("check") }) : null)))));
}

void icon;
