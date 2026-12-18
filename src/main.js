// YourLang: starts the app. Everything runs in the browser; there is no server.
import { app } from "./app.js";
import { BeachLevel } from "./game/beach.js";
import { showIntro } from "./game/intro.js";
import { pip } from "./game/parts.js";
import { PeakView } from "./game/peak.js";
import { makeScreen, mapScreen, meScreen, starsScreen } from "./game/screens.js";
import { openPlus } from "./game/sheets.js";
import { Workshop } from "./game/workshop.js";
import { h, ico } from "./lib/dom.js";
import { configureSound, sfx } from "./lib/sound.js";
import { LANGS, guessLang, setLang, t } from "./lib/strings.js";
import "./lib/strings_game.js";
import { me, save } from "./lib/store.js";

const root = document.getElementById("app");
let tab = "map";

function applyTheme() {
  const dark = me.dark ?? matchMedia("(prefers-color-scheme: dark)").matches;
  document.documentElement.dataset.theme = dark ? "night" : "day";
}

function useLang(code) {
  me.lang = code; save();
  setLang(code);
}

// ---------------------------------------------------------------- first visit
function welcome() {
  let pick = guessLang();
  setLang(pick);
  const draw = () => {
    const mascot = pip("happy", "huge bob");
    root.replaceChildren(h("div", { class: "screen welcome" },
      h("div", { class: "welcome-art" }, mascot),
      h("h1", { class: "display logo", text: "YourLang" }),
      h("p", { class: "lead", text: t("tagline") }),
      h("h2", { class: "sec center", text: t("pickLang") }),
      h("div", { class: "langs" }, LANGS.map((l) => h("button", { class: "lang", type: "button", "aria-pressed": String(l.code === pick), lang: l.code === "hn" ? "hi-Latn" : l.code,
        onclick: () => { pick = l.code; setLang(pick); sfx.click(); draw(); } }, l.native))),
      h("div", { class: "dock" }, h("button", { class: "btn go grow big", type: "button", onclick: () => { useLang(pick); me.welcomed = true; save(); sfx.pop(); showIntro(); } }, t("letsGo"), h("span", { html: ico("next") })))));
  };
  draw();
}

// ---------------------------------------------------------------- the main tabs
const TABS = [["map", "tabMap", "flag"], ["make", "tabMake", "wand"], ["stars", "tabStars", "star"], ["me", "tabMe", "person"]];

function home(next = tab) {
  tab = next;
  const scrollY = root.querySelector(".tabview .scroll")?.scrollTop || 0;
  const content = { map: mapScreen, make: makeScreen, stars: starsScreen, me: () => meScreen(changeLang) }[tab]();
  const nav = h("nav", { class: "tabbar", "aria-label": "Tabs" }, TABS.map(([id, label, icon]) => h("button", { type: "button", class: id === tab ? "on" : "", "aria-current": id === tab ? "page" : null,
    onclick: () => { if (id !== tab) { sfx.click(); home(id); } } }, h("span", { html: ico(icon) }), h("span", { text: t(label) }))));
  root.replaceChildren(h("div", { class: "screen home" }, h("div", { class: "tabview" }, content), nav));
  const sc = root.querySelector(".tabview .scroll");
  if (sc && scrollY) sc.scrollTop = scrollY;
}

function changeLang(code) { useLang(code); home("me"); }

Object.assign(app, {
  home,
  beach: (i) => new BeachLevel(Math.max(0, Math.min(7, i))),
  workshop: (step) => new Workshop(step),
  lesson: (id) => new PeakView(id),
  free: (ex) => new PeakView({ free: true, title: ex.title, code: ex.code }),
  intro: () => showIntro(),
  plus: openPlus,
  refresh: () => home(tab),
});

// ---------------------------------------------------------------- go
configureSound({ on: me.sound });
applyTheme();
if (!me.welcomed || !me.lang) welcome();
else { setLang(me.lang); me.introSeen ? home("map") : showIntro(); }
