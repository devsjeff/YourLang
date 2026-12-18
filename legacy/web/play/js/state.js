// What the Play app remembers on this device (nothing leaves it).
// Stars per level live in the server's database; everything else is here.

import { dayKey } from "./ui.js";

const KEY = "ylp.v1";
export const FREE_TOPICS = ["say", "boxes", "numbers", "ask"];
export const DAILY_GOAL = 2;
export const XP_PER_LEVEL = 250;

const DEFAULTS = {
  welcomed: false, lang: null, words: "mine", profile: null,
  xp: 0, days: {}, bestStreak: 0, badges: [],
  plus: false, plan: "year", sound: true, voice: false, dark: null, name: "",
};

function load() {
  try { return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) || "{}") }; }
  catch { return { ...DEFAULTS }; }
}

export const me = load();

export function save() {
  try { localStorage.setItem(KEY, JSON.stringify(me)); } catch { /* private mode: keep going */ }
}

export function resetLocal() {
  for (const k of ["xp", "days", "bestStreak", "badges"]) me[k] = structuredClone(DEFAULTS[k]);
  save();
}

// ---- daily activity --------------------------------------------------------
const today = () => me.days[dayKey()] ?? (me.days[dayKey()] = { levels: 0, secs: 0 });

export function addLevelToday() { today().levels += 1; refreshStreak(); save(); }
export function addSeconds(n) { today().secs += n; save(); }
export const levelsToday = () => me.days[dayKey()]?.levels || 0;

/** Days in a row with at least one finished level, counting back from today (or yesterday). */
export function streak() {
  const d = new Date();
  if (!(me.days[dayKey(d)]?.levels > 0)) d.setDate(d.getDate() - 1);
  let n = 0;
  while (me.days[dayKey(d)]?.levels > 0) { n += 1; d.setDate(d.getDate() - 1); }
  return n;
}

function refreshStreak() { me.bestStreak = Math.max(me.bestStreak, streak()); }

/** Last 7 days, oldest first: [{key, label, on}] */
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

// ---- badges ------------------------------------------------------------------
export const BADGES = [
  { id: "first", label: "bFirst", icon: "play", test: (p) => doneCount(p) >= 1 },
  { id: "ten", label: "bTen", icon: "flag", test: (p) => doneCount(p) >= 10 },
  { id: "stars", label: "bStars", icon: "star", test: (p) => starSum(p) >= 30 },
  { id: "streak", label: "bStreak", icon: "flame", test: () => me.bestStreak >= 3 },
  { id: "artist", label: "bArtist", icon: "pencil", test: (p) => Object.keys(p).some((k) => k.startsWith("draw-")) },
  { id: "looper", label: "bLooper", icon: "loop", test: (p) => !!p["loops-5"] },
  { id: "boss", label: "bBoss", icon: "trophy", test: (p) => Object.keys(p).some((k) => k.startsWith("quest-")) },
  { id: "all", label: "bAll", icon: "crown", test: (p) => doneCount(p) >= 40 },
];

export const doneCount = (progress) => Object.values(progress).filter((s) => s > 0).length;
export const starSum = (progress) => Object.values(progress).reduce((a, b) => a + b, 0);

/** Award any badges just earned. Returns their ids. */
export function awardBadges(progress) {
  const fresh = BADGES.filter((b) => !me.badges.includes(b.id) && b.test(progress)).map((b) => b.id);
  if (fresh.length) { me.badges.push(...fresh); save(); }
  return fresh;
}

// ---- plans & prices (placeholders for the demo) ---------------------------------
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
