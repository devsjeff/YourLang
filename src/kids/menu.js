// Around the levels: the welcome, the map of worlds, the sticker book and the grown-ups' page.
import { app } from "../app.js";
import { parentGate } from "../game/sheets.js";
import { h, icon, toast } from "../lib/dom.js";
import { configureSound, sfx } from "../lib/sound.js";
import { LANGS, setLang } from "../lib/strings.js";
import { me, save } from "../lib/store.js";
import { LEVELS, STICKERS, WORLDS } from "./levels.js";
import { doneCount, eraseKid, nextId, solvedCount, starCount, starsOf, unlocked } from "./progress.js";
import { KID_LANGS, L, kidLang, markLang, setKidLang, w } from "./text.js";
import { animalIn } from "./animals.js";
import { creature, sing } from "./stage.js";
import { canSpeak, hush, say } from "./voice.js";

const root = () => document.getElementById("app");
const button = (cls, onclick, label, ...kids) => h("button", { class: cls, type: "button", onclick, "aria-label": label }, ...kids);
const mount = (el) => { hush(); markLang(); root().replaceChildren(el); return el; };

/** Each language written its own way, in the device's own picker. */
function languages(redraw) {
  const select = h("select", {
    "aria-label": "Language / भाषा",
    onchange: async () => {
      sfx.click();
      const code = select.value;
      me.kid.lang = code;
      me.lang = LANGS.some((l) => l.code === code) ? code : "en"; // the game for bigger kids
      save();
      setLang(me.lang);
      await setKidLang(code);
      redraw();
    },
  }, KID_LANGS.map((l) => h("option", { value: l.code, lang: l.code, selected: l.code === kidLang() }, l.name)));
  return h("label", { class: "k-lang" }, h("span", { "aria-hidden": "true", text: "🌐" }), select);
}

const bar = (title, ...right) => h("header", { class: "k-bar" },
  button("k-round", () => { sfx.click(); app.welcome(); }, w("home"), h("span", { class: "k-emoji", text: "🏠" })),
  h("div", { class: "k-where" }, h("b", { text: title })),
  ...(right.length ? right : [h("span", { class: "k-space" })]));

// ---------------------------------------------------------------- the very first screen
export function welcome() {
  const started = doneCount() > 0;
  const bubble = h("p", { class: "k-hello" }, h("b", { text: w("hello") }), h("span", { text: w("welcome") }));
  const pip = button("k-pip", () => {
    pip.classList.remove("jump"); void pip.offsetWidth; pip.classList.add("jump");
    sfx.pop();
    say(`${w("hello")} ${w("welcome")}`, { pip: true });
  }, "Pip", h("img", { src: "assets/pip.webp", alt: "", draggable: "false" }));
  const pals = (...kinds) => h("div", { class: "k-pals" }, kinds.map((kind) => creature(kind, "", "k-pal")));
  mount(h("div", { class: "kid k-welcome" },
    h("header", { class: "k-bar" },
      h("div", { class: "k-brand", dir: "ltr" }, "Your", h("b", { text: "Lang" })),
      languages(welcome)),
    h("main", {},
      bubble, h("div", { class: "k-party" }, pals("cow", "cat"), pip, pals("dog", "duck")),
      button("k-start", () => { sfx.pop(); app.level(nextId()); }, w("play"), icon("play")),
      h("p", { class: "k-start-label", text: started ? w("playLevel", nextId()) : w("play") }),
      started ? h("div", { class: "k-row" },
        button("k-chip", () => { sfx.click(); app.kidMap(); }, w("map"), h("span", { text: `🗺️ ${w("map")}` })),
        button("k-chip", () => { sfx.click(); app.stickers(); }, w("stickers"), h("span", { text: `🎁 ${w("stickers")}` }))) : null),
    button("k-grown", () => { sfx.click(); app.grownups(); }, w("grownups"), h("span", { text: `👨‍👩‍👧 ${w("grownups")}` }))));
}

/** A big door on the map to a place with no levels. */
const card = (kind, open, emoji, title, sub) => button(`k-playground ${kind}`, () => { sfx.pop(); open(); }, title,
  h("span", { class: "k-world-icon", text: emoji }), h("b", { text: title }), h("span", { text: sub }));

// ---------------------------------------------------------------- the map
export function kidMap(focus) {
  const next = nextId();
  const worlds = WORLDS.map((world, i) => {
    const levels = LEVELS.slice(i * 10, i * 10 + 10);
    const got = levels.filter((l) => starsOf(l.id)).length;
    return h("section", { class: `k-world${unlocked(levels[0].id) ? "" : " shut"}`, id: `world-${i}`, style: `--sky:${world.sky};--ground:${world.ground}` },
      h("div", { class: "k-world-head" },
        h("span", { class: "k-world-icon", text: world.icon }),
        h("div", {}, h("h2", { text: L(world.name) }), h("p", { text: L(world.idea) })),
        h("b", { text: got === 10 ? "🏆" : `${got}/10` })),
      h("div", { class: "k-levels" }, levels.map((level) => {
        const open = unlocked(level.id), done = starsOf(level.id) > 0;
        return button(`k-dot${done ? " done" : open ? "" : " shut"}${level.id === next ? " next" : ""}`,
          () => (open ? (sfx.pop(), app.level(level.id)) : (sfx.oops(), toast(w("locked")), say(w("locked")))),
          w("level", level.id),
          h("span", { text: open ? String(level.id) : "🔒" }),
          h("i", { text: done ? "⭐".repeat(starsOf(level.id)) : "" }));
      })));
  });
  const screen = mount(h("div", { class: "kid k-mapscreen" },
    bar(`⭐ ${starCount()}`, button("k-round", () => { sfx.click(); app.stickers(); }, w("stickers"), h("span", { class: "k-emoji", text: "🎁" }))),
    h("div", { class: "k-scroll" },
      h("div", { class: "k-row" },
        button("k-go ready", () => { sfx.pop(); app.level(next); }, w("playLevel", next), icon("play"), h("span", { text: w("playLevel", next) })),
        languages(() => kidMap(focus))),
      next > 3 || me.kid.all ? [
        card("play", () => app.level(0), "🎪", w("playground"), w("playgroundSub")),
        card("gym", () => app.gym(), "🧩", w("gym"), solvedCount() ? `${w("gymSub")} · ✅ ${solvedCount()}` : w("gymSub")),
        card("studio", () => app.studio(), "🎨", w("studio"), w("studioSub")),
        card("band", () => app.band(), "🎵", w("band"), w("bandCard")),
      ] : null,
      worlds)));
  const here = screen.querySelector(`#world-${focus ?? Math.floor((next - 1) / 10)}`);
  const scroller = screen.querySelector(".k-scroll");
  if (here && scroller) scroller.scrollTop = Math.max(0, here.offsetTop - scroller.offsetTop - 90);
}

// ---------------------------------------------------------------- stickers
export function stickers() {
  mount(h("div", { class: "kid k-mapscreen" },
    bar(`🎁 ${doneCount()}/${LEVELS.length}`, button("k-round", () => { sfx.click(); app.kidMap(); }, w("map"), h("span", { class: "k-emoji", text: "🗺️" }))),
    h("div", { class: "k-scroll" },
      h("div", { class: "k-album" }, STICKERS.map((sticker, i) => {
        const got = starsOf(i + 1) > 0;
        return button(`k-slot${got ? "" : " shut"}`, (e) => {
          if (!got) return;
          const el = e.currentTarget;
          el.classList.remove("jump"); void el.offsetWidth; el.classList.add("jump");
          const beast = animalIn(sticker);
          hush();
          if (beast) sing(null, beast); // an animal calls; anything else Pip names
          else { sfx.pop(); say(sticker, { pip: true }); }
        }, got ? sticker : String(i + 1), h("span", { text: got ? sticker : String(i + 1) }));
      })))));
}

// ---------------------------------------------------------------- grown-ups
export function grownups() { parentGate(showGrownups); }

function showGrownups() {
  const toggle = (label, on, change) => {
    const el = button("k-switch", () => {
      const now = el.getAttribute("aria-checked") !== "true";
      el.setAttribute("aria-checked", String(now));
      change(now);
      save();
    }, label, h("span", { text: label }), h("i"));
    el.setAttribute("role", "switch");
    el.setAttribute("aria-checked", String(on));
    return el;
  };
  const erase = h("div", { class: "k-panel" },
    button("k-link", () => {
      erase.replaceChildren(h("p", { text: w("eraseAsk") }), h("div", { class: "k-row" },
        button("k-chip", () => showGrownups(), w("no"), h("span", { text: w("no") })),
        button("k-chip danger", () => { eraseKid(); showGrownups(); }, w("yes"), h("span", { text: w("yes") }))));
    }, w("erase"), h("span", { text: `🗑️ ${w("erase")}` })));
  const done = doneCount();
  mount(h("div", { class: "kid k-mapscreen" },
    bar(w("grownups")),
    h("div", { class: "k-scroll" },
      h("div", { class: "k-panel" }, h("h2", { text: w("progress", done) }),
        h("div", { class: "k-meter" }, h("i", { style: `width:${(done * 100) / LEVELS.length}%` })),
        h("p", { text: w("tip") })),
      h("div", { class: "k-panel" }, h("h2", { text: w("learning") }),
        h("ul", { class: "k-learn" }, WORLDS.map((world, i) => {
          const got = LEVELS.slice(i * 10, i * 10 + 10).filter((l) => starsOf(l.id)).length;
          return h("li", {}, h("span", { text: world.icon }), h("span", { text: L(world.idea) }), h("b", { text: got === 10 ? "✅" : `${got}/10` }));
        }))),
      h("div", { class: "k-panel" },
        toggle(w("voice"), me.kid.voice !== false, (on) => { me.kid.voice = on; if (!on) hush(); }),
        canSpeak() ? null : h("p", { class: "k-note", text: w("noVoice") }),
        toggle(w("sound"), me.sound, (on) => { me.sound = on; configureSound({ on }); }),
        toggle(w("openAll"), me.kid.all, (on) => { me.kid.all = on; }),
        languages(showGrownups)),
      h("div", { class: "k-panel" },
        button("k-link", () => app.home("map"), w("older"), h("span", { text: `🛠️ ${w("older")}` })),
        document.body.dataset.classroom ? button("k-link", () => location.assign(document.body.dataset.classroom), w("classroom"), h("span", { text: `🐍 ${w("classroom")}` })) : null),
      erase)));
}
