// The Animal Band: tap an animal and a line of Python appears; repeat it, then press play and the real
// interpreter runs the song, one animal at a time. The song is kept on this device.
import { app } from "../app.js";
import { runProgram } from "../engine/pyrun.js";
import { h, icon } from "../lib/dom.js";
import { sfx } from "../lib/sound.js";
import { me, save } from "../lib/store.js";
import { CRY, animalIn } from "./animals.js";
import { BAND, SONGS, addLine, addRepeat, emptyBlock, endRepeat, load, newProgram, singThrough, sourceOf, undo } from "./code.js";
import { hint, paint } from "./lines.js";
import { backdrop, creature, sing } from "./stage.js";
import { w } from "./text.js";
import { hush, say } from "./voice.js";

const button = (cls, onclick, label, ...kids) => h("button", { class: cls, type: "button", onclick, "aria-label": label }, ...kids);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

export function openBand() {
  const program = newProgram(me.kid.band || "");
  let playing = 0, bad = 0;

  const status = h("p", { class: "k-ask-text", role: "status" });
  const list = h("ol");
  const code = h("div", { class: "k-code", dir: "ltr" });
  const tell = (text, oops = false) => { status.textContent = text; status.classList.toggle("oops", oops); };

  // the band itself: each animal with the word it prints
  const members = new Map();
  const stage = h("div", { class: "k-stage k-bandstage", dir: "ltr" }, BAND.map((kind) => {
    const el = creature(kind, "", "k-player");
    el.append(h("small", { text: CRY[kind] }));
    el.addEventListener("click", () => {
      stop();
      addLine(program, `print("${CRY[kind]}")`);
      changed();
    });
    members.set(kind, el);
    return el;
  }));
  stage.prepend(backdrop({ id: "band" }));

  function draw() {
    list.replaceChildren(...program.lines.map((line, i) => h("li", { class: i + 1 === bad ? "bad" : "" }, h("span", { class: "k-src" }, paint(line || " ")), hint(line))));
    if (!program.lines.length) list.append(h("li", { class: "k-empty", text: w("bandEmpty") }));
    else if (program.depth) list.append(h("li", { class: "k-next" }, h("span", { class: "k-src" }, "    ".repeat(program.depth), h("span", { class: "k-caret" }))));
    code.replaceChildren(list);
    code.scrollTop = code.scrollHeight;
    end.disabled = !program.depth;
  }

  function changed() {
    bad = 0;
    tell(w("bandSub"));
    draw();
    me.kid.band = sourceOf(program).slice(0, 4000);
    save();
  }
  const edit = (change) => () => { sfx.click(); stop(); change(); changed(); };

  const playButton = button("k-go ready", () => (playing % 2 ? stop() : play()), w("playSong"));
  function label() {
    const on = playing % 2 === 1;
    playButton.replaceChildren(on ? h("span", { class: "k-emoji", text: "⏹️" }) : icon("play"), h("span", { text: w(on ? "stop" : "playSong") }));
    playButton.setAttribute("aria-label", w(on ? "stop" : "playSong"));
  }
  /** `playing` is odd while a song plays; any change makes it even, and the song stops. */
  function stop() {
    if (playing % 2) playing += 1;
    hush();
    label();
    list.querySelectorAll(".now").forEach((li) => li.classList.remove("now"));
  }

  async function play() {
    const source = sourceOf(program);
    if (!source.trim()) { tell(w("bandEmpty"), true); say(w("bandEmpty")); return; }
    hush();
    const mine = ++playing;
    bad = 0;
    label();
    tell(w("bandSub"));
    const { calls, result } = await singThrough(source, runProgram);
    for (const { word, line } of calls) {
      if (mine !== playing || !code.isConnected) return;
      const li = list.children[line - 1];
      list.querySelectorAll(".now").forEach((other) => other.classList.remove("now"));
      li?.classList.add("now");
      if (li) code.scrollTop = Math.max(0, li.offsetTop - code.clientHeight / 2);
      const kind = animalIn(word);
      const ms = kind ? sing(members.get(kind), kind) : 500;
      await wait(Math.max(380, ms * .85));
    }
    if (mine !== playing) return;
    stop();
    if (result.status !== "ok") {
      sfx.oops();
      const message = emptyBlock(source.split("\n")) ? w("emptyLoop") : w(result.status === "timeout" ? "tooLong" : "error");
      bad = result.error?.line || 0;
      tell(message, true);
      say(message);
      draw();
    } else if (calls.length) sfx.win();
  }

  const repeat = (times) => button("k-block loop", edit(() => addRepeat(program, times)), `range(${times})`,
    h("b", { text: `🔁 ${times}` }), h("code", {}, paint(`range(${times})`)));
  const end = button("k-block loop", edit(() => endRepeat(program)), w("endRepeat"), h("b", { text: "⏹️" }), h("code", { text: w("endRepeat") }));

  const root = h("div", { class: "kid k-play k-studio k-bandscreen", style: "--sky:#ffd3ec;--ground:#c9b8ff" },
    h("header", { class: "k-bar" },
      button("k-round", () => { stop(); sfx.click(); app.kidMap(); }, w("map"), h("span", { class: "k-emoji", text: "🗺️" })),
      h("div", { class: "k-where" }, h("b", { text: `🎵 ${w("band")}` })),
      button("k-round", () => say(status.textContent), w("listen"), icon("speaker"))),
    h("div", { class: "k-ask" }, h("img", { src: "assets/pip.webp", alt: "" }), status),
    h("main", { class: "k-main" }, stage,
      h("section", { class: "k-work" },
        h("div", { class: "k-ideas" }, h("b", { text: `💡 ${w("ideas")}` }),
          SONGS.map((song) => button("k-chip", edit(() => { load(program, song.code); }), w(song.id), h("span", { text: song.icon }), h("b", { text: w(song.id) })))),
        code,
        h("div", { class: "k-blocks k-loops", dir: "ltr" }, repeat(2), repeat(4), end),
        h("div", { class: "k-actions" },
          button("k-round", edit(() => undo(program)), w("undo"), h("span", { class: "k-emoji", text: "↩️" })),
          playButton,
          button("k-round", edit(() => load(program, "")), w("clear"), h("span", { class: "k-emoji", text: "🗑️" }))))));
  document.getElementById("app").replaceChildren(root);
  label();
  tell(w("bandSub"));
  draw();
  say(w("bandSub"));
}
