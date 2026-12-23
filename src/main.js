// YourLang: starts the app. Everything runs in the browser; there is no server.
// The front door is the 100-level game for young children (src/kids). The older game for bigger
// kids (src/game) is one tap away, in the grown-ups' corner.
import { app } from "./app.js";
import { BeachLevel } from "./game/beach.js";
import { showIntro } from "./game/intro.js";
import { PeakView } from "./game/peak.js";
import { makeScreen, mapScreen, meScreen, peakScreen, starsScreen } from "./game/screens.js";
import { topbar } from "./game/parts.js";
import { openPlus } from "./game/sheets.js";
import { Workshop } from "./game/workshop.js";
import { openBand } from "./kids/band.js";
import { grownups, kidMap, stickers, welcome } from "./kids/menu.js";
import { makePuzzle } from "./kids/gym.js";
import { openLevel, openPuzzle } from "./kids/play.js";
import { solvedCount } from "./kids/progress.js";
import { openStudio } from "./kids/studio.js";
import { openWordBook } from "./kids/wordbook.js";
import { setKidLang, startLang } from "./kids/text.js";
import { h } from "./lib/dom.js";
import { configureSound, sfx } from "./lib/sound.js";
import { getLang, guessLang, setLang, t } from "./lib/strings.js";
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
  if (!me.kid.lang) setKidLang(code);
}

// ---------------------------------------------------------------- home and the pages behind it
const PAGES = {
  peak: ["isl3", peakScreen], make: ["tabMake", makeScreen], stars: ["tabStars", starsScreen], me: ["tabMe", () => meScreen(changeLang)],
};

function home(next = tab) {
  tab = next;
  setLang(getLang()); // the young children's screens may have marked the page as another language
  const scrollY = root.querySelector(".island-game.home, .tabview .scroll")?.scrollTop || 0;
  if (!PAGES[tab]) root.replaceChildren(mapScreen(changeLang));
  else {
    const [title, build] = PAGES[tab];
    root.replaceChildren(h("div", { class: "screen home" },
      topbar({ title: t(title), onBack: () => { sfx.click(); home("map"); } }),
      h("div", { class: "tabview" }, build())));
  }
  const sc = root.querySelector(".island-game.home, .tabview .scroll");
  if (sc && scrollY) sc.scrollTop = scrollY;
}

function changeLang(code) { useLang(code); home(); }

Object.assign(app, {
  welcome, kidMap, stickers, grownups,
  wordBook: openWordBook,
  level: openLevel,
  gym: () => openPuzzle(makePuzzle(solvedCount() + 1)),
  studio: openStudio,
  band: openBand,
  home,
  beach: (i) => new BeachLevel(Math.max(0, Math.min(7, i))),
  workshop: () => new Workshop(),
  lesson: (id) => new PeakView(id),
  free: (ex) => new PeakView({ free: true, title: ex.title, code: ex.code }),
  intro: () => showIntro(),
  plus: openPlus,
  refresh: () => home(tab),
});

// ---------------------------------------------------------------- go
configureSound({ on: me.sound });
applyTheme();
// Preserve bookmarked lesson links from when the classroom lived at the root.
const classroom = document.body.dataset.classroom;
function openClassroomBookmark() {
  if (!classroom || location.pathname !== "/" || !/^#(playground|progress|[a-z]+-\d+)$/.test(location.hash)) return false;
  location.replace(classroom + location.hash);
  return true;
}
window.addEventListener("hashchange", openClassroomBookmark);
if (!openClassroomBookmark()) {
  setLang(me.lang || guessLang());
  setKidLang(startLang([me.kid.lang, me.lang])).then(welcome);
  // Play again with no internet. Browsers allow this only on https and on this computer.
  navigator.serviceWorker?.register("sw.js").catch(() => {});
}
