import { curriculum, formats, samples } from "./course.js";
import { $, icon, tool, avatar, esc, formatted, celebrate } from "./ui.js";
import { mountEditor, snippet } from "./editor.js";
import { execute, warmup, stop } from "./runner.js";
import { configureSound, sfx } from "../legacy/web/js/sound.js";
import { Stage } from "../legacy/web/js/stage.js";

const key = "yourlang.classroom.v1";
const languages = { en: "English", hi: "हिन्दी", zh: "中文" };
const defaults = { done: {}, drafts: {}, lang: "en", sound: true, profile: "python", current: "say-1" };
let state;
try {
  state = { ...defaults, ...JSON.parse(localStorage.getItem(key) || "{}") };
} catch {
  state = defaults;
}
let localOnly = false;
function save() {
  try {
    localStorage.setItem(key, JSON.stringify(state));
  } catch {
    localOnly = true;
  }
}
configureSound({ on: state.sound });

const data = await fetch("./course.json")
  .then((r) => r.json())
  .catch(() => {
    $("main").innerHTML = '<div class="loading">Couldn’t open lessons. <a href="classroom.html">Try again</a></div>';
    throw new Error("Course unavailable");
  });
let topics,
  levels,
  topic,
  lesson,
  view,
  editor,
  typed,
  picked,
  answers,
  running,
  generation = 0;
let focusMode = false;
const dialog = $("dialog");
const guide = { fill: "Puzzle", order: "ListOrdered", predict: "ListChecks", write: "PencilLine" };
const names = { learn: "Learn", playground: "Playground", progress: "Progress" };
const navIcons = { learn: "BookOpen", playground: "CodeXml", progress: "ChartNoAxesColumn" };
const isDone = (item) => Boolean(state.done[item.id]);
const count = (items) => items.filter(isDone).length;
const play = () => view === "playground";
const draftKey = () => (play() ? "play-" + state.profile : lesson.id);
const saveDraft = (text) => {
  state.drafts[draftKey()] = text;
  save();
};
const hasDraft = () => Object.hasOwn(state.drafts, draftKey());

function route() {
  topics = curriculum(data, state.lang);
  levels = topics.flatMap((unit) => unit.levels);
  const hash = location.hash.slice(1);
  view = ["progress", "playground"].includes(hash) ? hash : "learn";
  lesson =
    levels.find((item) => item.id === hash) || levels.find((item) => item.id === state.current) || levels[0];
  topic = topics.find((unit) => unit.levels.includes(lesson));
  state.current = lesson.id;
  save();
  resetView();
}

function navigate(target) {
  dialog.close();
  if (target === "learn") target = state.current;
  if (location.hash === "#" + target) route();
  else location.hash = target;
}

function resetView() {
  generation++;
  if (running) stop();
  running = false;
  focusMode = false;
  document.body.classList.remove("focus");
  window.speechSynthesis?.cancel();
  editor?.destroy();
  editor = null;
  picked = [];
  answers = [];
  typed = play() || lesson.kind === "write" || (hasDraft() && lesson.kind !== "predict");
  header();
  if (view === "progress") renderProgress();
  else renderWorkspace();
  window.scrollTo(0, 0);
}
function header() {
  $("header").innerHTML = `<div class="wrap topbar">
    <a class="brand" href="/" aria-label="Play YourLang" title="Play YourLang"><img src="logo.svg" alt=""><span>Your<b>Lang</b></span></a>
    <nav>${Object.entries(names)
      .map(
        ([id, title]) =>
          `<button data-go="${id}" ${id === view ? 'aria-current="page"' : ""}>${icon(navIcons[id])}${title}</button>`,
      )
      .join("")}</nav>
    <div class="user">
      <button class="score" data-go="progress" aria-label="${count(levels) * 10} XP, see progress">${icon("Zap", 21)}${count(levels) * 10} XP</button>
      <span class="divider"></span>
      ${tool("sound", state.sound ? "Mute sounds" : "Enable sounds", state.sound ? "Volume2" : "VolumeX")}
      <button class="profile" data-action="settings" aria-label="Preferences and language">${avatar}${icon("ChevronDown", 16)}</button>
    </div></div>`;
}

function lessonBar() {
  const position = topic.levels.indexOf(lesson);
  const index = levels.indexOf(lesson);
  return `<div class="lessonbar">
    <button class="all" data-action="catalog">${icon("LayoutGrid", 17)} All lessons ${icon("ChevronDown", 16)}</button>
    <span class="divider"></span>
    <strong>${esc(topic.title)}</strong>
    <div class="step-info">Lesson ${position + 1} of ${topic.levels.length}
      <div class="steps">${topic.levels
        .map(
          (item) =>
            `<button class="${item === lesson ? "current" : isDone(item) ? "complete" : ""}" data-go="${item.id}" title="${esc(item.title)}" aria-label="${esc(item.title)}"></button>`,
        )
        .join("")}</div>
    </div>
    <div class="arrows">${["Previous", "Next"]
      .map((direction, i) => {
        const target = levels[index + (i ? 1 : -1)];
        return `<button aria-label="${direction} lesson" title="${direction} lesson" ${target ? `data-go="${target.id}"` : "disabled"}>${icon(i ? "ChevronRight" : "ChevronLeft", 19)}</button>`;
      })
      .join("")}</div>
    </div>`;
}

function instructions() {
  const kind = typed ? "write" : lesson.kind;
  return `<article class="brief card">
    <div class="hero"><img src="valley.webp" alt="Pip coding on a laptop in the mountains"></div>
    <div class="copy">
      <div class="row"><span class="kind">${icon(guide[kind], 16)}${formats[kind]}</span>
        ${window.speechSynthesis ? tool("read", "Read lesson aloud", "Volume2") : ""}</div>
      <h1>${esc(lesson.title)}</h1>
      <p>${formatted(lesson.story)}</p>
      <section class="task"><h2>${icon("Target", 21)} Your task</h2>
      <p>${formatted(lesson.task)}</p>
      ${lesson.cases.some((c) => c.inputs.length) ? "<small>Run code uses sample answers to test your program.</small>" : ""}</section>
      <div class="hint-wrap">
        <button class="hint" aria-expanded="false" data-action="hint">${icon("Lightbulb", 19)} Get a hint ${icon("ChevronRight", 16)}</button>
        <div id="tips" hidden>${lesson.hints.map((tip) => `<p>${formatted(tip)}</p>`).join("")}
        <button class="subtle" data-action="solution">See solution ${icon("ArrowRight", 15)}</button></div>
      </div>
    </div></article>`;
}

function playBar() {
  return `<div class="lessonbar playbar"><strong>Playground</strong>
    <label>Code in <select id="profile" aria-label="Coding language">${Object.entries(data.profiles)
      .map(
        ([id, label]) =>
          `<option value="${id}" ${id === state.profile ? "selected" : ""}>${esc(label)}</option>`,
      )
      .join("")}</select></label>
    <button class="all" data-action="examples">${icon("FolderOpen", 18)} Examples</button>
    <button class="all" data-action="download">${icon("Download", 17)} Save file</button></div>`;
}
function renderWorkspace() {
  $("main").innerHTML = `<div class="wrap ${play() ? "play" : "learn"}">
    ${play() ? playBar() : lessonBar()}
    <div class="workspace">
      ${play() ? "" : instructions()}
      <div class="right">
        <section class="editor">
          <div class="filebar">
            <span class="filename"><span class="python" aria-hidden="true"><i></i><i></i></span>main.py</span>
            ${
              !play() && ["fill", "order"].includes(lesson.kind)
                ? `<button class="toggle" data-action="mode">${icon(typed ? "Puzzle" : "Keyboard", 17)} ${typed ? "Use blocks" : "Type code"}</button>`
                : ""
            }
            ${tool("reset", "Reset code", "RotateCcw")}
            ${tool("expand", "Expand editor", "Maximize2")}
          </div>
          <div class="code"></div>
          <div class="tray"></div>
          <div class="runbar"><span class="shortcut">${icon("Keyboard", 17)} Ctrl + Enter</span>
            <button class="primary run" data-action="run">${icon("Play", 17)} Run code</button>
          </div>
        </section>
        <section class="output card">
          <div class="outbar"><h2>${icon("Terminal", 21)} Output</h2>${tool("clear", "Clear output", "Trash2")}</div>
          <div class="result" aria-live="polite"></div>
        </section>
      </div>
    </div>
    ${play() ? '<p class="privacy">Your draft stays in this browser. Python runs on your device.</p>' : ""}
  </div>`;
  resetOutput();
  if (typed) {
    const starter = play() ? data.examples[state.profile][0] : lesson.starter;
    const source = state.drafts[draftKey()] ?? starter;
    editor = mountEditor(
      $(".code"),
      source,
      (value) => {
        saveDraft(value);
        answers = [];
        if (running) cancel();
        resetOutput();
      },
      runCode,
    );
  } else {
    drawPuzzle();
  }
}

function drawPuzzle() {
  const { options, kind } = lesson;
  const selected = picked[0];
  const code = $(".code");
  const lines =
    kind === "order"
      ? options.map((_, i) => (picked[i] == null ? "⟐" : options[picked[i]]))
      : (kind === "fill" ? lesson.parts.join("⟐") : lesson.solution).split("\n");
  code.innerHTML = `<div class="snippet">${lines
    .map((line, i) => {
      const filled = kind === "fill" && selected != null;
      const slot = `<button class="gap ${filled ? "filled" : ""}" data-action="remove" data-index="${i}"
      aria-label="${filled ? "Clear " + esc(options[selected]) : "Blank"}">${filled ? esc(options[selected]) : "?"}</button>`;
      return `<div class="line"><span class="num">${i + 1}</span><div class="text" data-slot="${i}">${snippet(line, slot)}${
        kind === "order" && picked[i] != null
          ? `<button class="remove" aria-label="Remove line ${i + 1}" data-index="${i}" data-action="remove">${icon("X", 16)}</button>`
          : ""
      }</div></div>`;
    })
    .join("")}</div>`;
  const indices = options.map((_, i) => i);
  if (kind === "order") indices.reverse();
  const label = {
    fill: "Drag or tap a block to fill the blank",
    order: "Drag or tap lines in order",
    predict: "Choose the output",
  }[kind];
  $(".tray").innerHTML =
    `<div class="tray-title">${icon(kind === "predict" ? "ListChecks" : "MousePointerClick", 17)}${label}</div>
    <div class="tokens">${indices
      .map(
        (
          i,
        ) => `<button class="token t${i % 3}" data-action="pick" data-index="${i}" aria-pressed="${picked.includes(i)}"
      ${kind === "order" && picked.includes(i) ? "disabled" : ""}>
      ${icon(kind === "predict" ? (picked.includes(i) ? "CircleCheck" : "Terminal") : "GripVertical", 16)}<span>${esc(options[i].trim())}</span></button>`,
      )
      .join("")}</div>`;
}

function selectBlock(i, slot) {
  if (running) cancel();
  if (lesson.kind === "order") {
    if (picked.includes(i)) return;
    const firstEmpty = lesson.options.findIndex((_, index) => picked[index] == null);
    const target = slot ?? firstEmpty;
    if (target < 0) return;
    if (picked[target] != null) picked[firstEmpty] = picked[target];
    picked[target] = i;
  } else {
    picked = [i];
  }
  drawPuzzle();
  resetOutput();
  sfx.pop();
  const selected = $(`.token[data-index="${i}"]:not(:disabled)`);
  (selected || $(".token:enabled") || $(".run")).focus({ preventScroll: true });
  if ($(".run").getBoundingClientRect().bottom > innerHeight - 80) {
    $(".run").scrollIntoView({ block: "nearest" });
  }
}

function sourceCode() {
  if (typed) return editor.state.doc.toString();
  if (lesson.kind === "order")
    return lesson.options.map((_, i) => lesson.options[picked[i]] || "").join("\n");
  if (lesson.kind === "fill") return lesson.parts.join(lesson.options[picked[0]] ?? "");
  return lesson.solution;
}

function resetOutput() {
  $(".result").innerHTML = '<div class="empty"><span>›</span> Run your code to see the output here.</div>';
}

function busy(on) {
  running = on;
  $(".run").innerHTML = on ? icon("Square", 15) + " Stop" : icon("Play", 17) + " Run code";
}

function cancel() {
  generation++;
  stop();
  busy(false);
}

async function runCode() {
  if (running) {
    cancel();
    showReport({ retry: "Stopped. Change your code and run it again." });
    return;
  }
  if (
    !typed &&
    (!picked.length || (lesson.kind === "order" && lesson.options.some((_, i) => picked[i] == null)))
  ) {
    showReport({
      retry:
        lesson.kind === "predict"
          ? "Choose an answer first."
          : "Pick a block for each blank, then run your code.",
    });
    sfx.ask();
    return;
  }
  if (!typed && lesson.kind === "predict" && picked[0] !== lesson.answer) {
    showReport({ retry: lesson.hints[0].replace(/\[\[|\]\]/g, "") });
    sfx.oops();
    return;
  }
  const id = ++generation;
  sfx.run();
  busy(true);
  $(".result").innerHTML = '<div class="empty working">Running Python…</div>';
  const report = await execute({
    source: sourceCode(),
    lesson: play() ? null : lesson,
    profile: play() ? state.profile : "python",
    lang: state.lang,
    answers,
  });
  if (id !== generation) return;
  busy(false);
  if (!typed && report.error) {
    const clue = lesson.hints[0].replace(/\[\[|\]\]/g, "");
    report.error.suggestion = null;
    report.error.hint =
      lesson.kind === "order" && report.error.type === "IndentationError"
        ? "Place the line ending in a colon before its indented steps."
        : clue;
  }
  if (report.passed) {
    report.fresh = !isDone(lesson);
    state.done[lesson.id] = Date.now();
    save();
    header();
    sfx.win();
  } else if (report.retry || report.error) sfx.oops();
  else if (report.question != null) sfx.ask();
  else sfx.done();
  showReport(report);
  if (report.question == null) answers = [];
}

function showReport(report) {
  const { output, inputs, question, retry, error, expected, strokes, passed, cases, fresh } = report;
  const next = levels[levels.indexOf(lesson) + 1];
  let html = "";
  if (inputs?.length) html += `<small>Sample input · ${esc(inputs.join(", "))}</small>`;
  if (output) html += `<pre>${esc(output)}</pre>`;
  if (strokes?.length) html += '<div class="drawing"><canvas aria-label="Your drawing"></canvas></div>';
  if (report.python && state.profile !== "python")
    html += `<details><summary>See the Python</summary><pre>${esc(report.python)}</pre></details>`;
  if (question != null) {
    html += `<form id="answer"><label>${esc(question || "Enter a value")}<input maxlength="250" name="answer" autocomplete="off"></label>
      <button class="primary">Submit</button></form>`;
  } else if (passed) {
    html += `<div class="win"><div>${icon("CircleCheck")}<strong>${fresh ? "You did it! +10 XP" : "Lesson complete!"}</strong>
      ${cases > 1 ? `<small>Passed ${cases} tests</small>` : ""}</div>
      <button class="primary next" data-go="${next?.id ?? "progress"}">${next ? "Next lesson" : "Progress"} ${icon("ArrowRight", 17)}</button></div>`;
  } else if (error || retry) {
    const title = error
      ? `${error.line ? "Line " + error.line + " · " : ""}${error.title}`
      : "Give it another go";
    html += `<div class="feedback">${avatar}<div><strong>${esc(title)}</strong>
      <p>${esc(retry || (error.suggestion ? `Did you mean “${error.suggestion}”?` : error.hint || error.message))}</p>
      ${expected ? `<pre>${esc(expected)}</pre>` : ""}${error?.message ? `<small>${esc(error.type)} · ${esc(error.message)}</small>` : ""}</div></div>`;
  }
  $(".result").innerHTML = html || '<div class="empty">Finished. Use print() to see a message here.</div>';
  if (strokes?.length) {
    const stage = new Stage($("canvas"));
    for (const stroke of strokes) stage.add(stroke);
  }
  if (passed && fresh) celebrate();
  if (question != null) $("#answer input").focus();
  const bottomSpace = matchMedia("(max-width:760px)").matches ? 90 : 12;
  if ($(".result").getBoundingClientRect().bottom > innerHeight - bottomSpace) {
    $(".output").scrollIntoView({
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
      block: "nearest",
    });
  }
}

function modal(title, body) {
  dialog.innerHTML = `<div class="dialog-head"><h2>${esc(title)}</h2>${tool("close", "Close", "X")}</div><div class="dialog-body">${body}</div>`;
  if (!dialog.open) dialog.showModal();
}

function catalog() {
  modal(
    "All lessons",
    topics
      .map(
        (unit, index) =>
          `<details class="unit" ${topic === unit ? "open" : ""}><summary>
      <span class="number">${index + 1}</span>${esc(unit.title)}<small>${count(unit.levels)} / ${unit.levels.length}</small>${icon("ChevronDown", 18)}
      </summary>${unit.levels
        .map(
          (item) => `<button class="lesson-item ${item === lesson ? "selected" : ""}" data-go="${item.id}">
        ${icon(isDone(item) ? "CircleCheck" : guide[item.kind], 19)}${esc(item.title)}<small>${formats[item.kind]}</small></button>`,
        )
        .join("")}
    </details>`,
      )
      .join(""),
  );
}

function renderProgress() {
  const completed = count(levels);
  const next = levels.find((item) => !isDone(item));
  $("main").innerHTML = `<div class="wrap stats">
    <div class="intro"><div><h1>Your progress</h1>
      <p>${localOnly ? "Progress is available for this visit only." : "Progress is saved in this browser on this device."}</p></div>
      <button class="primary" data-go="${next?.id || "playground"}">${next ? "Keep learning" : "Open playground"}${icon("ArrowRight", 18)}</button></div>
    <div class="totals">${[
      ["CircleCheck", completed + " / " + levels.length, "Lessons completed"],
      ["Zap", completed * 10 + " XP", "Experience earned"],
      [
        "Trophy",
        topics.filter((unit) => unit.levels.every(isDone)).length + " / " + topics.length,
        "Topics mastered",
      ],
    ]
      .map(
        ([glyph, n, text]) =>
          `<div class="card"><span>${icon(glyph, 26)}</span><div><b>${n}</b><small>${text}</small></div></div>`,
      )
      .join("")}</div>
    <h2>Skills by topic</h2><div class="skills">${topics
      .map((unit, i) => {
        const done = count(unit.levels);
        const target = unit.levels.find((item) => !isDone(item)) || unit.levels[0];
        return `<button class="card skill" data-go="${target.id}"><div class="row">
        <strong>${i + 1}. ${esc(unit.title)}</strong>${icon(done === unit.levels.length ? "Medal" : "ArrowRight")}</div>
        <small>${done} of ${unit.levels.length} lessons</small><progress value="${done}" max="${unit.levels.length}"></progress></button>`;
      })
      .join("")}</div></div>`;
}

function speak() {
  const voice = window.speechSynthesis;
  if (voice.speaking) {
    voice.cancel();
    return;
  }
  const text = [lesson.title, lesson.story, lesson.task].join(". ").replace(/\[\[|\]\]/g, "");
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = { en: "en-US", hi: "hi-IN", zh: "zh-CN" }[state.lang];
  utterance.rate = 0.86;
  const button = $('[data-action="read"]');
  button.innerHTML = icon("Square", 15);
  utterance.onend = utterance.onerror = (event) => {
    button.innerHTML = icon("Volume2", 19);
    if (event.error && !["canceled", "interrupted"].includes(event.error) && button.isConnected) {
      modal(
        "Read aloud",
        "<p>This device couldn’t play the lesson voice. Check your speech or language settings.</p>",
      );
    }
  };
  voice.speak(utterance);
}

function setFocus(on) {
  focusMode = on;
  document.body.classList.toggle("focus", on);
  const button = $('[data-action="expand"]');
  button.innerHTML = icon(on ? "Minimize2" : "Maximize2", 19);
  button.title = on ? "Exit expanded editor" : "Expand editor";
  button.setAttribute("aria-label", button.title);
}

function replaceDraft(text) {
  dialog.close();
  if (text == null) delete state.drafts[draftKey()];
  else saveDraft(text);
  save();
  resetView();
}
function showExamples() {
  modal(
    "Try a program",
    `<p>Choose an example to replace your Playground draft.</p>${samples
      .map(
        ([name], i) =>
          `<button data-action="sample" class="lesson-item" data-index="${i}">${icon("CodeXml")}${esc(name)}${icon("ArrowRight", 16)}</button>`,
      )
      .join("")}`,
  );
}
function download() {
  const file = new Blob([sourceCode()], { type: "text/plain" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(file);
  a.download = state.profile === "python" ? "main.py" : "main.yl";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

function changeMode() {
  if (running) cancel();
  if (!typed) saveDraft(sourceCode());
  else delete state.drafts[draftKey()];
  save();
  typed = !typed;
  editor?.destroy();
  editor = null;
  renderWorkspace();
  if (typed) {
    const pos = lesson.kind === "fill" ? lesson.parts[0].length : sourceCode().length;
    editor.dispatch({ selection: { anchor: pos } });
    editor.focus();
  }
}

const actions = {
  catalog,
  read: speak,
  examples: showExamples,
  download,
  run: runCode,
  close: () => dialog.close(),
  settings: () =>
    modal(
      "Preferences",
      `<h3>Lesson language</h3>
    <p>Read instructions and hints in your language. Lessons use Python code.</p>
    ${Object.entries(languages)
      .map(
        ([id, name]) => `<button class="lesson-item" data-action="language" data-lang="${id}">
      ${icon("Languages", 18)}${name}${id === state.lang ? icon("Check") : ""}</button>`,
      )
      .join("")}
    <h3>About YourLang</h3><p>All ${levels.length} lessons are free. Each completed lesson earns 10 XP once. Your code runs on this device. ${localOnly ? "Storage is unavailable, so progress lasts for this visit." : "Drafts and progress stay in this browser."}</p>`,
    ),
  language: (button) => {
    state.lang = button.dataset.lang;
    dialog.close();
    route();
  },
  sound: () => {
    state.sound = !state.sound;
    configureSound({ on: state.sound });
    save();
    header();
    if (state.sound) sfx.pop();
  },
  expand: () => setFocus(!focusMode),
  pick: (button) => selectBlock(Number(button.dataset.index)),
  remove: (button) => {
    if (running) cancel();
    if (lesson.kind === "order") picked[Number(button.dataset.index)] = null;
    else picked = [];
    drawPuzzle();
    resetOutput();
  },
  clear: () => {
    if (running) cancel();
    answers = [];
    resetOutput();
  },
  mode: () => {
    if (typed) {
      modal(
        "Switch to blocks?",
        '<p>This will discard changes you typed.</p><button class="primary" data-action="discard">Use blocks</button>',
      );
    } else changeMode();
  },
  discard: () => {
    dialog.close();
    changeMode();
  },
  reset: () => {
    if (typed && hasDraft())
      modal(
        "Reset code?",
        '<p>This will replace your edits with the starting code.</p><button class="primary" data-action="confirm">Reset code</button>',
      );
    else replaceDraft(null);
  },
  confirm: () => replaceDraft(null),
  sample: (button) => replaceDraft(data.examples[state.profile][Number(button.dataset.index) + 1]),
  hint: (button) => {
    $("#tips").hidden = !$("#tips").hidden;
    button.setAttribute("aria-expanded", String(!$("#tips").hidden));
    button.innerHTML =
      icon("Lightbulb", 19) + ($("#tips").hidden ? "Get a hint" : "Hide hint") + icon("ChevronRight", 16);
  },
  solution: () =>
    modal(
      "One way to solve it",
      `<pre class="solution">${esc(lesson.solution)}</pre>
    <p>${formatted(lesson.story)}</p><button class="primary" data-action="close">Try it myself</button>`,
    ),
};

// Pointer events work for touch, pen and mouse. Buttons also work by keyboard.
let drag;
document.addEventListener("pointerdown", (event) => {
  const chip = event.target.closest(".token");
  if (!chip || chip.disabled || event.button !== 0 || lesson.kind === "predict") return;
  drag = { chip, id: event.pointerId, x: event.clientX, y: event.clientY };
});
document.addEventListener("pointermove", (event) => {
  if (!drag || drag.id !== event.pointerId) return;
  const { clientX: x, clientY: y } = event;
  if (!drag.ghost) {
    if (Math.hypot(x - drag.x, y - drag.y) < 6) return;
    drag.chip.setPointerCapture(event.pointerId);
    drag.ghost = drag.chip.cloneNode(true);
    drag.ghost.classList.add("ghost");
    document.body.append(drag.ghost);
  }
  drag.ghost.style.left = x + "px";
  drag.ghost.style.top = y + "px";
  const target = document.elementFromPoint(x, y);
  $(".over")?.classList.remove("over");
  drag.slot = target?.closest(".text");
  if (target?.closest(".code")) (drag.slot || $(".code")).classList.add("over");
});
function drop(event) {
  if (!drag || drag.id !== event.pointerId) return;
  const { chip, ghost, slot } = drag;
  drag = null;
  if (!ghost) return;
  ghost.remove();
  const over = $(".over");
  over?.classList.remove("over");
  const ignoreClick = (e) => e.stopPropagation();
  chip.addEventListener("click", ignoreClick, { once: true });
  setTimeout(() => chip.removeEventListener("click", ignoreClick), 0);
  if (over && event.type === "pointerup") {
    selectBlock(Number(chip.dataset.index), slot && Number(slot.dataset.slot));
  }
}
document.addEventListener("pointerup", drop);
document.addEventListener("pointercancel", drop);
document.addEventListener("click", (event) => {
  const button = event.target.closest("button");
  if (!button || button.disabled) return;
  if (button.dataset.go) {
    sfx.click();
    navigate(button.dataset.go);
  } else {
    const action = button.dataset.action;
    if (!["pick", "run", "sound", "read"].includes(action)) sfx.click();
    actions[action]?.(button);
  }
});
document.addEventListener("change", (event) => {
  if (event.target.id === "profile") {
    state.profile = event.target.value;
    save();
    resetView();
  }
});
document.addEventListener("submit", (event) => {
  if (event.target.id !== "answer") return;
  event.preventDefault();
  answers.push(event.target.elements.answer.value);
  runCode();
});
document.addEventListener("keydown", (event) => {
  if (dialog.open || view === "progress") return;
  if (event.key === "Escape" && focusMode) setFocus(false);
  if ((event.ctrlKey || event.metaKey) && event.key === "Enter" && !event.defaultPrevented) {
    event.preventDefault();
    runCode();
  }
});
window.addEventListener("hashchange", route);
route();
warmup();
