// Syntax colouring that follows the active profile's vocabulary.
// This is a lighter mirror of yourlang/lexer.py: it only needs to be good
// enough to colour code, the server remains the source of truth.

const WORD_CHAR = /[\p{L}\p{M}\p{N}_‌‍]/u;
const SPACE = " \t\f 　";
const STRING_PREFIX = new Set(["r", "u", "b", "f", "br", "rb", "fr", "rf"]);
const CAT_CLASS = {
  keyword: "tk-kw", constant: "tk-const", builtin: "tk-fn", method: "tk-meth",
  exception: "tk-exc", module: "tk-mod", drawing: "tk-draw",
};

export function isWordChar(ch) {
  if (!ch) return false;
  const code = ch.codePointAt(0);
  if (code >= 0xfe00 && code <= 0xfe0f) return false;
  return WORD_CHAR.test(ch);
}

function isDigit(ch) {
  return ch !== undefined && /\p{Nd}/u.test(ch);
}

export function wordKey(text, caseInsensitive) {
  let k = text.normalize("NFC").replace(/[‌‍]/g, "");
  if (caseInsensitive) k = k.toLowerCase();
  return k;
}

export function cleanWord(text) {
  return text.normalize("NFC").replace(/[︀-️]/g, "").trim().split(/\s+/).join(" ");
}

function entryKind(text) {
  const parts = text.split(" ");
  if (parts.every((p) => [...p].every(isWordChar))) return parts.length > 1 ? "phrase" : "word";
  return parts.length === 1 ? "symbol" : "invalid";
}

/** Compile a profile into fast lookup tables for the tokenizer. */
export function buildConfig(profile, spec) {
  const pyCat = new Map(spec.words.map((w) => [w.py, w.cat]));
  const opts = (profile && profile.options) || {};
  const ci = !!opts.case_insensitive;
  const cfg = {
    words: new Map(), phraseLen: new Map(), symbols: [], comment: opts.comment || "",
    ci, pyCat, foldPy: null, delimited: opts.block_style === "delimited",
    open: opts.block_open || "", close: opts.block_close || "",
  };
  const add = (alias, info) => {
    const text = cleanWord(alias);
    if (!text) return;
    const kind = entryKind(text);
    if (kind === "symbol") {
      if (!cfg.symbols.some((s) => s[0] === text)) cfg.symbols.push([text, info]);
    } else if (kind !== "invalid") {
      const key = wordKey(text, ci);
      if (!cfg.words.has(key)) cfg.words.set(key, info);
      if (kind === "phrase") {
        const parts = key.split(" ");
        cfg.phraseLen.set(parts[0], Math.max(cfg.phraseLen.get(parts[0]) || 1, parts.length));
      }
    }
  };
  if (profile) {
    for (const [py, aliases] of Object.entries(profile.words || {})) {
      const cat = pyCat.get(py);
      if (cat) for (const alias of aliases) add(alias, { py, cls: CAT_CLASS[cat] });
    }
    if (cfg.delimited) {
      add(cfg.open, { py: "@open", cls: "tk-blk" });
      add(cfg.close, { py: "@close", cls: "tk-blk" });
    }
  }
  cfg.symbols.sort((a, b) => b[0].length - a[0].length);
  if (ci) {
    cfg.foldPy = new Map();
    for (const w of spec.words) {
      if (["keyword", "constant", "builtin", "drawing"].includes(w.cat)) cfg.foldPy.set(w.py.toLowerCase(), w.py);
    }
  }
  return cfg;
}

function lookup(cfg, key, raw) {
  const hit = cfg.words.get(key);
  if (hit) return hit;
  let py = raw;
  if (cfg.foldPy && cfg.foldPy.has(key)) py = cfg.foldPy.get(key);
  const cat = cfg.pyCat.get(py);
  return cat ? { py, cls: CAT_CLASS[cat] } : null;
}

function stringEnd(src, i) {
  const q = src[i];
  const n = src.length;
  if (src.startsWith(q + q + q, i)) {
    let j = i + 3;
    while (j < n) {
      if (src[j] === "\\") j += 2;
      else if (src.startsWith(q + q + q, j)) return j + 3;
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

/** Returns [{s, e, cls, py?}] for the coloured ranges of `src`. */
export function tokenize(src, cfg) {
  const out = [];
  const n = src.length;
  let i = 0;
  let prevWord = null; // python meaning of the previous significant word
  const symStarts = new Set(cfg.symbols.map((s) => s[0][0]));

  while (i < n) {
    const c = src[i];
    if (c === "\n" || SPACE.includes(c)) { i += 1; continue; }

    if (c === "#" || (cfg.comment && src.startsWith(cfg.comment, i))) {
      let j = src.indexOf("\n", i);
      if (j < 0) j = n;
      out.push({ s: i, e: j, cls: "tk-com" });
      i = j;
      continue;
    }
    if (c === '"' || c === "'") {
      const j = stringEnd(src, i);
      out.push({ s: i, e: j, cls: "tk-str" });
      i = j; prevWord = null;
      continue;
    }
    if (c === "“" || c === "‘") {
      const close = c === "“" ? "”" : "’";
      let j = i + 1;
      while (j < n && src[j] !== close && src[j] !== "\n") j += 1;
      if (j < n && src[j] === close) j += 1;
      out.push({ s: i, e: j, cls: "tk-str" });
      i = j; prevWord = null;
      continue;
    }
    if (symStarts.has(c)) {
      let hit = null;
      for (const [text, info] of cfg.symbols) {
        if (!src.startsWith(text, i)) continue;
        const end = i + text.length;
        if (isWordChar(text[0]) && i > 0 && isWordChar(src[i - 1])) continue;
        if (isWordChar(text[text.length - 1]) && end < n && isWordChar(src[end])) continue;
        hit = [text, info];
        break;
      }
      if (hit) {
        out.push({ s: i, e: i + hit[0].length, cls: hit[1].cls, py: hit[1].py });
        prevWord = hit[1].py;
        i += hit[0].length;
        continue;
      }
    }
    if (isDigit(c) || (c === "." && isDigit(src[i + 1]))) {
      let j = i + 1;
      while (j < n && (isDigit(src[j]) || /[A-Za-z_.]/.test(src[j]))) j += 1;
      out.push({ s: i, e: j, cls: "tk-num" });
      i = j; prevWord = null;
      continue;
    }
    if (isWordChar(c)) {
      let j = i + 1;
      while (j < n && isWordChar(src[j])) j += 1;
      const text = src.slice(i, j);
      if ((src[j] === '"' || src[j] === "'") && STRING_PREFIX.has(text.toLowerCase())) {
        const end = stringEnd(src, j);
        out.push({ s: i, e: end, cls: "tk-str" });
        i = end; prevWord = null;
        continue;
      }
      let key = wordKey(text, cfg.ci);
      let end = j;
      let info = null;
      const longest = cfg.phraseLen.get(key) || 1;
      if (longest > 1) {
        // Try the longest phrase first: "warna agar" before "warna".
        const keys = [key];
        const ends = [j];
        let k = j;
        while (keys.length < longest) {
          let m = k;
          while (m < n && SPACE.includes(src[m])) m += 1;
          if (m === k || !isWordChar(src[m])) break;
          let w = m + 1;
          while (w < n && isWordChar(src[w])) w += 1;
          keys.push(wordKey(src.slice(m, w), cfg.ci));
          ends.push(w);
          k = w;
        }
        for (let count = keys.length; count > 1; count -= 1) {
          const hit = cfg.words.get(keys.slice(0, count).join(" "));
          if (hit) { info = hit; end = ends[count - 1]; break; }
        }
      }
      if (!info) info = lookup(cfg, key, text);
      if (info) out.push({ s: i, e: end, cls: info.cls, py: info.py });
      else if (prevWord === "def" || prevWord === "class") out.push({ s: i, e: end, cls: "tk-def" });
      prevWord = info ? info.py : null;
      i = end;
      continue;
    }
    if (c === "{" || c === "}" || c === "(" || c === ")" || c === "[" || c === "]") prevWord = null;
    i += 1;
  }
  return out;
}

const ESC = { "&": "&amp;", "<": "&lt;", ">": "&gt;" };
export function escapeHtml(text) {
  return text.replace(/[&<>]/g, (ch) => ESC[ch]);
}

export function renderHtml(src, cfg) {
  const toks = tokenize(src, cfg);
  let html = "";
  let pos = 0;
  for (const t of toks) {
    if (t.s > pos) html += escapeHtml(src.slice(pos, t.s));
    html += `<span class="${t.cls}">${escapeHtml(src.slice(t.s, t.e))}</span>`;
    pos = t.e;
  }
  if (pos < src.length) html += escapeHtml(src.slice(pos));
  return html;
}

/** Plain identifiers used in the code (for autocomplete). */
export function identifiers(src, cfg) {
  const taken = new Set();
  const toks = tokenize(src, cfg);
  let pos = 0;
  const scan = (from, to) => {
    const re = /[\p{L}_][\p{L}\p{M}\p{N}_‌‍]*/gu;
    const chunk = src.slice(from, to);
    let m;
    while ((m = re.exec(chunk))) if (m[0].length > 1) taken.add(m[0]);
  };
  for (const t of toks) {
    scan(pos, t.s);
    if (t.cls === "tk-def") taken.add(src.slice(t.s, t.e));
    pos = t.e;
  }
  scan(pos, src.length);
  return taken;
}
