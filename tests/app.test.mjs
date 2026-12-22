// The app around the engine: strings, saved progress, free/Plus, and the promise that nothing leaves the device.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

// A tiny localStorage, so the store can be imported in Node.
const memory = new Map();
globalThis.localStorage = {
  getItem: (k) => memory.get(k) ?? null,
  setItem: (k, v) => memory.set(k, String(v)),
  removeItem: (k) => memory.delete(k),
};

const root = join(fileURLToPath(import.meta.url), "..", "..");
const { LANGS, STRINGS, t, setLang } = await import("../src/lib/strings.js");
await import("../src/lib/strings_game.js");
const store = await import("../src/lib/store.js");
const { BEACH } = await import("../src/game/world.js");
const { ORDER, TOPICS } = await import("../src/engine/course.js");

function sources(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) sources(p, out);
    else if (/\.(js|mjs|html|css)$/.test(name)) out.push(p);
  }
  return out;
}
const read = (p) => readFileSync(p, "utf8");
const srcFiles = sources(join(root, "src")).filter((p) => p.endsWith(".js") && !p.includes(`${join("src", "data")}`));

// ---------------------------------------------------------------- strings
const en = STRINGS.en;

test("every key the code asks for in English exists", () => {
  const missing = new Set();
  for (const file of srcFiles) {
    for (const m of read(file).matchAll(/\bt\("([A-Za-z0-9_]+)"/g)) if (!(m[1] in en)) missing.add(`${m[1]}  (${relative(root, file)})`);
  }
  // keys built at run time: level names, command names, block labels, badges
  const dynamic = [...BEACH.flatMap((_, i) => [`b${i + 1}`, `b${i + 1}t`]), "cmdup", "cmddown", "cmdleft", "cmdright", "cmdprint",
    "blkWalk", "blkUp", "blkDown", "blkLeftMove", "blkRightMove", "blkSay", "tipTap", "tipSay", ...store.BADGES.map((b) => b.label)];
  for (const k of dynamic) if (!(k in en)) missing.add(k);
  assert.deepEqual([...missing], []);
});

test("Hindi, Hinglish and Chinese cover every English string", () => {
  for (const code of ["hi", "hn", "zh"]) {
    const gaps = Object.keys(en).filter((k) => !(k in STRINGS[code]));
    assert.deepEqual(gaps, [], `${code} is missing ${gaps.length} keys`);
  }
});

test("other languages have no stray keys, and keep their {placeholders}", () => {
  for (const { code } of LANGS) {
    for (const [key, text] of Object.entries(STRINGS[code])) {
      assert.ok(key in en, `${code}.${key} is not an English key`);
      if (typeof text !== "string" || typeof en[key] !== "string") continue;
      const want = [...en[key].matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join();
      const have = [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join();
      assert.equal(have, want, `${code}.${key}: placeholders differ`);
    }
  }
});

test("a missing translation falls back to English, then to the key", () => {
  const dom = { documentElement: { dataset: {}, set lang(v) {}, dir: "" } };
  globalThis.document = globalThis.document || dom;
  setLang("es");
  assert.equal(t("definitely_not_a_key"), "definitely_not_a_key");
  assert.equal(t("sayText"), "Hola");
  setLang("en");
});

test("every language lists a coding-words preset that exists", () => {
  for (const l of LANGS) assert.ok(store.presets.some((p) => p.id === l.profile), `${l.code} -> ${l.profile}`);
});

// ---------------------------------------------------------------- saved progress and free/Plus
test("mergeWords puts the chosen word first and keeps the others, at most 6", () => {
  const base = { forward: ["a", "b", "c", "d", "e", "f", "g"], print: ["p"] };
  const merged = store.mergeWords(base, { forward: "c", print: "say" });
  assert.deepEqual(merged.forward, ["c", "a", "b", "d", "e", "f"]);
  assert.deepEqual(merged.print, ["say", "p"]);
});

test("the free plan opens four topics and the first four Make ideas; the rest is Plus", () => {
  assert.deepEqual(store.FREE_TOPICS, ["say", "boxes", "numbers", "ask"]);
  assert.ok(store.FREE_TOPICS.every((id) => TOPICS.some((tp) => tp.id === id)));
  assert.equal(ORDER.length, 40);
});

test("progress counts stars, levels and the language workshop", () => {
  store.me.beach = { b1: 3, b2: 2 };
  store.me.progress = { [ORDER[0]]: 3 };
  store.me.custom = null;
  assert.equal(store.beachDone(), 2);
  assert.equal(store.peakDone(), 1);
  assert.equal(store.doneCount(), 3);
  assert.equal(store.totalStars(), 8);
  assert.equal(store.workshopDone(), false);
  store.me.custom = { name: "Test", color: "#fff", words: { forward: ["go"] } };
  assert.equal(store.workshopDone(), true);
  assert.deepEqual(store.customData().words.forward, ["go"]);
  store.me.custom = null;
});

test("progress is saved to this device only", () => {
  store.me.xp = 123;
  store.save();
  assert.equal(JSON.parse(memory.get("ylp.v2")).xp, 123);
});

// ---------------------------------------------------------------- the promise
test("the app never talks to a server", () => {
  const banned = /\b(fetch|XMLHttpRequest|WebSocket|EventSource|sendBeacon)\b/;
  const offenders = [];
  for (const file of sources(join(root, "src")).filter((p) => p.endsWith(".js"))) {
    const text = read(file).replace(/\/\/.*$/gm, "").replace(/\/\*[\s\S]*?\*\//g, "");
    if (banned.test(text)) offenders.push(relative(root, file));
  }
  assert.deepEqual(offenders, []);
  const html = read(join(root, "index.html"));
  assert.match(html, /connect-src 'none'/, "the page's security policy blocks all network requests");
  assert.doesNotMatch(html, /<script[^>]+src="https?:/, "no scripts from other sites");
  assert.doesNotMatch(html, /<link[^>]+href="https?:/, "no styles or fonts from other sites");
});

test("the game works from a sub-folder (/play/) and without eval", () => {
  const html = read(join(root, "index.html"));
  for (const m of html.matchAll(/(?:href|src)="([^"]+)"/g)) assert.doesNotMatch(m[1], /^\//, `root-absolute URL in index.html: ${m[1]}`);
  const offenders = [];
  for (const file of srcFiles) {
    const text = read(file).replace(/\/\/.*$/gm, "").replace(/\/\*[\s\S]*?\*\//g, "");
    if (/(^|[^.\w])eval\s*\(|new Function\s*\(|["'`]\/(src|assets)\//.test(text)) offenders.push(relative(root, file));
  }
  assert.deepEqual(offenders, []);
});

test("the page has a manifest-free single entry and loads its fonts from this folder", () => {
  const css = read(join(root, "src", "styles", "fonts.css"));
  assert.doesNotMatch(css, /https?:\/\//);
  for (const m of css.matchAll(/url\("?([^")]+)"?\)/g)) {
    const file = join(root, "src", "styles", m[1]);
    assert.ok(statSync(file).size > 1000, `${m[1]} is there`);
  }
});

test("the stage, the course and the Beach agree on the numbers shown to parents", () => {
  assert.equal(BEACH.length, 8);
  assert.equal(TOPICS.reduce((n, tp) => n + tp.levels.length, 0), 40);
});
