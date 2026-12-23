// The Word Book: every Python word the child has met, each with its world's picture. Tapping one
// shows its idea card again, with the live example. Words of worlds not reached yet stay shut.
import { app } from "../app.js";
import { h, toast } from "../lib/dom.js";
import { sfx } from "../lib/sound.js";
import { ideaCard } from "./demo.js";
import { WORLDS } from "./levels.js";
import { paint } from "./lines.js";
import { doneCount, unlocked } from "./progress.js";
import { scene } from "./scenes.js";
import { L, markLang, w } from "./text.js";
import { hush, say } from "./voice.js";

const button = (cls, onclick, label, ...kids) => h("button", { class: cls, type: "button", onclick, "aria-label": label }, ...kids);

export function openWordBook() {
  hush();
  markLang();
  const entries = WORLDS.map((world, i) => {
    if (!world.teach) return null;
    // the first word, right(), is one the child has been using since the first level
    const open = unlocked(i * 10 + 1) || (i === 1 && doneCount() > 0);
    const name = open ? L(world.idea) : w("playMore");
    return button(`k-entry${open ? "" : " shut"}`, () => {
      if (!open) { sfx.oops(); toast(name); say(name); return; }
      sfx.pop();
      ideaCard(root, world, { label: w("ok"), done: () => {} });
    }, `${world.teach.word} ${name}`,
    h("span", { class: "k-thumb", "aria-hidden": "true", html: scene(world.id === "rangoli" ? "rangoliMap" : world.id, "xMidYMid") }),
    h("code", { dir: "ltr" }, paint(world.teach.word)),
    h("b", { text: open ? `${world.teach.icon} ${name}` : "🔒" }));
  });
  const root = h("div", { class: "kid k-mapscreen" },
    h("header", { class: "k-bar" },
      button("k-round", () => { sfx.click(); app.kidMap(); }, w("map"), h("span", { class: "k-emoji", text: "🗺️" })),
      h("div", { class: "k-where" }, h("b", { text: `📖 ${w("wordBook")}` })),
      h("span", { class: "k-space" })),
    h("div", { class: "k-scroll" }, h("div", { class: "k-book" }, entries)));
  document.getElementById("app").replaceChildren(root);
}
