// Celebration confetti and read-aloud.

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
