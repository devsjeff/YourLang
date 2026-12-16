// YourLang – wires the lesson map, editor, console, drawing paper and files together.

import { api } from "./api.js";
import { Editor } from "./editor.js";
import { buildConfig, tokenize, escapeHtml } from "./highlight.js";
import { h, openWelcome, openWordsDialog, openPasteDialog } from "./dialogs.js";
import { icon, hydrateIcons } from "./icons.js";
import { setPip } from "./mascot.js";
import { sfx } from "./sound.js";
import { confetti, speak, stopSpeaking, canSpeak } from "./fx.js";
import { Stage } from "./stage.js";
import { Stepper } from "./stepper.js";
import { renderMap, renderLesson, starTotal } from "./learn.js";
import { Settings } from "./settings.js";

const $ = (id) => document.getElementById(id);
const store = {
  get(key, fallback = null) {
    try { const v = localStorage.getItem(`yl.${key}`); return v == null ? fallback : JSON.parse(v); } catch { return fallback; }
  },
  set(key, value) { try { localStorage.setItem(`yl.${key}`, JSON.stringify(value)); } catch { /* private mode */ } },
  drop(prefixes) {
    try {
      for (const key of Object.keys(localStorage)) if (prefixes.some((p) => key.startsWith(`yl.${p}`))) localStorage.removeItem(key);
    } catch { /* private mode */ }
  },
};

const BLOCK_COLOURS = { Talk: "tomato", Remember: "cobalt", Decide: "plum", Repeat: "marigold", Draw: "leaf", Lists: "cobalt", Tricks: "plum", Surprise: "tomato" };

const state = {
  ready: false,
  spec: null, profiles: [], profile: null, cfg: null, pyCfg: null,
  topics: [], progress: {},
  view: "map",
  doc: "make",              // whose code is in the editor: "make" or a lesson id
  file: { id: null, name: "Untitled" }, dirty: false,
  lesson: null,             // { data, hints, answer, report, earned, used }
  run: null, checking: false,
  lineMap: [], diagnostics: [], runtimeError: null,
  translateSeq: 0, openSeq: 0, blockSeq: 0,
  files: [], examples: null,
};
let editor;
let stage;
let stepper;
let settings;

// ---------------------------------------------------------------- helpers
function toast(message, bad = false, action = null) {
  const el = h("div", { class: "toast" + (bad ? " is-bad" : "") }, h("span", { text: message }));
  if (action) el.append(h("button", { class: "btn btn-small", text: action.label, onclick: () => { el.remove(); action.run(); } }));
  $("toasts").append(el);
  setTimeout(() => el.remove(), action ? 9000 : 4200);
}

function debounce(fn, ms) {
  let timer = 0;
  const wrapped = (...args) => { clearTimeout(timer); timer = setTimeout(() => fn(...args), ms); };
  wrapped.cancel = () => clearTimeout(timer);
  return wrapped;
}

const profileLabel = (p) => p.native || p.name;
const userWord = (py) => (state.profile.words[py] || [py])[0];

// ---------------------------------------------------------------- views
function setView(view) {
  state.view = view;
  $("app").dataset.view = view;
  $("modeLearn").toggleAttribute("aria-current", view !== "make");
  $("modeMake").toggleAttribute("aria-current", view === "make");
  for (const el of [$("modeLearn"), $("modeMake")]) if (el.hasAttribute("aria-current")) el.setAttribute("aria-current", "page");
  store.set("view", view);
  closeMenus();
  stopSpeaking();
  if (view === "map") {
    stopRunNow();
    renderMap({ topics: state.topics, progress: state.progress, onOpen: openLesson });
  } else {
    requestAnimationFrame(() => editor.refreshMetrics());
  }
}

function updateStars() {
  $("starCount").textContent = String(starTotal(state.progress));
}

// ---------------------------------------------------------------- what is in the editor
const signature = (p) => JSON.stringify([p.words || {}, p.options || {}]);
const snapshot = () => {
  const { id, name, words, options, direction } = state.profile;
  return { id, name, words, options, direction };
};

/** Remember the editor's code under whatever it belongs to. */
function keepDoc() {
  if (!state.ready) return;
  if (state.doc === "make") {
    store.set("draft", { code: editor.value, fileId: state.file.id, name: $("fileName").value, profileId: state.profile.id, profile: snapshot() });
  } else {
    store.set(`lesson.${state.doc}`, { code: editor.value, profile: snapshot() });
  }
}
const keepSoon = debounce(keepDoc, 400);

/** Code saved earlier, rewritten if the words have changed since. */
async function inCurrentWords(saved) {
  const from = saved.profile || state.profiles.find((p) => p.id === saved.profileId);
  if (!saved.code?.trim() || !from || signature(from) === signature(state.profile)) return saved.code || "";
  try { return (await api.convert(saved.code, from, state.profile.id)).code; } catch { return saved.code; }
}

/** Call just before the editor's contents are swapped for something else. */
function leaveDoc() {
  stepper.close();
  stopRunNow();
  keepSoon.cancel();
  keepDoc();
  if (state.doc === "make" && state.dirty && state.file.id != null) saveFile({ quiet: true });
  state.runtimeError = null;
  consoleHint();
  setRunState("");
  stage.reset();
}

async function openMake() {
  const seq = ++state.openSeq;
  if (state.doc !== "make") {
    const draft = store.get("draft") || {};
    const code = await inCurrentWords(draft);
    if (seq !== state.openSeq) return;
    leaveDoc();
    state.doc = "make";
    state.file = { id: draft.fileId ?? null, name: draft.name || "Untitled" };
    state.dirty = false;
    $("fileName").value = state.file.name;
    setSaveState(state.file.id != null ? "Saved" : "");
    editor.setValue(code);
    translateSoon();
  }
  state.lesson = null;
  setView("make");
  editor.focus();
}

// ---------------------------------------------------------------- lessons
async function openLesson(id) {
  const seq = ++state.openSeq;
  let data;
  let code;
  try {
    data = (await api.lesson(id, state.profile.id)).lesson;
    // Keep the latest edits before reading them back (same lesson opened again).
    if (state.doc === id) { keepSoon.cancel(); keepDoc(); }
    const saved = store.get(`lesson.${id}`);
    code = saved ? await inCurrentWords(saved) : data.starter;
  } catch (err) { toast(err.message, true); return; }
  if (seq !== state.openSeq) return;
  leaveDoc();
  state.doc = id;
  state.lesson = { data, hints: 0, answer: false, report: null, earned: 0, used: store.get(`help.${id}`, 0) };
  editor.setValue(code);
  store.set("lastLesson", id);
  setView("lesson");
  paintLesson();
  showTab(data.draws ? "picture" : "words");
  translateSoon();
  editor.focus();
}

function useHelp(level) {
  state.lesson.used = Math.max(state.lesson.used, level);
  store.set(`help.${state.lesson.data.id}`, state.lesson.used);
}

function paintLesson() {
  const lesson = state.lesson;
  if (!lesson) return;
  $("lessonDocTitle").textContent = `${lesson.data.topic.title}: ${lesson.data.title}`;
  renderLesson($("lessonPane"), {
    lesson: lesson.data, hints: lesson.hints, answer: lesson.answer, report: lesson.report, earned: lesson.earned,
  }, {
    back: () => setView("map"),
    hint: () => { lesson.hints += 1; useHelp(1); sfx.pop(); paintLesson(); },
    showAnswer: () => { lesson.answer = true; useHelp(2); sfx.pop(); paintLesson(); },
    useAnswer: () => { editor.setValue(lesson.data.solution, { undoable: true }); editor.focus(); },
    next: () => openLesson(lesson.data.next),
  });
}

async function checkLesson() {
  const lesson = state.lesson;
  if (state.view !== "lesson" || !lesson || state.checking) return;
  stepper.close();
  stopRunNow();
  state.checking = true;
  $("checkBtn").disabled = true;
  consoleClear();
  stage.reset();
  state.runtimeError = null;
  setRunState("Checking your answer", "live");
  try {
    const report = await api.check(lesson.data.id, editor.value, state.profile.id, lesson.used);
    if (state.lesson !== lesson) return;
    lesson.report = report;
    if (report.output) consoleWrite(report.output);
    if (report.strokes?.length) {
      showTab("picture");
      for (const cmd of report.strokes) stage.add(cmd);
    }
    if (report.error) {
      $("consoleOut").append(errorCard(report.error));
      lastSpan = null;
      state.runtimeError = report.error.line ? report.error : null;
    }
    paintDiagnostics();
    if (report.passed) {
      lesson.earned = report.stars;
      const id = lesson.data.id;
      state.progress[id] = Math.max(state.progress[id] || 0, report.stars);
      updateStars();
      sfx.win();
      confetti();
      setRunState("Level passed!", "ok");
    } else {
      sfx.oops();
      setRunState("Not yet – try again", "bad");
    }
    paintLesson();
    if (report.passed) $("lessonPane").querySelector(".win")?.scrollIntoView({ block: "nearest" });
  } catch (err) {
    setRunState("Could not check", "bad");
    toast(err.message, true);
  } finally {
    state.checking = false;
    $("checkBtn").disabled = false;
  }
}

// ---------------------------------------------------------------- profile
function applyProfile(profile) {
  state.profile = profile;
  state.cfg = buildConfig(profile, state.spec);
  store.set("profile", profile.id);
  $("langFlag").textContent = profile.flag || "?";
  $("langName").textContent = profileLabel(profile);
  editor.setConfig(state.cfg);
  editor.setDirection(profile.direction === "rtl" ? "rtl" : "ltr");
  editor.setPlaceholder(`${userWord("print")}("Hello!")`);
  const completions = [];
  for (const w of state.spec.words) {
    const aliases = profile.words[w.py];
    if (aliases) for (const a of aliases) completions.push({ label: a, detail: w.py, py: w.py });
  }
  for (const w of state.spec.words) if (!profile.words[w.py]) completions.push({ label: w.py, detail: "", py: w.py });
  editor.setCompletions(completions);
  $("stageEmpty").replaceChildren("Nothing drawn yet. Try ", h("code", { text: `${userWord("forward")}(100)`, dir: "auto" }));
  renderCheat();
  buildLangMenu();
  state.examples = null;
  loadBlocks();
  translateNow();
}

/** Switch language; existing code is rewritten into the new words. */
async function switchProfile(next, previous = state.profile) {
  const code = editor.value;
  const doc = state.doc;
  stepper.close();
  if (!state.run) { consoleHint(); setRunState(""); }  // old output quotes the old words
  let converted = null;
  if (previous && code.trim() && previous !== next) {
    try {
      const from = state.profiles.some((p) => p === previous) ? previous.id : previous;
      converted = (await api.convert(code, from, next.id)).code;
    } catch (err) {
      toast(`Switched to ${profileLabel(next)}, but the code could not be converted (${err.message}).`, true);
    }
  }
  applyProfile(next);
  if (converted != null && state.doc === doc) {
    editor.setValue(converted, { undoable: true });
    if (converted !== code) toast(`Your code is now in ${profileLabel(next)}.`);
  }
  keepDoc();
  if (state.lesson) {
    const lesson = state.lesson;
    try {
      lesson.data = (await api.lesson(lesson.data.id, next.id)).lesson;
      lesson.report = null;
      if (state.lesson === lesson) paintLesson();
    } catch (err) { toast(err.message, true); }
  }
}

async function reloadProfiles() {
  state.profiles = (await api.profiles()).profiles;
}

function languageItem(p, current, onclick) {
  return h("button", { class: "menu-item" + (current ? " is-current" : ""), onclick },
    h("span", { class: "badge", text: p.flag || "?" }),
    h("span", { class: "grow" }, h("span", { text: profileLabel(p), dir: "auto" }),
      p.native && p.native !== p.name ? h("small", { text: p.name }) : null),
    p.builtin ? null : h("span", { class: "tag", text: "mine" }));
}

function buildLangMenu() {
  $("langMenu").replaceChildren(
    ...state.profiles.map((p) => languageItem(p, p.id === state.profile.id,
      () => { closeMenus(); if (p.id !== state.profile.id) switchProfile(p); })),
    h("div", { class: "menu-sep" }),
    h("button", { class: "menu-item", onclick: () => { closeMenus(); openWords(false); } },
      icon("pencil"), h("span", { class: "grow", text: "Change words…" })),
    h("button", { class: "menu-item", onclick: () => { closeMenus(); openWords(true); } },
      icon("plus"), h("span", { class: "grow", text: "Make my own language…" })),
  );
}

function openWords(startNew) {
  openWordsDialog({
    spec: state.spec, profiles: state.profiles, currentId: state.profile.id, startNew, toast,
    callbacks: {
      onUse: (p) => { if (p.id !== state.profile.id) switchProfile(p); },
      onSaved: async (saved, origin) => {
        const previous = state.profile;
        await reloadProfiles();
        const next = state.profiles.find((p) => p.id === saved.id) || saved;
        // Convert from what the code is written in now: the profile in use.
        await switchProfile(next, origin.id === previous.id ? { ...previous } : previous);
        toast(`Saved “${next.name}”.`);
      },
      onDeleted: async (id) => {
        await reloadProfiles();
        if (state.profile.id === id) await switchProfile(state.profiles[0]);
        else buildLangMenu();
        toast("Language deleted.");
      },
    },
  });
}

// ---------------------------------------------------------------- menus, blocks, examples
function closeMenus() {
  for (const menu of document.querySelectorAll(".menu")) menu.hidden = true;
  for (const btn of document.querySelectorAll("[aria-expanded]")) btn.setAttribute("aria-expanded", "false");
}
function toggleMenu(btn, menu, before) {
  const open = menu.hidden;
  closeMenus();
  if (!open) return;
  Promise.resolve(before?.()).then(() => {
    menu.hidden = false;
    btn.setAttribute("aria-expanded", "true");
    menu.querySelector(".menu-item")?.focus();
  });
}

async function buildExamplesMenu() {
  if (!state.examples) {
    try { state.examples = (await api.examples(state.profile.id)).examples; } catch (err) { toast(err.message, true); return; }
  }
  const groups = [...new Set(state.examples.map((e) => e.group))];
  $("examplesMenu").replaceChildren(...groups.flatMap((group) => [
    h("div", { class: "menu-label", text: group }),
    ...state.examples.filter((e) => e.group === group).map((ex) => h("button", {
      class: "menu-item", onclick: () => useExample(ex),
    }, h("span", { class: "grow", text: ex.title }))),
  ]));
}

function useExample(ex) {
  closeMenus();
  stepper.close();
  if (state.dirty && state.file.id != null) saveFile({ quiet: true });
  state.file = { id: null, name: ex.title };
  state.dirty = false;
  $("fileName").value = ex.title;
  editor.setValue(ex.code, { undoable: true });
  editor.focus();
  stage.reset();
  consoleHint();
  setRunState("");
  renderFiles();
  setSaveState("");
  if (ex.group === "Drawing") showTab("picture");
}

async function loadBlocks() {
  const seq = ++state.blockSeq;
  let blocks;
  try { blocks = (await api.blocks(state.profile.id)).blocks; } catch { return; }
  if (seq !== state.blockSeq) return;
  const groups = [...new Set(blocks.map((b) => b.group))];
  $("blocks").replaceChildren(...groups.map((group) => h("div", { class: `block-group c-${BLOCK_COLOURS[group] || "tomato"}` },
    h("h3", { text: group }),
    blocks.filter((b) => b.group === group).map((b) => h("button", {
      class: "block", draggable: "true", title: b.code,
      onclick: () => { editor.insertBlock(b.code); sfx.pop(); },
      ondragstart: (e) => { e.dataTransfer.setData("application/x-yourlang-block", b.code); e.dataTransfer.effectAllowed = "copy"; },
    }, h("b", { text: b.title }), h("code", { text: b.code, dir: "auto" }))))));
}

// ---------------------------------------------------------------- python view + diagnostics
function renderPython(python) {
  const toks = tokenize(python, state.pyCfg);
  const lines = [""];
  const push = (text, cls) => {
    const parts = text.split("\n");
    parts.forEach((part, i) => {
      if (i) lines.push("");
      if (part) lines[lines.length - 1] += cls ? `<span class="${cls}">${escapeHtml(part)}</span>` : escapeHtml(part);
    });
  };
  let pos = 0;
  for (const t of toks) {
    if (t.s > pos) push(python.slice(pos, t.s));
    push(python.slice(t.s, t.e), t.cls);
    pos = t.e;
  }
  push(python.slice(pos));
  if (lines.length > 1 && lines[lines.length - 1] === "") lines.pop();
  $("pyCode").innerHTML = lines.map((html, i) =>
    `<span class="pl" data-src="${Number(state.lineMap[i]) || 0}">${html || " "}</span>`).join("");
  markPythonLine(editor.cursor().line);
}

function markPythonLine(line) {
  let first = null;
  for (const el of $("pyCode").children) {
    const here = Number(el.dataset.src) === line;
    el.classList.toggle("is-here", here);
    if (here && !first) first = el;
  }
  if (first && document.querySelector('.pane[data-pane="python"].is-active')) {
    const view = $("pyView");
    const top = first.offsetTop;
    if (top < view.scrollTop + 8 || top > view.scrollTop + view.clientHeight - 40) {
      view.scrollTop = Math.max(0, top - view.clientHeight / 3);
    }
  }
}

function paintDiagnostics() {
  const all = [...state.diagnostics];
  if (state.runtimeError) all.unshift(state.runtimeError);
  editor.setMarkers(all.map((d) => ({ line: d.line, kind: d.kind, title: d.title, diag: d })));
  const main = all.find((d) => d.kind === "error") || all[0];
  const btn = $("diagMsg");
  btn.hidden = !main;
  if (main) {
    btn.textContent = `Line ${main.line ?? "?"}: ${main.title}`;
    btn.title = main.hint || main.message || "";
    btn.classList.toggle("is-warning", main.kind === "warning");
    btn.onclick = () => showDiagnostic(main);
  }
}

function showDiagnostic(diag) {
  stepper.close();
  if (diag.line) editor.goto(diag.line, diag.col || 0, diag.end_col);
  if (!state.run) {
    consoleClear();
    $("consoleOut").append(errorCard(diag));
  }
}

async function translateNow() {
  if (!state.profile) return;
  const seq = ++state.translateSeq;
  try {
    const res = await api.translate(editor.value, state.profile.id);
    if (seq !== state.translateSeq) return;
    state.lineMap = res.line_map;
    state.diagnostics = res.diagnostics;
    renderPython(res.python);
    paintDiagnostics();
  } catch (err) {
    if (seq === state.translateSeq && err.status === 0) setRunState("Not connected", "bad");
  }
}
const translateSoon = debounce(translateNow, 320);

// ---------------------------------------------------------------- console
let lastSpan = null;
function consoleClear() {
  $("consoleOut").replaceChildren();
  $("consoleForm").hidden = true;
  lastSpan = null;
}
function consoleHint() {
  consoleClear();
  $("consoleOut").append(h("div", { class: "console-empty" },
    "Press ", h("b", { text: "Run" }), " (or ", h("kbd", { text: "Ctrl" }), " ", h("kbd", { text: "Enter" }),
    "). What your program says shows up here."));
}
function consoleWrite(text, cls = "") {
  const out = $("consoleOut");
  if (lastSpan && lastSpan.className === cls && lastSpan === out.lastChild) {
    lastSpan.textContent += text;
  } else {
    lastSpan = h("span", { class: cls, text, dir: "auto" });
    out.append(lastSpan);
  }
  const body = $("consoleBody");
  body.scrollTop = body.scrollHeight;
}
/** Scroll the output so a mistake is read from its title, not its last line. */
function scrollConsole() {
  const body = $("consoleBody");
  const card = $("consoleOut").querySelector(".errcard");
  if (card) body.scrollTop += card.getBoundingClientRect().top - body.getBoundingClientRect().top - 8;
  else body.scrollTop = body.scrollHeight;
}
function setRunState(text, kind = "") {
  const el = $("runState");
  el.textContent = text;
  el.className = "run-state" + (kind ? ` is-${kind}` : "");
}

function errorCard(err) {
  const warning = err.kind === "warning";
  const go = () => editor.goto(err.line, err.col || 0, err.end_col);
  const card = h("div", { class: "errcard" + (warning ? " is-warning" : "") });
  card.append(h("div", { class: "errcard-head" },
    h("span", { class: "errcard-title", text: err.title }),
    err.line ? h("button", { class: "linkish errcard-where", text: `line ${err.line}`, onclick: go }) : null,
    canSpeak() ? h("button", { class: "errcard-say", title: "Read it to me", "aria-label": "Read it to me", onclick: () => speak(`${err.title}. ${err.hint || ""}`) }, icon("speaker")) : null));
  if (err.source_line && err.source_line.trim()) {
    const code = h("div", { class: "errcard-code", dir: "auto", title: "Go to this line", onclick: go }, err.source_line);
    if (err.col != null) {
      const width = Math.max(1, (err.end_col ?? err.col + 1) - err.col);
      code.append(h("span", { class: "caret-line", text: " ".repeat(err.col) + "^".repeat(Math.min(width, 40)) }));
    }
    card.append(code);
  }
  if (err.hint) card.append(h("div", { class: "errcard-hint", text: err.hint }));
  if (err.suggestion) card.append(h("div", { class: "errcard-suggest" }, "Did you mean ", h("code", { text: err.suggestion, dir: "auto" }), "?"));
  if (err.message) card.append(h("div", { class: "errcard-py" }, "Python says: ", h("code", { text: `${err.type}: ${err.message}` })));
  const chain = (err.stack || []).filter((f) => f.line && f.line !== err.line);
  if (chain.length) {
    const el = h("div", { class: "errcard-stack" }, "Reached from ");
    chain.forEach((f, i) => {
      if (i) el.append(" → ");
      el.append(h("button", { class: "linkish", text: `line ${f.line}${f.func ? ` (${f.func})` : ""}`, onclick: () => editor.goto(f.line, 0) }));
    });
    card.append(el);
  }
  return card;
}

// ---------------------------------------------------------------- running
function setRunning(on) {
  const btn = $("runBtn");
  btn.classList.toggle("is-running", on);
  btn.querySelector(".ic").replaceChildren(icon(on ? "stop" : "play"));
  $("runLabel").textContent = on ? "Stop" : "Run";
  btn.title = on ? "Stop the program" : "Run (Ctrl+Enter)";
  $("stepBtn").disabled = on;
}

function endRun() {
  state.run?.source?.close();
  state.run = null;
  setRunning(false);
  $("consoleForm").hidden = true;
}

/** Ask the running program to stop; its "exit" message finishes the job. */
async function stopRun() {
  const run = state.run;
  if (!run) return;
  if (!run.id) { endRun(); setRunState("Stopped"); return; }
  try { await api.stop(run.id); } catch { /* already gone */ }
}

/** Stop and forget the run at once (when leaving the program). */
function stopRunNow() {
  const run = state.run;
  if (!run) return;
  if (run.id) api.stop(run.id).catch(() => {});
  endRun();
  setRunState("");
}

async function runCode({ trace = false } = {}) {
  if (state.run) { await stopRun(); return; }
  if (state.view === "map" || state.checking) return;
  stepper.close();
  consoleClear();
  stage.reset();
  state.runtimeError = null;
  const run = { id: null, source: null, trace, events: [], drew: false };
  state.run = run;
  setRunning(true);
  setRunState("Starting", "live");
  sfx.run();
  let res;
  try {
    res = await api.run(editor.value, state.profile.id, trace);
  } catch (err) {
    if (state.run !== run) return;
    endRun();
    setRunState("Could not run", "bad");
    consoleWrite(`${err.message}\n`, "c-err");
    return;
  }
  if (state.run !== run) {            // stopped before it had started
    if (res.run_id) api.stop(res.run_id).catch(() => {});
    return;
  }
  state.diagnostics = res.diagnostics || [];
  if (res.error) {
    endRun();
    setRunState("Fix this first", "bad");
    sfx.oops();
    $("consoleOut").append(errorCard(res.error));
    paintDiagnostics();
    if (res.error.line) editor.goto(res.error.line, res.error.col || 0, res.error.end_col);
    return;
  }
  paintDiagnostics();
  setRunState("Running", "live");
  run.id = res.run_id;
  run.source = new EventSource(api.streamUrl(run.id));
  run.source.onmessage = (msg) => {
    if (state.run === run) onRunEvent(run, JSON.parse(msg.data));
  };
  run.source.onerror = () => {
    if (state.run !== run) return;
    endRun();
    setRunState("Connection lost", "bad");
  };
}

function onRunEvent(run, ev) {
  run.events.push(ev);
  if (ev.type === "stdout") consoleWrite(ev.text);
  else if (ev.type === "stderr") consoleWrite(ev.text, "c-err");
  else if (ev.type === "draw") {
    if (!run.drew) { run.drew = true; showTab("picture"); }
    stage.add(ev.cmd);
  } else if (ev.type === "input") {
    $("consoleForm").hidden = false;
    setRunState("Waiting for your answer", "live");
    sfx.ask();
    $("consoleInput").value = "";
    $("consoleInput").focus();
    $("consoleBody").scrollTop = $("consoleBody").scrollHeight;
  } else if (ev.type === "error") {
    run.error = ev.error;
    state.runtimeError = ev.error;
    $("consoleOut").append(errorCard(ev.error));
    lastSpan = null;
    sfx.oops();
    paintDiagnostics();
  } else if (ev.type === "exit") {
    finishRun(run, ev);
  }
}

function finishRun(run, ev) {
  const labels = {
    ok: [`Finished in ${ev.duration.toFixed(2)} s`, "ok"], error: ["Stopped by an error", "bad"],
    timeout: ["Stopped: took too long", "bad"], stopped: ["Stopped", ""],
    output_limit: ["Stopped: too much output", "bad"], crash: ["Stopped unexpectedly", "bad"],
  };
  const [text, kind] = labels[ev.status] || [ev.status, ""];
  endRun();
  setRunState(text, kind);
  if (run.trace && ev.status !== "stopped") {
    stepper.error = run.error || null;
    if (stepper.open(run.events)) {
      setRunState("Press play, or step with the arrows", "ok");
      return;
    }
  }
  if (ev.status === "ok") {
    sfx.done();
    if (!$("consoleOut").textContent) {
      consoleWrite(run.drew ? "Look at your picture!\n" : "The program finished without saying anything.\n", "c-note");
    }
  }
  scrollConsole();
}

// ---------------------------------------------------------------- step by step
function stepFrame(frame, data) {
  consoleClear();
  for (const piece of data.output.slice(0, frame.output)) consoleWrite(piece.text, piece.cls);
  const atEnd = frame === data.frames[data.frames.length - 1];
  if (atEnd && stepper.error) { $("consoleOut").append(errorCard(stepper.error)); lastSpan = null; }
  stage.show(data.strokes.slice(0, frame.strokes));
  editor.setStepLine(frame.line);
  scrollConsole();
}

function stepClosed(data) {
  // Leave the finished result on screen, not the half-way picture.
  stepFrame(data.frames[data.frames.length - 1], data);
  editor.setStepLine(null);
  setRunState("");
}

// ---------------------------------------------------------------- cheat sheet
function renderCheat() {
  const q = $("cheatSearch").value.trim().toLowerCase();
  const o = state.profile.options;
  const groups = [h("p", { class: "block-tip", dir: "auto" }, o.block_style === "delimited"
    ? `Blocks go between  ${o.block_open}  and  ${o.block_close}`
    : "Blocks are the lines pushed to the right.")];
  let found = 0;
  for (const cat of state.spec.categories) {
    const chips = [];
    for (const w of state.spec.words) {
      if (w.cat !== cat.id) continue;
      const aliases = state.profile.words[w.py] || [w.py];
      if (q && !(w.py.toLowerCase().includes(q) || w.desc.toLowerCase().includes(q) || aliases.join(" ").toLowerCase().includes(q))) continue;
      const mine = aliases[0];
      chips.push(h("button", {
        class: "chip", dir: "auto",
        title: `${w.desc}${aliases.length > 1 ? `\nAlso: ${aliases.slice(1).join(", ")}` : ""}\nClick to insert`,
        onclick: () => { editor.insert(mine + (w.cat === "keyword" ? " " : "")); editor.focus(); },
      }, mine, mine !== w.py ? h("small", { text: w.py }) : null));
    }
    found += chips.length;
    if (chips.length) groups.push(h("h4", { text: cat.label }), h("div", { class: "chips" }, chips));
  }
  $("cheat").replaceChildren(...(found ? groups : [h("div", { class: "cheat-empty", text: "No words match." })]));
}

// ---------------------------------------------------------------- files
function setSaveState(text) { $("saveState").textContent = text; }

function renderFiles() {
  const list = $("fileList");
  if (!state.files.length) {
    list.replaceChildren(h("div", { class: "file-empty", text: "No saved programs yet. Press Save to keep one." }));
    return;
  }
  list.replaceChildren(...state.files.map((f) => {
    const p = state.profiles.find((x) => x.id === f.profile_id);
    return h("div", { class: "file-row" + (f.id === state.file.id ? " is-current" : "") },
      h("button", { class: "file-open", onclick: () => openFile(f.id) },
        h("b", { text: f.name, dir: "auto" }),
        h("small", { text: `${p ? profileLabel(p) : "unknown language"} · ${new Date(f.updated * 1000).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}` })),
      h("button", { class: "btn btn-ghost btn-small", title: "Delete", "aria-label": `Delete ${f.name}`, onclick: () => deleteFile(f) }, icon("trash")));
  }));
}

async function loadFiles() {
  try { state.files = (await api.files()).files; } catch { state.files = []; }
  renderFiles();
}

async function saveFile({ quiet = false } = {}) {
  autosave.cancel();
  if (state.doc !== "make") return;
  const file = state.file;
  const payload = { id: file.id, name: $("fileName").value.trim() || "Untitled", code: editor.value, profile_id: state.profile.id };
  state.dirty = false;
  try {
    const res = await api.saveFile(payload);
    file.id = res.file.id;
    file.name = payload.name;
    if (state.file === file) { setSaveState("Saved"); keepSoon(); }
    await loadFiles();
    if (!quiet) { sfx.done(); toast(`Saved “${payload.name}”.`); }
  } catch (err) { toast(err.message, true); }
}
const autosave = debounce(() => { if (state.file.id != null) saveFile({ quiet: true }); }, 1200);

async function openFile(id) {
  const seq = ++state.openSeq;
  try {
    const { file } = await api.file(id);
    if (seq !== state.openSeq) return;
    leaveDoc();
    const profile = state.profiles.find((p) => p.id === file.profile_id);
    state.doc = "make";
    state.lesson = null;
    state.file = { id: file.id, name: file.name };
    state.dirty = false;
    $("fileName").value = file.name;
    editor.setValue(file.code);
    if (profile && profile.id !== state.profile.id) applyProfile(profile);
    else if (!profile) toast("This file's language no longer exists; showing it as is.", true);
    autosave.cancel();
    state.dirty = false;
    setSaveState("Saved");
    setView("make");
    renderFiles();
    translateSoon();
    editor.focus();
  } catch (err) { toast(err.message, true); }
}

async function deleteFile(file) {
  if (!window.confirm(`Delete “${file.name}”?`)) return;
  try {
    await api.deleteFile(file.id);
    if (state.file.id === file.id) { autosave.cancel(); state.file.id = null; setSaveState(""); keepDoc(); }
    await loadFiles();
  } catch (err) { toast(err.message, true); }
}

function newFile() {
  stepper.close();
  if (state.dirty && state.file.id != null) saveFile({ quiet: true });
  const hadScratch = state.file.id == null && editor.value.trim();
  state.file = { id: null, name: "Untitled" };
  state.dirty = false;
  $("fileName").value = "Untitled";
  editor.setValue("", { undoable: true });
  autosave.cancel();
  setSaveState("");
  renderFiles();
  consoleHint();
  setRunState("");
  stage.reset();
  editor.focus();
  if (hadScratch) toast("Fresh page. Ctrl+Z brings the old code back.");
}

// ---------------------------------------------------------------- layout
function showTab(name) {
  const tab = document.querySelector(`.tab[data-tab="${name}"]`);
  if (!tab) return;
  for (const t of document.querySelectorAll(".tab")) {
    t.classList.toggle("is-active", t === tab);
    t.setAttribute("aria-selected", String(t === tab));
  }
  for (const p of document.querySelectorAll(".pane")) p.classList.toggle("is-active", p.dataset.pane === name);
  if (name === "files") loadFiles();
}

function setupSplit(handle, prop, measure) {
  handle.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    handle.setPointerCapture(e.pointerId);
    handle.classList.add("is-drag");
    const box = $("workView").getBoundingClientRect();
    const move = (ev) => document.documentElement.style.setProperty(prop, `${Math.round(measure(ev, box))}px`);
    const up = () => {
      handle.classList.remove("is-drag");
      handle.removeEventListener("pointermove", move);
      handle.removeEventListener("pointerup", up);
      const layout = store.get("layout2", {});
      layout[prop] = document.documentElement.style.getPropertyValue(prop);
      store.set("layout2", layout);
    };
    handle.addEventListener("pointermove", move);
    handle.addEventListener("pointerup", up);
  });
}

const clamp = (value, low, high) => Math.max(low, Math.min(value, high));

// ---------------------------------------------------------------- start
function wire() {
  $("homeBtn").addEventListener("click", () => setView("map"));
  $("modeLearn").addEventListener("click", () => setView("map"));
  $("starsBtn").addEventListener("click", () => setView("map"));
  $("modeMake").addEventListener("click", openMake);
  $("freeBtn").addEventListener("click", openMake);

  $("runBtn").addEventListener("click", () => runCode());
  $("stepBtn").addEventListener("click", () => runCode({ trace: true }));
  $("checkBtn").addEventListener("click", checkLesson);
  $("saveBtn").addEventListener("click", () => saveFile());
  $("newFile").addEventListener("click", newFile);
  $("resetLesson").addEventListener("click", () => {
    if (!state.lesson) return;
    stepper.close();
    editor.setValue(state.lesson.data.starter, { undoable: true });
    state.lesson.report = null;
    paintLesson();
    editor.focus();
  });
  $("langBtn").addEventListener("click", () => toggleMenu($("langBtn"), $("langMenu")));
  $("examplesBtn").addEventListener("click", () => toggleMenu($("examplesBtn"), $("examplesMenu"), buildExamplesMenu));
  $("wordsBtn").addEventListener("click", () => openWords(false));
  $("editWords").addEventListener("click", () => openWords(false));
  $("soundBtn").addEventListener("click", () => { settings.set({ sound: !settings.values.sound }); sfx.pop(); });
  $("settingsBtn").addEventListener("click", () => settings.open({
    sample: `${userWord("for")} i ${userWord("in")} ${userWord("range")}(3):\n    ${userWord("print")}("0O 1lI {}[]")`,
    onResetProgress: async () => {
      try { await api.clearProgress(); } catch (err) { toast(err.message, true); return; }
      state.progress = {};
      updateStars();
      if (state.doc !== "make") await openMake();
      store.drop(["lesson.", "help.", "lastLesson"]);
      setView("map");
      toast("Stars cleared. A fresh start!");
    },
  }));

  $("fileName").addEventListener("change", () => { keepDoc(); if (state.file.id != null) saveFile({ quiet: true }); });
  $("fileName").addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); editor.focus(); } });
  document.addEventListener("mousedown", (e) => { if (!e.target.closest(".menu-wrap")) closeMenus(); });
  document.addEventListener("click", (e) => {
    const el = e.target.closest(".btn, .mode, .tab, .level, .menu-item, .chip, .lang-card");
    if (el && !["runBtn", "stepBtn", "checkBtn", "soundBtn", "saveBtn"].includes(el.id)) sfx.click();
  }, true);
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeMenus();
    const mod = e.ctrlKey || e.metaKey;
    if (!mod || document.activeElement === editor.ta) return;
    if (e.key === "Enter" && !document.querySelector(".overlay")) { e.preventDefault(); if (e.shiftKey) checkLesson(); else runCode(); }
    if (e.key.toLowerCase() === "s") { e.preventDefault(); if (!document.querySelector(".overlay") && state.view === "make") saveFile(); }
  });

  // Console
  $("clearBtn").addEventListener("click", () => { stepper.close(); consoleClear(); if (!state.run) { setRunState(""); stage.reset(); } });
  $("consoleForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const run = state.run;
    if (!run?.id) return;
    const text = $("consoleInput").value;
    $("consoleForm").hidden = true;
    consoleWrite(`${text}\n`, "c-in");
    run.events.push({ type: "answer", text });
    setRunState("Running", "live");
    try { await api.sendInput(run.id, text); } catch { /* run ended */ }
  });

  // Side panel
  for (const tab of document.querySelectorAll(".tab")) tab.addEventListener("click", () => showTab(tab.dataset.tab));
  $("cheatSearch").addEventListener("input", renderCheat);
  $("copyPy").addEventListener("click", async () => {
    const text = [...$("pyCode").children].map((el) => el.textContent).join("\n");
    try { await navigator.clipboard.writeText(text); toast("Python copied."); } catch { toast("Couldn't copy.", true); }
  });
  $("importPy").addEventListener("click", () => openPasteDialog(state.profile, (code) => {
    editor.setValue(code, { undoable: true });
    editor.focus();
  }, toast));
  $("speed").value = store.get("speed", "normal");
  stage.speed = $("speed").value;
  $("speed").addEventListener("change", () => { stage.speed = $("speed").value; store.set("speed", stage.speed); stage.replay(); });
  $("replayBtn").addEventListener("click", () => stage.replay());
  $("savePic").addEventListener("click", async () => {
    if (stage.isEmpty) { toast("Draw something first."); return; }
    const url = URL.createObjectURL(await stage.toBlob());
    const name = (state.lesson?.data.title || $("fileName").value || "picture").replace(/[^\p{L}\p{N}_-]+/gu, "-");
    const a = h("a", { href: url, download: `${name}.png` });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  });

  setupSplit($("splitL"), "--left-w", (ev, box) => clamp(ev.clientX - box.left - 12, 200, 460));
  setupSplit($("splitR"), "--right-w", (ev, box) => clamp(box.right - ev.clientX - 12, 240, box.width - 600));
  setupSplit($("splitH"), "--console-h", (ev, box) => clamp(box.bottom - ev.clientY - 12, 110, box.height - 220));

  window.addEventListener("beforeunload", () => {
    keepDoc();
    if (state.run?.id) navigator.sendBeacon?.(`/api/run/${state.run.id}/stop`, new Blob(["{}"], { type: "application/json" }));
  });
}

async function init() {
  hydrateIcons();
  $("runBtn").querySelector(".ic").replaceChildren(icon("play"));
  $("logoMark").append(h("img", { src: "favicon.svg", alt: "" }));
  setPip($("heroMascot"), "happy");

  // Carry over choices made in the previous version of the page.
  if (!store.get("settings") && (store.get("theme") || store.get("font"))) {
    store.set("settings", { theme: store.get("theme") === "dark" ? "night" : "paper", size: store.get("font", 17) });
  }
  settings = new Settings(store, () => {
    editor?.refreshMetrics();
    stage?.refresh();
    document.fonts?.ready.then(() => editor?.refreshMetrics());
  });
  const layout = store.get("layout2", {});
  for (const [prop, value] of Object.entries(layout)) document.documentElement.style.setProperty(prop, value);

  let boot;
  try {
    boot = await api.bootstrap();
  } catch (err) {
    document.body.append(h("div", { class: "overlay" }, h("div", { class: "dialog is-narrow" },
      h("div", { class: "dialog-head" }, h("h2", { text: "YourLang isn't running" })),
      h("div", { class: "dialog-body", style: "padding:16px 20px", text: err.message }))));
    return;
  }
  state.spec = boot.spec;
  state.profiles = boot.profiles;
  state.topics = boot.topics;
  state.progress = boot.progress;
  state.pyCfg = buildConfig(null, state.spec);
  updateStars();

  stage = new Stage($("stage"), $("stageEmpty"));
  stepper = new Stepper({
    bar: $("stepper"), boxes: $("varBoxes"), onFrame: stepFrame, onClose: stepClosed,
    words: (value) => (["True", "False", "None"].includes(value) ? userWord(value) : value),
  });
  editor = new Editor($("editor"), {
    onChange: () => {
      if (stepper.active) stepper.close();
      if (state.runtimeError) { state.runtimeError = null; paintDiagnostics(); }
      translateSoon();
      keepSoon();
      if (state.ready && state.doc === "make") {
        state.dirty = true;
        if (state.file.id != null) { setSaveState("Saving…"); autosave(); }
      }
    },
    onCursor: (line, col) => {
      $("cursorPos").textContent = `Ln ${line}, Col ${col + 1}`;
      markPythonLine(line);
    },
    onRun: (shift) => (shift && state.view === "lesson" ? checkLesson() : runCode()),
    onSave: () => { if (state.doc === "make") saveFile(); },
    onMarkerClick: (m) => showDiagnostic(m.diag),
    onType: () => { if (settings.values.typing) sfx.type(); },
    onBlock: () => sfx.pop(),
  });
  editor.refreshMetrics();
  document.fonts?.ready.then(() => editor.refreshMetrics());
  wire();
  consoleHint();

  // Restore the last session, or welcome a first-time visitor.
  const draft = store.get("draft");
  const savedProfile = state.profiles.find((p) => p.id === store.get("profile"))
    || state.profiles.find((p) => p.id === draft?.profileId);

  const start = async (profile) => {
    applyProfile(profile);
    if (draft) {
      state.file = { id: draft.fileId ?? null, name: draft.name || "Untitled" };
      $("fileName").value = state.file.name;
      editor.setValue(await inCurrentWords(draft));
      if (state.file.id != null) setSaveState("Saved");
    } else {
      await buildExamplesMenu();
      const hello = state.examples?.find((e) => e.id === "hello");
      if (hello) { editor.setValue(hello.code); $("fileName").value = state.file.name = hello.title; }
    }
    state.ready = true;
    keepDoc();
    loadFiles();
    translateSoon();
    const view = store.get("view") || (draft ? "make" : "map");
    const last = store.get("lastLesson");
    if (view === "lesson" && last) openLesson(last);
    else setView(view === "make" ? "make" : "map");
  };

  if (savedProfile) start(savedProfile);
  else {
    setView("map");
    openWelcome(state.profiles, start);
  }
}

init();
