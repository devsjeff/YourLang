// The animal friends: their faces (drawn here, so they look the same on every device and can open
// their mouths), the word each one says, and how to spot them in what a program prints.

const INK = "#26204d";
const eye = (x, y, r = 6) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${INK}" stroke="none"/><circle cx="${x + r * .35}" cy="${y - r * .35}" r="${r * .34}" fill="#fff" stroke="none"/>`;
const dot = (x, y, rx, ry, fill) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}" stroke="none"/>`;
const oval = (x, y, rx, ry, fill, extra = "") => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}" ${extra}/>`;
const round = (x, y, r, fill) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
const path = (d, fill = "none", extra = "") => `<path d="${d}" fill="${fill}" ${extra}/>`;
const red = "#7a2440", tongue = "#ff6b8a";

// each face: what is always there, the mouth shut, the mouth open
const FACES = {
  cow: [
    path("M29 21c-9-2-13-9-10-15 5 1 12 5 14 12z", "#ffe2a8") + path("M71 21c9-2 13-9 10-15-5 1-12 5-14 12z", "#ffe2a8")
    + oval(15, 35, 12, 8, "#fff", 'transform="rotate(-20 15 35)"') + oval(85, 35, 12, 8, "#fff", 'transform="rotate(20 85 35)"')
    + dot(16, 36, 6, 3.5, "#ffc2cf") + dot(84, 36, 6, 3.5, "#ffc2cf")
    + path("M22 32c0-13 12-19 28-19s28 6 28 19v20c0 22-12 37-28 37S22 74 22 52z", "#fff")
    + path("M58 14c12 1 18 8 19 17v14c-11 1-24-6-23-18 0-6 1-11 4-13z", "#4a4266", 'stroke="none"')
    + round(65, 42, 8.5, "#fff") + eye(36, 42) + eye(65, 42)
    + oval(50, 73, 27, 19, "#ffc2cf") + dot(40, 66, 3.5, 5, "#b0607a") + dot(60, 66, 3.5, 5, "#b0607a"),
    path("M39 80c6 6 16 6 22 0"),
    oval(50, 81, 12, 8.5, red) + path("M42 85c4-4 12-4 16 0-4 4-12 4-16 0z", tongue, 'stroke="none"'),
  ],
  dog: [
    path("M27 20C9 15 1 34 8 56c3 10 14 8 17-2z", "#8a5a2b") + path("M73 20c18-5 26 14 19 36-3 10-14 8-17-2z", "#8a5a2b")
    + round(50, 48, 34, "#dfa05a") + dot(37, 40, 11, 12, "#8a5a2b") + eye(37, 41) + eye(63, 41)
    + oval(50, 67, 23, 18, "#ffe8c8") + path("M41 57c0-6 18-6 18 0 0 4-6 9-9 9s-9-5-9-9z", INK),
    path("M50 66v6M50 72c-3 5-11 5-13 0M50 72c3 5 11 5 13 0"),
    path("M37 71c3 17 23 17 26 0z", red) + path("M43 79c0 11 14 11 14 0-4-3-10-3-14 0z", tongue),
  ],
  cat: [
    path("M19 42 15 8l26 15z", "#ff9f43") + path("M81 42 85 8 59 23z", "#ff9f43")
    + path("M22 32 21 17l11 8z", "#ffb3c1", 'stroke="none"') + path("M78 32l1-15-11 8z", "#ffb3c1", 'stroke="none"')
    + oval(50, 55, 37, 33, "#ffb866")
    + path("M50 23v11M40 25l2 9M60 25l-2 9", "none", 'stroke="#e0781f" stroke-width="4"')
    + eye(35, 49) + eye(65, 49) + dot(50, 70, 18, 12, "#fff3e0")
    + path("M45 62h10l-5 6z", tongue) + path("M29 66 6 62M29 72 8 77M71 66l23-4M71 72l21 5", "none", 'stroke-width="2"'),
    path("M50 68v4M50 72c-2 4-8 4-10 0M50 72c2 4 8 4 10 0"),
    path("M40 71c2 18 18 18 20 0z", red) + dot(50, 80, 6, 4, tongue),
  ],
  duck: [
    path("M47 16c-3-8 3-14 11-13-4 3-3 7-1 10", "#ffd23f")
    + round(50, 49, 35, "#ffd84d") + eye(36, 41) + eye(64, 41)
    + dot(24, 58, 6, 4, "#ffab5c") + dot(76, 58, 6, 4, "#ffab5c"),
    path("M27 63c9-10 37-10 46 0-6 14-40 14-46 0z", "#ff8a1f") + path("M29 64c11 5 31 5 42 0"),
    dot(50, 68, 19, 10, red) + path("M27 60c9-12 37-12 46 0-11 6-35 6-46 0z", "#ff8a1f") + path("M33 73c9 6 25 6 34 0-2 16-32 16-34 0z", "#ff8a1f"),
  ],
  sheep: [
    [[50, 22, 15], [28, 28, 14], [72, 28, 14], [17, 47, 14], [83, 47, 14], [21, 68, 14], [79, 68, 14], [38, 80, 14], [62, 80, 14]].map(([x, y, r]) => round(x, y, r, "#fff")).join("")
    + dot(50, 52, 33, 30, "#fff")
    + oval(20, 50, 12, 6, "#7b668a", 'transform="rotate(24 20 50)"') + oval(80, 50, 12, 6, "#7b668a", 'transform="rotate(-24 80 50)"')
    + oval(50, 56, 23, 27, "#7b668a") + round(43, 30, 8, "#fff") + round(56, 29, 9, "#fff")
    + dot(41, 52, 7, 7, "#fff") + dot(59, 52, 7, 7, "#fff") + eye(41, 53, 4.5) + eye(59, 53, 4.5)
    + path("M44 65l6 5 6-5", "none", 'stroke="#ffd1dc"'),
    path("M43 74c4 4 10 4 14 0", "none", 'stroke="#ffd1dc"'),
    oval(50, 75, 9, 7, "#3a1030"),
  ],
  frog: [
    round(29, 30, 18, "#63d16b") + round(71, 30, 18, "#63d16b")
    + path("M9 61c0-22 18-31 41-31s41 9 41 31-18 32-41 32S9 83 9 61z", "#63d16b")
    + round(30, 29, 11, "#fff") + round(70, 29, 11, "#fff") + eye(31, 30) + eye(69, 30)
    + dot(22, 62, 6, 4, "#ff9db0") + dot(78, 62, 6, 4, "#ff9db0") + dot(45, 49, 2, 2.5, INK) + dot(55, 49, 2, 2.5, INK),
    path("M25 64c13 16 37 16 50 0"),
    path("M24 61c5 32 47 32 52 0z", red) + path("M37 79c6-9 20-9 26 0-7 6-19 6-26 0z", tongue, 'stroke="none"'),
  ],
  pig: [
    path("M22 36 13 8l28 13z", "#ff9bb8") + path("M78 36l9-28-28 13z", "#ff9bb8")
    + round(50, 53, 37, "#ffb6c9") + eye(33, 43) + eye(67, 43)
    + oval(50, 63, 20, 14, "#ff8cab") + dot(43, 63, 3.5, 5.5, "#9c3d5c") + dot(57, 63, 3.5, 5.5, "#9c3d5c"),
    path("M40 81c6 4 14 4 20 0"),
    oval(50, 82, 10, 6.5, red),
  ],
  lion: [
    Array.from({ length: 12 }, (_, i) => round(Math.round(50 + 36 * Math.cos(i * Math.PI / 6)), Math.round(51 + 36 * Math.sin(i * Math.PI / 6)), 12, "#e8861c")).join("")
    + dot(50, 51, 40, 40, "#e8861c") + round(27, 27, 9, "#ffc94d") + round(73, 27, 9, "#ffc94d")
    + round(50, 53, 29, "#ffd05c") + eye(39, 46) + eye(61, 46)
    + dot(43, 66, 10, 8, "#fff3d6") + dot(57, 66, 10, 8, "#fff3d6") + path("M43 58c0-3 14-3 14 0l-7 7z", "#8a4b12"),
    path("M50 65v7M50 72c-3 4-9 4-11 0M50 72c3 4 9 4 11 0"),
    path("M37 70c2 24 24 24 26 0z", red) + path("M40 71l3 8 4-8zM53 71l4 8 3-8z", "#fff", 'stroke="none"') + dot(50, 85, 7, 4, tongue),
  ],
  bird: [
    path("M44 18c-4-8 3-13 8-10M52 17c0-7 5-11 11-9")
    + round(50, 53, 34, "#66c8ff") + dot(50, 69, 21, 16, "#dbf3ff")
    + path("M18 52C6 58 8 74 20 74c7-4 8-16-2-22z", "#3aa9f0") + path("M82 52c12 6 10 22-2 22-7-4-8-16 2-22z", "#3aa9f0")
    + eye(38, 43) + eye(62, 43),
    path("M41 54h18l-9 12z", "#ff9f1c"),
    path("M38 54l12-7 12 7-12 4z", "#ff9f1c") + path("M42 61h16l-8 12z", "#ff9f1c"),
  ],
  elephant: [
    path("M31 21C5 9-3 40 5 58c6 15 23 13 28 1z", "#a9badb") + path("M69 21c26-12 34 19 26 37-6 15-23 13-28 1z", "#a9badb")
    + path("M26 28C13 23 10 40 14 51c3 8 11 7 15 1z", "#ffc7d6", 'stroke="none"') + path("M74 28c13-5 16 12 12 23-3 8-11 7-15 1z", "#ffc7d6", 'stroke="none"')
    + round(50, 43, 28, "#bfcdea") + eye(39, 39) + eye(61, 39),
    path("M42 52c0 16-1 27 8 33 7 4 15 1 14-6-4 3-8 2-8-2 0-6 2-13 2-25z", "#bfcdea"),
    path("M40 62c3 12 15 14 21 7z", red) + path("M42 54c1 12 12 19 23 15 11-5 15-17 10-28l-10 3c3 7 0 13-6 13-4 1-8-2-8-9z", "#bfcdea"),
  ],
  monkey: [
    round(15, 49, 13, "#9a6238") + round(85, 49, 13, "#9a6238") + dot(15, 49, 7, 7, "#f4caa0") + dot(85, 49, 7, 7, "#f4caa0")
    + round(50, 49, 35, "#9a6238")
    + path("M50 30c9-11 25-3 22 11-1 6 5 9 5 19 0 16-13 24-27 24s-27-8-27-24c0-10 6-13 5-19-3-14 13-22 22-11z", "#f4caa0")
    + eye(40, 45) + eye(60, 45) + dot(46, 59, 2, 2.5, INK) + dot(54, 59, 2, 2.5, INK),
    path("M37 68c7 7 19 7 26 0"),
    oval(50, 71, 11, 9, red) + dot(50, 76, 6, 3, tongue),
  ],
  horse: [
    path("M30 25 26 4l17 13z", "#a86a3d") + path("M70 25l4-21-17 13z", "#a86a3d")
    + path("M28 29c0-10 10-15 22-15s22 5 22 15c0 16-4 21-4 33 0 19-8 30-18 30S32 81 32 62c0-12-4-17-4-33z", "#c8854f")
    + path("M34 17c8-8 24-8 32 0-3 8-10 6-16 13-6-7-13-4-16-13z", "#5a3320")
    + path("M46 30h8l3 30H43z", "#fff3e0", 'stroke="none"') + eye(37, 42) + eye(63, 42)
    + oval(50, 74, 20, 17, "#eabb92") + dot(43, 69, 3, 4, "#8a5532") + dot(57, 69, 3, 4, "#8a5532"),
    path("M41 82c5 4 13 4 18 0"),
    oval(50, 83, 10, 7, red) + path("M43 79h14v4H43z", "#fff", 'stroke-width="1.5"'),
  ],
};

/** The friends that have a drawn face. */
export const DRAWN = Object.keys(FACES);

/** An animal's face as SVG, or "" for one we only have as an emoji. CSS opens the mouth. */
export function animalArt(kind) {
  const face = FACES[kind];
  if (!face) return "";
  const [head, shut, open] = face;
  return `<svg class="k-animal ${kind}" viewBox="0 0 100 100" aria-hidden="true"><g stroke="${INK}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">${head}<g class="shut">${shut}</g><g class="open">${open}</g></g></svg>`;
}

/** What each animal says. These are the words a child prints. */
export const CRY = { cow: "moo", dog: "woof", cat: "meow", duck: "quack", sheep: "baa", frog: "ribbit", pig: "oink", lion: "roar", bird: "tweet" };

const EMOJI = {
  cow: "🐮🐄", dog: "🐶🐕", cat: "🐱🐈", duck: "🦆", sheep: "🐑", frog: "🐸", pig: "🐷🐖", lion: "🦁", bird: "🐦🐤",
  elephant: "🐘", monkey: "🐵🐒", horse: "🐴", owl: "🦉", bee: "🐝", rooster: "🐓🐔",
};
const BY_EMOJI = new Map(Object.entries(EMOJI).flatMap(([kind, list]) => [...list].map((e) => [e, kind])));
const BY_WORD = new Map([
  ...Object.keys(EMOJI).map((kind) => [kind, kind]),
  ...Object.entries(CRY).map(([kind, cry]) => [cry, kind]),
]);

/** The first animal named, cried or pictured in some text: "hi cat", "moo" and "🐸" all count. */
export function animalIn(text) {
  for (const part of String(text ?? "").match(/[A-Za-z]+|\p{Extended_Pictographic}/gu) || []) {
    const kind = BY_EMOJI.get(part) || BY_WORD.get(part.toLowerCase());
    if (kind) return kind;
  }
  return null;
}

/** True when there is nothing to read aloud: only pictures. */
export const onlyPictures = (text) => !/[\p{L}\p{N}]/u.test(String(text ?? "").replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu, ""));
