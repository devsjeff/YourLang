// A small code editor: a real <textarea> (so every keyboard, IME and script
// works natively) with a colour layer behind it, line numbers, markers,
// smart indentation and autocomplete driven by the active profile.

import { renderHtml, isWordChar, identifiers, wordKey } from "./highlight.js";

const PAIRS = { "(": ")", "[": "]", "{": "}" };
const CLOSERS = new Set([")", "]", "}"]);
const QUOTES = new Set(['"', "'"]);
const PAD_TOP = 12;
const PAD_LEFT = 14;

export class Editor {
  constructor(root, opts = {}) {
    this.root = root;
    this.opts = opts;
    this.cfg = null;
    this.markers = [];
    this.completions = [];
    this.line = 1;
    this.stepLine = null;
    this.lineCount = 0;
    this.ac = { open: false, items: [], index: 0, start: 0 };

    root.innerHTML = `
      <div class="ed-gutter"><div class="ed-gutter-inner"></div></div>
      <div class="ed-main">
        <div class="ed-back"><div class="ed-content">
          <div class="ed-bands"></div>
          <pre class="ed-hl" aria-hidden="true"><code></code></pre>
        </div></div>
        <textarea class="ed-input" spellcheck="false" autocapitalize="off" autocomplete="off"
          autocorrect="off" wrap="off" aria-label="Code"></textarea>
        <span class="ed-measure"></span>
        <div class="ed-ac" hidden></div>
      </div>`;
    this.gutter = root.querySelector(".ed-gutter-inner");
    this.back = root.querySelector(".ed-back");
    this.bands = root.querySelector(".ed-bands");
    this.pre = root.querySelector(".ed-hl");
    this.code = root.querySelector(".ed-hl code");
    this.ta = root.querySelector(".ed-input");
    this.measure = root.querySelector(".ed-measure");
    this.acEl = root.querySelector(".ed-ac");
    this.refreshMetrics();

    const ta = this.ta;
    ta.addEventListener("input", (e) => this._onInput(e));
    ta.addEventListener("scroll", () => this._syncScroll());
    ta.addEventListener("keydown", (e) => this._onKey(e));
    ta.addEventListener("blur", () => setTimeout(() => this._closeAc(), 120));
    for (const type of ["keyup", "click", "focus", "select"]) {
      ta.addEventListener(type, () => this._cursorMoved());
    }
    document.addEventListener("selectionchange", () => {
      if (document.activeElement === ta) this._cursorMoved();
    });
    this.gutter.addEventListener("click", (e) => {
      const el = e.target.closest(".ed-ln");
      if (!el) return;
      const line = Number(el.dataset.line);
      const marker = this.markers.find((m) => m.line === line);
      if (marker && this.opts.onMarkerClick) this.opts.onMarkerClick(marker);
      else this.goto(line, 0);
    });
    this.acEl.addEventListener("mousedown", (e) => {
      const item = e.target.closest(".ed-ac-item");
      if (!item) return;
      e.preventDefault();
      this.ac.index = Number(item.dataset.index);
      this._acceptAc();
    });
    // A dragged building block lands on the line it is dropped on.
    ta.addEventListener("dragover", (e) => {
      if (e.dataTransfer.types.includes("application/x-yourlang-block")) { e.preventDefault(); e.dataTransfer.dropEffect = "copy"; }
    });
    ta.addEventListener("drop", (e) => {
      const code = e.dataTransfer.getData("application/x-yourlang-block");
      if (!code) return;
      e.preventDefault();
      const y = e.clientY - ta.getBoundingClientRect().top + ta.scrollTop - PAD_TOP;
      this.insertBlock(code, Math.floor(y / this.lh) + 1);
      this.opts.onBlock?.();
    });
    this._render();
  }

  // ---- public API -----------------------------------------------------
  get value() { return this.ta.value; }

  /** Replace everything. `undoable` keeps Ctrl+Z working (used for conversions). */
  setValue(text, { undoable = false } = {}) {
    if (text === this.ta.value) return;
    if (undoable) {
      this._edit(0, this.ta.value.length, text, 0, 0);
    } else {
      this.ta.value = text;
      this.ta.setSelectionRange(0, 0);
      this._render();
      this._notify();
    }
    this.ta.scrollTop = 0;
    this.ta.scrollLeft = 0;
    this._syncScroll();
    this._cursorMoved(true);
  }

  setConfig(cfg) { this.cfg = cfg; this._render(); }
  setCompletions(list) { this.completions = list; }
  setDirection(dir) { this.ta.dir = dir; this.back.dir = dir; }
  setPlaceholder(text) { this.ta.placeholder = text; }
  focus() { this.ta.focus(); }

  setMarkers(markers) {
    this.markers = markers.filter((m) => m.line);
    this._paintMarkers();
  }

  insert(text) {
    this._edit(this.ta.selectionStart, this.ta.selectionEnd, text);
  }

  /** Add whole lines of code, indented to fit where they land. */
  insertBlock(code, atLine = null) {
    const lines = this.ta.value.split("\n");
    const index = Math.max(0, Math.min((atLine ?? this.cursor().line) - 1, lines.length - 1));
    const opens = (text) => {
      const t = text.trimEnd();
      return /[:：]$/.test(t) || !!(this.cfg?.delimited && this.cfg.open && t.endsWith(this.cfg.open));
    };
    const indentOf = (text) => text.match(/^[ \t]*/)[0];
    const blank = !lines[index].trim();
    let anchor = index;
    while (anchor > 0 && !lines[anchor].trim()) anchor -= 1;
    const indent = indentOf(lines[anchor]) + (opens(lines[anchor]) ? "    " : "");
    const body = code.replace(/\n+$/, "").split("\n").map((l) => (l ? indent + l : l)).join("\n");
    let start = 0;
    for (let i = 0; i < index; i += 1) start += lines[i].length + 1;
    const end = start + lines[index].length;
    if (blank) this._edit(start, end, body);
    else this._edit(end, end, `\n${body}`);
    this._closeAc();
  }

  /** Mark the line that "step by step" is about to run (null to clear). */
  setStepLine(line) {
    this.stepLine = line;
    this._paintMarkers();
    if (!line) return;
    const top = (line - 1) * this.lh;
    if (top < this.ta.scrollTop || top > this.ta.scrollTop + this.ta.clientHeight - this.lh * 2) {
      this.ta.scrollTop = Math.max(0, top - this.ta.clientHeight / 3);
    }
  }

  goto(line, col = 0, endCol = null) {
    const lines = this.ta.value.split("\n");
    line = Math.max(1, Math.min(line, lines.length));
    let offset = 0;
    for (let i = 0; i < line - 1; i += 1) offset += lines[i].length + 1;
    const len = lines[line - 1].length;
    const start = offset + Math.min(col || 0, len);
    const end = endCol == null ? start : offset + Math.min(endCol, len);
    this.ta.focus();
    this.ta.setSelectionRange(start, end);
    const top = (line - 1) * this.lh;
    if (top < this.ta.scrollTop || top > this.ta.scrollTop + this.ta.clientHeight - this.lh * 2) {
      this.ta.scrollTop = Math.max(0, top - this.ta.clientHeight / 3);
    }
    this._cursorMoved(true);
  }

  cursor() {
    const pos = this.ta.selectionStart;
    const before = this.ta.value.slice(0, pos);
    const line = before.split("\n").length;
    return { line, col: pos - (before.lastIndexOf("\n") + 1) };
  }

  refreshMetrics() {
    this.lh = parseFloat(getComputedStyle(this.root).lineHeight) || 24;
    this._paintMarkers();
  }

  // ---- rendering ------------------------------------------------------
  _render() {
    const text = this.ta.value;
    // The trailing space keeps a final empty line visible in the <pre>.
    this.code.innerHTML = (this.cfg ? renderHtml(text, this.cfg) : "") + "\n ";
    let count = 1;
    for (let i = 0; i < text.length; i += 1) if (text.charCodeAt(i) === 10) count += 1;
    if (count !== this.lineCount) {
      this.lineCount = count;
      let html = "";
      for (let i = 1; i <= count; i += 1) html += `<div class="ed-ln" data-line="${i}">${i}</div>`;
      this.gutter.innerHTML = html;
      this._paintMarkers();
    }
  }

  _paintMarkers() {
    if (!this.gutter) return;
    const rows = this.gutter.children;
    for (const el of this.gutter.querySelectorAll(".is-error, .is-warning, .is-active")) {
      el.classList.remove("is-error", "is-warning", "is-active");
      el.removeAttribute("title");
    }
    let html = `<div class="ed-band is-active" style="top:${PAD_TOP + (this.line - 1) * this.lh}px"></div>`;
    for (const m of this.markers) {
      const row = rows[m.line - 1];
      if (!row) continue;
      row.classList.add(m.kind === "warning" ? "is-warning" : "is-error");
      row.title = m.title || "";
      html += `<div class="ed-band is-${m.kind === "warning" ? "warning" : "error"}" style="top:${PAD_TOP + (m.line - 1) * this.lh}px"></div>`;
    }
    if (rows[this.line - 1]) rows[this.line - 1].classList.add("is-active");
    if (this.stepLine) html += `<div class="ed-band is-step" style="top:${PAD_TOP + (this.stepLine - 1) * this.lh}px"></div>`;
    this.bands.innerHTML = html;
  }

  _syncScroll() {
    this.back.scrollTop = this.ta.scrollTop;
    this.back.scrollLeft = this.ta.scrollLeft;
    this.gutter.style.transform = `translateY(${-this.ta.scrollTop}px)`;
    this._closeAc();
  }

  _cursorMoved(force = false) {
    const { line, col } = this.cursor();
    if (line !== this.line || force) {
      this.line = line;
      this._paintMarkers();
    }
    if (this.opts.onCursor) this.opts.onCursor(line, col);
  }

  _notify() {
    if (this.opts.onChange) this.opts.onChange(this.ta.value);
  }

  // ---- editing --------------------------------------------------------
  _edit(start, end, text, selStart = start + text.length, selEnd = selStart) {
    const ta = this.ta;
    ta.focus();
    if (start === end && text === "") { ta.setSelectionRange(selStart, selEnd); return; }
    ta.setSelectionRange(start, end);
    let ok = false;
    try {
      ok = text === "" ? document.execCommand("delete") : document.execCommand("insertText", false, text);
    } catch { ok = false; }
    if (!ok) {
      ta.setRangeText(text, start, end, "end");
      this._render();
      this._notify();
    }
    ta.setSelectionRange(selStart, selEnd);
    this._cursorMoved(true);
  }

  _onInput(e) {
    this._render();
    this._notify();
    this._cursorMoved();
    if (e.isComposing) { this._closeAc(); return; }
    const type = e.inputType || "";
    if (type === "insertText" || type.startsWith("delete")) this.opts.onType?.();
    if (type.startsWith("insert") && type !== "insertLineBreak" && type !== "insertFromPaste") this._openAc();
    else if (this.ac.open) this._openAc();
  }

  _lineBounds(pos) {
    const v = this.ta.value;
    const start = v.lastIndexOf("\n", pos - 1) + 1;
    let end = v.indexOf("\n", pos);
    if (end < 0) end = v.length;
    return [start, end];
  }

  _onKey(e) {
    if (e.isComposing || e.keyCode === 229) return;
    const ta = this.ta;
    const mod = e.ctrlKey || e.metaKey;

    if (this.ac.open) {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        const n = this.ac.items.length;
        this.ac.index = (this.ac.index + (e.key === "ArrowDown" ? 1 : n - 1)) % n;
        this._paintAc();
        return;
      }
      if (e.key === "Enter" || e.key === "Tab") { e.preventDefault(); this._acceptAc(); return; }
      if (e.key === "Escape") { e.preventDefault(); this._closeAc(); return; }
    }

    if (mod && e.key === "Enter") { e.preventDefault(); this.opts.onRun?.(e.shiftKey); return; }
    if (mod && e.key.toLowerCase() === "s") { e.preventDefault(); this.opts.onSave?.(); return; }
    if (mod && e.key === "/") { e.preventDefault(); this._toggleComment(); return; }
    if (mod || e.altKey) return;

    const v = ta.value;
    const s = ta.selectionStart;
    const en = ta.selectionEnd;

    if (e.key === "Tab") {
      e.preventDefault();
      if (s !== en && v.slice(s, en).includes("\n") || e.shiftKey) this._indentLines(!e.shiftKey);
      else {
        const [ls] = this._lineBounds(s);
        this._edit(s, en, " ".repeat(4 - ((s - ls) % 4)));
      }
      return;
    }
    if (e.key === "Enter") {
      e.preventDefault();
      const [ls] = this._lineBounds(s);
      const before = v.slice(ls, s);
      const indent = before.match(/^[ \t　]*/)[0];
      const trimmed = before.trimEnd();
      const last = trimmed.slice(-1);
      const opensBlock = this.cfg?.delimited && this.cfg.open && trimmed.endsWith(this.cfg.open);
      const deeper = last === ":" || last === "：" || last in PAIRS || opensBlock;
      const next = v[en];
      if (deeper && (PAIRS[last] === next) && next) {
        const text = `\n${indent}    \n${indent}`;
        this._edit(s, en, text, s + indent.length + 5);
      } else {
        this._edit(s, en, `\n${indent}${deeper ? "    " : ""}`);
      }
      return;
    }
    if (e.key === "Backspace" && s === en && s > 0) {
      const [ls] = this._lineBounds(s);
      const before = v.slice(ls, s);
      if (before.length && /^ +$/.test(before)) {
        e.preventDefault();
        const remove = before.length % 4 || 4;
        this._edit(s - remove, s, "");
        return;
      }
      const prev = v[s - 1];
      if ((PAIRS[prev] && PAIRS[prev] === v[s]) || (QUOTES.has(prev) && v[s] === prev)) {
        e.preventDefault();
        this._edit(s - 1, s + 1, "");
        return;
      }
    }
    if (e.key.length === 1) {
      const key = e.key;
      const next = v[s];
      if (s === en && (CLOSERS.has(key) || QUOTES.has(key)) && next === key) {
        e.preventDefault();
        ta.setSelectionRange(s + 1, s + 1);
        return;
      }
      if (PAIRS[key]) {
        if (s !== en) {
          e.preventDefault();
          this._edit(s, en, key + v.slice(s, en) + PAIRS[key], s + 1, en + 1);
        } else if (!next || /\s/.test(next) || CLOSERS.has(next)) {
          e.preventDefault();
          this._edit(s, en, key + PAIRS[key], s + 1);
        }
        return;
      }
      if (QUOTES.has(key) && s === en) {
        const prev = v[s - 1];
        if (!isWordChar(prev) && prev !== key && (!next || /\s/.test(next) || CLOSERS.has(next))) {
          e.preventDefault();
          this._edit(s, en, key + key, s + 1);
        }
      }
    }
  }

  _selectedLines() {
    const v = this.ta.value;
    const s = this.ta.selectionStart;
    let en = this.ta.selectionEnd;
    if (en > s && v[en - 1] === "\n") en -= 1;
    const start = v.lastIndexOf("\n", s - 1) + 1;
    let end = v.indexOf("\n", en);
    if (end < 0) end = v.length;
    return { start, end, lines: v.slice(start, end).split("\n"), s, en: this.ta.selectionEnd };
  }

  _indentLines(deeper) {
    const sel = this._selectedLines();
    let first = 0;
    let total = 0;
    const out = sel.lines.map((line, i) => {
      let delta;
      if (deeper) { delta = line.trim() ? 4 : 0; line = line.trim() ? "    " + line : line; }
      else {
        const cut = Math.min(4, line.match(/^ */)[0].length) || (line[0] === "\t" ? 1 : 0);
        delta = -cut;
        line = line.slice(cut);
      }
      if (i === 0) first = delta;
      total += delta;
      return line;
    });
    const s = Math.max(sel.start, sel.s + first);
    this._edit(sel.start, sel.end, out.join("\n"), s, Math.max(s, sel.en + total));
  }

  _toggleComment() {
    const sel = this._selectedLines();
    const real = sel.lines.filter((l) => l.trim());
    const all = real.length > 0 && real.every((l) => l.trimStart().startsWith("#"));
    let total = 0;
    let first = 0;
    const out = sel.lines.map((line, i) => {
      if (!line.trim()) return line;
      const indent = line.match(/^\s*/)[0];
      const rest = line.slice(indent.length);
      const next = all ? indent + rest.replace(/^# ?/, "") : `${indent}# ${rest}`;
      if (i === 0) first = next.length - line.length;
      total += next.length - line.length;
      return next;
    });
    const s = Math.max(sel.start, sel.s + first);
    this._edit(sel.start, sel.end, out.join("\n"), s, Math.max(s, sel.en + total));
  }

  // ---- autocomplete ---------------------------------------------------
  _openAc() {
    const ta = this.ta;
    const pos = ta.selectionStart;
    if (pos !== ta.selectionEnd || !this.cfg) return this._closeAc();
    const v = ta.value;
    let start = pos;
    while (start > 0 && isWordChar(v[start - 1])) start -= 1;
    const prefix = v.slice(start, pos);
    const ascii = /^[\x00-\x7f]*$/.test(prefix);
    if (prefix.length < (ascii ? 2 : 1) || /^\d/.test(prefix) || isWordChar(v[pos])) return this._closeAc();

    const key = wordKey(prefix, true);
    const seen = new Set([prefix]);
    const items = [];
    const push = (label, detail) => {
      if (seen.has(label) || items.length >= 8) return;
      seen.add(label);
      items.push({ label, detail });
    };
    for (const c of this.completions) {
      if (wordKey(c.label, true).startsWith(key)) push(c.label, c.detail);
    }
    // Typing the Python word offers your own word for it (handy without a native keyboard).
    for (const c of this.completions) {
      if (c.py && c.py !== c.label && c.py.toLowerCase().startsWith(key)) push(c.label, c.detail);
    }
    for (const name of identifiers(v.slice(0, start) + " " + v.slice(pos), this.cfg)) {
      if (wordKey(name, true).startsWith(key)) push(name, "");
    }
    if (!items.length) return this._closeAc();

    this.ac = { open: true, items, index: 0, start };
    const [ls] = this._lineBounds(start);
    this.measure.textContent = v.slice(ls, start);
    const width = this.measure.getBoundingClientRect().width;
    const line = v.slice(0, start).split("\n").length;
    const main = this.root.querySelector(".ed-main");
    const rtl = ta.dir === "rtl";
    let left = rtl ? PAD_LEFT : PAD_LEFT + width - ta.scrollLeft;
    left = Math.max(4, Math.min(left, main.clientWidth - 220));
    let top = PAD_TOP + line * this.lh - ta.scrollTop + 2;
    if (top + 200 > main.clientHeight) top = Math.max(4, top - this.lh - Math.min(200, items.length * 28 + 10));
    this.acEl.style.left = `${left}px`;
    this.acEl.style.top = `${top}px`;
    this.acEl.hidden = false;
    this._paintAc();
  }

  _paintAc() {
    this.acEl.replaceChildren(...this.ac.items.map((item, i) => {
      const row = document.createElement("div");
      row.className = "ed-ac-item" + (i === this.ac.index ? " is-sel" : "");
      row.dataset.index = i;
      const a = document.createElement("span");
      a.textContent = item.label;
      const b = document.createElement("span");
      b.textContent = item.detail || "";
      row.append(a, b);
      return row;
    }));
  }

  _acceptAc() {
    const item = this.ac.items[this.ac.index];
    const start = this.ac.start;
    this._closeAc();
    if (item) this._edit(start, this.ta.selectionStart, item.label);
    this._closeAc();
  }

  _closeAc() {
    if (!this.ac.open && this.acEl.hidden) return;
    this.ac.open = false;
    this.acEl.hidden = true;
  }
}
