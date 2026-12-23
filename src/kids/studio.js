// The Code Studio: no task, just a drawing floor and real Python. A child builds programs with
// buttons, or types them, and can start from an idea and change it. The work is kept on this device.
import { app } from "../app.js";
import { h, icon } from "../lib/dom.js";
import { sfx } from "../lib/sound.js";
import { me, save } from "../lib/store.js";
import { BLOCKS, COLOURS, IDEAS, REPEATS, addLine, addRepeat, emptyBlock, endRepeat, load, newProgram, sourceOf, undo } from "./code.js";
import { hint, paint } from "./lines.js";
import { play } from "./run.js";
import { inkColour, makeStage } from "./stage.js";
import { w } from "./text.js";
import { hush, say } from "./voice.js";

const LEVEL = { stage: "studio", mode: "type", free: true };
const WORLD = { id: "studio", sky: "#c9c4ff", ground: "#9a8ee6" };
const button = (cls, onclick, label, ...kids) => h("button", { class: cls, type: "button", onclick, "aria-label": label }, ...kids);

export function openStudio() {
  const program = newProgram(me.kid.studio || "");
  let typing = false, running = 0, bad = 0;

  const stage = makeStage(LEVEL, WORLD);
  const status = h("p", { class: "k-ask-text", role: "status" });
  const list = h("ol");
  const code = h("div", { class: "k-code", dir: "ltr" });
  const editor = h("textarea", { class: "k-editor", dir: "ltr", spellcheck: "false", autocapitalize: "off", autocomplete: "off", "aria-label": w("studio") });
  const tray = h("div", { class: "k-blocks", dir: "ltr" });
  const toggle = button("k-round", () => switchMode(), w("typeIt"), h("span", { class: "k-emoji" }));

  const tell = (text, oops = false) => { status.textContent = text; status.classList.toggle("oops", oops); };
  const source = () => (typing ? editor.value : sourceOf(program));
  const keep = () => { me.kid.studio = source().slice(0, 4000); save(); };

  function draw() {
    list.replaceChildren(...program.lines.map((line, i) => h("li", { class: i + 1 === bad ? "bad" : "" }, h("span", { class: "k-src" }, paint(line || " ")), hint(line))));
    if (!program.lines.length) list.append(h("li", { class: "k-empty", text: w("studioEmpty") }));
    else if (program.depth) list.append(h("li", { class: "k-next" }, h("span", { class: "k-src" }, "    ".repeat(program.depth), h("span", { class: "k-caret" }))));
    code.replaceChildren(typing ? editor : list);
    code.scrollTop = code.scrollHeight;
    const name = w(typing ? "useBlocks" : "typeIt");
    toggle.firstChild.textContent = typing ? "🔘" : "⌨️";
    toggle.setAttribute("aria-label", name);
    toggle.title = name;
    tray.hidden = typing;
    tray.querySelector(".end").disabled = !program.depth;
  }

  /** Any change to the program: stop the drawing that was going on, and keep the new code. */
  function changed() {
    running += 1;
    bad = 0;
    hush();
    stage.reset();
    tell(w("studioSub"));
    draw();
    keep();
  }
  const edit = (change) => () => { sfx.click(); change(); if (typing) editor.value = sourceOf(program); changed(); };

  function switchMode() {
    sfx.click();
    if (typing) load(program, editor.value);
    else editor.value = sourceOf(program);
    typing = !typing;
    changed();
    if (typing) editor.focus();
  }
  editor.addEventListener("input", () => { running += 1; bad = 0; keep(); });

  const block = (label, face, onclick, cls = "") => button(`k-block ${cls}`, onclick, label, face, h("code", {}, paint(label)));
  tray.append(
    ...BLOCKS.map((b) => block(b.code, h("span", { text: b.icon }), edit(() => addLine(program, b.code)))),
    button("k-block loop end", edit(() => endRepeat(program)), w("endRepeat"), h("span", { text: "⏹️" }), h("b", { text: w("endRepeat") })),
    ...REPEATS.map((n) => block(`range(${n})`, h("span", { text: "🔁" }), edit(() => addRepeat(program, n)), "loop times")),
    h("div", { class: "k-colours" }, COLOURS.map((name) => button("k-colour", edit(() => addLine(program, `pen_color("${name}")`)), `pen_color("${name}")`, h("i", { style: `background:${inkColour(name)}` })))));

  async function run() {
    const text = source();
    if (!text.trim()) { tell(w("studioEmpty"), true); say(w("studioEmpty")); return; }
    const mine = ++running;
    bad = 0;
    hush();
    sfx.run();
    stage.reset();
    tell(w("studioSub"));
    // one question for each input() in the program, before it starts
    const answers = [];
    for (const m of text.matchAll(/input\("([^"]*)"\)/g)) answers.push(window.prompt(m[1]) ?? "");
    const result = await play(LEVEL, text, answers);
    if (mine !== running) return;
    stage.fit(result.strokes);
    const pace = Math.max(6, Math.min(260, 3000 / (result.events.length || 1)));
    for (const event of result.events) {
      await stage.apply(event, event.k === "draw" ? pace : undefined);
      if (mine !== running) return;
    }
    if (result.reason) {
      sfx.oops();
      const message = result.status === "timeout" ? w("tooLong") : emptyBlock(text.split("\n")) ? w("emptyLoop") : w(result.reason);
      tell(result.error?.line ? `${message} (${result.error.line})` : message, true);
      say(message);
      bad = result.error?.line || 0;
      if (!typing) draw();
    } else sfx.win();
  }

  const root = h("div", { class: "kid k-play k-studio", style: `--sky:${WORLD.sky};--ground:${WORLD.ground}` },
    h("header", { class: "k-bar" },
      button("k-round", () => { running += 1; hush(); sfx.click(); app.kidMap(); }, w("map"), h("span", { class: "k-emoji", text: "🗺️" })),
      h("div", { class: "k-where" }, h("b", { text: `🎨 ${w("studio")}` })),
      button("k-round", () => say(status.textContent), w("listen"), icon("speaker"))),
    h("div", { class: "k-ask" }, h("img", { src: "assets/pip.webp", alt: "" }), status),
    h("main", { class: "k-main" }, stage.el,
      h("section", { class: "k-work" },
        h("div", { class: "k-ideas" }, h("b", { text: `💡 ${w("ideas")}` }),
          IDEAS.map((idea) => button("k-chip", edit(() => load(program, idea.code)), w(idea.id), h("span", { text: idea.icon }), h("b", { text: w(idea.id) })))),
        code, tray,
        h("div", { class: "k-actions" },
          button("k-round", edit(() => undo(program)), w("undo"), h("span", { class: "k-emoji", text: "↩️" })),
          button("k-round", edit(() => load(program, "")), w("clear"), h("span", { class: "k-emoji", text: "🗑️" })),
          button("k-go ready", run, w("go"), icon("play"), h("span", { text: w("go") })),
          toggle))));
  document.getElementById("app").replaceChildren(root);
  tell(w("studioSub"));
  draw();
  say(w("studioSub"));
}
