// Small DOM helpers shared by every Play screen.
import { iconHtml } from "./icons.js";

const EXTRA = {
  lock: '<rect x="5" y="11" width="14" height="9" rx="2.5"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  person: '<circle cx="12" cy="8" r="4"/><path d="M4.500 20c1-4 4-6 7.500-6s6.500 2 7.500 6"/>',
  flame: '<path d="M12 3c1 3.500 5.500 5.500 5.500 10.500a5.500 5.500 0 0 1-11 0c0-2 .8-3.300 2-4.500.2 1.500 1 2.300 2 2.500C10 9.500 10.500 6 12 3z"/>',
  keyboard: '<rect x="3" y="6" width="18" height="12" rx="2.500"/><path d="M7 10h.5M11 10h.5M15 10h.5M7 14h10"/>',
  heart: '<path d="M12 20s-7.500-4.500-7.500-10A4.200 4.200 0 0 1 12 7.500 4.200 4.200 0 0 1 19.500 10c0 5.500-7.500 10-7.500 10z"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.600 5.600l2.100 2.100M16.300 16.300l2.100 2.100M5.600 18.400l2.100-2.100M16.300 7.700l2.100-2.100"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>',
  moon: '<path d="M20 14.500A8 8 0 0 1 9.500 4a8 8 0 1 0 10.500 10.500z"/>',
  shield: '<path d="M12 3l7 3v5c0 5-3 8.500-7 10-4-1.500-7-5-7-10V6z"/><path d="M9 12l2.200 2.200L15.500 10"/>',
  trophy: '<path d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H4.500v1.500A3.500 3.500 0 0 0 8 11M16 6h3.500v1.500A3.500 3.500 0 0 1 16 11M12 13v4M8.500 20h7M9.500 17h5"/>',
  print: '<path d="M7 9V4h10v5M7 17H4.500v-6h15v6H17M7 14h10v6H7z"/>',
  crown: '<path d="M4 8l4 4 4-6 4 6 4-4-1.500 10h-13z"/>',
};

export function ico(name, cls = "") {
  if (EXTRA[name]) {
    return `<svg data-i="${name}" class="icon ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${EXTRA[name]}</svg>`;
  }
  return iconHtml(name, cls).replace("<svg ", `<svg data-i="${name}" `);
}

/** h("div", {class: "x", onclick}, child, "text") */
export function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k === "class") el.className = v;
    else if (k === "html") el.innerHTML = v;
    else if (k === "text") el.textContent = v;
    else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? "" : v);
  }
  for (const kid of kids.flat(Infinity)) { // a list inside a list would otherwise print as [object ...]
    if (kid === null || kid === undefined || kid === false) continue;
    el.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
  }
  return el;
}

export const icon = (name, cls) => {
  const t = document.createElement("template");
  t.innerHTML = ico(name, cls);
  return t.content.firstChild;
};

let toastTimer = 0;
export function toast(text) {
  const el = document.getElementById("toast");
  el.textContent = text;
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), 2600);
}

/** A bottom sheet over the app. Returns {close, body}. */
export function sheet(content, { onClose, dismissible = true } = {}) {
  const host = document.getElementById("app");
  const box = h("div", { class: "sheetbox", role: "dialog", "aria-modal": "true" }, h("div", { class: "grab" }), content);
  const scrim = h("div", { class: "scrim" }, box);
  const close = () => { scrim.remove(); onClose?.(); };
  if (dismissible) {
    scrim.addEventListener("click", (e) => { if (e.target === scrim) close(); });
    scrim.addEventListener("keydown", (e) => { if (e.key === "Escape") close(); });
  }
  host.append(scrim);
  box.querySelector("button, input")?.focus({ preventScroll: true });
  return { close, box };
}

/** Today as YYYY-MM-DD in the learner's own timezone. */
export const dayKey = (date = new Date()) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

export const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
