// Pip's first four missions. The child plays from the first screen.
import { app } from "../app.js";
import { confetti } from "../lib/fx.js";
import { sfx } from "../lib/sound.js";
import { h, icon } from "../lib/dom.js";
import { getLang, setLang, t } from "../lib/strings.js";
import { customData, me, save } from "../lib/store.js";
import { speak, stopSpeaking } from "../lib/voice.js";
import { firstLevels, greetingCode, runSteps, SHOW } from "./firstSteps.js";
import { playProgram } from "./world.js";
import { SUGGEST } from "./suggest.js";
import { brand, button, flyWord, langSwitch, slotDeck, tool } from "./kit.js";

const TASK = ["starTask", "orderTask", "wordTask", "pyTask"];
const TIP = ["starTip", "orderTip", "wordTip", "pyTip"];
const IDEA = ["coding", "order", "language", "pythonTip"];
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
const blockName = kind => t(kind === "say" ? "greet" : "blkWalk");

function board(step) {
  const path = step < 2;
  const positions = [[22, 50, 78], [34, 66], [48]][Math.min(step, 2)];
  const star = h("span", { class: "is-star", html: STAR });
  const dots = positions.map((pos, i) => h("div", {
    class: "is-stone", style: "left:" + pos + "%",
  }, i === positions.length - 1 ? star : null));
  const sprite = h("img", { src: "assets/pip.webp", alt: "Pip", draggable: "false" });
  const bird = h("div", { class: "is-bird", style: "left:" + positions[0] + "%" }, sprite);
  const talk = h("div", { class: "is-talk", dir: "auto", hidden: true });
  const el = h("div", { class: "is-beach" + (path ? "" : " is-close"), dir: "ltr" },
    path ? h("div", { class: "is-trail", style: "inset-inline:" + positions[0] + "%" }) : null,
    path ? dots : null, bird, talk,
    h("div", { class: "is-level", dir: "auto" }, icon("flag"), t("mission", { n: step + 1 })));
  function reset() {
    talk.hidden = true;
    star.classList.remove("caught");
    bird.classList.remove("moving", "jumping");
    bird.style.left = positions[0] + "%";
  }
  async function animate(frames, slots) {
    for (const [i, frame] of frames.entries()) {
      if (!el.isConnected) return;
      slots[i]?.classList.add("active");
      talk.hidden = true;
      if (frame.k === "say") {
        talk.hidden = false;
        talk.textContent = frame.text;
        sfx.ask();
        await wait(750);
      } else {
        bird.classList.add("moving", "jumping");
        bird.style.left = positions[frame.x] + "%";
        sfx.step();
        await wait(440);
        bird.classList.remove("jumping");
        if (frame.star) { star.classList.add("caught"); sfx.pop(); }
        await wait(160);
      }
      slots[i]?.classList.remove("active");
    }
  }
  return { el, reset, animate };
}

function progress(step) {
  return h("div", { class: "is-dots", role: "img", "aria-label": t("mission", { n: step + 1 }) },
    TASK.map((_, i) => h("i", { class: i === step ? "here" : i < step ? "done" : "" })));
}

export function showIntro() {
  const replay = me.introSeen;
  let step = !replay && [1, 2, 3].includes(me.introStep) ? me.introStep : 0;
  let chosen = me.custom?.words.print?.[0] || me.firstWord;
  let draft = null, message = null;
  let program = [null, null];
  const root = h("div", { class: "island-game" });
  document.getElementById("app").replaceChildren(root);
  draw();

  function remember() {
    me.lang = getLang();
    me.welcomed = true;
    if (!replay && !me.introSeen) me.introStep = step;
    save();
  }
  function go(next) {
    stopSpeaking();
    sfx.click();
    step = next;
    program = [null, null];
    remember();
    draw(true);
  }
  function leave() {
    stopSpeaking();
    me.introSeen = true;
    me.introStep = 0;
    remember();
    if (replay) app.home("map");
    else app.beach(0);
  }
  function draw(focus = false) {
    let busy = false, won = false;
    const game = board(step);
    const tip = h("p", { text: t(TIP[step]), class: "is-tip", role: "status" });
    const title = h("h1", { text: t(TASK[step]), tabindex: "-1" });
    const listen = tool("speaker", t("readAloud"), () => speak([title.textContent, tip.textContent].join(" ")));
    const header = h("header", { class: "is-top" },
      replay ? tool("back", t("tabMap"), leave) : brand(),
      progress(step),
      langSwitch(code => {
        if (busy) return;
        stopSpeaking();
        setLang(code);
        remember();
        if (step === 3 && greetingCode(customData(), chosen, message).error) return go(2);
        draw();
      }));
    const previous = step > 0 ? tool("back", t("back"), () => go(step - 1)) : null;
    const content = h("div", { class: "is-content" });
    const feedback = h("div", { class: "is-feedback", role: "status", hidden: true });
    const action = button("is-run", run, icon("play"), t(step === 2 ? "choose" : "firstRun"));
    const restart = tool("refresh", t("replayIntro"), () => go(step));
    restart.hidden = true;
    const slots = [];
    let field, code;
    const clear = () => {
      game.reset();
      feedback.hidden = true;
      tip.textContent = t(TIP[step]);
      tip.classList.remove("oops");
    };
    if (step < 2) blockPanel();
    else wordPanel();
    const deck = h("section", { class: "is-deck" }, content, feedback,
      h("div", { class: "is-actions" }, restart, action));
    root.replaceChildren(header, h("main", { class: "is-main" },
      h("div", { class: "is-objective" }, previous, h("div", {}, title, tip), listen),
      h("div", { class: "is-game" }, game.el, deck)));
    if (focus) { title.focus({ preventScroll: true }); root.scrollTop = 0; }
    if (me.voice) speak(tip.textContent, { quiet: true });

    function blockPanel() {
      const panel = slotDeck({
        kinds: ["walk", "say"], program, name: blockName,
        suggest: i => (i === 1 && step === 1 ? "say" : "walk"),
        onChange: () => {
          clear();
          action.classList.toggle("ready", panel.full);
        },
      });
      slots.push(...panel.slots);
      content.append(panel.palette, panel.row);
    }

    function wordPanel() {
      const naming = step === 2;
      const label = t(naming ? "firstWord" : "message");
      const sample = SHOW[getLang()];
      const greeting = t("sayText") + "!";
      field = h("input", {
        id: "is-word", class: "is-field", dir: "auto", type: "text", spellcheck: "false", autocomplete: "off",
        maxlength: naming ? 24 : 36, "aria-label": label, value: naming ? draft ?? chosen ?? sample : message ?? greeting,
        placeholder: naming ? sample : greeting, oninput: update,
        onkeydown: e => { if (e.key === "Enter" && !e.isComposing && !action.disabled) run(); },
      });
      const suggestions = naming
        ? [...new Set([sample, "show", "दिखाओ", ...SUGGEST[getLang()].print])].slice(0, 4)
        : [...new Set([greeting, "Hi Pip!", "🌈", "नमस्ते!"])].slice(0, 3);
      const chips = suggestions.map(word => button("is-choice", e => {
        const chip = e.currentTarget;
        field.value = word;
        sfx.click();
        update();
        flyWord(chip, field, root);
      }, word));
      const mine = h("code", { dir: "ltr" });
      const python = h("code", { dir: "ltr" });
      const error = h("span", { role: "status", class: "is-error" });
      function update() {
        clear();
        if (field.isConnected) { if (naming) draft = field.value; else message = field.value; }
        code = greetingCode(customData(), naming ? field.value : chosen, naming ? greeting : field.value.trim() || greeting);
        mine.textContent = code.mine || "";
        python.textContent = code.python || "";
        error.textContent = code.error || "";
        field.setAttribute("aria-invalid", String(!!code.error));
        action.disabled = !!code.error || (!naming && !field.value.trim());
        chips.forEach(chip => chip.setAttribute("aria-pressed", String(chip.textContent === field.value)));
      }
      content.append(h("label", { class: "is-section", for: "is-word" }, icon(naming ? "wand" : "pencil"), label),
        field, h("div", { class: "is-suggestions" }, chips), error, h("div", { class: "is-code" },
          h("span", { text: t("viewWords") }), mine,
          naming ? null : [h("span", { text: "Python" }), python]));
      update();
    }

    async function run() {
      if (busy) return;
      if (won) return step === 3 ? leave() : go(step + 1);
      if (step < 2 && program.includes(null)) {
        slots[program.indexOf(null)].focus();
        tip.classList.add("oops");
        tip.textContent = t(step === 0 ? "retryStar" : "orderTip");
        sfx.ask();
        return;
      }
      clear();
      stopSpeaking();
      busy = true;
      game.el.scrollIntoView({ block: "nearest" });
      action.disabled = true;
      content.inert = true;
      header.querySelector("select").disabled = true;
      if (previous) previous.disabled = true;
      sfx.run();
      const result = step < 2 ? await runSteps(step, program, t("sayText") + "!") : await playProgram(firstLevels[2], code.python);
      await game.animate(result.frames, slots);
      if (!deck.isConnected) return;
      busy = false;
      header.querySelector("select").disabled = false;
      if (previous) previous.disabled = false;
      action.disabled = false;
      if (!result.win) {
        sfx.oops();
        content.inert = false;
        tip.classList.add("oops");
        tip.textContent = t(step === 0 ? "retryStar" : step === 1 ? "retryOrder" : "errSpaces");
        if (me.voice) speak(tip.textContent, { quiet: true });
        return;
      }
      won = true;
      if (step === 2) {
        chosen = code.word;
        if (!me.custom) me.firstWord = chosen;
      }
      if (!replay && step < 3) me.introStep = step + 1;
      if (step === 3) { me.introSeen = true; me.introStep = 0; }
      me.lang = getLang();
      me.welcomed = true;
      save();
      sfx.win();
      confetti();
      restart.hidden = false;
      feedback.hidden = false;
      feedback.append(icon("star"), t("firstWin"));
      tip.textContent = t(IDEA[step]);
      content.inert = false;
      content.querySelectorAll("input,button").forEach(el => { el.disabled = true; });
      action.replaceChildren(t(step === 3 ? replay ? "tabMap" : "firstNext" : "next"), icon("next"));
      action.focus({ preventScroll: true });
      if (me.voice) speak(tip.textContent, { quiet: true });
    }
  }
}

const STAR = `<svg viewBox="0 0 120 120" aria-hidden="true">
  <defs>
    <radialGradient id="sun" cx=".4" cy=".23" r=".85"><stop stop-color="#fff97c"/><stop offset=".5" stop-color="#ffdb00"/><stop offset=".85" stop-color="#ffb400"/><stop offset="1" stop-color="#ff8e00"/></radialGradient>
    <path id="prize" d="M51 15Q60 -2 69 15L81 38L106 42Q123 46 111 59L92 77L96 100Q99 118 82 110L60 98L38 110Q21 118 24 100L28 77L9 59Q-3 46 14 42L39 38Z"/>
  </defs>
  <use href="#prize" y="3" fill="#eb7510" stroke="#eb7510" stroke-width="4"/>
  <use href="#prize" fill="url(#sun)" stroke="#ffab15" stroke-width="3"/>
  <path d="M12 50L43 44L56 18" fill="none" stroke="#fff9b4" stroke-width="5" stroke-linecap="round"/>
  <ellipse cx="45" cy="61" rx="4.6" ry="6.7" fill="#6c3813"/><ellipse cx="75" cy="61" rx="4.6" ry="6.7" fill="#6c3813"/>
  <path d="M53 69q7 9 14 0" fill="none" stroke="#6c3813" stroke-width="4" stroke-linecap="round"/>
  <g fill="#ff9445"><ellipse cx="36" cy="69" rx="6" ry="3"/><ellipse cx="84" cy="69" rx="6" ry="3"/></g>
</svg>`;
