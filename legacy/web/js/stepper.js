// "Step by step": replay a finished run one line at a time.

import { h } from "./dialogs.js";
import { icon } from "./icons.js";
import { sfx } from "./sound.js";

/** Turn the run's events into one picture of the world before each line. */
export function buildFrames(events) {
  const frames = [];
  const output = [];
  const strokes = [];
  let truncated = false;
  for (const ev of events) {
    if (ev.type === "stdout") output.push({ text: ev.text, cls: "" });
    else if (ev.type === "stderr") output.push({ text: ev.text, cls: "c-err" });
    else if (ev.type === "answer") output.push({ text: `${ev.text}\n`, cls: "c-in" });
    else if (ev.type === "draw") strokes.push(ev.cmd);
    else if (ev.type === "step_limit") truncated = true;
    else if (ev.type === "step") frames.push({ line: ev.line, func: ev.func, vars: ev.vars, output: output.length, strokes: strokes.length });
  }
  // Whatever happened after the last step belongs to a final "finished" picture.
  const last = frames[frames.length - 1];
  const failed = events.some((e) => e.type === "error");
  if (last && last.line === null && !failed) {
    last.output = output.length;
    last.strokes = strokes.length;
  } else if (last) {
    if (last.line === null) frames.pop();
    const before = frames[frames.length - 1] || last;
    frames.push({ line: failed ? before.line : null, func: before.func, vars: before.vars, output: output.length, strokes: strokes.length, failed });
  }
  return { frames, output, strokes, truncated };
}

export class Stepper {
  /** ui: { bar, boxes, onFrame(frame, data), onClose(), words(value) } */
  constructor(ui) {
    this.ui = ui;
    this.data = null;
    this.index = 0;
    this.timer = 0;
  }

  get active() { return !!this.data; }

  open(events) {
    const data = buildFrames(events);
    if (!data.frames.length) return false;
    this.data = data;
    this.index = 0;
    this._build();
    this.ui.bar.hidden = false;
    this.ui.boxes.hidden = false;
    this._show(0);
    return true;
  }

  close() {
    const data = this.data;
    if (!data) return;
    this.pause();
    this.data = null;
    this.ui.bar.hidden = true;
    this.ui.boxes.hidden = true;
    this.ui.onClose(data);
  }

  pause() {
    clearInterval(this.timer);
    this.timer = 0;
    if (this.playBtn) this.playBtn.replaceChildren(icon("play"));
  }

  play() {
    if (!this.data) return;
    if (this.index >= this.data.frames.length - 1) this._show(0);
    this.playBtn.replaceChildren(icon("pause"));
    this.timer = setInterval(() => {
      if (this.index >= this.data.frames.length - 1) { this.pause(); return; }
      this._show(this.index + 1);
      sfx.step();
    }, 800);
  }

  go(index) {
    this.pause();
    this._show(index);
    sfx.step();
  }

  _build() {
    const button = (name, label, onclick) => h("button", { class: "btn btn-small btn-icon", title: label, "aria-label": label, onclick }, icon(name));
    this.playBtn = button("play", "Play / pause", () => (this.timer ? this.pause() : this.play()));
    this.slider = h("input", { type: "range", min: "0", max: String(this.data.frames.length - 1), value: "0", "aria-label": "Step", oninput: () => this.go(Number(this.slider.value)) });
    this.label = h("span", { class: "stepper-label" });
    this.ui.bar.replaceChildren(
      button("first", "Back to the start", () => this.go(0)),
      button("prev", "One step back", () => this.go(this.index - 1)),
      this.playBtn,
      button("next", "One step forward", () => this.go(this.index + 1)),
      this.slider,
      this.label,
      h("button", { class: "btn btn-small", text: "Done", onclick: () => this.close() }),
    );
  }

  _show(index) {
    const { frames, truncated } = this.data;
    const previous = frames[this.index];
    this.index = Math.max(0, Math.min(index, frames.length - 1));
    const frame = frames[this.index];
    this.slider.value = String(this.index);
    const where = frame.failed ? `Stopped at line ${frame.line}`
      : frame.line === null ? "Finished"
        : `Next: line ${frame.line}${frame.func ? ` inside ${frame.func}` : ""}`;
    this.label.textContent = `${this.index + 1}/${frames.length} · ${where}${truncated && this.index === frames.length - 1 ? " (first steps only)" : ""}`;
    const before = new Map(previous && previous !== frame ? previous.vars : frame.vars);
    const boxes = frame.vars.map(([name, value]) => h("div", { class: "var" + (before.get(name) !== value ? " is-changed" : "") },
      h("b", { text: name, dir: "auto" }), h("span", { text: this.ui.words(value), dir: "auto" })));
    this.ui.boxes.replaceChildren(
      h("h4", { text: frame.func ? `Boxes inside ${frame.func}` : "Boxes" }),
      boxes.length ? h("div", { class: "var-grid" }, boxes) : h("div", { class: "var-none", text: "No boxes yet. They appear when your program stores something." }),
    );
    this.ui.onFrame(frame, this.data);
  }
}
