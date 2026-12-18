// Dialogs: first-run language picker, the "My words" editor, paste-Python.

import { api } from "./api.js";
import { cleanWord } from "./highlight.js";
import { icon } from "./icons.js";
import { pipSvg } from "./mascot.js";

const root = () => document.getElementById("modalRoot");

export function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === "class") el.className = v;
    else if (k === "text") el.textContent = v;
    else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else if (k === "value") el.value = v;
    else if (k === "checked") el.checked = v;
    else el.setAttribute(k, v === true ? "" : v);
  }
  for (const child of children.flat()) {
    if (child == null || child === false) continue;
    el.append(child.nodeType ? child : document.createTextNode(String(child)));
  }
  return el;
}

/** replaceChildren that skips null/false (which the DOM would print as text). */
function fill(el, ...children) {
  el.replaceChildren(...children.flat().filter((c) => c != null && c !== false));
}

export function openOverlay(dialog, { onClose, dismissable = true } = {}) {
  const overlay = h("div", { class: "overlay", role: "dialog", "aria-modal": "true" }, dialog);
  const previous = document.activeElement;
  const close = () => {
    overlay.remove();
    document.removeEventListener("keydown", onKey, true);
    previous?.focus?.();
    onClose?.();
  };
  const onKey = (e) => {
    if (e.key === "Escape" && dismissable) { e.stopPropagation(); close(); }
  };
  document.addEventListener("keydown", onKey, true);
  overlay.addEventListener("mousedown", (e) => { if (e.target === overlay && dismissable) close(); });
  root().append(overlay);
  (dialog.querySelector("[autofocus]") || dialog.querySelector("button, input, textarea"))?.focus();
  return close;
}

function sample(profile) {
  const w = (py) => (profile.words[py] || [py])[0];
  return `${w("if")} … ${w("print")}("…")`;
}

/** First run: pick the language to code in. */
export function openWelcome(profiles, onPick) {
  let close;
  const cards = profiles.map((p) => h("button", {
    class: "lang-card", onclick: () => { close(); onPick(p); },
  },
  h("span", { class: "badge", text: p.flag || "?" }),
  h("b", { text: p.native || p.name, dir: "auto" }),
  h("small", { text: p.native && p.native !== p.name ? p.name : (p.description || "") }),
  h("code", { text: sample(p), dir: "auto" })));
  const face = h("div", { class: "head-mascot" });
  face.innerHTML = pipSvg("happy");
  const dialog = h("div", { class: "dialog" },
    h("div", { class: "dialog-head" }, face,
      h("div", { style: "flex:1" },
        h("h2", { text: "Which words do you want to code with?" }),
        h("p", { text: "Pick one to start. You can change any word later, or build your own language from scratch." }))),
    h("div", { class: "dialog-body" }, h("div", { class: "welcome-grid" }, cards)),
    h("div", { class: "dialog-foot" },
      h("span", { class: "grow foot-note",
        text: "Everything you write is turned into real Python and run safely on this computer." })));
  close = openOverlay(dialog, { dismissable: false });
}

/** Paste real Python and get it in the current language. */
export function openPasteDialog(profile, onConverted, toast) {
  let close;
  const area = h("textarea", {
    class: "paste", rows: "12", spellcheck: "false", autofocus: true, placeholder: "Paste Python code here",
  });
  const go = async () => {
    if (!area.value.trim()) return;
    try {
      const res = await api.convert(area.value, "python", profile.id);
      close();
      onConverted(res.code);
    } catch (err) { toast(err.message, true); }
  };
  const dialog = h("div", { class: "dialog is-narrow" },
    h("div", { class: "dialog-head" }, h("h2", { text: `Python → ${profile.native || profile.name}` })),
    h("div", { class: "dialog-body", style: "padding:14px 18px" }, area),
    h("div", { class: "dialog-foot" },
      h("span", { class: "grow" }),
      h("button", { class: "btn", text: "Cancel", onclick: () => close() }),
      h("button", { class: "btn btn-primary", text: "Convert", onclick: go })));
  close = openOverlay(dialog);
}

const DELIMITER_PRESETS = [["{", "}"], ["begin", "end"], ["शुरू", "अंत"], ["👉", "👈"], ["<<", ">>"], ["do", "done"]];

/**
 * The language editor.
 * callbacks: onUse(profile), onSaved(profile, previousProfile), onDeleted(id)
 */
export function openWordsDialog({ spec, profiles, currentId, startNew = false, callbacks, toast }) {
  let list = profiles.slice();
  let origin = list.find((p) => p.id === currentId) || list[0];
  let draft = null;
  let dirty = false;
  let issues = [];
  let filter = "";
  let validateTimer = 0;
  let close;

  const listEl = h("div", { class: "words-list" });
  const mainEl = h("div", { class: "words-main" });
  const footEl = h("div", { class: "dialog-foot" });
  const fileInput = h("input", { type: "file", accept: ".json,application/json", hidden: true });

  const clone = (p) => JSON.parse(JSON.stringify(p));

  function select(profile, { asNew = false } = {}) {
    origin = profile;
    draft = clone(profile);
    dirty = false;
    issues = [];
    filter = "";
    if (asNew) {
      draft.id = "";
      draft.builtin = false;
      draft.name = profile.builtin ? `My ${profile.name}` : `${profile.name} copy`;
      draft.native = draft.name;
      dirty = true;
    }
    renderAll();
    if (asNew) validateSoon();
  }

  function touch() {
    dirty = true;
    renderFoot();
    validateSoon();
  }

  function validateSoon() {
    clearTimeout(validateTimer);
    validateTimer = setTimeout(async () => {
      try {
        const [v, ex] = await Promise.all([api.validateProfile(draft), api.examples(draft)]);
        issues = v.issues;
        paintIssues();
        const demo = ex.examples.find((e) => e.id === "decide");
        const box = mainEl.querySelector(".try-box");
        if (box && demo) box.textContent = demo.code.trim();
      } catch { /* keep typing */ }
    }, 280);
  }

  function paintIssues() {
    const summary = mainEl.querySelector(".issue-summary");
    for (const el of mainEl.querySelectorAll(".wrow-issue")) el.remove();
    for (const el of mainEl.querySelectorAll(".is-bad")) el.classList.remove("is-bad");
    const general = [];
    for (const issue of issues) {
      const row = mainEl.querySelector(`[data-py="${CSS.escape(issue.py)}"]`);
      if (row) {
        row.querySelector("input")?.classList.add("is-bad");
        row.append(h("div", { class: "wrow-issue", text: issue.message }));
      } else general.push(issue.message);
    }
    if (summary) {
      summary.hidden = issues.length === 0;
      summary.textContent = issues.length
        ? `${issues.length} thing${issues.length > 1 ? "s" : ""} to fix before saving. ${general.join(" ")}`
        : "";
    }
    renderFoot();
  }

  function renderList() {
    fill(listEl,
      h("div", { class: "menu-label", text: "Languages" }),
      ...list.map((p) => h("button", {
        class: "menu-item" + (p.id === origin.id && draft.id ? " is-current" : ""),
        onclick: () => select(p),
      },
      h("span", { class: "badge", text: p.flag || "?" }),
      h("span", { class: "grow" }, h("span", { text: p.native || p.name, dir: "auto" }),
        p.native && p.native !== p.name ? h("small", { text: p.name }) : null),
      p.builtin ? null : h("span", { class: "tag", text: "mine" }))),
      h("div", { class: "menu-sep" }),
      h("button", { class: "menu-item", onclick: () => select(origin, { asNew: true }) },
        icon("plus"), h("span", { class: "grow", text: "Make my own (copy this one)" })),
      h("button", { class: "menu-item", onclick: () => fileInput.click() },
        icon("download"), h("span", { class: "grow", text: "Import a language file" })),
    );
  }

  function wordRow(word) {
    const aliases = draft.words[word.py] || [];
    const input = h("input", {
      class: "winput", type: "text", dir: "auto", spellcheck: "false", autocapitalize: "off",
      value: aliases.join(", "), placeholder: word.py,
      "aria-label": `Your word for ${word.py}`,
      oninput: () => {
        const parts = input.value.split(/[,،，、]/).map(cleanWord).filter(Boolean);
        if (parts.length) draft.words[word.py] = parts;
        else delete draft.words[word.py];
        touch();
      },
    });
    return h("div", { class: "wrow", "data-py": word.py },
      h("div", { class: "wrow-py" }, h("code", { text: word.py }), h("small", { text: word.desc })),
      input);
  }

  function renderWords(container) {
    const q = filter.trim().toLowerCase();
    const groups = [];
    let shown = 0;
    for (const cat of spec.categories) {
      const rows = spec.words.filter((w) => w.cat === cat.id).filter((w) => {
        if (!q) return true;
        const mine = (draft.words[w.py] || []).join(" ").toLowerCase();
        return w.py.toLowerCase().includes(q) || w.desc.toLowerCase().includes(q) || mine.includes(q);
      });
      if (!rows.length) continue;
      shown += rows.length;
      groups.push(h("section", { class: "wgroup" },
        h("h3", { text: cat.label }), h("p", { text: cat.help }), rows.map(wordRow)));
    }
    container.replaceChildren(...(groups.length ? groups : [h("p", { class: "cheat-empty", text: "No words match your search." })]));
    const count = mainEl.querySelector(".word-count");
    if (count) count.textContent = `${Object.keys(draft.words).length} of ${spec.words.length} renamed`;
    paintIssues();
    return shown;
  }

  function renderMain() {
    const o = draft.options;
    const wordsBox = h("div");
    const text = (label, key, extra = {}) => h("label", { class: "field" }, h("span", { text: label }),
      h("input", { type: "text", dir: "auto", value: draft[key] || "", maxlength: extra.max || 60,
        oninput: (e) => { draft[key] = e.target.value; touch(); } }));

    const openInput = h("input", { type: "text", dir: "auto", value: o.block_open, "aria-label": "Block start",
      oninput: (e) => { o.block_open = cleanWord(e.target.value); touch(); } });
    const closeInput = h("input", { type: "text", dir: "auto", value: o.block_close, "aria-label": "Block end",
      oninput: (e) => { o.block_close = cleanWord(e.target.value); touch(); } });
    const delimRow = h("div", { class: "row", hidden: o.block_style !== "delimited", "data-py": "@open" },
      h("span", { text: "start" }), openInput, h("span", { text: "end" }), closeInput,
      DELIMITER_PRESETS.map(([a, b]) => h("button", { class: "preset-chip", type: "button", text: `${a} ${b}`,
        onclick: () => { o.block_open = a; o.block_close = b; openInput.value = a; closeInput.value = b; touch(); } })));
    const radio = (value, label) => h("label", {},
      h("input", { type: "radio", name: "blockstyle", checked: o.block_style === value,
        onchange: () => { o.block_style = value; delimRow.hidden = value !== "delimited"; touch(); } }), label);

    fill(mainEl,
      draft.builtin ? h("div", { class: "notice", text: "This is a built-in language. Change anything you like – saving makes your own copy." }) : null,
      h("div", { class: "notice is-error issue-summary", hidden: true }),
      h("div", { class: "form-grid" },
        text("Name of your language", "name"),
        text("Short badge (2 letters or an emoji)", "flag", { max: 8 }),
        h("label", { class: "field" }, h("span", { text: "Writing direction" }),
          h("select", { onchange: (e) => { draft.direction = e.target.value; touch(); } },
            h("option", { value: "ltr", text: "Left to right", selected: draft.direction !== "rtl" }),
            h("option", { value: "rtl", text: "Right to left (Arabic, Urdu, Hebrew…)", selected: draft.direction === "rtl" })))),
      h("fieldset", { class: "fieldset" }, h("legend", { text: "How are blocks of code grouped?" }),
        h("div", { class: "row" },
          radio("indent", "By moving lines to the right (like Python)"),
          radio("delimited", "Between a start and an end word or symbol")),
        delimRow,
        h("div", { class: "row" },
          h("label", {}, h("input", { type: "checkbox", checked: o.case_insensitive,
            onchange: (e) => { o.case_insensitive = e.target.checked; touch(); } }),
            "Capital letters don't matter (IF = if)"),
          h("label", { "data-py": "@comment" }, "Extra comment marker",
            h("input", { type: "text", value: o.comment, placeholder: "#", style: "width:70px",
              oninput: (e) => { o.comment = cleanWord(e.target.value); touch(); } }))),
        h("pre", { class: "try-box", dir: "auto" })),
      h("div", { class: "words-tools" },
        h("input", { class: "search", type: "search", placeholder: "Search a Python word, a meaning or your word…",
          oninput: (e) => { filter = e.target.value; renderWords(wordsBox); } }),
        h("small", { class: "word-count" })),
      h("p", { class: "words-help",
        text: "Type your word next to each Python word. Several spellings? Separate them with commas. Phrases (“nahi to”), other alphabets and emoji all work. Leave a box empty to keep the Python word." }),
      wordsBox,
    );
    renderWords(wordsBox);
    validateSoon();
  }

  function renderFoot() {
    const blocked = issues.length > 0;
    const isCustom = !origin.builtin && draft.id;
    fill(footEl,
      isCustom ? h("button", { class: "btn btn-danger", text: "Delete", onclick: remove }) : null,
      h("button", { class: "btn", text: "Export", title: "Save this language as a file you can share", onclick: exportDraft }),
      h("span", { class: "grow" }),
      h("button", { class: "btn", text: "Cancel", onclick: () => close() }),
      dirty
        ? h("button", { class: "btn btn-primary", text: "Save and use", disabled: blocked, onclick: save })
        : h("button", { class: "btn btn-primary", text: "Use this language", onclick: () => { close(); callbacks.onUse(origin); } }),
    );
  }

  function renderAll() { renderList(); renderMain(); renderFoot(); }

  async function save() {
    const payload = clone(draft);
    if (payload.builtin) {
      payload.id = "";
      if (payload.name === origin.name) payload.name = `My ${origin.name}`;
      if (!payload.native || payload.native === origin.native) payload.native = payload.name;
    } else if (payload.native === origin.native && payload.name !== origin.name) {
      payload.native = payload.name;
    }
    try {
      const res = await api.saveProfile(payload);
      close();
      callbacks.onSaved(res.profile, origin);
    } catch (err) {
      if (err.data?.issues) { issues = err.data.issues; paintIssues(); }
      toast(err.message, true);
    }
  }

  async function remove() {
    if (!window.confirm(`Delete “${origin.name}”? Files written in it will keep their code.`)) return;
    try {
      await api.deleteProfile(origin.id);
      close();
      callbacks.onDeleted(origin.id);
    } catch (err) { toast(err.message, true); }
  }

  function exportDraft() {
    const data = clone(draft);
    delete data.builtin;
    data.id = "";
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const a = h("a", { href: URL.createObjectURL(blob), download: `${(draft.name || "language").replace(/[^\p{L}\p{N}_-]+/gu, "-")}.yourlang.json` });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }

  fileInput.addEventListener("change", async () => {
    const file = fileInput.files[0];
    fileInput.value = "";
    if (!file) return;
    try {
      if (file.size > 500_000) throw new Error("That file is too large to be a language file.");
      const data = JSON.parse(await file.text());
      if (!data || typeof data !== "object" || typeof data.words !== "object") throw new Error("That doesn't look like a YourLang language file.");
      const base = clone(list[0]);
      origin = { ...base, id: "", builtin: false, name: String(data.name || "Imported language") };
      draft = { ...base, ...data, id: "", builtin: false, options: { ...base.options, ...(data.options || {}) }, words: data.words };
      draft.name = String(draft.name || "Imported language");
      dirty = true;
      issues = [];
      renderAll();
    } catch (err) { toast(err.message || "Couldn't read that file.", true); }
  });

  const dialog = h("div", { class: "dialog" },
    h("div", { class: "dialog-head" },
      h("div", { style: "flex:1" }, h("h2", { text: "My words" }),
        h("p", { text: "Rename any part of the language. Your code is converted to the new words automatically." })),
      h("button", { class: "btn btn-ghost btn-icon", "aria-label": "Close", onclick: () => close() }, icon("cross"))),
    h("div", { class: "dialog-body" }, h("div", { class: "words" }, listEl, mainEl)),
    footEl, fileInput);

  select(origin, { asNew: startNew });
  close = openOverlay(dialog, { onClose: () => clearTimeout(validateTimer) });
}
