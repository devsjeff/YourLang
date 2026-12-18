// Read-aloud in the learner's own language, using the voices already on their device.
import { langMeta, getLang, t } from "./strings.js";
import { toast } from "./dom.js";

const canSpeak = () => "speechSynthesis" in window;

function voiceFor(tag) {
  const base = tag.toLowerCase().split("-")[0];
  const voices = window.speechSynthesis.getVoices();
  return voices.find((v) => v.lang.toLowerCase() === tag.toLowerCase())
    || voices.find((v) => v.lang.toLowerCase().startsWith(base));
}

export function stopSpeaking() { if (canSpeak()) window.speechSynthesis.cancel(); }

/** Say `text`. A second tap while it is talking stops it. */
export function speak(text, { quiet = false } = {}) {
  if (!canSpeak()) { if (!quiet) toast(t("noVoice")); return false; }
  const synth = window.speechSynthesis;
  if (synth.speaking) { synth.cancel(); return true; }
  const tag = langMeta(getLang()).voice;
  const voice = voiceFor(tag);
  if (!voice && !quiet) { toast(t("noVoice")); return false; }
  const plain = text.replace(/\[\[|\]\]/g, "").replace(/\s+/g, " ");
  const u = new SpeechSynthesisUtterance(plain);
  u.lang = voice?.lang || tag;
  if (voice) u.voice = voice;
  u.rate = 0.9;
  synth.speak(u);
  return true;
}

// Some browsers load voices late; ask once so the first tap works.
if (canSpeak()) window.speechSynthesis.getVoices();
