// YourLang Play: boot, first-run welcome, and the four tabs.
import { api } from "../../js/api.js";
import { setPip } from "../../js/mascot.js";
import { configureSound, sfx } from "../../js/sound.js";
import { core, isLocked, loadBoot, pickProfile } from "./core.js";
import { LessonView } from "./lesson.js";
import { learnScreen, makeScreen, meScreen, starsScreen } from "./screens.js";
import { openPlus } from "./sheets.js";
import { me, save } from "./state.js";
import { LANGS, getLang, guessLang, langMeta, setLang, t } from "./strings.js";
import { h, ico, toast } from "./ui.js";

const app = document.getElementById("app");
let tab = "learn";

const SAMPLE = { en: "Hello!", hi: "नमस्ते!", hn: "Namaste!", zh: "你好！", es: "¡Hola!", fr: "Bonjour !", ar: "مرحبا!", ru: "Привет!" };

// ---------------------------------------------------------------- navigation
core.openLesson = async (id) => {
  if (isLocked(id)) { openPlus(); return; }
  sfx.pop();
  let lesson;
  try {
    lesson = (await api.lesson(id, core.profile.id, langMeta().lesson)).lesson;
  } catch (err) {
    toast(err.message || t("offline"));
    return;
  }
  new LessonView(lesson);
};
core.openPlus = openPlus;
core.refresh = () => render();

function applyTheme() {
  const dark = me.dark ?? matchMedia("(prefers-color-scheme: dark)").matches;
  document.documentElement.dataset.theme = dark ? "night" : "paper";
}

// ---------------------------------------------------------------- shell
function render() {
  document.querySelectorAll("#app > .shell").forEach((n) => n.remove());
  const body = h("div", { class: "shell screen" });
  const screens = {
    learn: () => learnScreen(),
    make: () => makeScreen(render),
    stars: () => starsScreen(),
    me: () => meScreen(render, changeLanguage, changeWords),
  };
  const tabs = [["learn", "book", "tabLearn"], ["make", "wand", "tabMake"], ["stars", "star", "tabStars"], ["me", "person", "tabMe"]];
  body.append(
    screens[tab](),
    h("nav", { class: "tabs", role: "tablist" }, tabs.map(([id, ic, label]) =>
      h("button", { class: "tab", role: "tab", "aria-selected": String(tab === id), onclick: () => { if (tab !== id) { tab = id; sfx.click(); render(); } } },
        h("span", { html: ico(ic) }), t(label)))));
  app.prepend(body);
}

async function changeLanguage(code) {
  setLang(code);
  me.lang = code;
  if (me.words !== "python") me.profile = langMeta().profile;
  save();
  try { await loadBoot(); } catch (e) { toast(e.message); }
  render();
}

async function changeWords(id) {
  if (id === "python") { me.words = "python"; me.profile = null; }
  else { me.words = "mine"; me.profile = id; }
  save();
  core.profile = pickProfile();
  render();
}

// ---------------------------------------------------------------- first run
function welcome() {
  let step = 1;
  let chosen = me.lang || guessLang();
  setLang(chosen);
  const screen = h("div", { class: "screen" });
  app.append(screen);

  const stepOne = () => {
    const pip = h("div", { class: "pip big bob", style: "margin:0 auto" });
    setPip(pip, "happy");
    screen.replaceChildren(h("div", { class: "welcome" },
      pip,
      h("h1", { class: "center", text: t("tagline") }),
      h("p", { class: "center muted", text: t("pickLang") }),
      h("div", { class: "langs" }, LANGS.map((l) => h("button", { class: "lang", "aria-pressed": String(l.code === chosen), lang: l.code === "hn" ? "hi-Latn" : l.code,
        onclick: () => { chosen = l.code; setLang(chosen); sfx.pop(); stepOne(); } }, l.native))),
      h("button", { class: "btn go block", style: "margin-top:auto", onclick: async () => {
        me.lang = chosen; save();
        try { await loadBoot(); } catch (e) { toast(e.message); return; }
        step = 2; stepTwo();
      } }, t("letsGo"), h("span", { html: ico("next") }))));
  };

  const stepTwo = () => {
    const mine = core.profiles.find((p) => p.id === langMeta().profile);
    const word = (p) => (p?.words?.print || ["print"])[0];
    const sample = (p) => `${word(p)}("${SAMPLE[getLang()] || "Hello"}")`;
    const python = core.profiles.find((p) => p.id === "python");
    let pick = me.words === "python" ? "python" : "mine";
    const card = (id, title, desc, code) => h("button", { class: "choice", "aria-pressed": String(pick === id),
      onclick: () => { pick = id; sfx.pop(); stepTwo(); } },
    h("span", { class: "name", text: title }), h("span", { class: "muted", text: desc }), h("span", { class: "sample", text: code }));
    screen.replaceChildren(h("div", { class: "welcome" },
      h("h1", { text: t("wordsTitle") }),
      card("mine", t("wordsMine"), t("wordsMineDesc"), sample(mine)),
      card("python", t("wordsPython"), t("wordsPythonDesc"), sample(python)),
      h("p", { class: "muted small", text: t("wordsLater") }),
      h("button", { class: "btn go block", style: "margin-top:auto", onclick: () => {
        me.words = pick; me.profile = pick === "mine" ? langMeta().profile : null; me.welcomed = true; save();
        core.profile = pickProfile();
        screen.remove(); render(); sfx.win();
      } }, t("letsGo"), h("span", { html: ico("next") }))));
  };

  void step;
  stepOne();
}

// ---------------------------------------------------------------- boot
async function boot() {
  applyTheme();
  configureSound({ on: me.sound });
  if (!me.welcomed) { welcome(); return; }
  setLang(me.lang || guessLang());
  app.append(h("div", { class: "screen" }, h("div", { class: "spin" })));
  try {
    await loadBoot();
  } catch (err) {
    app.replaceChildren(h("div", { class: "welcome" }, h("h1", { text: "YourLang" }), h("p", { text: err.message || t("offline") }),
      h("button", { class: "btn block", onclick: () => location.reload() }, "↻")));
    return;
  }
  app.replaceChildren();
  render();
}

boot();
