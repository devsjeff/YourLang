// Celebration confetti, pieces flying into their boxes, and read-aloud.

const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

export function confetti() {
  const canvas = document.getElementById("confetti");
  if (!canvas || calm()) return;
  const ctx = canvas.getContext("2d");
  const w = (canvas.width = innerWidth);
  const h = (canvas.height = innerHeight);
  const colours = ["#e5533d", "#2f5fd0", "#f4b41a", "#2f9e68", "#8445ad"];
  const bits = Array.from({ length: 150 }, (_, i) => ({
    x: w / 2 + (Math.random() - 0.5) * 220,
    y: h * 0.45,
    vx: (Math.random() - 0.5) * 15,
    vy: -Math.random() * 15 - 4,
    size: 6 + Math.random() * 8,
    spin: Math.random() * 6,
    colour: colours[i % colours.length],
  }));
  const started = performance.now();
  const frame = (now) => {
    const age = now - started;
    ctx.clearRect(0, 0, w, h);
    if (age > 2200) return;
    ctx.globalAlpha = Math.min(1, (2200 - age) / 500);
    for (const b of bits) {
      b.vy += 0.38;
      b.vx *= 0.985;
      b.x += b.vx;
      b.y += b.vy;
      b.spin += 0.2;
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(b.spin);
      ctx.fillStyle = b.colour;
      ctx.fillRect(-b.size / 2, -b.size / 4, b.size, b.size / 2);
      ctx.restore();
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

export const FLIGHT = 700; // ms: slow enough for a child to follow a word into its box

/**
 * A copy of `piece` lifts off at the rectangle `from`, glides and settles on `to`. `host` keeps the
 * copy styled like the original. Resolves when it lands (at once if motion is turned down).
 */
export function fly(piece, from, to, { host = document.body, ms = FLIGHT } = {}) {
  if (calm() || !piece?.isConnected || !from.width || !to.width) return Promise.resolve();
  const size = piece.getBoundingClientRect();
  const face = piece.cloneNode(true);
  face.classList.add("flyer");
  face.removeAttribute("id");
  face.inert = true;
  Object.assign(face.style, { left: `${size.left}px`, top: `${size.top}px`, width: `${size.width}px`, height: `${size.height}px` });
  host.append(face);
  const at = (r) => ({
    x: r.left + r.width / 2 - size.left - size.width / 2, y: r.top + r.height / 2 - size.top - size.height / 2,
    s: Math.min(1, r.width / size.width, r.height / size.height),
  });
  const frame = (x, y, s, tilt = 0) => ({ transform: `translate(${x}px, ${y}px) rotate(${tilt}deg) scale(${s})` });
  const a = at(from), b = at(to);
  const lift = { ...frame((a.x + b.x) / 2, (a.y + b.y) / 2 - 36, Math.max(a.s, b.s) * 1.1, -5), offset: 0.45 };
  const flight = face.animate([frame(a.x, a.y, a.s), lift, frame(b.x, b.y, b.s)], { duration: ms, easing: "cubic-bezier(.45, .05, .3, 1)", fill: "forwards" });
  // a page that is not being drawn never finishes an animation, so a timer lands the piece anyway
  const late = new Promise((resolve) => setTimeout(resolve, ms + 250));
  return Promise.race([flight.finished.catch(() => {}), late]).then(() => face.remove());
}

export const canSpeak = () => "speechSynthesis" in window;

/** Read text aloud. Calling again while speaking stops it. */
export function speak(text) {
  if (!canSpeak()) return;
  const synth = window.speechSynthesis;
  if (synth.speaking) { synth.cancel(); return; }
  const plain = text.replace(/\[\[|\]\]/g, "").replace(/\s+/g, " ").replace(/==/g, " equals equals ").replace(/ = /g, " equals ");
  const utterance = new SpeechSynthesisUtterance(plain);
  utterance.rate = 0.92;
  utterance.lang = "en";
  synth.speak(utterance);
}

export function stopSpeaking() {
  if (canSpeak()) window.speechSynthesis.cancel();
}
