// Pip's voice: the speech voices already on the device. A child who cannot read yet hears everything.
import { me } from "../lib/store.js";
import { KID_LANGS, kidLang } from "./text.js";

const can = () => typeof window !== "undefined" && "speechSynthesis" in window;
const norm = (tag) => tag.replace("_", "-").toLowerCase();

/** The speech to ask for. English comes in the child's own accent (en-IN, en-GB, ...). */
function wanted() {
  const own = KID_LANGS.find((l) => l.code === kidLang()).voice;
  return (kidLang() === "en" && (navigator.languages || []).find((tag) => /^en-/i.test(tag))) || own;
}

function pick(tag, voices) {
  return voices.find((v) => norm(v.lang) === norm(tag)) || voices.find((v) => norm(v.lang).split("-")[0] === norm(tag).split("-")[0]);
}

/** False only when the device lists its voices and none of them speaks the child's language. */
export function canSpeak() {
  if (!can()) return false;
  const voices = window.speechSynthesis.getVoices();
  return !voices.length || Boolean(pick(wanted(), voices));
}

export function hush() { if (can()) window.speechSynthesis.cancel(); }

/**
 * Say `text`, cutting off whatever was being said. Resolves when it has been said, and also if the
 * device has no voice, so an animation that waits for it never gets stuck.
 */
export function say(text, { pip = false } = {}) {
  const clean = String(text ?? "").replace(/\s+/g, " ").trim();
  const length = Math.min(7000, 450 + clean.length * 70);
  return new Promise((resolve) => {
    if (!clean || !canSpeak() || me.kid.voice === false) { setTimeout(resolve, Math.min(length, 700)); return; }
    const synth = window.speechSynthesis;
    synth.cancel();
    const u = new SpeechSynthesisUtterance(clean);
    const tag = wanted();
    const voice = pick(tag, synth.getVoices());
    u.lang = voice?.lang || tag;
    if (voice) u.voice = voice;
    u.rate = 0.9;
    u.pitch = pip ? 1.5 : 1.15; // Pip is a small parrot
    let finished = false;
    const end = () => { if (!finished) { finished = true; clearTimeout(timer); resolve(); } };
    const timer = setTimeout(end, length + 800);
    u.onend = end;
    u.onerror = end;
    synth.speak(u);
  });
}

// Some browsers load voices late; ask once so the first tap has one.
if (can()) window.speechSynthesis.getVoices();
