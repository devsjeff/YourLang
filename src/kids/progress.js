// Which levels the child has finished. Saved on this device with the rest of the app's progress.
import { addLevelToday, me, save } from "../lib/store.js";
import { LEVELS } from "./levels.js";

/**
 * The Animal Friends (levels 21-30) were put in before Talking Town, so stars saved before then
 * move up by ten: what was level 21 is now level 31. Returns true if it changed anything.
 */
export function migrate(kid) {
  if (kid.v >= 2) return false;
  kid.stars = Object.fromEntries(Object.entries(kid.stars || {}).map(([id, n]) => [Number(id) > 20 ? Number(id) + 10 : Number(id), n]));
  kid.v = 2;
  return true;
}
if (migrate(me.kid)) save();

export const starsOf = (id) => me.kid.stars[id] || 0;
export const doneCount = () => Object.keys(me.kid.stars).length;
export const starCount = () => Object.values(me.kid.stars).reduce((a, b) => a + b, 0);

/** The first level not finished yet (the last one, once everything is done). */
export const nextId = () => LEVELS.find((l) => !starsOf(l.id))?.id ?? LEVELS.length;

export const unlocked = (id) => me.kid.all || starsOf(id) > 0 || id <= nextId();

export function finish(id, stars) {
  const first = !starsOf(id);
  me.kid.stars[id] = Math.max(starsOf(id), stars);
  if (first) addLevelToday();
  else save();
  return first;
}

/** Puzzles solved in the gym. */
export const solvedCount = () => me.kid.gym || 0;
export function solved() { me.kid.gym = solvedCount() + 1; addLevelToday(); }

export const cardSeen = (world) => me.kid.cards.includes(world);
export function sawCard(world) {
  if (!cardSeen(world)) { me.kid.cards.push(world); save(); }
}

export function eraseKid() {
  me.kid.stars = {};
  me.kid.cards = [];
  me.kid.gym = 0;
  me.kid.studio = "";
  save();
}
