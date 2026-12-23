// Pip's voice: the speech voices already on the device. A child who cannot read yet hears everything.
import { me } from "../lib/store.js";
import { kidLang } from "./text.js";

const can = () => typeof window !== "undefined" && "speechSynthesis" in window;

export function hush() { if (can()) window.speechSynthesis.cancel(); }

/**
 * Say `text`, cutting off whatever was being said. Resolves when it has been said, and also if the
 * device has no voice, so an animation that waits for it never gets stuck.
 */
export function say(text, { pip = false } = {}) {
  const clean = String(text ?? "").replace(/\s+/g, " ").trim();
  const length = Math.min(7000, 450 + clean.length * 70);
  return new Promise((resolve) => {
    if (!clean || !can() || me.kid.voice === false) { setTimeout(resolve, Math.min(length, 700)); return; }
    const synth = window.speechSynthesis;
    synth.cancel();
    const u = new SpeechSynthesisUtterance(clean);
    const tag = kidLang() === "hi" ? "hi-IN" : "en-US";
    const voices = synth.getVoices();
    const voice = voices.find((v) => v.lang === tag) || voices.find((v) => v.lang.startsWith(tag.slice(0, 2)));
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
