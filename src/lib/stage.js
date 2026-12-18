// The drawing paper. The server sends finished pen strokes; we paint them.

// Colour names a learner might type in their own language.
const COLOURS = {
  red: ["laal", "लाल", "rojo", "rouge", "红", "红色", "أحمر", "احمر", "красный"],
  blue: ["neela", "नीला", "azul", "bleu", "蓝", "蓝色", "أزرق", "ازرق", "синий"],
  green: ["hara", "हरा", "verde", "vert", "绿", "绿色", "أخضر", "اخضر", "зеленый", "зелёный"],
  yellow: ["peela", "पीला", "amarillo", "jaune", "黄", "黄色", "أصفر", "اصفر", "желтый", "жёлтый"],
  orange: ["narangi", "नारंगी", "naranja", "橙", "橙色", "برتقالي", "оранжевый"],
  purple: ["baingani", "बैंगनी", "morado", "violet", "紫", "紫色", "بنفسجي", "фиолетовый"],
  deeppink: ["gulabi", "गुलाबी", "rosa", "rose", "粉", "粉色", "وردي", "розовый"],
  black: ["kala", "काला", "negro", "noir", "黑", "黑色", "أسود", "اسود", "черный", "чёрный"],
  white: ["safed", "सफेद", "blanco", "blanc", "白", "白色", "أبيض", "ابيض", "белый"],
  saddlebrown: ["brown", "bhura", "भूरा", "marron", "棕色", "بني", "коричневый"],
};
const ALIAS = new Map(Object.entries(COLOURS).flatMap(([css, names]) => names.map((n) => [n, css])));
const SPEED = { slow: 90, normal: 420, fast: 1600, instant: Infinity }; // steps per second

export class Stage {
  constructor(canvas, emptyEl) {
    this.canvas = canvas;
    this.empty = emptyEl;
    this.ctx = canvas.getContext("2d");
    this.speed = "normal";
    this.reset();
    new ResizeObserver(() => this._resize()).observe(canvas.parentElement);
  }

  reset() {
    this.strokes = [];
    this.shown = 0;       // strokes fully painted
    this.partial = 0;     // how far through the next one (0..1)
    this.view = 220;      // half-width of the visible paper, in steps
    this._stop();
    this._paint();
  }

  /** Add one stroke, animated unless `instant`. */
  add(cmd, { instant = false } = {}) {
    this.strokes.push(cmd);
    this._fit(cmd);
    if (instant) this.shown = this.strokes.length;
    this._start();
  }

  /** Show exactly these strokes at once. */
  show(strokes) {
    this.reset();
    for (const cmd of strokes) { this.strokes.push(cmd); this._fit(cmd); }
    this.shown = this.strokes.length;
    this._paint();
  }

  replay() {
    this.shown = 0;
    this.partial = 0;
    this._start();
  }

  refresh() { this._paint(); }

  get isEmpty() { return !this.strokes.some((s) => s.op !== "turn" && s.op !== "move"); }

  toBlob() {
    // A copy with a solid background, so the picture looks right anywhere.
    const copy = document.createElement("canvas");
    copy.width = this.canvas.width;
    copy.height = this.canvas.height;
    const ctx = copy.getContext("2d");
    ctx.fillStyle = this._css("--sheet");
    ctx.fillRect(0, 0, copy.width, copy.height);
    ctx.drawImage(this.canvas, 0, 0);
    return new Promise((resolve) => copy.toBlob(resolve, "image/png"));
  }

  // ---- internals ------------------------------------------------------
  _fit(cmd) {
    const pad = (cmd.r || 0) + 14;
    for (const [x, y] of [[cmd.x, cmd.y], [cmd.x2, cmd.y2]]) {
      if (x === undefined) continue;
      const reach = Math.max(Math.abs(x), Math.abs(y)) + pad;
      if (reach > this.view) this.view = Math.min(reach, 20000);
    }
  }

  _css(name) { return getComputedStyle(document.documentElement).getPropertyValue(name).trim(); }

  _colour(name) {
    if (!name) return this._css("--ink");
    const key = name.trim().toLowerCase();
    const css = ALIAS.get(key) || key.replace(/\s+/g, "");
    return CSS.supports("color", css) ? css : this._css("--ink");
  }

  _resize() {
    const box = this.canvas.parentElement.getBoundingClientRect();
    if (!box.width || !box.height) return;
    const ratio = window.devicePixelRatio || 1;
    this.canvas.width = Math.round(box.width * ratio);
    this.canvas.height = Math.round(box.height * ratio);
    this._paint();
  }

  _start() {
    if (this.speed === "instant" || matchMedia("(prefers-reduced-motion: reduce)").matches) {
      this.shown = this.strokes.length;
    }
    if (this._frame) return;
    this._last = performance.now();
    const tick = (now) => {
      const elapsed = Math.min(now - this._last, 60) / 1000;
      this._last = now;
      let budget = elapsed * SPEED[this.speed];
      while (this.shown < this.strokes.length) {
        const s = this.strokes[this.shown];
        const length = s.op === "line" ? Math.hypot(s.x2 - s.x1, s.y2 - s.y1)
          : s.op === "circle" ? Math.min(2 * Math.PI * s.r, 220) : 8;
        const left = (1 - this.partial) * length;
        if (budget < left) { this.partial += budget / length; break; }
        budget -= left;
        this.shown += 1;
        this.partial = 0;
      }
      this._paint();
      this._frame = this.shown < this.strokes.length ? requestAnimationFrame(tick) : 0;
    };
    this._frame = requestAnimationFrame(tick);
  }

  _stop() {
    if (this._frame) cancelAnimationFrame(this._frame);
    this._frame = 0;
  }

  _paint() {
    const { ctx, canvas } = this;
    const w = canvas.width;
    const h = canvas.height;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const scale = Math.min(w, h) / (2 * this.view);
    ctx.setTransform(scale, 0, 0, -scale, w / 2, h / 2); // origin in the middle, y up

    // dotted squared paper
    ctx.fillStyle = this._css("--rule");
    const gap = this.view > 1200 ? 200 : this.view > 500 ? 80 : 40;
    const halfX = w / 2 / scale;
    const halfY = h / 2 / scale;
    for (let x = -Math.floor(halfX / gap) * gap; x <= halfX; x += gap) {
      for (let y = -Math.floor(halfY / gap) * gap; y <= halfY; y += gap) {
        ctx.fillRect(x - 1 / scale, y - 1 / scale, 2.4 / scale, 2.4 / scale);
      }
    }

    const pen = { x: 0, y: 0, a: 90 };
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    const total = Math.min(this.strokes.length, this.shown + (this.partial ? 1 : 0));
    for (let i = 0; i < total; i += 1) {
      const s = this.strokes[i];
      const part = i < this.shown ? 1 : this.partial;
      if (s.op === "line") {
        const x = s.x1 + (s.x2 - s.x1) * part;
        const y = s.y1 + (s.y2 - s.y1) * part;
        ctx.strokeStyle = this._colour(s.c);
        ctx.lineWidth = s.w;
        ctx.beginPath();
        ctx.moveTo(s.x1, s.y1);
        ctx.lineTo(x, y);
        ctx.stroke();
        Object.assign(pen, { x, y, a: s.a });
      } else if (s.op === "circle") {
        ctx.strokeStyle = this._colour(s.c);
        ctx.lineWidth = s.w;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, Math.PI / 2, Math.PI / 2 - 2 * Math.PI * part, true);
        ctx.stroke();
        Object.assign(pen, { x: s.x, y: s.y });
      } else if (s.op === "dot") {
        ctx.fillStyle = this._colour(s.c);
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r * part, 0, 2 * Math.PI);
        ctx.fill();
        Object.assign(pen, { x: s.x, y: s.y });
      } else if (s.op === "move") {
        Object.assign(pen, { x: s.x, y: s.y, a: s.a });
      } else if (s.op === "turn") {
        pen.a = s.a;
      }
    }
    this._pen(pen, scale);
    if (this.empty) this.empty.hidden = !this.isEmpty;
  }

  /** The pen itself: an arrow showing where it is and which way it faces. */
  _pen({ x, y, a }, scale) {
    const { ctx } = this;
    const ratio = window.devicePixelRatio || 1;
    const size = (13 * ratio) / scale;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate((a * Math.PI) / 180);
    ctx.beginPath();
    ctx.moveTo(size, 0);
    ctx.lineTo(-size * 0.7, size * 0.7);
    ctx.lineTo(-size * 0.3, 0);
    ctx.lineTo(-size * 0.7, -size * 0.7);
    ctx.closePath();
    ctx.fillStyle = "#f4b41a";
    ctx.strokeStyle = "#231f1a";
    ctx.lineWidth = (2 * ratio) / scale;
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}
