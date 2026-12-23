// Sound effects made on the spot with the Web Audio API – no audio files.

let ctx = null;
let master = null;
const settings = { on: true, volume: 0.6, typing: false };

export function configureSound(next) {
  Object.assign(settings, next);
  if (master) master.gain.value = settings.volume * 0.5;
}

function audio() {
  if (!settings.on) return null;
  try {
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createGain();
      master.gain.value = settings.volume * 0.5;
      master.connect(ctx.destination);
    }
    if (ctx.state === "suspended") ctx.resume();
  } catch {
    return null;
  }
  return ctx;
}

/** One note: frequency, delay, length, wave, loudness, and an optional slide. */
/** The shared audio context and its volume knob, for other sound makers; null when sounds are off. */
export function graph() {
  const context = audio();
  return context ? { ctx: context, out: master } : null;
}

function note(freq, { at = 0, len = 0.12, wave = "triangle", gain = 0.5, to = null } = {}) {
  const ac = audio();
  if (!ac) return;
  const start = ac.currentTime + at;
  const osc = ac.createOscillator();
  const env = ac.createGain();
  osc.type = wave;
  osc.frequency.setValueAtTime(freq, start);
  if (to) osc.frequency.exponentialRampToValueAtTime(to, start + len);
  env.gain.setValueAtTime(0.0001, start);
  env.gain.exponentialRampToValueAtTime(gain, start + 0.012);
  env.gain.exponentialRampToValueAtTime(0.0001, start + len);
  osc.connect(env).connect(master);
  osc.start(start);
  osc.stop(start + len + 0.02);
}

const NOTES = { C5: 523.25, D5: 587.33, E5: 659.25, G5: 783.99, A5: 880, C6: 1046.5, E6: 1318.5, G6: 1568 };

export const sfx = {
  click: () => note(420, { len: 0.045, gain: 0.18, wave: "sine", to: 300 }),
  pop: () => note(260, { len: 0.11, gain: 0.45, wave: "sine", to: 720 }),
  type: () => note(1500 + Math.random() * 500, { len: 0.018, gain: 0.07, wave: "square" }),
  run: () => { note(NOTES.C5, { len: 0.09 }); note(NOTES.G5, { at: 0.07, len: 0.13 }); },
  done: () => { note(NOTES.E5, { len: 0.1 }); note(NOTES.A5, { at: 0.09, len: 0.2 }); },
  oops: () => { note(330, { len: 0.16, gain: 0.35, to: 260 }); note(247, { at: 0.15, len: 0.26, gain: 0.35, to: 185 }); },
  ask: () => { note(NOTES.A5, { len: 0.13, wave: "sine" }); note(NOTES.E6, { at: 0.13, len: 0.22, wave: "sine", gain: 0.35 }); },
  step: () => note(620, { len: 0.05, gain: 0.2, wave: "sine" }),
  win: () => {
    [NOTES.C5, NOTES.E5, NOTES.G5, NOTES.C6].forEach((f, i) => note(f, { at: i * 0.1, len: 0.17 }));
    [NOTES.C6, NOTES.E6, NOTES.G6].forEach((f) => note(f, { at: 0.45, len: 0.55, gain: 0.22 }));
  },
};
