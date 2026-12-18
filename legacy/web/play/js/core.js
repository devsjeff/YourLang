// Shared runtime for the Play screens: what the server told us, and a few lookups.
import { api } from "../../js/api.js";
import { langMeta } from "./strings.js";
import { FREE_TOPICS, me } from "./state.js";

export const core = {
  boot: null,          // last /api/bootstrap
  topics: [],
  progress: {},        // level id -> stars (best), from the server
  profiles: [],
  profile: null,       // the Profile object (words, options...) in use
  // set by main.js:
  refresh: () => {},
  openLesson: () => {},
  openPlus: () => {},
};

export const lessonLang = () => langMeta().lesson;

export async function loadBoot() {
  const boot = await api.bootstrap(lessonLang());
  core.boot = boot;
  core.topics = boot.topics;
  core.profiles = boot.profiles;
  core.progress = boot.progress || {};
  core.profile = pickProfile();
  return boot;
}

/** The profile to code with: the learner's choice, or the default for their language. */
export function pickProfile() {
  const wanted = me.words === "python" ? "python" : (me.profile || langMeta().profile);
  return core.profiles.find((p) => p.id === wanted)
    || core.profiles.find((p) => p.id === "kids") || core.profiles[0];
}

export const allLevels = () => core.topics.flatMap((t) => t.levels.map((l, i) => ({ ...l, topic: t, number: i + 1 })));
export const topicOf = (levelId) => core.topics.find((t) => t.levels.some((l) => l.id === levelId));
export const isFreeTopic = (topicId) => FREE_TOPICS.includes(topicId);
export const isLocked = (levelId) => !me.plus && !isFreeTopic(topicOf(levelId)?.id);

/** The first level not finished yet that the learner can open. */
export function nextLevel() {
  return allLevels().find((l) => !core.progress[l.id] && !isLocked(l.id)) || null;
}

export const stars = () => Object.values(core.progress).reduce((a, b) => a + b, 0);
export const finished = () => Object.values(core.progress).filter((s) => s > 0).length;
