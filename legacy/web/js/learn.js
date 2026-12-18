// The lesson map and the lesson card.

import { h } from "./dialogs.js";
import { icon } from "./icons.js";
import { pipSvg } from "./mascot.js";
import { canSpeak, speak } from "./fx.js";

const RANKS = [[0, "Hatchling"], [4, "Chatterbox"], [10, "Explorer"], [20, "Builder"], [30, "Inventor"], [40, "Code wizard"]];

const levelsOf = (topics) => topics.flatMap((t) => t.levels);

export const nextLevel = (topics, progress) => levelsOf(topics).find((l) => !progress[l.id]) || null;

export const starTotal = (progress) => Object.values(progress).reduce((a, b) => a + b, 0);

function stars(count, cls = "mini-stars") {
  return h("span", { class: cls, "aria-hidden": "true" }, [1, 2, 3].map((n) => icon("star", n <= count ? "on" : "")));
}

export function renderMap({ topics, progress, onOpen }) {
  const all = levelsOf(topics);
  const done = all.filter((l) => progress[l.id]).length;
  const next = nextLevel(topics, progress);

  const rank = [...RANKS].reverse().find(([need]) => done >= need)[1];
  document.getElementById("rankName").textContent = rank;
  document.getElementById("rankText").textContent = `${done} of ${all.length} levels`;
  document.getElementById("rankBar").style.width = `${(100 * done) / all.length}%`;
  document.getElementById("heroTitle").textContent = done === 0 ? "Hello, coder!" : done === all.length ? "You did it all!" : "Welcome back!";
  document.getElementById("heroSub").textContent = done === 0
    ? "Pick a level. Pip will help you along the way."
    : next ? `Next up: ${next.title}.` : "Now invent something of your own.";
  const cont = document.getElementById("continueBtn");
  cont.hidden = !next;
  cont.querySelector("span").textContent = done === 0 ? "Start learning" : "Keep going";
  cont.onclick = () => next && onOpen(next.id);

  document.getElementById("topics").replaceChildren(...topics.map((topic) => {
    const finished = topic.levels.filter((l) => progress[l.id]).length;
    return h("section", { class: `topic c-${topic.color}` },
      h("div", { class: "topic-head" },
        icon(topic.icon),
        h("div", {}, h("h2", { text: topic.title }), h("p", { text: topic.blurb })),
        h("span", { class: "topic-count", text: `${finished}/${topic.levels.length}` })),
      h("ol", { class: "levels" }, topic.levels.map((level, i) => {
        const got = progress[level.id] || 0;
        return h("li", {},
          h("button", {
            class: "level" + (got ? " is-done" : "") + (next?.id === level.id ? " is-next" : ""),
            "aria-label": `Level ${i + 1}: ${level.title}. ${got ? `${got} of 3 stars` : "Not finished"}`,
            onclick: () => onOpen(level.id),
          },
          h("span", { class: "level-dot", text: String(i + 1) }),
          h("span", { text: level.title }),
          stars(got)));
      })));
  }));
}

/** Lesson text wraps exact words to type in double spaces; show those as chips. */
function marked(text) {
  // The split gives [plain, chip, closing spaces, plain, chip, closing spaces, …]
  return String(text).split(/ {2}(\S|\S.*?\S)( {2}|(?=[,.](?:\s|$))|$)/).map((part, i) => {
    if (i % 3 === 1) return [" ", h("mark", { class: "say", text: part, dir: "auto" })];
    if (i % 3 === 2) return part ? " " : "";
    return part;
  }).flat();
}

/**
 * view: { lesson, hints, answer, report, earned }
 * actions: { back, hint, showAnswer, useAnswer, next }
 */
export function renderLesson(el, view, actions) {
  const { lesson, report } = view;
  const mood = report ? (report.passed ? "happy" : "oops") : "idle";
  const face = h("div", { class: "coach-face" });
  face.innerHTML = pipSvg(mood);

  const goals = h("ul", { class: "goals", "aria-label": "Goals" }, lesson.goals.map((label, i) => {
    const check = report?.checks[i];
    return h("li", { class: "goal" + (check ? (check.ok ? " is-ok" : " is-no") : "") },
      h("span", { class: "goal-box" }, check ? icon(check.ok ? "check" : "cross") : null),
      h("span", {}, marked(label), check && !check.ok && check.note ? h("small", {}, marked(check.note)) : null));
  }));

  const hintsLeft = lesson.hints.length - view.hints;
  const parts = [
    h("button", { class: "btn btn-ghost btn-small back", onclick: actions.back }, icon("back"), "All lessons"),
    h("div", {}, h("span", { class: `lesson-topic c-${lesson.topic.color}`, text: `${lesson.topic.title} · ${lesson.number} of ${lesson.of}` })),
    h("h2", { text: lesson.title }),
    h("div", { class: "coach" }, face, h("div", { class: "bubble" },
      h("div", {}, marked(lesson.story)),
      canSpeak() ? h("button", { class: "read-aloud", onclick: () => speak(`${lesson.story} Your job. ${lesson.task}`) }, icon("speaker"), "Read it to me") : null)),
    h("div", { class: "job" }, h("h3", { text: "Your job" }), h("p", { dir: "auto" }, marked(lesson.task))),
    goals,
    lesson.block_tip ? h("p", { class: "block-tip", dir: "auto" }, marked(lesson.block_tip)) : null,
  ];

  if (report?.passed) {
    parts.push(h("div", { class: "win", role: "status" },
      h("h3", { text: ["", "You did it!", "Great work!", "Brilliant!"][view.earned] }),
      stars(view.earned, "win-stars"),
      lesson.next
        ? h("button", { class: "btn btn-go btn-big", onclick: actions.next }, "Next level", icon("next"))
        : h("button", { class: "btn btn-go btn-big", onclick: actions.back, text: "See the map" })));
  } else if (report) {
    parts.push(h("p", { class: "try-again", role: "status", text: report.error ? "Let's fix the error first – look below your code." : "Nearly! Check the red boxes and try again." }));
  }

  parts.push(h("div", { class: "help-row" },
    h("button", { class: "btn btn-small", disabled: hintsLeft <= 0, onclick: actions.hint }, icon("bulb"), view.hints ? "Another hint" : "Hint"),
    h("button", { class: "btn btn-small", disabled: view.answer, onclick: actions.showAnswer }, icon("eye"), "Show answer")));

  for (const hint of lesson.hints.slice(0, view.hints)) parts.push(h("div", { class: "hint", text: hint, dir: "auto" }));
  if (view.answer) {
    parts.push(h("div", { class: "answer" },
      h("pre", { text: lesson.solution, dir: "auto" }),
      h("button", { class: "btn btn-small", onclick: actions.useAnswer, text: "Put this in my editor" })));
  }

  const scroll = el.dataset.lesson === lesson.id ? el.scrollTop : 0;
  el.dataset.lesson = lesson.id;
  el.replaceChildren(...parts.filter(Boolean));
  el.scrollTop = scroll;
}
