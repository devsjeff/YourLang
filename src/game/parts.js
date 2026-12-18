// Small pieces shared by every screen.
import { h, ico, icon } from "../lib/dom.js";
import { setPip } from "../lib/mascot.js";
import { t } from "../lib/strings.js";
import { BADGES } from "../lib/store.js";

/** Pip the parrot in a div. */
export function pip(mood = "idle", cls = "") {
  const el = h("div", { class: `pip ${cls}` });
  setPip(el, mood);
  return el;
}

/** The bar at the top of a screen: a back button, a title, and anything else on the right. */
export function topbar({ title, sub = "", onBack, right = [] }) {
  return h("header", { class: "topbar" },
    h("button", { class: "iconbtn", type: "button", "aria-label": t("back"), html: ico("back"), "data-i": "back", onclick: onBack }),
    h("div", { class: "title" }, h("b", { text: title }), sub ? h("span", { class: "small", text: sub }) : null),
    ...right);
}

/** Three stars, `n` of them lit. Animated in when `pop` is set. */
export function starRow(n, pop = false, big = false) {
  return h("div", { class: `starrow${big ? " big" : ""}` }, [1, 2, 3].map((k) => {
    const el = icon("star", k <= n ? (pop ? "pop" : "") : "off");
    if (pop) el.style.animationDelay = `${k * 0.18}s`;
    return el;
  }));
}

/** Medals for badges just earned. */
export function badgeRow(ids) {
  if (!ids.length) return null;
  return h("div", { class: "row center-row" }, ids.map((id) => {
    const b = BADGES.find((x) => x.id === id);
    return h("div", { class: "badge" }, h("div", { class: "medal", html: ico(b.icon) }), t(b.label));
  }));
}

/** A little code card: a title and some monospace lines. */
export function codeCard(title, code, cls = "") {
  return h("div", { class: `codecard ${cls}` }, h("div", { class: "cc-title", text: title }), h("pre", { dir: "ltr", text: code }));
}
