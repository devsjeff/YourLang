// Your words <-> real Python. Everything here runs in the browser.
//
//   toPython(code, profile)    the learner's words  ->  standard Python text (same line numbers)
//   fromPython(code, profile)  standard Python text ->  the learner's words
//   wordsIn(text, profile)     fills [[print]] markers in lesson text with the learner's word
//
// A profile says which words stand for which Python word, e.g. {print: ["दिखाओ", "छापो"]}.
// The first word listed is the one used when Python is shown back in the learner's words.

import SPEC from "../data/spec.js";

const SPEC_WORDS = new Set(SPEC.words.map((w) => w.py));
const KEYWORD_LIKE = new Set(SPEC.words.filter((w) => w.cat === "keyword" || w.cat === "constant").map((w) => w.py));
const FOLDABLE = SPEC.words.filter((w) => ["keyword", "constant", "builtin", "drawing"].includes(w.cat)).map((w) => w.py);

export const MAX_ALIASES = 6;
export const MAX_WORD_LEN = 40;
const ZERO_WIDTH = "\u200c\u200d";
const FORBIDDEN = new Set([..."\"'#\\\n\r\t\u201c\u201d\u2018\u2019"]);
const ASCII_PUNCT = new Set([..."!$%&()*+,-./:;<=>?@[]^`{|}~"]);

// Punctuation typed on a Chinese/Japanese/Arabic keyboard, and school-maths signs.
const FULLWIDTH = {
  "（": "(", "）": ")", "：": ":", "，": ",", "；": ";", "【": "[", "】": "]", "［": "[", "］": "]",
  "｛": "{", "｝": "}", "＝": "=", "＋": "+", "－": "-", "＊": "*", "／": "/", "＜": "<", "＞": ">",
  "！": "!", "％": "%", "．": ".", "。": ".", "、": ",", "،": ",", "؛": ";", "×": "*", "÷": "/",
  "≠": "!=", "≤": "<=", "≥": ">=", "−": "-",
};
const SPACES = new Set([" ", "\t", "\f", "\u00a0", "\u3000"]);
const CURLY = { "\u201c": ["\u201d", '"'], "\u2018": ["\u2019", "'"] };
const STRING_PREFIXES = new Set(["r", "u", "b", "f", "br", "rb", "fr", "rf"]);

const isVariation = (c) => c >= "\ufe00" && c <= "\ufe0f";
const RE_WORD = /[\p{L}\p{M}\p{N}_]/u;
export function isWordChar(c) {
  if (!c) return false;
  if (c < "\u0080") return /[A-Za-z0-9_]/.test(c);
  if (ZERO_WIDTH.includes(c)) return true;
  if (isVariation(c)) return false;
  return RE_WORD.test(c);
}
const isDecimal = (c) => !!c && /\p{Nd}/u.test(c);

/** Canonical form of a word: NFC, single spaces, no variation selectors. */
export function clean(text) {
  if (typeof text !== "string") return "";
  let t = text.normalize("NFC");
  t = [...t].filter((c) => !isVariation(c)).join("");
  return t.split(/\s+/).filter(Boolean).join(" ");
}

export function entryKind(text) {
  if (!text) return "invalid";
  const parts = text.split(" ");
  if (parts.every((p) => [...p].every(isWordChar))) return parts.length > 1 ? "phrase" : "word";
  return parts.length === 1 ? "symbol" : "invalid";
}

/** Build the lookup tables for a profile object {id, name, words, options}. */
export function compileProfile(data) {
  const options = { case_insensitive: false, comment: "", ...(data.options || {}) };
  const words = {};
  for (const [py, list] of Object.entries(data.words || {})) {
    if (!SPEC_WORDS.has(py)) continue;
    const seen = new Set();
    const out = [];
    for (const raw of (Array.isArray(list) ? list : [list]).slice(0, MAX_ALIASES)) {
      const alias = clean(raw).slice(0, MAX_WORD_LEN);
      if (alias && !seen.has(alias)) { seen.add(alias); out.push(alias); }
    }
    if (out.length) words[py] = out;
  }
  const p = {
    id: data.id, name: data.name || "My language", native: data.native || data.name || "My language",
    flag: data.flag || "", direction: data.direction === "rtl" ? "rtl" : "ltr",
    description: data.description || "", options: { ...options, comment: clean(options.comment) },
    words, wordMap: new Map(), phraseLen: new Map(), symbols: [], symbolStarts: new Set(), reverse: {}, foldPy: null,
  };
  p.key = (text) => {
    let t = text;
    if (![...t].every((c) => c < "\u0080")) t = t.normalize("NFC").split("").filter((c) => !ZERO_WIDTH.includes(c)).join("");
    return p.options.case_insensitive ? t.toLowerCase() : t;
  };
  const symbols = new Map();
  for (const [py, list] of Object.entries(words)) {
    for (const alias of list) {
      const kind = entryKind(alias);
      if (kind === "symbol") { if (!symbols.has(alias)) symbols.set(alias, py); }
      else if (kind === "word" || kind === "phrase") {
        const k = p.key(alias);
        if (!p.wordMap.has(k)) p.wordMap.set(k, py);
        if (kind === "phrase") {
          const first = k.split(" ")[0];
          p.phraseLen.set(first, Math.max(p.phraseLen.get(first) || 1, k.split(" ").length));
        }
      }
    }
  }
  p.symbols = [...symbols.entries()].sort((a, b) => b[0].length - a[0].length);
  p.symbolStarts = new Set(p.symbols.map(([s]) => s[0]));
  for (const [py, list] of Object.entries(words)) p.reverse[py] = list[0];
  if (p.options.case_insensitive) p.foldPy = new Map(FOLDABLE.map((w) => [w.toLowerCase(), w]));
  p.lookup = (text) => {
    const k = p.key(text);
    let hit = p.wordMap.get(k);
    if (hit === undefined && p.foldPy) hit = p.foldPy.get(k);
    return hit;
  };
  return p;
}

// ---------------------------------------------------------------- lexer
function stringEnd(src, i) {
  const q = src[i];
  const n = src.length;
  if (src.startsWith(q.repeat(3), i)) {
    let j = i + 3;
    while (j < n) {
      if (src[j] === "\\") j += 2;
      else if (src.startsWith(q.repeat(3), j)) return j + 3;
      else j += 1;
    }
    return n;
  }
  let j = i + 1;
  while (j < n) {
    const c = src[j];
    if (c === "\\") j += 2;
    else if (c === q) return j + 1;
    else if (c === "\n") return j;
    else j += 1;
  }
  return n;
}

function numberEnd(src, i) {
  const n = src.length;
  let j = i;
  let dot = false;
  const hex = ["0x", "0b", "0o"].includes(src.slice(i, i + 2).toLowerCase());
  while (j < n) {
    const c = src[j];
    if (isDecimal(c) || c === "_" || /[A-Za-z]/.test(c)) j += 1;
    else if (c === "." && !dot && !hex) { dot = true; j += 1; }
    else if ((c === "+" || c === "-") && !hex && "eE".includes(src[j - 1]) && isDecimal(src[j + 1])) j += 1;
    else break;
  }
  return j;
}

function digitValue(c) {
  // Every script's digits come in runs of ten: count back to the run's zero.
  const cp = c.codePointAt(0);
  let k = 0;
  while (k < 9 && isDecimal(String.fromCodePoint(cp - k - 1))) k += 1;
  return k;
}

function asciiDigits(text) {
  return [...text].map((c) => (c >= "\u0080" && isDecimal(c) ? String(digitValue(c)) : c)).join("");
}

export function lex(src, profile = null) {
  const toks = [];
  const n = src.length;
  let i = 0, line = 1, lineStart = 0;
  const symbols = profile ? profile.symbols : [];
  const starts = profile ? profile.symbolStarts : new Set();
  const comment = profile ? profile.options.comment : "";
  const add = (kind, text, col, py = null, target = null) => toks.push({ kind, text, line, col, py, target });

  while (i < n) {
    const c = src[i];
    const col = i - lineStart;
    if (c === "\n") { add("nl", c, col); i += 1; line += 1; lineStart = i; continue; }
    if (SPACES.has(c) || isVariation(c)) {
      let j = i + 1;
      while (j < n && (SPACES.has(src[j]) || isVariation(src[j]))) j += 1;
      const text = src.slice(i, j);
      let py = null;
      if (![...text].every((x) => x < "\u0080")) py = [...text].filter((x) => !isVariation(x)).map((x) => (x === "\u00a0" || x === "\u3000" ? " " : x)).join("");
      add("ws", text, col, py);
      i = j; continue;
    }
    if (c === "\\" && src[i + 1] === "\n") { add("cont", "\\\n", col); i += 2; line += 1; lineStart = i; continue; }
    if (c === "#" || (comment && src.startsWith(comment, i))) {
      let j = src.indexOf("\n", i);
      if (j < 0) j = n;
      const text = src.slice(i, j);
      add("com", text, col, c === "#" ? null : `#${text.slice(comment.length)}`);
      i = j; continue;
    }
    if (c === '"' || c === "'") {
      const j = stringEnd(src, i);
      const text = src.slice(i, j);
      add("str", text, col);
      const nl = (text.match(/\n/g) || []).length;
      if (nl) { line += nl; lineStart = i + text.lastIndexOf("\n") + 1; }
      i = j; continue;
    }
    if (CURLY[c]) {
      const [close, plain] = CURLY[c];
      let j = i + 1;
      while (j < n && src[j] !== close && src[j] !== "\n") j += src[j] === "\\" ? 2 : 1;
      j = Math.min(j, n);
      const body = src.slice(i + 1, j);
      const closed = j < n && src[j] === close;
      const end = closed ? j + 1 : j;
      add("str", src.slice(i, end), col, plain + body.split(plain).join("\\" + plain) + (closed ? plain : ""));
      i = end; continue;
    }
    if (starts.has(c)) {
      let hit = null;
      for (const [text, target] of symbols) {
        if (!src.startsWith(text, i)) continue;
        const end = i + text.length;
        if (isWordChar(text[0]) && i > 0 && isWordChar(src[i - 1])) continue;
        if (isWordChar(text[text.length - 1]) && end < n && isWordChar(src[end])) continue;
        hit = [text, target]; break;
      }
      if (hit) { add("sym", hit[0], col, null, hit[1]); i += hit[0].length; continue; }
    }
    if (isDecimal(c) || (c === "." && isDecimal(src[i + 1]))) {
      const j = numberEnd(src, i);
      const text = src.slice(i, j);
      const py = asciiDigits(text);
      add("num", text, col, py === text ? null : py);
      i = j; continue;
    }
    if (isWordChar(c)) {
      let j = i + 1;
      while (j < n && isWordChar(src[j])) j += 1;
      const text = src.slice(i, j);
      if (j < n && (src[j] === '"' || src[j] === "'") && STRING_PREFIXES.has(text.toLowerCase())) {
        const end = stringEnd(src, j);
        add("str", src.slice(i, end), col);
        const full = src.slice(i, end);
        const nl = (full.match(/\n/g) || []).length;
        if (nl) { line += nl; lineStart = i + full.lastIndexOf("\n") + 1; }
        i = end; continue;
      }
      let py = null;
      if (![...text].every((x) => x < "\u0080") && [...text].some((x) => ZERO_WIDTH.includes(x))) py = [...text].filter((x) => !ZERO_WIDTH.includes(x)).join("");
      add("word", text, col, py);
      i = j; continue;
    }
    add("op", c, col, FULLWIDTH[c] || null);
    i += 1;
  }
  return profile ? resolveWords(toks, profile) : toks;
}

function resolveWords(toks, profile) {
  const out = [];
  const n = toks.length;
  let i = 0;
  while (i < n) {
    const t = toks[i];
    if (t.kind !== "word") { out.push(t); i += 1; continue; }
    const key = profile.key(t.text);
    const longest = profile.phraseLen.get(key) || 1;
    let merged = false;
    if (longest > 1) {
      const keys = [key];
      const ends = [i];
      let j = i;
      while (keys.length < longest && j + 2 < n && toks[j + 1].kind === "ws" && toks[j + 2].kind === "word") {
        j += 2; keys.push(profile.key(toks[j].text)); ends.push(j);
      }
      for (let count = keys.length; count > 1; count--) {
        const target = profile.wordMap.get(keys.slice(0, count).join(" "));
        if (target !== undefined) {
          const last = ends[count - 1];
          out.push({ kind: "word", text: toks.slice(i, last + 1).map((x) => x.text).join(""), line: t.line, col: t.col, py: null, target });
          i = last + 1; merged = true; break;
        }
      }
    }
    if (!merged) { t.target = profile.lookup(t.text) ?? null; out.push(t); i += 1; }
  }
  return out;
}

const trivia = new Set(["ws", "nl", "cont", "com"]);
const wordy = new Set(["word", "num", "str"]);
const out = (t) => (t.py === null ? t.text : t.py);

/** The learner's words -> standard Python text. Line numbers stay the same. */
export function toPython(code, profile) {
  const src = code.replace(/\r\n?/g, "\n");
  const toks = lex(src, profile);
  const texts = [];
  let prev = null;
  toks.forEach((tok, i) => {
    if (trivia.has(tok.kind)) { texts.push(out(tok)); return; }
    let text;
    if (tok.kind === "word") {
      if (tok.target && tok.target[0] !== "@") {
        text = KEYWORD_LIKE.has(tok.target) && prev && prev.kind === "op" && out(prev) === "." ? out(tok) : tok.target;
      } else text = out(tok);
    } else if (tok.kind === "sym") text = tok.target && tok.target[0] !== "@" ? tok.target : tok.text;
    else text = out(tok);
    if (tok.kind === "sym") {
      if (i && wordy.has(toks[i - 1].kind) && !String(texts[texts.length - 1]).endsWith(" ")) text = ` ${text}`;
      if (i + 1 < toks.length && wordy.has(toks[i + 1].kind)) text += " ";
    }
    prev = tok;
    texts.push(text);
  });
  return texts.join("");
}

/** Standard Python -> the learner's own words. */
export function fromPython(code, profile) {
  const src = code.replace(/\r\n?/g, "\n");
  return lex(src, null).map((t) => (t.kind === "word" ? profile.reverse[t.text] || t.text : t.text)).join("");
}

/** Lesson text: [[print]] becomes the learner's word for print. */
export function wordsIn(text, profile) {
  return text.replace(/\[\[(\w+)\]\]/g, (_, py) => profile.reverse[py] || py);
}

export const PYTHON_WORDS = SPEC.words;
export const isPythonWord = (w) => SPEC_WORDS.has(w);

/** Problems that would make a profile ambiguous (used by the Word Workshop). */
export function validateProfile(profile) {
  const issues = [];
  const owners = new Map();
  const add = (py, word, message) => issues.push({ py, word, message });
  for (const [py, list] of Object.entries(profile.words)) {
    for (const alias of list) {
      const kind = entryKind(alias);
      if (kind === "invalid") { add(py, alias, "mixes symbols and spaces"); continue; }
      if ([...alias].some((c) => FORBIDDEN.has(c))) { add(py, alias, "has a quote, # or backslash"); continue; }
      if (isDecimal(alias[0])) { add(py, alias, "starts with a digit"); continue; }
      if (kind === "symbol" && alias.length === 1 && ASCII_PUNCT.has(alias)) { add(py, alias, "is already a Python symbol"); continue; }
      const k = kind === "symbol" ? alias : profile.key(alias);
      if (kind !== "symbol" && (SPEC_WORDS.has(k) || KEYWORD_LIKE.has(k)) && k !== py) { add(py, alias, "already means something else in Python"); continue; }
      const other = owners.get(k);
      if (other !== undefined && other !== py) add(py, alias, `is used for both ${other} and ${py}`);
      else owners.set(k, py);
    }
  }
  return issues;
}
