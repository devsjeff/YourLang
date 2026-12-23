// The map is a trail: each world is a land with its own picture, and ten stepping stones that wind
// across it. The way already walked turns gold, and Pip stands on the next level to play.
import { h } from "../lib/dom.js";
import { starsOf, unlocked } from "./progress.js";
import { scene } from "./scenes.js";
import { L, w } from "./text.js";

// where the ten stones lie: x in percent of the width, y in pixels down the trail
const SPOTS = [[13, 90], [37, 112], [63, 90], [87, 112], [80, 194], [55, 178], [29, 198], [15, 280], [47, 296], [81, 278]];
const HEIGHT = 338;

/** A smooth line through the stones (a Catmull-Rom curve), one piece for each step. */
const STEPS = SPOTS.slice(1).map((to, i) => {
  const from = SPOTS[i], before = SPOTS[i - 1] || from, after = SPOTS[i + 2] || to;
  const bend = (a, b, c, sign) => [a[0] + (sign * (c[0] - b[0])) / 6, a[1] + (sign * (c[1] - b[1])) / 6];
  return `C${bend(from, before, to, 1)} ${bend(to, from, after, -1)} ${to}`;
});
const way = (steps) => `M${SPOTS[0]}${STEPS.slice(0, steps).join("")}`;

/** One world's land. `pick(id, open)` is called when a stone is tapped. */
export function land(world, levels, next, pick) {
  const got = levels.filter((level) => starsOf(level.id)).length;
  const reached = unlocked(levels[0].id);
  const walked = levels.reduce((last, level, i) => (starsOf(level.id) ? i : last), 0);
  const trail = h("div", { class: "k-trail", html: `<svg class="k-path" viewBox="0 0 100 ${HEIGHT}" preserveAspectRatio="none" aria-hidden="true"><path class="way" d="${way(9)}"/>${walked ? `<path class="walked" d="${way(walked)}"/>` : ""}</svg>` });

  levels.forEach((level, i) => {
    const open = unlocked(level.id), stars = starsOf(level.id);
    const stone = h("button", {
      class: `k-stone${stars ? " done" : open ? "" : " shut"}${level.id === next ? " next" : ""}${i === 9 ? " last" : ""}`,
      type: "button", "aria-label": w("level", level.id), onclick: () => pick(level.id, open),
    }, h("span", { text: String(level.id) }), h("i", { text: stars ? "⭐".repeat(stars) : i === 9 ? "🏁" : "" }));
    stone.style.left = `${SPOTS[i][0]}%`;
    stone.style.top = `${SPOTS[i][1]}px`;
    if (level.id === next) stone.append(h("img", { class: "k-here", src: "assets/pip.webp", alt: "", draggable: "false" }));
    trail.append(stone);
  });

  return h("section", { class: `k-land ${world.id}${reached ? "" : " shut"}`, style: `--sky:${world.sky};--ground:${world.ground}` },
    h("div", { class: "k-land-pic", "aria-hidden": "true", html: scene(world.id === "rangoli" ? "rangoliMap" : world.id, "xMidYMid") }),
    h("div", { class: "k-sign" },
      h("span", { class: "k-world-icon", "aria-hidden": "true", text: world.icon }),
      h("div", {}, h("h2", { text: L(world.name) }), h("p", { text: L(world.idea) })),
      h("b", { text: got === 10 ? "🏆" : reached ? `${got}/10` : "🔒" })),
    trail);
}
