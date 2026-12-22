// A text box for code, with a tray of tappable keys: the learner's own words first, then symbols.
// Works with a finger or a keyboard.
import { sfx } from "../lib/sound.js";
import { h, ico } from "../lib/dom.js";
import { getLang, t } from "../lib/strings.js";
import { PYTHON_WORDS } from "../engine/words.js";

const SYMBOLS = ['"', "(", ")", ",", "=", "+", "-", "*", "/", "%", "<", ">", ":", "[", "]", "."];
const DIGITS = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"];
const PAIRS = { '"': '"', "(": ")", "[": "]" };
const coarse = matchMedia("(pointer: coarse)").matches;
const wordChar = (c) => !!c && /[\p{L}\p{N}_]/u.test(c);

// A word key for a command types the brackets too: one tap gives `forward()`, and `print(|)` with the caret inside.
const CALLABLE = new Set(PYTHON_WORDS.filter((w) => ["builtin", "drawing", "method"].includes(w.cat) && !["self", "super"].includes(w.py)).map((w) => w.py));
const NO_ARGS = new Set(["forward", "backward", "turn_left", "turn_right", "pen_up", "pen_down", "go_home", "up", "down", "left", "right"]);

/**
 * The words in a piece of code, written in the learner's language, in the order they are needed.
 * Each is {label, py}; `py` is the Python name when the word is one of the language's renamable words.
 */
export function tokensFor(code, profile) {
  const text = code.replace(/"[^"\n]*"|'[^'\n]*'/g, " ").replace(/#.*$/gm, " ");
  const byAlias = new Map();
  for (const [py, list] of Object.entries(profile.words || {})) if (list[0] && !byAlias.has(list[0])) byAlias.set(list[0], py);
  const aliases = [...byAlias.keys()].sort((a, b) => b.length - a.length);
  const latin = (c) => /[A-Za-z]/.test(c);
  const out = [];
  const add = (label, py) => { if (!out.some((o) => o.label === label)) out.push({ label, py }); };
  let i = 0;
  while (i < text.length) {
    if (!wordChar(text[i])) { i += 1; continue; }
    const hit = aliases.find((a) => text.substr(i, a.length).toLowerCase() === a.toLowerCase()
      && !(wordChar(text[i - 1]) && latin(a[0])) && !(wordChar(text[i + a.length]) && latin(a[a.length - 1])));
    if (hit) { add(hit, byAlias.get(hit)); i += hit.length; continue; }
    let j = i;
    while (j < text.length && wordChar(text[j])) j += 1;
    const piece = text.slice(i, j);
    if (!/^\d+$/.test(piece)) add(piece);
    i = j;
  }
  return out.slice(0, 14);
}

/** The bits of text an answer needs, so a young child can tap them instead of spelling them. */
export const textsIn = (code) => [...new Set([...code.matchAll(/"([^"\n]{1,20})"|'([^'\n]{1,20})'/g)].map((m) => m[1] ?? m[2]))].slice(0, 4);

export class CodeBox {
  /** opts: {value, words: [{label, py} (or plain strings) for the word keys], onInput, rows} */
  constructor({ value = "", words = [], texts = [], onInput = () => {}, rows = 6, label = "" } = {}) {
    this.kb = !coarse;
    this.onInput = onInput;
    this.ta = h("textarea", {
      spellcheck: "false", autocapitalize: "off", autocomplete: "off", autocorrect: "off", dir: "auto",
      lang: ["hi", "hn"].includes(getLang()) ? "en" : null, // keep 0-9 looking like the digit keys
      "aria-label": label || t("words"), rows: String(rows), inputmode: this.kb ? "text" : "none",
    });
    this.ta.value = value;
    this.ta.addEventListener("input", () => { this.grow(); this.onInput(this.ta.value); });
    this.ta.addEventListener("keydown", (e) => this.onKey(e));
    this.el = h("div", { class: "editor" }, this.ta);
    this.tray = h("div", { class: "tray" });
    this.setWords(words, texts);
    this.grow();
  }

  get value() { return this.ta.value; }
  set value(v) { this.ta.value = v; this.grow(); this.onInput(v); }

  setWords(words, texts = []) {
    const key = (label, onclick, cls = "") => h("button", { class: `key ${cls}`, type: "button", onclick, "aria-label": label.length > 2 ? label : undefined }, label);
    const wordKeys = words.map((w) => (typeof w === "string" ? { label: w } : w)).map((w) => key(w.label, () => this.putWord(w), "word"));
    const textKeys = texts.map((text) => key(`"${text}"`, () => this.putText(text), "word"));
    // digits and symbols stay tucked away until they are asked for
    const more = h("div", { class: "keys", hidden: true },
      h("button", { class: "key util", type: "button", "aria-pressed": String(this.kb), "aria-label": "keyboard", html: ico("keyboard"), onclick: (e) => this.toggleKb(e.currentTarget) }),
      key("⇥", () => this.put("    "), "util"), ...[...DIGITS, ...SYMBOLS].map((s) => key(s, () => this.tap(s))));
    const open = h("button", { class: "key util", type: "button", "aria-expanded": "false", onclick: () => {
      more.hidden = !more.hidden;
      open.setAttribute("aria-expanded", String(!more.hidden));
    } }, "123");
    this.tray.replaceChildren(h("div", { class: "keys" }, ...wordKeys, ...textKeys, key("↵", () => this.newline(), "util"), key("⌫", () => this.back(), "util"), open), more);
    // keep the caret where it is when a key is tapped
    this.tray.onpointerdown = (e) => { if (e.target.closest(".key") && !e.target.closest("[aria-pressed]")) e.preventDefault(); };
  }

  grow() {
    this.ta.style.height = "auto";
    this.ta.style.height = `${Math.max(132, this.ta.scrollHeight + 4)}px`;
  }

  put(text, back = 0) {
    const ta = this.ta;
    ta.setRangeText(text, ta.selectionStart, ta.selectionEnd, "end");
    if (back) ta.selectionStart = ta.selectionEnd = ta.selectionStart - back;
    ta.dispatchEvent(new Event("input"));
    sfx.click();
    if (this.kb || !coarse) ta.focus({ preventScroll: true });
  }

  tap(ch) {
    const ta = this.ta;
    const next = ta.value[ta.selectionStart];
    if ([")", "]", '"'].includes(ch) && next === ch && ta.selectionStart === ta.selectionEnd) {
      ta.selectionStart = ta.selectionEnd = ta.selectionStart + 1;
      sfx.click();
      return;
    }
    if (ch in PAIRS) this.put(ch + PAIRS[ch], 1); else this.put(ch);
  }

  putWord({ label, py }) {
    const before = this.ta.value[this.ta.selectionStart - 1];
    const lead = before && wordChar(before) ? " " : "";
    if (py && NO_ARGS.has(py)) this.put(`${lead}${label}()`);
    else if (py && CALLABLE.has(py)) this.put(`${lead}${label}()`, 1);
    else this.put(`${lead}${label}`);
  }

  /** Text goes between the quotes: where the caret is, else into the first empty pair. */
  putText(text) {
    const ta = this.ta;
    const quote = (c) => c === '"' || c === "'";
    if (quote(ta.value[ta.selectionStart - 1]) && quote(ta.value[ta.selectionStart])) return this.put(text);
    const empty = ta.value.indexOf('""');
    if (empty < 0) return this.put(`"${text}"`);
    ta.selectionStart = ta.selectionEnd = empty + 1;
    this.put(text);
  }

  back() {
    const ta = this.ta;
    const s = ta.selectionStart, e = ta.selectionEnd;
    if (s !== e) ta.setRangeText("", s, e, "end");
    else if (s > 0) ta.setRangeText("", s - 1, s, "end");
    ta.dispatchEvent(new Event("input"));
    sfx.click();
  }

  /** New line that keeps the indent, and adds one after a line ending in a colon. */
  newline() {
    const ta = this.ta;
    const upto = ta.value.slice(0, ta.selectionStart);
    const line = upto.slice(upto.lastIndexOf("\n") + 1);
    const indent = line.match(/^ */)[0] + (/[:\uff1a]\s*$/.test(line) ? "    " : "");
    this.put(`\n${indent}`);
  }

  onKey(e) {
    if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); this.newline(); }
    else if (e.key === "Tab" && !e.shiftKey) { e.preventDefault(); this.put("    "); }
  }

  toggleKb(btn) {
    this.kb = !this.kb;
    btn.setAttribute("aria-pressed", String(this.kb));
    this.ta.inputMode = this.kb ? "text" : "none";
    if (this.kb) this.ta.focus(); else this.ta.blur();
  }
}
