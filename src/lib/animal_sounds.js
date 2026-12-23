// Animal calls, made with Web Audio. There are no recordings: each call is a few oscillators, filters
// and a bit of noise, shaped like the real one (a pitch that slides, a "mouth" that opens, a wobble).
import { graph } from "./sound.js";

/** Two notes of the same shape, one after the other. */
const twice = (gap, syllable) => [syllable, { ...syllable, at: (syllable.at || 0) + gap }];

// A syllable:
//   at, len              seconds
//   wave                 oscillator shape
//   pitch                [[part of len 0..1, Hz], ...]
//   mouth                [[Hz or a pitch-like list, Q, loudness], ...]  band-pass "vowel" filters
//   vibrato              [times a second, Hz up and down]
//   wobble               [times a second, 0..1]   loudness wobble: a bleat, a croak, a growl
//   noise                0..1  breath mixed in
//   attack, release, gain
export const CALLS = {
  cow: [{ len: 1.3, wave: "sawtooth", pitch: [[0, 105], [.15, 135], [.45, 152], [.8, 136], [1, 100]], mouth: [[[[0, 240], [.2, 340], [1, 290]], 4, 1], [[[0, 620], [.25, 900], [1, 720]], 6, .6]], vibrato: [5, 3], attack: .12, release: .34, gain: 1.9 }],
  dog: twice(.33, { len: .22, wave: "sawtooth", pitch: [[0, 340], [.22, 540], [1, 190]], mouth: [[[[0, 520], [1, 720]], 3, 1], [1400, 5, .7]], noise: .5, attack: .012, release: .11, gain: 1.15 }),
  cat: [{ len: .95, wave: "sawtooth", pitch: [[0, 620], [.25, 870], [.6, 780], [1, 460]], mouth: [[[[0, 420], [.35, 920], [1, 430]], 4, 1], [[[0, 2500], [.4, 1500], [1, 860]], 6, .7]], vibrato: [6, 14], attack: .09, release: .3, gain: 1 }],
  duck: [0, .25, .5].map((at) => ({ at, len: .17, wave: "sawtooth", pitch: [[0, 330], [.3, 300], [1, 230]], mouth: [[[[0, 900], [.4, 1180], [1, 900]], 5, 1], [2300, 8, .55]], vibrato: [38, 28], attack: .012, release: .07, gain: 2.1 })),
  sheep: [{ len: 1.05, wave: "sawtooth", pitch: [[0, 300], [.3, 345], [1, 285]], mouth: [[760, 4, 1], [1300, 6, .6], [2600, 8, .25]], vibrato: [8.5, 20], wobble: [8.5, .6], noise: .08, attack: .06, release: .28, gain: 1.65 }],
  frog: [0, .52].flatMap((start) => [
    { at: start, len: .11, wave: "square", pitch: [[0, 95], [1, 130]], mouth: [[620, 3, 1], [1600, 4, .55]], wobble: [46, .85], attack: .01, release: .04, gain: 1.5 },
    { at: start + .15, len: .17, wave: "square", pitch: [[0, 135], [1, 215]], mouth: [[820, 3, 1], [2000, 4, .55]], wobble: [46, .85], attack: .01, release: .05, gain: 1.5 },
  ]),
  pig: twice(.36, { len: .25, wave: "sawtooth", pitch: [[0, 160], [.35, 345], [1, 170]], mouth: [[560, 3, 1], [[[0, 900], [.4, 1300], [1, 800]], 6, .8]], noise: .45, wobble: [31, .5], attack: .02, release: .09, gain: 1.35 }),
  lion: [{ len: 1.55, wave: "sawtooth", pitch: [[0, 75], [.35, 118], [1, 68]], mouth: [[[[0, 320], [.4, 680], [1, 260]], 1.6, 1], [[[0, 900], [.4, 1350], [1, 700]], 3, .55]], noise: .9, wobble: [26, .7], attack: .25, release: .55, gain: .9 }],
  bird: [0, .15, .32].map((at) => ({ at, len: .11, wave: "sine", pitch: [[0, 2300], [.6, 3900], [1, 3000]], attack: .012, release: .045, gain: .4 })),
  elephant: [{ len: 1.05, wave: "sawtooth", pitch: [[0, 330], [.25, 700], [.55, 790], [1, 520]], mouth: [[1200, 2.2, 1], [2400, 3, .55]], vibrato: [13, 32], noise: .2, attack: .08, release: .28, gain: 1.05 }],
  monkey: [[0, .13, 420, 700, 520, 950], [.17, .13, 470, 780, 520, 950], [.36, .17, 620, 960, 850, 1400], [.57, .2, 660, 1040, 850, 1400]].map(([at, len, from, to, one, two]) => ({ at, len, wave: "triangle", pitch: [[0, from], [.55, to], [1, from]], mouth: [[one, 4, 1], [two, 6, .7]], attack: .018, release: .05, gain: .92 })),
  horse: [{ len: 1.25, wave: "sawtooth", pitch: [[0, 700], [.12, 960], [1, 420]], vibrato: [11, 95], mouth: [[1000, 2.5, 1], [2200, 5, .6]], noise: .2, attack: .05, release: .42, gain: 1.05 }],
  owl: twice(.52, { len: .42, wave: "sine", pitch: [[0, 330], [.2, 395], [1, 350]], attack: .08, release: .18, gain: .55 }),
  bee: [{ len: .9, wave: "sawtooth", pitch: [[0, 190], [.5, 232], [1, 180]], vibrato: [28, 14], mouth: [[900, 1.2, 1]], attack: .1, release: .2, gain: .65 }],
  rooster: [[0, .13, 520, 560], [.15, .11, 640, 680], [.28, .15, 760, 840], [.45, .6, 1000, 690]].map(([at, len, from, to]) => ({ at, len, wave: "sawtooth", pitch: [[0, from], [.4, to], [1, from * .94]], mouth: [[1100, 3.5, 1], [2400, 6, .6]], vibrato: [7, 16], attack: .015, release: .07, gain: 1.35 })),
};

/** How long a call lasts, in seconds (0 for an animal with no call). */
export const callLength = (kind) => (CALLS[kind] || []).reduce((end, s) => Math.max(end, (s.at || 0) + s.len), 0);

const hiss = new WeakMap(); // one second and a half of noise for each audio context
function noiseOf(ctx) {
  let buffer = hiss.get(ctx);
  if (!buffer) {
    buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 1.7), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    hiss.set(ctx, buffer);
  }
  return buffer;
}

/** Slide a frequency (or anything) through [[part of len, value], ...], starting at `at`. */
function glide(param, points, at, len) {
  param.setValueAtTime(points[0][1], at);
  for (const [part, value] of points.slice(1)) param.linearRampToValueAtTime(value, at + part * len);
}

function syllable(ctx, out, s, start) {
  const at = start + (s.at || 0), end = at + s.len;
  const amp = ctx.createGain();
  const attack = Math.min(s.attack || .02, s.len * .45), release = Math.min(s.release || .08, s.len * .55);
  amp.gain.setValueAtTime(.0001, at);
  amp.gain.exponentialRampToValueAtTime(s.gain || 1, at + attack);
  amp.gain.setValueAtTime(s.gain || 1, Math.max(at + attack, end - release));
  amp.gain.exponentialRampToValueAtTime(.0001, end);

  const osc = ctx.createOscillator();
  osc.type = s.wave;
  glide(osc.frequency, s.pitch, at, s.len);
  const running = [osc];
  const lfo = (speed, depth, target) => {
    const wave = ctx.createOscillator(), size = ctx.createGain();
    wave.frequency.setValueAtTime(speed, at);
    size.gain.setValueAtTime(depth, at);
    wave.connect(size).connect(target);
    running.push(wave);
  };
  if (s.vibrato) lfo(s.vibrato[0], s.vibrato[1], osc.frequency);

  // the voice, and the breath, both go through the same mouth
  const throat = ctx.createGain();
  osc.connect(throat);
  if (s.noise) {
    const source = ctx.createBufferSource(), level = ctx.createGain();
    source.buffer = noiseOf(ctx);
    level.gain.setValueAtTime(s.noise, at);
    source.connect(level).connect(throat);
    running.push(source);
  }
  if (s.mouth) {
    for (const [hz, q, loud] of s.mouth) {
      const filter = ctx.createBiquadFilter(), level = ctx.createGain();
      filter.type = "bandpass";
      filter.Q.setValueAtTime(q, at);
      glide(filter.frequency, Array.isArray(hz) ? hz : [[0, hz]], at, s.len);
      level.gain.setValueAtTime(loud, at);
      throat.connect(filter).connect(level).connect(amp);
    }
  } else throat.connect(amp);

  if (s.wobble) {
    const [speed, depth] = s.wobble;
    const shake = ctx.createGain();
    shake.gain.setValueAtTime(1 - depth / 2, at);
    lfo(speed, depth / 2, shake.gain);
    amp.connect(shake).connect(out);
  } else amp.connect(out);

  for (const node of running) { node.start(at); node.stop(end + .02); }
}

/** Put a call on any audio context (a real one, or an offline one to check it). Returns its seconds. */
export function renderCall(ctx, out, kind, start = ctx.currentTime) {
  for (const s of CALLS[kind] || []) syllable(ctx, out, s, start);
  return callLength(kind);
}

/** Play an animal's call now. Returns how long it lasts in milliseconds (0 if sounds are off). */
export function callAnimal(kind, delay = 0) {
  if (!CALLS[kind]) return 0;
  const audio = graph();
  if (!audio) return 0;
  try { return renderCall(audio.ctx, audio.out, kind, audio.ctx.currentTime + delay) * 1000; }
  catch { return 0; } // a device that cannot make this sound still plays the game
}
