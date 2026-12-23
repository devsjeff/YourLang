// The idea card of a world, shown before its first level and again from the Word Book. A little
// stage runs the sample: each line lights up, a caption says what it does, and then Pip does it,
// so the child sees the new word work before trying it.
import { h, icon } from "../lib/dom.js";
import { sfx } from "../lib/sound.js";
import { animalIn } from "./animals.js";
import { follow, hint, paint } from "./lines.js";
import { play } from "./run.js";
import { makeStage } from "./stage.js";
import { L, w } from "./text.js";
import { hush, say } from "./voice.js";

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * `world.teach.demo` says how to run the sample: a map, a friend or things to count; lines that
 * come before it (`before`); what is typed for input(); or `each` to run every line by itself.
 */
function demo(world) {
  const { teach } = world, spec = teach.demo || {};
  const level = { mode: "tap", stage: spec.draw ? "draw" : spec.map ? "grid" : "show", map: spec.map, friend: spec.friend, items: spec.items, weather: spec.weather };
  const stage = makeStage(level, world);
  const code = teach.code.split("\n");
  const rows = code.map((line) => h("li", {}, h("span", { class: "k-src" }, paint(line || " ")), hint(line.trim())));
  const caption = h("p", { class: "k-caption", "aria-live": "polite" });
  const light = (i) => rows.forEach((row, n) => row.classList.toggle("now", n === i));
  const tell = async ({ mark, words }, again) => {
    caption.textContent = `${mark} ${words}`;
    if (again) await wait(300);
    else await Promise.all([say(words), wait(700)]);
  };
  let round = 0;

  /** Run the sample from the start. Resolves true if it got to the end. */
  async function run(open) {
    const mine = ++round;
    const alive = () => mine === round && open();
    hush();
    stage.reset();
    rows.forEach((row) => row.classList.remove("bad"));
    const before = spec.before ? spec.before.split("\n") : [];
    // a mistake stops a program, so the card about bugs runs each line by itself
    const programs = spec.each ? code.map((line, i) => ({ source: line, first: i })) : [{ source: [...before, ...code].join("\n"), first: -before.length }];
    for (const { source, first } of programs) {
      const result = await play(level, source, spec.answers || [], { trace: true });
      if (!await follow(result.events, { stage, code, first, light, tell, alive })) return false;
      if (result.error) {
        rows[first]?.classList.add("bad");
        sfx.oops();
        await wait(900);
      }
    }
    light(-1);
    caption.textContent = "";
    return alive();
  }

  return { stage, sample: h("ol", { class: "k-sample", dir: "ltr" }, rows), caption, run };
}

/**
 * Put the idea card of `world` over `host`: first the sample runs, then Pip explains. The big
 * button says `label`; pressing it takes the card away and calls `done`.
 */
export function ideaCard(host, world, { label, done }) {
  const { teach } = world;
  const example = demo(world);
  const button = (cls, onclick, name, ...kids) => h("button", { class: cls, type: "button", onclick, "aria-label": name }, ...kids);
  const parts = teach.parts?.map(([code, mark, meaning]) => button("k-part", () => {
    hush();
    const beast = animalIn(code);
    if (beast) example.stage.call(beast);
    say(L(meaning));
  }, L(meaning), h("span", { class: "k-mark", text: mark }), h("code", { dir: "ltr" }, paint(code)), h("small", { text: L(meaning) })));
  const watch = () => example.run(() => shade.isConnected);
  const close = () => { sfx.pop(); hush(); shade.remove(); done(); };
  const go = button("k-go", close, label, h("span", { text: label }), icon("next"));
  const shade = h("div", { class: "k-over" }, h("div", { class: "k-card k-teach", role: "dialog", "aria-modal": "true" },
    example.stage.el,
    // the words may need scrolling on a small phone; the buttons below never do
    h("div", { class: "k-teach-body" },
      h("h2", { text: `${teach.icon} ${L(world.idea)}` }),
      h("div", { class: "k-lesson" }, example.sample, example.caption),
      parts ? h("div", { class: "k-parts" }, parts) : null,
      h("p", { text: L(teach.say) })),
    h("div", { class: "k-actions" },
      button("k-round", () => say(L(teach.say)), w("listen"), icon("speaker")),
      button("k-round", watch, w("watch"), h("span", { class: "k-emoji", text: "👀" })),
      go)));
  host.append(shade);
  go.focus({ preventScroll: true });
  watch().then((finished) => { if (finished) say(L(teach.say)); });
  return shade;
}
