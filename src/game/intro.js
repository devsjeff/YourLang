// The opening story: what coding is, what a language is, and the three islands.
import { app } from "../app.js";
import { sfx } from "../lib/sound.js";
import { h, ico } from "../lib/dom.js";
import { setPip } from "../lib/mascot.js";
import { t } from "../lib/strings.js";
import { me, save } from "../lib/store.js";
import { pip } from "./parts.js";
import { Scene } from "./scene.js";
import { playProgram } from "./world.js";

const DEMO = { id: "intro", grid: ["..F", "P.."], dir: "E", goal: { flag: true } };
const DEMO_STEPS = [["walk", "forward()"], ["walk", "forward()"], ["left", "turn_left()"], ["walk", "forward()"]];

// One command ("show a message") in every language the app speaks.
const SAY = [
  { lang: "Python", word: "print", note: "standard", py: true },
  { lang: "English", word: "say" }, { lang: "हिन्दी", word: "दिखाओ" }, { lang: "Hinglish", word: "dikhao" },
  { lang: "中文", word: "显示" }, { lang: "Español", word: "mostrar" }, { lang: "Français", word: "afficher" },
  { lang: "العربية", word: "اطبع" }, { lang: "Русский", word: "показать" },
];

export function showIntro() {
  let step = 0;
  let scene = null;
  const screen = h("div", { class: "screen intro" });
  document.getElementById("app").replaceChildren(screen);
  const finish = () => { scene?.destroy(); me.introSeen = true; save(); sfx.pop(); app.beach(0); };

  const cards = [card1, card2, card3, card4];
  const draw = () => {
    scene?.destroy(); scene = null;
    const body = cards[step]();
    const last = step === cards.length - 1;
    screen.replaceChildren(
      h("div", { class: "intro-top" },
        h("div", { class: "dots" }, cards.map((_, i) => h("i", { class: i === step ? "here" : i < step ? "on" : "" }))),
        last ? null : h("button", { class: "linkbtn", type: "button", onclick: finish }, t("skip"))),
      h("div", { class: "intro-card", key: step }, body.el),
      h("div", { class: "dock" },
        step > 0 ? h("button", { class: "btn", type: "button", "aria-label": t("back"), html: ico("back"), "data-i": "back", onclick: () => { step -= 1; sfx.click(); draw(); } }) : null,
        h("button", { class: "btn go grow", type: "button", onclick: () => { if (last) finish(); else { step += 1; sfx.pop(); draw(); } } },
          last ? t("startAdv") : t("next2"), h("span", { html: ico("next") }))));
    body.after?.();
  };
  draw();

  // 1: meet Pip
  function card1() {
    const mascot = pip("idle", "huge bob");
    const reply = h("div", { class: "bubble pop-in", hidden: true, text: t("i1Reply") });
    const btn = h("button", { class: "btn gold", type: "button", onclick: () => {
      setPip(mascot, "happy"); mascot.classList.remove("bob"); mascot.classList.add("hop");
      reply.hidden = false; sfx.ask(); btn.disabled = true;
      setTimeout(() => { mascot.classList.remove("hop"); mascot.classList.add("bob"); }, 700);
    } }, t("i1Btn"));
    return { el: h("div", { class: "stack center" }, mascot, reply, h("h1", { class: "display", text: t("i1Title") }), h("p", { class: "lead", text: t("i1Text") }), btn) };
  }

  // 2: steps make a program
  function card2() {
    scene = new Scene(DEMO, { small: true });
    const chips = DEMO_STEPS.map(([kind, code], i) => h("div", { class: `blk k-${kind} chip`, "data-i": i }, h("span", { class: "nm", text: t({ walk: "blkWalk", left: "blkLeft" }[kind]) })));
    const done = h("p", { class: "lead pop-in", hidden: true, text: t("i2Done") });
    const btn = h("button", { class: "btn gold", type: "button", onclick: async () => {
      btn.disabled = true; scene.reset(); done.hidden = true; sfx.run();
      const r = await playProgram(DEMO, DEMO_STEPS.map((s) => s[1]).join("\n"));
      for (let i = 0; i < r.frames.length; i++) {
        chips.forEach((c, k) => c.classList.toggle("lit", k === i));
        await scene.play([r.frames[i]]);
      }
      chips.forEach((c) => c.classList.remove("lit"));
      scene.mood("happy"); done.hidden = false; sfx.done(); btn.disabled = false;
    } }, h("span", { html: ico("play") }), t("i2Btn"));
    return { el: h("div", { class: "stack center" }, h("h1", { class: "display", text: t("i2Title") }), scene.el, h("div", { class: "chiprow" }, chips), btn, done, h("p", { class: "lead", text: t("i2Text") })), after: () => scene.fit() };
  }

  // 3: a language is a set of words
  function card3() {
    let at = 0;
    const word = h("div", { class: "bigword", dir: "auto" });
    const who = h("div", { class: "who" });
    const flip = h("button", { class: "flipcard", type: "button", "aria-label": t("i3Tap"), onclick: () => select((at + 1) % SAY.length) }, who, word, h("div", { class: "hint", text: t("i3Tap") }));
    const chips = h("div", { class: "langchips" }, SAY.map((s, i) => h("button", { class: "chip", type: "button", onclick: () => select(i) }, s.lang)));
    const bridge = h("p", { class: "lead", text: "" });
    const select = (i) => {
      at = i; const s = SAY[i];
      word.textContent = s.word; who.textContent = s.py ? t("i3Python") : s.lang;
      flip.classList.toggle("py", !!s.py);
      flip.classList.remove("flipped"); void flip.offsetWidth; flip.classList.add("flipped");
      [...chips.children].forEach((c, k) => c.classList.toggle("on", k === i));
      bridge.textContent = s.py ? "" : t("i3Yours");
      sfx.click();
    };
    return { el: h("div", { class: "stack center" }, h("h1", { class: "display", text: t("i3Title") }), h("p", { class: "lead", text: t("i3Text") }), h("div", { class: "tiny-cap", text: t("i3Cmd") }), flip, chips, bridge), after: () => select(0) };
  }

  // 4: the three islands
  function card4() {
    const isle = (n, cls, title, text, art) => h("div", { class: `isle ${cls}` }, h("div", { class: "art", html: art }), h("div", {}, h("b", { text: title }), h("div", { class: "small", text })), h("span", { class: "num", text: String(n) }));
    return { el: h("div", { class: "stack center" }, h("h1", { class: "display", text: t("i4Title") }), h("p", { class: "lead", text: t("i4Text") }),
      isle(1, "beach", t("isl1"), t("isl1d"), ICON_BEACH), isle(2, "work", t("isl2"), t("isl2d"), ICON_WORK), isle(3, "peak", t("isl3"), t("isl3d"), ICON_PEAK)) };
  }
}

export const ICON_BEACH = `<svg viewBox="0 0 64 64"><circle cx="48" cy="14" r="8" fill="#ffc933" stroke="#26204d" stroke-width="3"/><path d="M4 50c6-4 10 4 16 0s10 4 16 0 10 4 16 0 6 0 8-2v14H4z" fill="#2d8cff" stroke="#26204d" stroke-width="3" stroke-linejoin="round"/><path d="M8 44c4-14 14-20 26-18 10 2 18 8 22 18z" fill="#ffe08a" stroke="#26204d" stroke-width="3" stroke-linejoin="round"/><path d="M28 40V22M28 22c-8-2-12 2-14 6M28 22c8-2 12 2 14 6" fill="none" stroke="#26204d" stroke-width="3" stroke-linecap="round"/></svg>`;
export const ICON_WORK = `<svg viewBox="0 0 64 64"><path d="M8 28L32 8l24 20v28H8z" fill="#ffb4a8" stroke="#26204d" stroke-width="3" stroke-linejoin="round"/><rect x="24" y="36" width="16" height="20" rx="3" fill="#8b5cf6" stroke="#26204d" stroke-width="3"/><path d="M14 30h36" stroke="#26204d" stroke-width="3"/><text x="32" y="26" text-anchor="middle" font-size="14" font-weight="800" fill="#26204d" font-family="Bricolage Grotesque, sans-serif">Aa</text></svg>`;
export const ICON_PEAK = `<svg viewBox="0 0 64 64"><path d="M2 58L24 18l12 18 8-12 18 34z" fill="#9aa3b5" stroke="#26204d" stroke-width="3" stroke-linejoin="round"/><path d="M24 18l-6 10 6-3 4 5z" fill="#fff" stroke="#26204d" stroke-width="2.500" stroke-linejoin="round"/><path d="M24 18V4M24 4l12 4-12 4" fill="#ff6a55" stroke="#26204d" stroke-width="3" stroke-linejoin="round"/></svg>`;
