// "Aa" panel: theme, fonts, text size, sounds. Everything is kept in the browser.

import { h, openOverlay } from "./dialogs.js";
import { icon } from "./icons.js";
import { configureSound, sfx } from "./sound.js";

const THEMES = {
  paper: { label: "Paper", colours: ["#fffdf7", "#f4b41a", "#2f5fd0"] },
  night: { label: "Night", colours: ["#1a1d25", "#8cb5ff", "#ff8f80"] },
  chalk: { label: "Chalkboard", colours: ["#1f3b32", "#caf1a9", "#ffe28a"] },
};
const FONTS = {
  atkinson: { label: "Clear", note: "easy to tell apart", stack: '"Atkinson Mono"' },
  jetbrains: { label: "Classic", note: "JetBrains Mono", stack: '"JetBrains"' },
  system: { label: "Computer's", note: "Cascadia / Consolas", stack: '"Cascadia Code", Consolas' },
};
const SPACING = { snug: 1.45, comfy: 1.7, roomy: 2.05 };
const FALLBACK = '"Nirmala UI", "Microsoft YaHei", "Noto Sans Devanagari", "Noto Sans Arabic", "Segoe UI Emoji", monospace';

const defaults = () => ({
  theme: matchMedia("(prefers-color-scheme: dark)").matches ? "night" : "paper",
  font: "atkinson", size: 17, spacing: "comfy", sound: true, volume: 0.6, typing: false,
});

export class Settings {
  /** store: get/set; onLook(): called after anything visual changed. */
  constructor(store, onLook) {
    this.store = store;
    this.onLook = onLook;
    this.values = { ...defaults(), ...(store.get("settings") || {}) };
    if (!THEMES[this.values.theme]) this.values.theme = "paper";
    if (!FONTS[this.values.font]) this.values.font = "atkinson";
    this.apply();
  }

  set(changes) {
    Object.assign(this.values, changes);
    this.store.set("settings", this.values);
    this.apply();
  }

  apply() {
    const v = this.values;
    const root = document.documentElement;
    root.dataset.theme = v.theme;
    const size = Math.max(13, Math.min(Number(v.size) || 17, 28));
    root.style.setProperty("--ed-font", `${size}px`);
    root.style.setProperty("--ed-lh", `${Math.round(size * (SPACING[v.spacing] || 1.7))}px`);
    root.style.setProperty("--font-code", `${FONTS[v.font].stack}, ${FALLBACK}`);
    configureSound({ on: v.sound, volume: v.volume, typing: v.typing });
    const btn = document.getElementById("soundBtn");
    btn.dataset.icon = v.sound ? "speaker" : "mute";
    btn.setAttribute("aria-pressed", String(v.sound));
    btn.replaceChildren(icon(btn.dataset.icon));
    this.onLook();
  }

  open({ onResetProgress, sample }) {
    let close;
    const body = h("div", { class: "settings" });
    const render = () => {
      const v = this.values;
      const choose = (key, value, children) => h("button", {
        class: "btn choice", "aria-pressed": String(v[key] === value),
        onclick: () => { this.set({ [key]: value }); sfx.click(); render(); },
      }, children);
      const slider = (key, label, min, max, step, format) => {
        const out = h("output", { text: format(v[key]) });
        return h("div", { class: "slider-row" },
          h("input", {
            type: "range", min, max, step, value: String(v[key]), "aria-label": label,
            oninput: (e) => { this.set({ [key]: Number(e.target.value) }); out.textContent = format(this.values[key]); },
            onchange: () => sfx.pop(),
          }), out);
      };
      const toggle = (key, label) => h("label", { class: "check-row" },
        h("input", { type: "checkbox", checked: v[key], onchange: (e) => { this.set({ [key]: e.target.checked }); sfx.pop(); render(); } }), label);

      body.replaceChildren(
        h("section", { class: "setting" }, h("h3", { text: "Colours" }),
          h("div", { class: "choices" }, Object.entries(THEMES).map(([id, t]) => choose("theme", id, [
            h("span", { class: "swatch" }, t.colours.map((c) => h("i", { style: `background:${c}` }))), t.label])))),
        h("section", { class: "setting" }, h("h3", { text: "Code letters" }),
          h("div", { class: "choices" }, Object.entries(FONTS).map(([id, f]) => choose("font", id, [f.label, h("small", { text: f.note })]))),
          h("pre", { class: "font-sample", text: sample, dir: "auto" })),
        h("section", { class: "setting" }, h("h3", { text: "Text size" }), slider("size", "Text size", 13, 28, 1, (n) => `${n}px`)),
        h("section", { class: "setting" }, h("h3", { text: "Space between lines" }),
          h("div", { class: "choices" }, choose("spacing", "snug", ["Snug"]), choose("spacing", "comfy", ["Comfy"]), choose("spacing", "roomy", ["Roomy"]))),
        h("section", { class: "setting" }, h("h3", { text: "Sounds" }),
          toggle("sound", "Play sound effects"),
          toggle("typing", "Soft clicks while typing"),
          slider("volume", "Volume", 0, 1, 0.05, (n) => `${Math.round(n * 100)}%`)),
        h("section", { class: "setting" }, h("h3", { text: "Keys" }),
          h("dl", { class: "keys" },
            ...[["Ctrl + Enter", "Run"], ["Ctrl + Shift + Enter", "Check a lesson"], ["Ctrl + S", "Save"], ["Ctrl + /", "Turn lines into notes"], ["Tab / Shift + Tab", "Move lines right or left"]]
              .flatMap(([keys, what]) => [h("dt", {}, h("kbd", { text: keys })), h("dd", { text: what })]))),
        h("section", { class: "setting" }, h("h3", { text: "Lessons" }),
          h("button", {
            class: "btn btn-small btn-danger", text: "Clear my stars and lesson code",
            onclick: () => { if (window.confirm("Clear all stars and lesson answers? Your saved files are not touched.")) { close(); onResetProgress(); } },
          })),
      );
    };
    render();
    const dialog = h("div", { class: "dialog is-narrow" },
      h("div", { class: "dialog-head" }, h("h2", { text: "Look and sound" }),
        h("button", { class: "btn btn-ghost btn-icon", "aria-label": "Close", onclick: () => close() }, icon("cross"))),
      h("div", { class: "dialog-body" }, body),
      h("div", { class: "dialog-foot" }, h("span", { class: "grow" }), h("button", { class: "btn btn-primary", text: "Done", onclick: () => close() })));
    close = openOverlay(dialog);
  }
}
