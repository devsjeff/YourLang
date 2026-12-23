// What the app remembers on this device. Nothing ever leaves it: there is no server.

import PRESETS from "../data/profiles.js";
import { compileProfile } from "../engine/words.js";
import { langMeta } from "./strings.js";
import { dayKey } from "./dom.js";

const KEY = "ylp.v2";
export const FREE_TOPICS = ["say", "boxes", "numbers", "ask"];
export const DAILY_GOAL = 2;
export const XP_PER_LEVEL = 250;
export const SUMMIT_LEVELS = 3;

const DEFAULTS = {
  welcomed: false, introSeen: false, introStep: 0, lang: null,
  firstWord: null,       // First print alias, until the child names their full language
  xp: 0, days: {}, bestStreak: 0, badges: [],
  beach: {},            // Robot Beach level id -> stars
  progress: {},         // Python Peak level id -> stars
  workshop: { decoded: false, tested: false },
  custom: null,         // {name, color, words: {python word: [aliases]}} once the Workshop is done
  mode: "words",        // "words" (my words) or "python" (real Python) for Python Peak
  typing: false,        // Python Peak: type the code instead of tapping the pieces
  pyDone: {},           // Python Peak levels passed in real Python mode
  plus: false, plan: "year", sound: true, voice: false, dark: null, name: "",
  // The game for young children (src/kids): stars per level, idea cards shown, puzzles solved, what was
  // written in the studio and the band. `v` counts changes to the level numbers (see kids/progress.js).
  kid: { stars: {}, cards: [], voice: true, all: false, lang: null, gym: 0, studio: "", band: "", v: 2 },
};

function load() {
  try { return { ...structuredClone(DEFAULTS), ...JSON.parse(localStorage.getItem(KEY) || "{}") }; }
  catch { return structuredClone(DEFAULTS); }
}

export const me = load();

export function save() {
  try { localStorage.setItem(KEY, JSON.stringify(me)); } catch { /* private mode: keep going */ }
}

export function resetAll() {
  for (const k of Object.keys(DEFAULTS)) if (!["lang", "sound", "voice", "dark", "plus", "plan"].includes(k)) me[k] = structuredClone(DEFAULTS[k]);
  save();
}

// ---- language packs ------------------------------------------------------------
export const presets = PRESETS;
export const presetById = (id) => PRESETS.find((p) => p.id === id) || PRESETS.find((p) => p.id === "kids");
export const presetForLang = () => presetById(langMeta().profile);

const cache = new Map();
function compiled(key, data) {
  const stamp = JSON.stringify(data.words) + JSON.stringify(data.options);
  const hit = cache.get(key);
  if (hit && hit.stamp === stamp) return hit.profile;
  const profile = compileProfile(data);
  cache.set(key, { stamp, profile });
  return profile;
}

/** The learner's own language, built from their language's pack plus the words they chose. */
export function customData() {
  const base = presetForLang();
  if (!me.custom) {
    if (!me.firstWord) return base;
    return { ...base, words: { ...base.words, ...mergeWords(base.words, { print: me.firstWord }) } };
  }
  const words = { ...base.words };
  for (const [py, list] of Object.entries(me.custom.words || {})) words[py] = list;
  return { ...base, id: "mine", name: me.custom.name || base.name, native: me.custom.name || base.native, flag: "", words };
}
export const baseProfile = () => compiled(`preset:${langMeta().profile}`, presetForLang());
export const myProfile = () => compiled("mine", customData());
export const pythonProfile = () => compiled("python", presetById("python"));

/** The words the learner codes with right now. */
export const activeProfile = () => (me.mode === "python" ? pythonProfile() : myProfile());

/** Merge chosen words into the learner's pack: the chosen word first, the pack's other words kept. */
export function mergeWords(base, picks) {
  const out = {};
  for (const [py, pick] of Object.entries(picks)) {
    const list = Array.isArray(pick) ? pick : [pick];
    const rest = (base[py] || []).filter((w) => !list.includes(w));
    out[py] = [...list, ...rest].slice(0, 6);
  }
  return out;
}

// ---- daily activity --------------------------------------------------------------
const today = () => me.days[dayKey()] ?? (me.days[dayKey()] = { levels: 0, secs: 0 });
export function addLevelToday() { today().levels += 1; refreshStreak(); save(); }
export function addSeconds(n) { today().secs += n; save(); }
export const levelsToday = () => me.days[dayKey()]?.levels || 0;

export function streak() {
  const d = new Date();
  if (!(me.days[dayKey(d)]?.levels > 0)) d.setDate(d.getDate() - 1);
  let n = 0;
  while (me.days[dayKey(d)]?.levels > 0) { n += 1; d.setDate(d.getDate() - 1); }
  return n;
}
function refreshStreak() { me.bestStreak = Math.max(me.bestStreak, streak()); }

export function lastWeek(locale) {
  const out = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    out.push({
      key: dayKey(d), on: (me.days[dayKey(d)]?.levels || 0) > 0,
      label: new Intl.DateTimeFormat(locale, { weekday: "narrow" }).format(d),
    });
  }
  return out;
}

export function minutesThisWeek() {
  let secs = 0;
  for (let i = 0; i < 7; i++) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    secs += me.days[dayKey(d)]?.secs || 0;
  }
  return Math.round(secs / 60);
}

export const playerLevel = () => Math.floor(me.xp / XP_PER_LEVEL) + 1;
export const xpIntoLevel = () => me.xp % XP_PER_LEVEL;

// ---- progress ----------------------------------------------------------------------
export const beachDone = () => Object.values(me.beach).filter((s) => s > 0).length;
export const peakDone = () => Object.values(me.progress).filter((s) => s > 0).length;
export const totalStars = () => [...Object.values(me.beach), ...Object.values(me.progress)].reduce((a, b) => a + b, 0);
export const workshopDone = () => !!me.custom;
export const pyCount = () => Object.keys(me.pyDone).length;
export const doneCount = () => beachDone() + peakDone();

export const BADGES = [
  { id: "first", label: "bFirst", icon: "play", test: () => doneCount() >= 1 },
  { id: "beach", label: "bBeach", icon: "flag", test: () => beachDone() >= 8 },
  { id: "maker", label: "bMaker", icon: "wand", test: () => workshopDone() },
  { id: "ten", label: "bTen", icon: "flag", test: () => peakDone() >= 10 },
  { id: "stars", label: "bStars", icon: "star", test: () => totalStars() >= 30 },
  { id: "streak", label: "bStreak", icon: "flame", test: () => me.bestStreak >= 3 },
  { id: "python", label: "bPython", icon: "code", test: () => pyCount() >= 1 },
  { id: "artist", label: "bArtist", icon: "pencil", test: () => Object.keys(me.progress).some((k) => k.startsWith("draw-")) },
  { id: "boss", label: "bBoss", icon: "trophy", test: () => Object.keys(me.progress).some((k) => k.startsWith("quest-")) },
  { id: "all", label: "bAll", icon: "crown", test: () => peakDone() >= 40 },
];

export function awardBadges() {
  const fresh = BADGES.filter((b) => !me.badges.includes(b.id) && b.test()).map((b) => b.id);
  if (fresh.length) { me.badges.push(...fresh); save(); }
  return fresh;
}

// ---- plans & prices (placeholders: this build takes no payments) ----------------------
export const PRICES = {
  in: { cur: "INR", month: 149, year: 999, family: 1499, methods: "UPI, cards, net banking" },
  cn: { cur: "CNY", month: 19, year: 128, family: 198, methods: "Alipay, WeChat Pay, cards" },
  us: { cur: "USD", month: 4.99, year: 34.99, family: 49.99, methods: "cards, Apple Pay, Google Pay" },
  eu: { cur: "EUR", month: 4.49, year: 29.99, family: 44.99, methods: "cards, SEPA, Apple Pay, Google Pay" },
};

export function money(region, amount, locale) {
  const p = PRICES[region] || PRICES.us;
  const whole = Number.isInteger(amount);
  return new Intl.NumberFormat(locale, {
    style: "currency", currency: p.cur, minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: whole ? 0 : 2,
  }).format(amount);
}
export const savePercent = (region) => {
  const p = PRICES[region] || PRICES.us;
  return Math.round((1 - p.year / (p.month * 12)) * 100);
};

