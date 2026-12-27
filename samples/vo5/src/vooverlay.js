/**
 * Voiceover-reactive motion-graphic layer.
 *
 * Drawn over the film (2D boards and 3D world alike) as a pure function of
 * time, from the transcript word timings (vowords.js) and the VO loudness
 * envelope (voenv.js), so the live player and the offline frame capture show
 * the same pixels:
 *   · a karaoke caption rail whose words land on the beat they are spoken
 *   · a voice-amplitude meter beside the caption, driven by real VO loudness
 *   · gold call-out chips that pop for power words (numbers, "nobody", …)
 */

const FONT = "'Inter', system-ui, sans-serif";
const INK = '#f2f5ff';
const GOLD = '#ffb43c';
const GOLD_INK = '#1a1206';
const COBALT_HI = '#8ea2ff';

const POWER = /^(?:\$?\d[\d,.]*%?|nobody'?s?|nothing|never|zero|none|dead|free|everyone|everything|forever|paid|real|people|one|two|three|four|five|six|seven|eight|nine|ten|twelve|seventeen|twenty|thirty|hundred|thousand|million|billion)$/i;

const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
const span = (x, a, b) => clamp01((x - a) / (b - a));
const easeOutCubic = (x) => 1 - Math.pow(1 - x, 3);
const easeOutBack = (x) => {
  const c = 1.7;
  return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2);
};

function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

/** Split the word stream into caption-sized phrases at pauses, full stops and length limits. */
function buildPhrases(words) {
  const out = [];
  let start = 0;
  const flush = (end) => {
    if (end > start) out.push({ i0: start, i1: end, s: words[start][1], e: words[end - 1][2] });
    start = end;
  };
  for (let i = 0; i < words.length; i++) {
    const [w, , e] = words[i];
    const count = i - start + 1;
    const gapNext = i + 1 < words.length ? words[i + 1][1] - e : 99;
    const hardStop = /[.!?]["'”’)]*$/.test(w) && count >= 2;
    if (hardStop || count >= 8 || gapNext > 0.5) flush(i + 1);
  }
  flush(words.length);
  return out;
}

export class VoOverlay {
  constructor(canvas, words, env) {
    this.cv = canvas;
    this.cv.width = 1920;
    this.cv.height = 1080;
    this.ctx = canvas.getContext('2d');
    this.words = words;
    const bin = atob(env.data);
    this.env = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) this.env[i] = bin.charCodeAt(i);
    this.fps = env.fps;
    this.phrases = buildPhrases(words);
  }

  amp(t) {
    const i = Math.floor(t * this.fps);
    return i >= 0 && i < this.env.length ? this.env[i] / 255 : 0;
  }

  phraseAt(t) {
    const ph = this.phrases;
    let lo = 0;
    let hi = ph.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (ph[mid].s - 0.12 <= t) lo = mid;
      else hi = mid - 1;
    }
    const p = ph[lo];
    return t >= p.s - 0.12 && t <= p.e + 0.3 ? p : null;
  }

  powerAt(t) {
    const ws = this.words;
    let lo = 0;
    let hi = ws.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (ws[mid][1] <= t) lo = mid;
      else hi = mid - 1;
    }
    for (let i = lo; i >= Math.max(0, lo - 5); i--) {
      const w = ws[i];
      if (t > w[2] + 0.55) break;
      if (t >= w[1] - 0.02 && POWER.test(w[0].replace(/[.,!?;:"“”]+$/g, '')) && w[0].length >= 2) return w;
    }
    return null;
  }

  draw(t) {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, 1920, 1080);
    this.drawCallout(t);
    const p = this.phraseAt(t);
    if (p) this.drawCaption(t, p);
  }

  drawCaption(t, p) {
    const ctx = this.ctx;
    const count = p.i1 - p.i0;
    // largest type size that fits the rail inside the safe width
    let size = 31;
    let widths;
    let textW;
    for (;;) {
      ctx.font = `800 ${size}px ${FONT}`;
      widths = [];
      textW = 0;
      for (let i = p.i0; i < p.i1; i++) {
        const w = ctx.measureText(this.words[i][0]).width;
        widths.push(w);
        textW += w;
      }
      textW += size * 0.34 * (count - 1);
      if (textW <= 1500 || size <= 20) break;
      size -= 1;
    }
    const gap = size * 0.34;
    const padL = 96;
    const padR = 40;
    const pillH = 72;
    const pillW = padL + textW + padR;
    const x0 = (1920 - pillW) / 2;
    const y1 = 1048;
    const y0 = y1 - pillH;

    const aIn = easeOutCubic(span(t, p.s - 0.12, p.s + 0.16));
    const aOut = 1 - span(t, p.e + 0.12, p.e + 0.3);
    const a = Math.min(1, aIn * aOut);
    if (a <= 0.01) return;

    ctx.save();
    ctx.globalAlpha = a;
    ctx.translate(0, (1 - aIn) * 12);

    roundRect(ctx, x0, y0, pillW, pillH, pillH / 2);
    ctx.fillStyle = 'rgba(7, 10, 22, 0.84)';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(140, 160, 255, 0.3)';
    ctx.stroke();

    // voice meter: four bars pulled straight from the VO loudness envelope
    const midY = y0 + pillH / 2;
    for (let i = 0; i < 4; i++) {
      const lvl = this.amp(t - (3 - i) * 0.045);
      const h = 8 + Math.pow(lvl, 1.25) * (pillH - 36);
      ctx.save();
      ctx.globalAlpha = a * (i === 3 ? 1 : 0.5 + i * 0.14);
      ctx.fillStyle = i === 3 ? GOLD : COBALT_HI;
      roundRect(ctx, x0 + 32 + i * 12, midY - h / 2, 7, h, 3.5);
      ctx.fill();
      ctx.restore();
    }

    // words land on their spoken beat; the active word turns gold and pops
    let x = x0 + padL;
    const centerY = y0 + pillH / 2;
    for (let i = p.i0; i < p.i1; i++) {
      const [w, s, e] = this.words[i];
      const wd = widths[i - p.i0];
      const k = span(t, s - 0.03, s + 0.16);
      if (k > 0) {
        const active = t >= s && t <= e + 0.07;
        const pop = active ? 0.13 * Math.max(0, 1 - (t - s) / 0.2) : 0;
        ctx.save();
        ctx.translate(x + wd / 2, centerY);
        ctx.scale(1 + pop, 1 + pop);
        ctx.font = `800 ${size}px ${FONT}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = active ? GOLD : INK;
        ctx.globalAlpha = a * (active ? 1 : 0.93) * (0.4 + 0.6 * easeOutCubic(k));
        ctx.fillText(w, 0, 2 + (1 - easeOutCubic(k)) * 9);
        ctx.restore();
      }
      x += wd + gap;
    }
    ctx.restore();
  }

  drawCallout(t) {
    const w = this.powerAt(t);
    if (!w) return;
    const text = w[0].replace(/[.,!?;:]+$/g, '').toUpperCase();
    const kin = span(t, w[1] - 0.02, w[1] + 0.2);
    const kout = 1 - span(t, w[2] + 0.32, w[2] + 0.56);
    if (kin <= 0 || kout <= 0) return;
    const ctx = this.ctx;
    const size = 56;
    ctx.save();
    ctx.font = `800 ${size}px ${FONT}`;
    const tw = ctx.measureText(text).width;
    const chipH = 74;
    const chipW = tw + 100;
    const cy = 918 - chipH / 2;
    const s = 0.55 + 0.45 * easeOutBack(kin);
    ctx.globalAlpha = Math.min(1, kin * 1.6) * kout;
    ctx.translate(960, cy + (1 - easeOutCubic(kin)) * 26);
    ctx.scale(s, s);
    ctx.shadowColor = 'rgba(255, 180, 60, 0.42)';
    ctx.shadowBlur = 34;
    roundRect(ctx, -chipW / 2, -chipH / 2, chipW, chipH, 18);
    const g = ctx.createLinearGradient(0, -chipH / 2, 0, chipH / 2);
    g.addColorStop(0, '#ffc45c');
    g.addColorStop(1, '#ff9f2e');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = GOLD_INK;
    ctx.beginPath();
    ctx.arc(-chipW / 2 + 34, 0, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = `800 ${size}px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, -chipW / 2 + 56, 4);
    ctx.restore();
  }
}
