/**
 * 2D "boards" for the full film: every beat kind and panel is drawn here onto
 * one 1920×1080 canvas as a pure function of time. The boards share the cold
 * open's palette, grain and studio lighting so the film stays one piece.
 */

import { clamp, sat, span, lerp, ease, pulse, spring, rng, roundRect, font, FONT_SANS, FONT_MONO } from './kit.js';

export const W = 1920;
export const H = 1080;

export const C = {
  bg: '#04050b',
  ink: '#f2f5ff',
  muted: '#8d97ba',
  dim: '#5a6489',
  cobalt: '#3f5cff',
  cobaltHi: '#8ea2ff',
  gold: '#ffb43c',
  danger: '#ff5163',
  ok: '#35e0a4',
  card: 'rgba(13,19,38,0.86)',
  cardHi: 'rgba(22,30,58,0.82)',
  line: 'rgba(140,160,255,0.20)',
};

/* ───────────────────────── tiny toolkit ───────────────────────── */

const hex = (h) => {
  const v = parseInt(h.slice(1), 16);
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
};
export function rgba(h, a) {
  const [r, g, b] = hex(h);
  return `rgba(${r},${g},${b},${clamp(a, 0, 1)})`;
}
const mix = (a, b, k) => {
  const A = hex(a);
  const B = hex(b);
  return `rgb(${Math.round(lerp(A[0], B[0], k))},${Math.round(lerp(A[1], B[1], k))},${Math.round(lerp(A[2], B[2], k))})`;
};
const out = (k) => ease.outCubic(sat(k));
const io = (k) => ease.inOutCubic(sat(k));
/** reveal progress of an absolute cue: 0 → 1 over `dur` seconds from `at`. */
const cue = (t, at, dur = 0.45) => out(span(t, at, at + dur));

function text(ctx, s, x, y, o = {}) {
  const { size = 40, weight = 600, color = C.ink, align = 'left', base = 'alphabetic', ls = 0, family = FONT_SANS, alpha = 1, maxW = 0 } = o;
  if (alpha <= 0.003) return 0;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = base;
  let fs = size;
  font(ctx, weight, fs, family);
  ctx.letterSpacing = `${ls}px`;
  while (maxW && ctx.measureText(s).width > maxW && fs > 12) {
    fs -= 2;
    font(ctx, weight, fs, family);
  }
  ctx.fillText(s, x, y);
  const w = ctx.measureText(s).width;
  ctx.restore();
  return w;
}

function measure(ctx, s, size, weight = 600, family = FONT_SANS, ls = 0) {
  ctx.save();
  font(ctx, weight, size, family);
  ctx.letterSpacing = `${ls}px`;
  const w = ctx.measureText(s).width;
  ctx.restore();
  return w;
}

function para(ctx, s, x, y, maxW, lh, o = {}) {
  const words = String(s).split(' ');
  let line = '';
  let yy = y;
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (measure(ctx, test, o.size || 34, o.weight || 550) > maxW && line) {
      text(ctx, line, x, yy, o);
      line = w;
      yy += lh;
    } else line = test;
  }
  if (line) text(ctx, line, x, yy, o);
  return yy;
}

/** typing reveal: substring visible between t0 and t1 */
function typer(s, t, t0, t1) {
  const k = span(t, t0, t1);
  return s.slice(0, Math.round(k * s.length));
}

function glass(ctx, x, y, w, h, o = {}) {
  const { r = 22, fill = C.card, stroke = C.line, lw = 2, glow = null, glowA = 0.5, sheen = true } = o;
  ctx.save();
  if (glow) {
    ctx.shadowColor = rgba(glow, glowA);
    ctx.shadowBlur = 42;
  }
  roundRect(ctx, x, y, w, h, r);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.lineWidth = lw;
  ctx.strokeStyle = stroke;
  ctx.stroke();
  if (sheen) {
    ctx.save();
    roundRect(ctx, x + lw, y + lw, w - lw * 2, h - lw * 2, Math.max(4, r - lw));
    ctx.clip();
    const g = ctx.createLinearGradient(0, y, 0, y + Math.min(h * 0.55, 150));
    g.addColorStop(0, 'rgba(255,255,255,0.075)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w, Math.min(h * 0.55, 150));
    ctx.restore();
  }
  ctx.restore();
}

function glowDot(ctx, x, y, r, color, a = 0.5) {
  if (a <= 0.003) return;
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, rgba(color, a));
  g.addColorStop(0.35, rgba(color, a * 0.45));
  g.addColorStop(1, rgba(color, 0));
  ctx.save();
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.restore();
}

function badge(ctx, s, x, y, o = {}) {
  const { size = 26, tone = 'gold', align = 'left', alpha = 1, weight = 700, family = FONT_MONO, ls = 2, padX = 22, h = size + 26 } = o;
  if (alpha <= 0.003) return { w: 0, h };
  const color = tone === 'gold' ? C.gold : tone === 'danger' ? C.danger : tone === 'ok' ? C.ok : tone === 'cobalt' ? C.cobaltHi : C.ink;
  const w = measure(ctx, s, size, weight, family, ls) + padX * 2 + 26;
  const x0 = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x;
  ctx.save();
  ctx.globalAlpha *= alpha;
  roundRect(ctx, x0, y - h / 2, w, h, h / 2);
  ctx.fillStyle = rgba(tone === 'ink' ? '#8ea2ff' : color, 0.1);
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = rgba(tone === 'ink' ? C.cobaltHi : color, 0.55);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x0 + padX * 0.7 + 4, y, 5, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
  text(ctx, s, x0 + padX + 8, y + size * 0.35, { size, weight, family, ls, color });
  ctx.restore();
  return { w, h };
}

function chipText(ctx, s, x, y, o = {}) {
  return badge(ctx, s, x, y, { size: 24, family: FONT_SANS, ls: 0.4, weight: 600, ...o });
}

/* ───────────────────────── line glyphs ───────────────────────── */

export function glyph(ctx, name, cx, cy, s, color, lw = 3) {
  const h = s / 2;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = lw;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const L = (a, b2, c2, d) => {
    ctx.beginPath();
    ctx.moveTo(a * h, b2 * h);
    ctx.lineTo(c2 * h, d * h);
    ctx.stroke();
  };
  const P = (pts, close = true, fill = false) => {
    ctx.beginPath();
    pts.forEach(([px, py], i) => (i ? ctx.lineTo(px * h, py * h) : ctx.moveTo(px * h, py * h)));
    if (close) ctx.closePath();
    if (fill) ctx.fill();
    else ctx.stroke();
  };
  const O = (x, y, r) => {
    ctx.beginPath();
    ctx.arc(x * h, y * h, r * h, 0, Math.PI * 2);
    ctx.stroke();
  };
  switch (name) {
    case 'check':
      P([[-0.65, 0.08], [-0.18, 0.55], [0.72, -0.5]], false);
      break;
    case 'x':
      L(-0.55, -0.55, 0.55, 0.55);
      L(0.55, -0.55, -0.55, 0.55);
      break;
    case 'bolt':
      P([[0.12, -0.95], [-0.55, 0.08], [-0.05, 0.08], [-0.15, 0.95], [0.58, -0.12], [0.06, -0.12]], true, true);
      break;
    case 'db':
      ctx.beginPath();
      ctx.ellipse(0, -0.52 * h, 0.68 * h, 0.26 * h, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-0.68 * h, -0.52 * h);
      ctx.lineTo(-0.68 * h, 0.5 * h);
      ctx.moveTo(0.68 * h, -0.52 * h);
      ctx.lineTo(0.68 * h, 0.5 * h);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(0, 0.5 * h, 0.68 * h, 0.26 * h, 0, 0, Math.PI);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(0, 0, 0.68 * h, 0.24 * h, 0, 0, Math.PI);
      ctx.stroke();
      break;
    case 'lock':
      roundRect(ctx, -0.58 * h, -0.12 * h, 1.16 * h, 0.9 * h, 0.18 * h);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, -0.14 * h, 0.38 * h, Math.PI, 0);
      ctx.stroke();
      break;
    case 'bell':
      P([[-0.55, 0.38], [-0.45, 0.1], [-0.45, -0.15], [-0.25, -0.5], [0, -0.56], [0.25, -0.5], [0.45, -0.15], [0.45, 0.1], [0.55, 0.38]], false);
      L(-0.68, 0.38, 0.68, 0.38);
      ctx.beginPath();
      ctx.arc(0, 0.52 * h, 0.14 * h, 0, Math.PI);
      ctx.stroke();
      break;
    case 'chart':
      L(-0.78, -0.75, -0.78, 0.75);
      L(-0.78, 0.75, 0.82, 0.75);
      P([[-0.55, 0.35], [-0.15, -0.1], [0.18, 0.18], [0.62, -0.48]], false);
      break;
    case 'gear':
      O(0, 0, 0.38);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        L(Math.cos(a) * 0.56, Math.sin(a) * 0.56, Math.cos(a) * 0.8, Math.sin(a) * 0.8);
      }
      break;
    case 'toggle':
      roundRect(ctx, -0.85 * h, -0.42 * h, 1.7 * h, 0.84 * h, 0.42 * h);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0.38 * h, 0, 0.24 * h, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'code':
      P([[-0.3, -0.48], [-0.82, 0], [-0.3, 0.48]], false);
      P([[0.3, -0.48], [0.82, 0], [0.3, 0.48]], false);
      L(0.16, -0.72, -0.16, 0.72);
      break;
    case 'bug':
      ctx.beginPath();
      ctx.ellipse(0, 0.1 * h, 0.42 * h, 0.56 * h, 0, 0, Math.PI * 2);
      ctx.stroke();
      L(-0.42, -0.18, -0.72, -0.42);
      L(0.42, -0.18, 0.72, -0.42);
      L(-0.44, 0.12, -0.78, 0.12);
      L(0.44, 0.12, 0.78, 0.12);
      L(-0.42, 0.42, -0.72, 0.66);
      L(0.42, 0.42, 0.72, 0.66);
      break;
    case 'term':
      roundRect(ctx, -0.85 * h, -0.65 * h, 1.7 * h, 1.3 * h, 0.16 * h);
      ctx.stroke();
      P([[-0.48, -0.18], [-0.14, 0.08], [-0.48, 0.34]], false);
      L(0.02, 0.34, 0.44, 0.34);
      break;
    case 'cube':
      P([[-0.7, -0.35], [0, -0.78], [0.7, -0.35], [0.7, 0.35], [0, 0.78], [-0.7, 0.35]]);
      P([[-0.7, -0.35], [0, 0.05], [0.7, -0.35]], false);
      L(0, 0.05, 0, 0.78);
      break;
    case 'clock':
      O(0, 0, 0.76);
      P([[0, -0.45], [0, 0], [0.36, 0.2]], false);
      break;
    case 'user':
      O(0, -0.36, 0.32);
      ctx.beginPath();
      ctx.arc(0, 0.72 * h, 0.56 * h, Math.PI * 1.08, Math.PI * 1.92);
      ctx.stroke();
      break;
    case 'cursor':
      P([[-0.48, -0.82], [-0.48, 0.58], [-0.1, 0.24], [0.2, 0.86], [0.48, 0.72], [0.16, 0.12], [0.66, 0.06]], true, true);
      break;
    case 'layers':
      P([[-0.82, -0.3], [0, -0.74], [0.82, -0.3], [0, 0.12]]);
      P([[-0.82, 0.1], [0, 0.52], [0.82, 0.1]], false);
      P([[-0.82, 0.44], [0, 0.86], [0.82, 0.44]], false);
      break;
    case 'shield':
      P([[0, -0.8], [0.62, -0.52], [0.62, 0.08], [0, 0.8], [-0.62, 0.08], [-0.62, -0.52]]);
      P([[-0.24, -0.02], [0, 0.22], [0.3, -0.2]], false);
      break;
    case 'spark':
      P([[0, -0.9], [0.2, -0.2], [0.9, 0], [0.2, 0.2], [0, 0.9], [-0.2, 0.2], [-0.9, 0], [-0.2, -0.2]], true, true);
      break;
    case 'doc':
      roundRect(ctx, -0.6 * h, -0.8 * h, 1.2 * h, 1.6 * h, 0.14 * h);
      ctx.stroke();
      L(-0.32, -0.35, 0.32, -0.35);
      L(-0.32, 0, 0.32, 0);
      L(-0.32, 0.35, 0.1, 0.35);
      break;
    case 'play':
      P([[-0.5, -0.68], [0.72, 0], [-0.5, 0.68]], true, true);
      break;
    case 'arrow':
      L(-0.8, 0, 0.78, 0);
      P([[0.32, -0.42], [0.8, 0], [0.32, 0.42]], false);
      break;
    case 'plug':
      L(-0.22, -0.85, -0.22, -0.34);
      L(0.22, -0.85, 0.22, -0.34);
      roundRect(ctx, -0.46 * h, -0.34 * h, 0.92 * h, 0.56 * h, 0.12 * h);
      ctx.stroke();
      L(0, 0.22, 0, 0.86);
      break;
    case 'card':
      roundRect(ctx, -0.85 * h, -0.55 * h, 1.7 * h, 1.1 * h, 0.16 * h);
      ctx.stroke();
      L(-0.85, -0.16, 0.85, -0.16);
      break;
    case 'cliff':
      P([[-0.85, 0.68], [-0.15, 0.68], [-0.02, -0.6], [0.3, -0.6], [0.42, 0.68], [0.85, 0.68]], true, true);
      break;
    case 'rocket':
      P([[0, -0.86], [0.34, -0.4], [0.38, 0.2], [0.2, 0.46], [-0.2, 0.46], [-0.38, 0.2], [-0.34, -0.4]]);
      P([[-0.36, 0.12], [-0.74, 0.5], [-0.34, 0.46]], true, true);
      P([[0.36, 0.12], [0.74, 0.5], [0.34, 0.46]], true, true);
      O(0, -0.2, 0.14);
      break;
    default:
      O(0, 0, 0.6);
  }
  ctx.restore();
}

/* ───────────────────────── background + chrome ───────────────────────── */

const DUST = (() => {
  const r = rng(20261227);
  return Array.from({ length: 84 }, (_, i) => ({
    x: r(),
    y: r(),
    s: 0.6 + r() * 1.9,
    v: 0.006 + r() * 0.02,
    a: 0.1 + r() * 0.32,
    ph: r() * Math.PI * 2,
    big: i < 9,
    br: 40 + r() * 90,
  }));
})();

let bgStatic = null;
function buildBg() {
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const c = cv.getContext('2d');
  const g = c.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#04050d');
  g.addColorStop(0.55, '#070b1c');
  g.addColorStop(1, '#03040a');
  c.fillStyle = g;
  c.fillRect(0, 0, W, H);

  // faint perspective floor lines converging on the horizon
  c.save();
  const hy = 742;
  for (let i = -14; i <= 14; i++) {
    const x = 960 + i * 96;
    const lg = c.createLinearGradient(0, hy, 0, H);
    lg.addColorStop(0, 'rgba(140,160,255,0)');
    lg.addColorStop(0.25, 'rgba(140,160,255,0.07)');
    lg.addColorStop(1, 'rgba(140,160,255,0.015)');
    c.strokeStyle = lg;
    c.lineWidth = 1.5;
    c.beginPath();
    c.moveTo(960 + (x - 960) * 0.32, hy);
    c.lineTo(960 + (x - 960) * 2.6, H + 40);
    c.stroke();
  }
  for (let i = 0; i < 7; i++) {
    const y = hy + Math.pow(i / 6, 2.1) * 360 + 6;
    c.strokeStyle = `rgba(140,160,255,${0.015 + i * 0.012})`;
    c.lineWidth = 1.5;
    c.beginPath();
    c.moveTo(0, y);
    c.lineTo(W, y);
    c.stroke();
  }
  c.restore();

  // horizon glow
  let hg = c.createLinearGradient(0, hy - 120, 0, hy + 160);
  hg.addColorStop(0, 'rgba(63,92,255,0)');
  hg.addColorStop(0.5, 'rgba(63,92,255,0.14)');
  hg.addColorStop(1, 'rgba(63,92,255,0)');
  c.fillStyle = hg;
  c.fillRect(0, hy - 120, W, 280);
  bgStatic = cv;
}

export function drawBg(ctx, t, tone = 'calm') {
  if (!bgStatic) buildBg();
  ctx.drawImage(bgStatic, 0, 0);
  const accent = tone === 'danger' ? C.danger : tone === 'gold' ? C.gold : tone === 'warm' ? '#ff9a3c' : C.cobalt;
  const breathe = 0.75 + 0.25 * Math.sin(t * 0.55);
  glowDot(ctx, 960, 790, 900, accent, 0.11 * breathe);
  glowDot(ctx, 260, 190, 620, C.cobalt, 0.1);
  glowDot(ctx, 1700, 880, 620, tone === 'danger' ? C.danger : C.gold, 0.05 * breathe);

  for (const p of DUST) {
    const yy = (((p.y - t * p.v * 0.22) % 1) + 1) % 1;
    const xx = p.x + Math.sin(t * 0.22 + p.ph) * 0.012;
    const y = yy * H;
    const x = xx * W;
    if (p.big) glowDot(ctx, x, y, p.br, p.ph > Math.PI ? C.cobaltHi : C.gold, 0.035);
    else {
      ctx.fillStyle = `rgba(190,205,255,${p.a * (0.65 + 0.35 * Math.sin(t * 0.9 + p.ph))})`;
      ctx.beginPath();
      ctx.arc(x, y, p.s, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

export function drawChrome(ctx, t, beat, chapter, total) {
  // film progress along the very top edge
  const p = clamp(t / total, 0, 1);
  ctx.fillStyle = 'rgba(140,160,255,0.14)';
  ctx.fillRect(0, 0, W, 5);
  const fg = ctx.createLinearGradient(0, 0, W, 0);
  fg.addColorStop(0, C.cobalt);
  fg.addColorStop(0.72, C.cobaltHi);
  fg.addColorStop(1, C.gold);
  ctx.fillStyle = fg;
  ctx.fillRect(0, 0, W * p, 5);
  glowDot(ctx, W * p, 2, 26, C.gold, 0.8);

  // kicker
  const tone = beat.danger ? C.danger : C.gold;
  const kA = span(t, beat.t0 + 0.05, beat.t0 + 0.45);
  glowDot(ctx, 104, 86, 22, tone, 0.8 * kA);
  ctx.save();
  ctx.globalAlpha = kA;
  ctx.fillStyle = tone;
  ctx.beginPath();
  ctx.arc(104, 86, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  if (beat.kicker) {
    text(ctx, beat.kicker.toUpperCase(), 126, 94, {
      size: 23,
      weight: 600,
      family: FONT_MONO,
      ls: 4.5,
      color: C.muted,
      alpha: kA,
    });
  }

  // chapter + timecode
  text(ctx, chapter.name.toUpperCase(), W - 96, 90, { size: 20, weight: 600, family: FONT_MONO, ls: 3.5, color: C.dim, align: 'right', alpha: 0.95 });
  const fmt = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  text(ctx, `${fmt(t)} / ${fmt(total)}`, W - 96, 122, { size: 19, weight: 500, family: FONT_MONO, ls: 2, color: C.dim, align: 'right', alpha: 0.8 });

  // sponsor chip
  if (beat.brandChip) {
    const w = 196;
    const x = W / 2 - w / 2;
    glass(ctx, x, 60, w, 52, { r: 26, fill: 'rgba(30,22,8,0.62)', stroke: rgba(C.gold, 0.55) });
    glowDot(ctx, x + 30, 86, 16, C.gold, 0.9);
    ctx.fillStyle = C.gold;
    ctx.beginPath();
    ctx.arc(x + 30, 86, 5, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, beat.brandChip, x + 48, 94, { size: 25, weight: 700, color: C.ink, ls: 0.4 });
  }
}

/* ───────────────────────── kinds ───────────────────────── */

function dTitle(ctx, beat, t) {
  const k = out(span(t, beat.t0 + 0.1, beat.t0 + 1.1));
  // ghost numeral
  text(ctx, beat.n, W - 120, 990, { size: 330, weight: 800, color: rgba(C.cobaltHi, 0.09), align: 'right', alpha: k });
  const lines = beat.title.split('\n');
  const size = 138;
  const lh = size * 1.06;
  const total = lines.length * lh;
  const top = 566 - total / 2;
  text(ctx, `ACT ${beat.n === '01' ? 'ONE' : beat.n === '02' ? 'TWO' : beat.n === '03' ? 'THREE' : 'FOUR'}`, 140, top - 96, {
    size: 34,
    weight: 700,
    family: FONT_MONO,
    ls: 12,
    color: C.gold,
    alpha: k,
  });
  lines.forEach((ln, i) => {
    const kk = out(span(t, beat.t0 + 0.22 + i * 0.16, beat.t0 + 0.95 + i * 0.16));
    text(ctx, ln, 138, top + size * 0.82 + i * lh + (1 - kk) * 34, { size, weight: 800, color: C.ink, alpha: kk, ls: -2.5 });
  });
  // rule
  const rk = io(span(t, beat.t0 + 0.6, beat.t0 + 1.5));
  const ry = top + total + 46;
  const rg = ctx.createLinearGradient(140, 0, 140 + 520, 0);
  rg.addColorStop(0, C.gold);
  rg.addColorStop(1, rgba(C.gold, 0));
  ctx.fillStyle = rg;
  ctx.fillRect(140, ry, 520 * rk, 5);
  text(ctx, `CHAPTER ${beat.n} OF 04`, 140 + 560, ry + 10, { size: 22, weight: 600, family: FONT_MONO, ls: 4, color: C.dim, alpha: rk });
}

function dWords(ctx, beat, t) {
  const dur = beat.t1 - beat.t0;
  const lines = beat.lines;
  const hasFoot = !!(beat.tag || beat.after);
  const maxW = 1640;
  // fit size so every line fits
  let size = 112;
  for (const ln of lines) {
    let s = Math.min(size, 132);
    while (s > 40 && measure(ctx, ln.s, s, 800, FONT_SANS, -2) > maxW) s -= 4;
    size = Math.min(size, s);
  }
  const lhPx = size * 1.18;
  const blockH = (lines.length - 1) * lhPx + size;
  const cy = hasFoot ? 470 : 545;
  const y0 = cy - blockH / 2 + size * 0.82;
  let lastBottom = y0;
  lines.forEach((ln, i) => {
    const base = y0 + i * lhPx;
    lastBottom = base;
    const words = ln.s.split(' ');
    const lineStart = beat.t0 + 0.24 + (dur * 0.22 * i) / lines.length;
    const spanW = Math.min(0.11, 0.85 / Math.max(1, words.length - 1));
    let x = 136;
    const color = ln.tone === 'gold' ? C.gold : ln.tone === 'danger' ? C.danger : C.ink;
    const strikeK = ln.strike ? io(span(t, beat.t0 + 1.15, beat.t0 + 1.75)) : 0;
    const dimmed = strikeK > 0 ? lerp(1, 0.5, strikeK) : 1;
    let lineW = 0;
    words.forEach((wd, wi) => {
      const k = out(span(t, lineStart + wi * spanW, lineStart + wi * spanW + 0.5));
      const ww = text(ctx, wd, x, base + (1 - k) * 36, { size, weight: 800, color, alpha: k * dimmed, ls: -2 });
      lineW += ww + measure(ctx, ' ', size, 800);
      x += ww + measure(ctx, ' ', size, 800, FONT_SANS, -2);
    });
    if (ln.strike) {
      ctx.save();
      ctx.strokeStyle = C.danger;
      ctx.lineWidth = Math.max(6, size * 0.07);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(136, base - size * 0.3);
      ctx.lineTo(136 + (lineW + 8) * strikeK, base - size * 0.3 - strikeK * 6);
      ctx.stroke();
      ctx.restore();
    }
  });

  let footY = Math.max(lastBottom + size * 0.45 + 72, 720);
  if (beat.tag) {
    const at = beat.tag.at;
    const k = out(span(t, at, at + 0.34));
    const tone = beat.tag.tone || 'gold';
    const pop = lerp(1.4, 1, ease.outCubic(k));
    const fs = 46;
    const tw = measure(ctx, beat.tag.s, fs, 800, FONT_SANS, 0);
    ctx.save();
    ctx.translate(150, footY + 30);
    ctx.rotate(-0.022);
    ctx.scale(pop, pop);
    ctx.globalAlpha = k;
    const col = tone === 'danger' ? C.danger : C.gold;
    roundRect(ctx, -6, -fs * 0.78, tw + 64, fs * 1.56, 18);
    ctx.fillStyle = rgba(col, 0.12);
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = rgba(col, 0.7);
    ctx.stroke();
    glowDot(ctx, 22, -fs * 0.02, 26, col, 0.9);
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(22, -fs * 0.02, 7, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, beat.tag.s, 46, fs * 0.34, { size: fs, weight: 800, color: col, ls: -0.5 });
    ctx.restore();
  }
  if (beat.after) {
    const k = out(span(t, beat.after.at, beat.after.at + 0.5));
    if (k > 0) {
      const y = footY - 6;
      ctx.save();
      ctx.globalAlpha = k;
      ctx.translate(0, (1 - k) * 26);
      const bw = 1180;
      glass(ctx, 138, y, bw, 128, { r: 22, fill: 'rgba(16,22,44,0.9)', stroke: rgba(C.cobaltHi, 0.32) });
      text(ctx, beat.after.label.toUpperCase(), 178, y + 42, { size: 20, weight: 700, family: FONT_MONO, ls: 4, color: C.gold });
      text(ctx, beat.after.s, 178, y + 96, { size: 46, weight: 650, color: C.ink, maxW: bw - 80 });
      ctx.restore();
    }
  }
}

function dChips(ctx, beat, t) {
  const items = beat.items;
  const cols = beat.cols || (items.length <= 2 ? 1 : 2);
  const compact = !!beat.compact;
  const rows = Math.ceil(items.length / cols);
  const gapX = cols >= 5 ? 24 : 28;
  const totalW = 1660;
  const cw = (totalW - gapX * (cols - 1)) / cols;
  const ch = compact ? (cols >= 5 ? 300 : 252) : cols === 1 ? 140 : 168;
  const gapY = 26;
  const blockH = rows * ch + (rows - 1) * gapY;
  const hasFoot = !!beat.footer;
  const y0 = (hasFoot ? 505 : 540) - blockH / 2;
  items.forEach((it, i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = 130 + col * (cw + gapX);
    const y = y0 + row * (ch + gapY);
    const k = out(span(t, beat.t0 + (it.at || 0), beat.t0 + (it.at || 0) + 0.5));
    if (k <= 0) return;
    const tone = it.state === 'bad' || it.state === 'strike' ? C.danger : it.state === 'ok' ? C.ok : C.cobaltHi;
    const strikeK = it.state === 'strike' ? io(span(t, beat.t0 + (it.at || 0) + 0.65, beat.t0 + (it.at || 0) + 1.15)) : 0;
    ctx.save();
    ctx.globalAlpha = k * lerp(1, 0.66, strikeK);
    ctx.translate(0, (1 - k) * 34);
    glass(ctx, x, y, cw, ch, { r: 24, stroke: strikeK > 0.5 ? rgba(C.danger, 0.35) : C.line });
    if (compact) {
      const gs = cols >= 5 ? 76 : 92;
      const gx = x + 34;
      const gy = y + 34;
      roundRect(ctx, gx, gy, gs, gs, 20);
      ctx.fillStyle = rgba(tone, 0.14);
      ctx.fill();
      glyph(ctx, it.glyph || 'spark', gx + gs / 2, gy + gs / 2, gs * 0.52, tone, 3.4);
      const lsize = cols >= 5 ? 31 : 36;
      text(ctx, it.label, x + 34, y + gs + 34 + 44, { size: lsize, weight: 750, color: C.ink, maxW: cw - 68 });
      text(ctx, it.sub, x + 34, y + gs + 34 + 86, { size: cols >= 5 ? 19 : 22, weight: 500, family: FONT_MONO, color: C.muted, maxW: cw - 68 });
      if (it.state === 'bad') {
        const bx = x + cw - 46;
        const by = y + 46;
        ctx.strokeStyle = rgba(C.danger, 0.85);
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(bx, by, 20, 0, Math.PI * 2);
        ctx.stroke();
        glyph(ctx, 'x', bx, by, 20, C.danger, 3.2);
      } else if (it.state === 'ok') {
        const bx = x + cw - 46;
        const by = y + 46;
        ctx.strokeStyle = rgba(C.ok, 0.8);
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(bx, by, 20, 0, Math.PI * 2);
        ctx.stroke();
        glyph(ctx, 'check', bx, by, 20, C.ok, 3.2);
      }
    } else {
      const gs = 78;
      const gx = x + 30;
      const gy = y + ch / 2 - gs / 2;
      roundRect(ctx, gx, gy, gs, gs, 18);
      ctx.fillStyle = rgba(tone, 0.14);
      ctx.fill();
      glyph(ctx, it.glyph || 'spark', gx + gs / 2, gy + gs / 2, gs * 0.5, tone, 3.4);
      text(ctx, it.label, x + 134, y + ch / 2 + 2 + (it.sub ? -6 : 12), { size: 36, weight: 700, color: C.ink, maxW: cw - 260 });
      if (it.sub) text(ctx, it.sub, x + 134, y + ch / 2 + 34, { size: 21, weight: 500, family: FONT_MONO, color: C.muted, maxW: cw - 260 });
      if (strikeK > 0) {
        const lw = measure(ctx, it.label, 36, 700);
        ctx.strokeStyle = C.danger;
        ctx.lineWidth = 5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(x + 134, y + ch / 2 - 6);
        ctx.lineTo(x + 134 + Math.min(lw, cw - 260) * strikeK, y + ch / 2 - 6);
        ctx.stroke();
      }
      const sx = x + cw - 60;
      const sy = y + ch / 2;
      if (it.state === 'bad' || it.state === 'strike') {
        ctx.strokeStyle = rgba(C.danger, 0.8);
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(sx, sy, 22, 0, Math.PI * 2);
        ctx.stroke();
        glyph(ctx, 'x', sx, sy, 22, C.danger, 3.4);
      } else if (it.state === 'ok') {
        ctx.strokeStyle = rgba(C.ok, 0.8);
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(sx, sy, 22, 0, Math.PI * 2);
        ctx.stroke();
        glyph(ctx, 'check', sx, sy, 22, C.ok, 3.4);
      }
    }
    ctx.restore();
  });
  if (beat.footer) {
    const k = out(span(t, beat.footerAt ?? beat.t0 + 1.5, (beat.footerAt ?? beat.t0 + 1.5) + 0.5));
    text(ctx, beat.footer, W / 2, 935, { size: 36, weight: 550, color: C.muted, align: 'center', alpha: k, maxW: 1600 });
  }
}

function dStats(ctx, beat, t) {
  const n = beat.stats.length;
  const cols = n === 1 ? [960] : n === 2 ? [580, 1340] : [470, 960, 1450];
  const vsize = n === 1 ? 300 : 210;
  beat.stats.forEach((st, i) => {
    const cx = cols[i];
    const k = out(span(t, beat.t0 + 0.25 + i * 0.22, beat.t0 + 1.0 + i * 0.22));
    const count = ease.outExpo(span(t, beat.t0 + 0.3 + i * 0.22, beat.t0 + 1.3 + i * 0.22));
    const val = Math.round(st.value * count);
    const tone = st.tone === 'danger' ? C.danger : st.tone === 'gold' ? C.gold : C.ink;
    const cy = n === 1 ? 520 : 505;
    glowDot(ctx, cx, cy - 40, 360, tone === C.ink ? C.cobalt : tone, 0.1 * k);
    const s = `${st.prefix || ''}${val}${st.suffix || ''}`;
    text(ctx, s, cx, cy + vsize * 0.2, { size: vsize, weight: 800, color: tone, align: 'center', alpha: k, ls: -4 });
    text(ctx, st.label.toUpperCase(), cx, cy + vsize * 0.2 + 76, { size: 28, weight: 600, family: FONT_MONO, ls: 4, color: C.muted, align: 'center', alpha: k });
    if (i < n - 1) {
      ctx.fillStyle = 'rgba(140,160,255,0.16)';
      ctx.fillRect((cols[i] + cols[i + 1]) / 2 - 1, 320, 2, 400);
    }
  });
  if (beat.footer) {
    const at = beat.footerAt ?? beat.t0 + 2;
    const k = out(span(t, at, at + 0.5));
    text(ctx, beat.footer, 960, 915, { size: 40, weight: 550, color: beat.danger ? C.danger : C.muted, align: 'center', alpha: k, maxW: 1620 });
  }
}

function dBars(ctx, beat, t) {
  const rows = beat.rows;
  const n = rows.length;
  const rowH = n === 1 ? 250 : 196;
  const blockH = n * rowH;
  const y0 = (n === 1 ? 520 : 530) - blockH / 2 + 24;
  rows.forEach((r, i) => {
    const y = y0 + i * rowH;
    const k = out(span(t, beat.t0 + 0.25 + i * 0.3, beat.t0 + 0.85 + i * 0.3));
    if (k <= 0) return;
    const tone = r.tone === 'danger' ? C.danger : r.tone === 'gold' ? C.gold : C.cobaltHi;
    const fill = io(span(t, beat.t0 + 0.45 + i * 0.3, beat.t0 + 1.55 + i * 0.3));
    ctx.save();
    ctx.globalAlpha = k;
    ctx.translate(0, (1 - k) * 28);
    const lsize = n === 1 ? 40 : 34;
    text(ctx, r.label, 140, y + 18, { size: lsize, weight: 700, color: C.ink, maxW: 1100 });
    if (r.note) text(ctx, r.note, 140, y + 58, { size: 23, weight: 500, family: FONT_MONO, color: C.muted });
    text(ctx, `${Math.round(r.pct * fill)}%`, 1780, y + 44, { size: n === 1 ? 96 : 80, weight: 800, color: tone, align: 'right', ls: -2 });
    const bx = 140;
    const bw = 1640;
    const by = y + 86;
    const bh = n === 1 ? 34 : 28;
    roundRect(ctx, bx, by, bw, bh, bh / 2);
    ctx.fillStyle = 'rgba(140,160,255,0.10)';
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = 'rgba(140,160,255,0.16)';
    ctx.stroke();
    for (let s = 1; s < 10; s++) {
      ctx.fillStyle = 'rgba(140,160,255,0.12)';
      ctx.fillRect(bx + (bw * s) / 10 - 1, by + 3, 2, bh - 6);
    }
    const fw = Math.max(bh, bw * (r.pct / 100) * fill);
    const g = ctx.createLinearGradient(bx, 0, bx + fw, 0);
    g.addColorStop(0, rgba(tone, 0.55));
    g.addColorStop(1, tone);
    roundRect(ctx, bx, by, fw, bh, bh / 2);
    ctx.fillStyle = g;
    ctx.fill();
    glowDot(ctx, bx + fw, by + bh / 2, 54, tone, 0.65 * fill);
    // end cap
    ctx.fillStyle = '#fff';
    ctx.globalAlpha = k * 0.9 * fill;
    ctx.beginPath();
    ctx.arc(bx + fw - 2, by + bh / 2, bh * 0.16, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });
  if (beat.footer) {
    const at = beat.footerAt ?? beat.t0 + 2;
    const fk = out(span(t, at, at + 0.5));
    text(ctx, beat.footer, 960, n === 1 ? 760 : 930, { size: 34, weight: 550, color: C.muted, align: 'center', alpha: fk, maxW: 1620 });
  }
}

function dSteps(ctx, beat, t) {
  const steps = beat.steps;
  const n = steps.length;
  const forced = beat.cols;
  const cols = forced || n;
  const rows = Math.ceil(n / cols);
  const gap = 34;
  const totalW = 1660;
  const cw = (totalW - gap * (cols - 1)) / cols;
  const ch = n === 2 ? 340 : n === 4 ? 430 : 360;
  const gapY = 30;
  const blockH = rows * ch + (rows - 1) * gapY;
  const y0 = 545 - blockH / 2;
  steps.forEach((st, i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = 130 + col * (cw + gap);
    const y = y0 + row * (ch + gapY);
    const at = beat.t0 + 0.3 + i * (Math.min(0.55, ((beat.t1 - beat.t0) * 0.45) / n));
    const k = span(t, at, at + 0.55);
    if (k <= 0) return;
    const e = out(k);
    const tone = st.tone === 'gold' ? C.gold : st.tone === 'danger' ? C.danger : C.cobaltHi;
    ctx.save();
    ctx.globalAlpha = sat(k * 1.6);
    ctx.translate(0, (1 - e) * 56);
    glass(ctx, x, y, cw, ch, { r: 26, stroke: st.tone === 'gold' ? rgba(C.gold, 0.45) : C.line, glow: st.tone === 'gold' ? C.gold : null, glowA: 0.22 });
    text(ctx, String(i + 1).padStart(2, '0'), x + 36, y + 62, { size: 26, weight: 700, family: FONT_MONO, ls: 3, color: tone });
    const gs = 84;
    roundRect(ctx, x + 36, y + 86, gs, gs, 20);
    ctx.fillStyle = rgba(tone, 0.15);
    ctx.fill();
    glyph(ctx, st.glyph, x + 36 + gs / 2, y + 86 + gs / 2, gs * 0.52, tone, 3.6);
    const lsize = cols >= 4 ? 34 : 40;
    const ly = y + 86 + gs + 62;
    const end = para(ctx, st.label, x + 36, ly, cw - 72, lsize * 1.16, { size: lsize, weight: 750, color: C.ink });
    text(ctx, st.sub, x + 36, Math.min(y + ch - 36, end + 47), { size: 23, weight: 500, family: FONT_MONO, color: C.muted, maxW: cw - 72 });
    ctx.restore();
    // connector arrow to next step in the same row
    if (col < cols - 1 && i < n - 1) {
      const ak = out(span(t, at + 0.35, at + 0.8));
      if (ak > 0) {
        const ax = x + cw + 6;
        const ay = y + ch / 2;
        ctx.save();
        ctx.globalAlpha = ak;
        ctx.strokeStyle = rgba(C.cobaltHi, 0.55);
        ctx.lineWidth = 3;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(ax - 4, ay);
        ctx.lineTo(ax + (gap - 14) * ak, ay);
        ctx.stroke();
        const sweep = (t * 0.9 + i * 0.3) % 1;
        glowDot(ctx, ax + (gap - 14) * sweep, ay, 14, C.gold, 0.9 * ak);
        ctx.restore();
      }
    }
  });
}

function dLoop(ctx, beat, t) {
  const dur = beat.t1 - beat.t0;
  const cx = 960;
  const cy = 582;
  const R = 288;
  const RL = 452;
  const labs = beat.labs;
  const n = labs.length;
  const local = t - beat.t0;
  const a0 = -Math.PI / 2;
  const turn = (local / dur) * (beat.laps || 2) * Math.PI * 2;
  const head = a0 + turn;
  const danger = !!beat.center2 && t >= beat.center2At;

  // track
  ctx.save();
  ctx.lineWidth = 30;
  ctx.strokeStyle = 'rgba(140,160,255,0.10)';
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 26;
  ctx.lineCap = 'round';
  ctx.strokeStyle = rgba(danger ? C.danger : C.cobalt, 0.9);
  glowDot(ctx, cx + Math.cos(head) * R, cy + Math.sin(head) * R, 90, danger ? C.danger : C.gold, 0.55);
  ctx.beginPath();
  ctx.arc(cx, cy, R, a0, head);
  ctx.stroke();
  ctx.strokeStyle = rgba(C.cobaltHi, 0.65);
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(cx, cy, R + 22, a0, head);
  ctx.stroke();
  // ticks
  for (let i = 0; i < n; i++) {
    const a = a0 + (i / n) * Math.PI * 2;
    ctx.strokeStyle = 'rgba(160,178,255,0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * (R + 36), cy + Math.sin(a) * (R + 36));
    ctx.lineTo(cx + Math.cos(a) * (R + 58), cy + Math.sin(a) * (R + 58));
    ctx.stroke();
  }
  // head dot
  ctx.fillStyle = danger ? C.danger : C.gold;
  ctx.beginPath();
  ctx.arc(cx + Math.cos(head) * R, cy + Math.sin(head) * R, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // labels
  labs.forEach((lab, i) => {
    const a = a0 + (i / n) * Math.PI * 2;
    const lx = cx + Math.cos(a) * RL;
    const ly = cy + Math.sin(a) * RL;
    const near = Math.abs(Math.atan2(Math.sin(head - a), Math.cos(head - a))) < (Math.PI / n) * 0.9;
    const k = out(span(t, beat.t0 + 0.3 + i * 0.12, beat.t0 + 0.8 + i * 0.12));
    if (k <= 0) return;
    const fs = 30;
    const tw = measure(ctx, lab, fs, 650);
    const bw = tw + 58;
    ctx.save();
    ctx.globalAlpha = k * (near ? 1 : 0.62);
    ctx.translate(lx, ly);
    ctx.scale(lerp(0.92, 1, k) * (near ? 1.07 : 1), lerp(0.92, 1, k) * (near ? 1.07 : 1));
    roundRect(ctx, -bw / 2, -32, bw, 64, 32);
    ctx.fillStyle = near ? rgba(C.gold, 0.14) : 'rgba(13,19,38,0.9)';
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = near ? rgba(C.gold, 0.8) : C.line;
    ctx.stroke();
    text(ctx, lab, 0, 11, { size: fs, weight: 650, color: near ? C.ink : C.muted, align: 'center' });
    ctx.restore();
  });

  // center
  const cw = 404;
  const chh = 220;
  glass(ctx, cx - cw / 2, cy - chh / 2, cw, chh, { r: 30, stroke: danger ? rgba(C.danger, 0.6) : rgba(C.cobaltHi, 0.4), fill: 'rgba(10,15,32,0.92)' });
  const drawCenter = (s, alpha, color) => {
    const ln = s.split('\n');
    ln.forEach((l, i) => {
      text(ctx, l, cx, cy - ((ln.length - 1) * 30) + i * 62 + 20, { size: 56, weight: 800, ls: 3, color, align: 'center', alpha });
    });
  };
  const kIn = out(span(t, beat.t0 + 0.2, beat.t0 + 0.7));
  if (!beat.center2) drawCenter(beat.center, kIn, C.ink);
  else {
    const k2 = out(span(t, beat.center2At, beat.center2At + 0.45));
    drawCenter(beat.center, kIn * (1 - k2), C.ink);
    if (k2 > 0) drawCenter(beat.center2, k2, C.danger);
  }
}

function dStack(ctx, beat, t) {
  const base = beat.base || 'platform';
  const cx = 960;
  const plinthY = 852;
  const tiles = beat.tiles;
  const shown = tiles.filter((tl) => t >= tl.at).length;
  const wob = beat.wobble ? 1 : 0;

  if (base === 'clock') {
    // big ticking clock behind the stack
    const cyc = 690;
    ctx.save();
    glowDot(ctx, cx, cyc, 330, C.gold, 0.08);
    ctx.beginPath();
    ctx.arc(cx, cyc, 268, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(12,18,36,0.8)';
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(140,160,255,0.28)';
    ctx.stroke();
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const big = i % 3 === 0;
      ctx.strokeStyle = big ? rgba(C.gold, 0.75) : 'rgba(160,178,255,0.35)';
      ctx.lineWidth = big ? 5 : 2.5;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * (big ? 226 : 234), cyc + Math.sin(a) * (big ? 226 : 234));
      ctx.lineTo(cx + Math.cos(a) * 252, cyc + Math.sin(a) * 252);
      ctx.stroke();
    }
    // hands: second hand sweeps once every 5 s
    const ha = (t * 0.42) % (Math.PI * 2);
    ctx.strokeStyle = rgba(C.cobaltHi, 0.55);
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx, cyc);
    ctx.lineTo(cx + Math.cos(ha) * 120, cyc + Math.sin(ha) * 120);
    ctx.stroke();
    ctx.strokeStyle = C.gold;
    ctx.lineWidth = 4;
    const tickSec = Math.floor(t * 1.6) / 1.6 * 1.6;
    const sa = tickSec * 1.05;
    ctx.beginPath();
    ctx.moveTo(cx, cyc);
    ctx.lineTo(cx + Math.cos(sa) * 200, cyc + Math.sin(sa) * 200);
    ctx.stroke();
    ctx.fillStyle = C.ink;
    ctx.beginPath();
    ctx.arc(cx, cyc, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else {
    // plinth
    const pw = 760;
    glass(ctx, cx - pw / 2, plinthY, pw, 54, { r: 16, fill: 'rgba(18,26,50,0.92)', stroke: rgba(C.cobaltHi, 0.35) });
    // light pool under the stack
    glowDot(ctx, cx, plinthY + 30, 420, C.cobalt, 0.22);
    text(ctx, 'YOUR APP', cx, plinthY + 106, { size: 22, weight: 600, family: FONT_MONO, ls: 5, color: C.dim, align: 'center' });
  }

  if (base === 'ceiling') {
    const crossed = beat.ceilingAt && t >= beat.ceilingAt;
    const ceY = 512;
    const ck = io(span(t, beat.t0 + 0.2, beat.t0 + 0.9));
    ctx.save();
    ctx.globalAlpha = ck;
    ctx.setLineDash([16, 14]);
    ctx.lineWidth = 3;
    ctx.strokeStyle = crossed ? rgba(C.danger, 0.85) : 'rgba(160,178,255,0.38)';
    ctx.beginPath();
    ctx.moveTo(220, ceY);
    ctx.lineTo(220 + 1480 * ck, ceY);
    ctx.stroke();
    ctx.setLineDash([]);
    text(ctx, crossed ? 'SIZE LIMIT — CROSSED' : 'SIZE LIMIT', 1700, ceY - 18, { size: 22, weight: 700, family: FONT_MONO, ls: 4, color: crossed ? C.danger : C.dim, align: 'right' });
    ctx.restore();
  }

  const tw = 560;
  const th = 86;
  const gap = 10;
  tiles.forEach((tl, i) => {
    if (t < tl.at) return;
    const k = spring(t - tl.at, 13, 6.5);
    const kk = sat(k);
    const y = plinthY - 10 - th - i * (th + gap) - (1 - kk) * 120;
    let rot = wob ? Math.sin(t * 3.1 + i * 0.95) * (0.012 + i * 0.008) + Math.sin(t * 1.7 + i) * 0.006 : Math.sin(t * 0.8 + i * 0.5) * 0.004;
    const xoff = (i % 2 === 0 ? -1 : 1) * (wob ? 16 + i * 10 : 8);
    const crossed = base === 'ceiling' && beat.ceilingAt && t >= beat.ceilingAt && plinthY - 10 - th - i * (th + gap) < 512;
    const tone = crossed ? C.danger : i % 3 === 1 ? C.gold : C.cobaltHi;
    ctx.save();
    ctx.globalAlpha = sat(kk * 2.2);
    ctx.translate(cx + xoff, y + th / 2 - (1 - kk) * 0);
    ctx.rotate(rot);
    glass(ctx, -tw / 2, -th / 2, tw, th, { r: 20, fill: 'rgba(15,22,44,0.95)', stroke: crossed ? rgba(C.danger, 0.65) : rgba(C.cobaltHi, 0.3) });
    const gs = 56;
    roundRect(ctx, -tw / 2 + 22, -gs / 2, gs, gs, 14);
    ctx.fillStyle = rgba(tone, 0.15);
    ctx.fill();
    glyph(ctx, tl.glyph || 'bolt', -tw / 2 + 22 + gs / 2, 0, gs * 0.5, tone, 3.2);
    text(ctx, tl.label, -tw / 2 + 104, 12, { size: 34, weight: 700, color: crossed ? '#ffd7db' : C.ink, maxW: tw - 150 });
    ctx.restore();
  });

  if (beat.footer) {
    const at = beat.footerAt ?? beat.t0 + 2;
    const k = out(span(t, at, at + 0.5));
    text(ctx, beat.footer, 960, 962, { size: 38, weight: 550, color: C.muted, align: 'center', alpha: k, maxW: 1640 });
  }
}

/* ── diagram: nodes + wires + chips ── */

function nodeRect(n) {
  const w = n.w || 300;
  const h = n.h || 128;
  return { x: n.x * W - w / 2, y: n.y * H - h / 2, w, h, cx: n.x * W, cy: n.y * H };
}

function anchor(a, b2) {
  const dx = b2.cx - a.cx;
  const dy = b2.cy - a.cy;
  if (Math.abs(dx) > Math.abs(dy) * 1.15) return { x: dx > 0 ? a.x + a.w : a.x, y: a.cy, dir: 'h' };
  return { x: a.cx, y: dy > 0 ? a.y + a.h : a.y, dir: 'v' };
}

function bez(p0, p1, p2, p3, s) {
  const u = 1 - s;
  return {
    x: u * u * u * p0.x + 3 * u * u * s * p1.x + 3 * u * s * s * p2.x + s * s * s * p3.x,
    y: u * u * u * p0.y + 3 * u * u * s * p1.y + 3 * u * s * s * p2.y + s * s * s * p3.y,
  };
}

function dDiagram(ctx, beat, t) {
  const nodes = {};
  beat.nodes.forEach((n) => (nodes[n.id] = { ...n, r: nodeRect(n) }));
  const kinds = { ok: C.ok, cobalt: C.cobaltHi, gold: C.gold, danger: C.danger };

  // wires
  beat.wires.forEach((wr) => {
    const A = nodes[wr.from];
    const B = nodes[wr.to];
    if (!A || !B) return;
    const k = out(span(t, beat.t0 + (wr.at - beat.t0) + 0.15, beat.t0 + (wr.at - beat.t0) + 0.85));
    if (k <= 0) return;
    const pa = anchor(A.r, B.r);
    const pb = anchor(B.r, A.r);
    const off = Math.max(60, Math.hypot(pb.x - pa.x, pb.y - pa.y) * 0.42);
    const c1 = pa.dir === 'h' ? { x: pa.x + (pb.x > pa.x ? off : -off), y: pa.y } : { x: pa.x, y: pa.y + (pb.y > pa.y ? off : -off) };
    const c2 = pb.dir === 'h' ? { x: pb.x + (pa.x > pb.x ? off : -off), y: pb.y } : { x: pb.x, y: pb.y + (pa.y > pb.y ? off : -off) };
    const broken = wr.breakAt && t >= wr.breakAt;
    const pulseK = wr.pulse ? span(t, wr.pulse[0], wr.pulse[1]) : 0;
    const active = pulseK > 0 && pulseK < 1;
    const dim = wr.dim;
    const col = broken ? C.danger : active ? C.gold : dim ? 'rgba(140,160,255,0.45)' : C.cobaltHi;
    const N = 40;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineWidth = active ? 5 : 3.5;
    ctx.strokeStyle = rgba(col, broken ? 0.85 : active ? 0.95 : dim ? 0.4 : 0.65);
    if (broken) ctx.setLineDash([12, 12]);
    let pen = false;
    for (let i = 0; i <= N; i++) {
      const s = i / N;
      if (s > k) break;
      if (broken && Math.abs(s - 0.52) < 0.07) {
        pen = false;
        continue;
      }
      const p = bez(pa, c1, c2, pb, s);
      if (!pen) {
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        pen = true;
      } else ctx.lineTo(p.x, p.y);
    }
    ctx.stroke();
    ctx.setLineDash([]);
    if (broken) {
      const bp = bez(pa, c1, c2, pb, 0.52);
      const bk = out(span(t, wr.breakAt, wr.breakAt + 0.25));
      glowDot(ctx, bp.x, bp.y, 70 * bk, C.danger, 0.7);
      ctx.strokeStyle = C.danger;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(bp.x - 14, bp.y - 14);
      ctx.lineTo(bp.x + 14, bp.y + 14);
      ctx.moveTo(bp.x + 14, bp.y - 14);
      ctx.lineTo(bp.x - 14, bp.y + 14);
      ctx.stroke();
    }
    if (active) {
      for (let j = 0; j < 7; j++) {
        const s = clamp(pulseK - j * 0.045, 0, 1);
        const p = bez(pa, c1, c2, pb, s);
        glowDot(ctx, p.x, p.y, 34 - j * 3, C.gold, 0.55 - j * 0.07);
      }
      const hp = bez(pa, c1, c2, pb, pulseK);
      ctx.fillStyle = '#fff3d6';
      ctx.beginPath();
      ctx.arc(hp.x, hp.y, 9, 0, Math.PI * 2);
      ctx.fill();
    }
    if (wr.pulse && t >= wr.pulse[1] - 0.05) {
      // soft ripple at destination once the pulse lands
      const rk = span(t, wr.pulse[1] - 0.05, wr.pulse[1] + 0.55);
      if (rk > 0 && rk < 1) {
        ctx.strokeStyle = rgba(C.gold, 0.8 * (1 - rk));
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(B.r.cx, B.r.cy, 70 + rk * 70, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    if (wr.label) {
      const mp = bez(pa, c1, c2, pb, 0.52);
      ctx.globalAlpha = 0.95 * k;
      const tw = measure(ctx, wr.label, 19, 600, FONT_MONO, 1.5);
      roundRect(ctx, mp.x - tw / 2 - 14, mp.y - 46, tw + 28, 36, 10);
      ctx.fillStyle = 'rgba(8,11,24,0.92)';
      ctx.fill();
      text(ctx, wr.label, mp.x, mp.y - 21, { size: 19, weight: 600, family: FONT_MONO, ls: 1.5, color: broken ? C.danger : C.dim, align: 'center' });
    }
    ctx.restore();
  });

  // nodes
  beat.nodes.forEach((raw) => {
    const n = nodes[raw.id];
    const at = n.at ?? beat.t0 + 0.15;
    const k = span(t, at, at + 0.5);
    if (k <= 0) return;
    const e = out(k);
    const r = n.r;
    const rewritten = n.rewriteAt && t >= n.rewriteAt;
    const rw = rewritten ? span(t, n.rewriteAt, n.rewriteAt + 0.4) : 0;
    const tone = rewritten ? C.danger : kinds[n.tone || 'ok'];
    ctx.save();
    ctx.globalAlpha = sat(k * 1.5);
    const jit = rewritten && rw < 1 ? Math.sin(t * 70) * 5 * (1 - rw) : 0;
    ctx.translate(r.cx + jit, r.cy + (1 - e) * 26);
    ctx.scale(lerp(0.94, 1, e), lerp(0.94, 1, e));
    ctx.translate(-r.cx, -r.cy);
    glass(ctx, r.x, r.y, r.w, r.h, { r: 24, stroke: rewritten ? rgba(C.danger, 0.7) : rgba(C.cobaltHi, 0.3), fill: 'rgba(13,20,40,0.94)', glow: rewritten ? C.danger : n.tone === 'gold' ? C.gold : null, glowA: 0.3 });
    const gs = 64;
    roundRect(ctx, r.x + 22, r.cy - gs / 2, gs, gs, 16);
    ctx.fillStyle = rgba(tone, 0.15);
    ctx.fill();
    glyph(ctx, rewritten ? 'bug' : n.glyph || 'cube', r.x + 22 + gs / 2, r.cy, gs * 0.5, tone, 3.4);
    const label = rewritten ? 'Rewritten' : n.label;
    const sub = rewritten ? '…something new entirely' : n.sub;
    text(ctx, label, r.x + 104, r.cy + 2, { size: 32, weight: 700, color: C.ink, maxW: r.w - 126 });
    text(ctx, sub, r.x + 104, r.cy + 36, { size: 20, weight: 500, family: FONT_MONO, color: C.muted, maxW: r.w - 126 });
    ctx.restore();
  });

  // floating chips
  (beat.chips || []).forEach((ch) => {
    const k = span(t, ch.at, ch.at + 0.35);
    if (k <= 0) return;
    const e = out(k);
    const tone = ch.tone || 'danger';
    const fs = 26;
    const tw = measure(ctx, ch.s, fs, 650);
    const bw = tw + 64;
    const x = ch.pos[0] * W - bw / 2;
    const y = ch.pos[1] * H;
    ctx.save();
    ctx.globalAlpha = sat(k * 1.6);
    ctx.translate(0, (1 - e) * 20);
    roundRect(ctx, x, y - 28, bw, 56, 28);
    ctx.fillStyle = 'rgba(9,12,26,0.94)';
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = rgba(tone === 'gold' ? C.gold : tone === 'cobalt' ? C.cobaltHi : C.danger, 0.7);
    ctx.stroke();
    ctx.fillStyle = tone === 'gold' ? C.gold : tone === 'cobalt' ? C.cobaltHi : C.danger;
    ctx.beginPath();
    ctx.arc(x + 26, y, 5, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, ch.s, x + 42, y + 9, { size: fs, weight: 650, color: C.ink });
    ctx.restore();
  });

  if (beat.footer) {
    const at = beat.footerAt ?? beat.t0 + 3;
    const k = out(span(t, at, at + 0.5));
    if (k > 0) {
      const e = out(span(t, at, at + 0.5));
      const bw = 1500;
      glass(ctx, 960 - bw / 2, 936, bw, 78, { r: 39, fill: 'rgba(10,14,30,0.88)', stroke: rgba(C.cobaltHi, 0.28) });
      text(ctx, beat.footer, 960, 985, { size: 32, weight: 550, color: C.ink, align: 'center', alpha: k * e, maxW: bw - 80 });
    }
  }
}

function dCompare(ctx, beat, t) {
  const drawCol = (col, x, side, at) => {
    const w = 780;
    const h = 178 + col.items.length * 92 + 44;
    const y = 548 - h / 2;
    const k = out(span(t, at, at + 0.55));
    if (k <= 0) return;
    const accent = col.tone === 'gold' ? C.gold : col.tone === 'danger' ? C.danger : col.tone === 'cobalt' ? C.cobaltHi : C.muted;
    ctx.save();
    ctx.globalAlpha = sat(k * 1.5);
    ctx.translate(0, (1 - k) * 40);
    glass(ctx, x, y, w, h, { r: 28, stroke: rgba(col.tone === 'gold' ? C.gold : col.tone === 'danger' ? C.danger : C.cobaltHi, 0.32), fill: 'rgba(12,18,38,0.88)' });
    // header
    glowDot(ctx, x + 66, y + 76, 30, accent, 0.9 * k);
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(x + 66, y + 76, 8, 0, Math.PI * 2);
    ctx.fill();
    para(ctx, col.head, x + 94, y + 76, w - 140, 46, { size: 42, weight: 780, color: accent, alpha: k });
    ctx.fillStyle = 'rgba(140,160,255,0.16)';
    ctx.fillRect(x + 44, y + 118, w - 88, 2);
    col.items.forEach((it, i) => {
      const ik = out(span(t, at + 0.45 + i * 0.42, at + 0.9 + i * 0.42));
      if (ik <= 0) return;
      const iy = y + 190 + i * 92;
      ctx.save();
      ctx.globalAlpha = ik;
      ctx.translate((1 - ik) * -18, 0);
      const ic = col.tone === 'danger' ? C.danger : col.tone === 'dim' ? C.dim : accent;
      roundRect(ctx, x + 44, iy - 26, 44, 44, 12);
      ctx.fillStyle = rgba(col.tone === 'dim' ? C.cobaltHi : col.tone === 'danger' ? C.danger : col.tone === 'gold' ? C.gold : C.cobaltHi, 0.15);
      ctx.fill();
      glyph(ctx, col.tone === 'danger' ? 'x' : col.tone === 'gold' ? 'check' : col.tone === 'dim' ? 'doc' : 'check', x + 66, iy - 4, 20, ic, 3.2);
      text(ctx, it.trim(), x + 108, iy + 8, { size: 33, weight: 560, color: col.tone === 'dim' ? C.muted : C.ink, maxW: w - 160 });
      ctx.restore();
    });
    ctx.restore();
  };
  drawCol(beat.left, 120, 'l', beat.t0 + 0.18);
  drawCol(beat.right, 1020, 'r', beat.t0 + 0.34);

  // VS disc
  const vk = span(t, beat.t0 + 0.3, beat.t0 + 0.8);
  if (vk > 0) {
    const e = out(vk);
    ctx.save();
    ctx.globalAlpha = e;
    ctx.translate(960, 545);
    ctx.scale(lerp(0.6, 1, e), lerp(0.6, 1, e));
    glowDot(ctx, 0, 0, 90, C.cobalt, 0.5);
    ctx.beginPath();
    ctx.arc(0, 0, 46, 0, Math.PI * 2);
    ctx.fillStyle = '#0a0f22';
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = rgba(C.cobaltHi, 0.55);
    ctx.stroke();
    text(ctx, 'VS', 0, 9, { size: 26, weight: 700, family: FONT_MONO, ls: 2, color: C.muted, align: 'center' });
    ctx.restore();
  }

  if (beat.verdict) {
    const at = beat.verdict.at;
    const k = out(span(t, at, at + 0.4));
    if (k > 0) {
      const fs = 40;
      const tw = measure(ctx, beat.verdict.s, fs, 750);
      const bw = tw + 92;
      ctx.save();
      ctx.globalAlpha = k;
      ctx.translate(960, 950);
      const sc = lerp(0.82, 1, ease.outBack(k, 1.4));
      ctx.scale(sc, sc);
      glowDot(ctx, 0, 0, bw * 0.6, C.gold, 0.28 * k);
      roundRect(ctx, -bw / 2, -44, bw, 88, 44);
      ctx.fillStyle = rgba(C.gold, 0.12);
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = rgba(C.gold, 0.75);
      ctx.stroke();
      glyph(ctx, 'spark', -bw / 2 + 40, 0, 24, C.gold, 3);
      text(ctx, beat.verdict.s, 14, 14, { size: fs, weight: 750, color: C.ink, align: 'center' });
      ctx.restore();
    }
  }
}

function wordmark(ctx, cx, y, size, alpha = 1) {
  if (alpha <= 0.003) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  const a = 'atai';
  const b2 = '.ink';
  const wa = measure(ctx, a, size, 800, FONT_SANS, -2);
  const wb = measure(ctx, b2, size, 800, FONT_SANS, -2);
  const x0 = cx - (wa + wb) / 2;
  text(ctx, a, x0, y, { size, weight: 800, color: C.ink, ls: -2 });
  text(ctx, b2, x0 + wa, y, { size, weight: 800, color: C.gold, ls: -2 });
  ctx.restore();
}

function dBrand(ctx, beat, t) {
  const k = out(span(t, beat.t0 + 0.1, beat.t0 + 0.8));
  if (beat.mode === 'mini') {
    glowDot(ctx, 960, 470, 520, C.gold, 0.1 * k);
    wordmark(ctx, 960, 470, 176, k);
    const rk = io(span(t, beat.t0 + 0.5, beat.t0 + 1.3));
    const rg = ctx.createLinearGradient(960 - 300, 0, 960 + 300, 0);
    rg.addColorStop(0, rgba(C.gold, 0));
    rg.addColorStop(0.5, C.gold);
    rg.addColorStop(1, rgba(C.gold, 0));
    ctx.fillStyle = rg;
    ctx.fillRect(960 - 300 * rk, 506, 600 * rk, 4);
    text(ctx, beat.body, 960, 600, { size: 42, weight: 550, color: C.muted, align: 'center', alpha: out(span(t, beat.t0 + 0.7, beat.t0 + 1.2)) });
    const bk = span(t, beat.t0 + 1.0, beat.t0 + 1.5);
    if (bk > 0) {
      const bob = Math.sin((t - beat.t0) * 4.2) * 8;
      ctx.save();
      ctx.globalAlpha = out(bk);
      ctx.translate(960, 700 + bob);
      ctx.rotate(Math.PI / 2);
      glyph(ctx, 'arrow', 0, 0, 44, C.gold, 4);
      ctx.restore();
    }
    return;
  }
  // 'collapse'
  wordmark(ctx, 960, 330, 150, k);
  badge(ctx, 'LINK IN THE DESCRIPTION', 960, 396, { size: 21, tone: 'cobalt', align: 'center', alpha: out(span(t, beat.t0 + 0.9, beat.t0 + 1.4)), family: FONT_MONO, ls: 3 });
  text(ctx, beat.body, 960, 486, { size: 38, weight: 550, color: C.muted, align: 'center', alpha: out(span(t, beat.t0 + 1.4, beat.t0 + 2.0)), maxW: 1500 });

  // a single choked chat window cramming a growing repo until it collapses
  const wx = 610;
  const wy = 548;
  const ww = 700;
  const wh = 340;
  const squeezeAt = beat.t0 + 3.4;
  const sq = io(span(t, squeezeAt, squeezeAt + 2.4));
  const shake = sq > 0.3 ? Math.sin(t * 38) * 5 * (sq - 0.3) : 0;
  ctx.save();
  ctx.translate(960 + shake, wy + wh);
  ctx.scale(1 + sq * 0.05, 1 - sq * 0.42);
  ctx.translate(-960, -(wy + wh));
  glass(ctx, wx, wy, ww, wh, { r: 24, fill: 'rgba(11,16,34,0.95)', stroke: sq > 0.4 ? rgba(C.danger, 0.35 + 0.45 * sq) : C.line, glow: sq > 0.5 ? C.danger : null, glowA: 0.3 });
  text(ctx, 'ONE CHAT WINDOW', wx + 34, wy + 52, { size: 21, weight: 700, family: FONT_MONO, ls: 4, color: sq > 0.5 ? C.danger : C.muted });
  text(ctx, 'repo: 1,240 files', wx + ww - 34, wy + 52, { size: 21, weight: 600, family: FONT_MONO, ls: 1.5, color: C.dim, align: 'right' });
  // crammed file rows
  const cols = 6;
  const rows = 5;
  for (let i = 0; i < cols * rows; i++) {
    const cx2 = wx + 34 + (i % cols) * 106;
    const cy2 = wy + 78 + Math.floor(i / cols) * 46;
    const rk = out(span(t, beat.t0 + 1.5 + i * 0.06, beat.t0 + 1.9 + i * 0.06));
    if (rk <= 0) continue;
    const jit = sq > 0 ? Math.sin(t * 24 + i * 1.7) * 3 * sq : 0;
    roundRect(ctx, cx2 + jit, cy2 + jit * 0.5, 90, 32, 8);
    ctx.fillStyle = rgba(sq > 0.5 ? C.danger : C.cobaltHi, 0.12 + 0.05 * (i % 3));
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = rgba(sq > 0.5 ? C.danger : C.cobaltHi, 0.35);
    ctx.stroke();
    ctx.fillStyle = rgba(C.muted, 0.6 * rk);
    ctx.fillRect(cx2 + 12 + jit, cy2 + 13 + jit * 0.5, 40 + (i % 4) * 8, 6);
  }
  ctx.restore();
  if (sq > 0.55) {
    const ck = out(span(t, squeezeAt + 1.2, squeezeAt + 1.7));
    badge(ctx, '…until it collapses', 1780, 916, { size: 27, tone: 'danger', align: 'right', alpha: ck, family: FONT_SANS, ls: 0.4, weight: 700 });
  }
}

/* ───────────────────────── panels ───────────────────────── */

function panelFrame(ctx, title, o = {}) {
  const { x = 110, y = 150, w = 1700, h = 800, tone = 'cobalt' } = o;
  glass(ctx, x, y, w, h, { r: 28, fill: 'rgba(8,12,27,0.93)', stroke: rgba(C.cobaltHi, 0.26) });
  // title bar
  ctx.save();
  roundRect(ctx, x, y, w, 58, 24);
  ctx.fillStyle = 'rgba(255,255,255,0.035)';
  ctx.fill();
  ctx.fillStyle = 'rgba(140,160,255,0.14)';
  ctx.fillRect(x, y + 58, w, 1.5);
  ctx.restore();
  ['#ff6b6b', '#ffc14d', '#38d39f'].forEach((c, i) => {
    ctx.fillStyle = rgba(c, 0.75);
    ctx.beginPath();
    ctx.arc(x + 34 + i * 24, y + 29, 7, 0, Math.PI * 2);
    ctx.fill();
  });
  text(ctx, title, x + 112, y + 37, { size: 21, weight: 600, family: FONT_MONO, ls: 1.6, color: C.muted });
  if (tone === 'danger') glowDot(ctx, x + w, y, 300, C.danger, 0.08);
  return { x: x + 40, y: y + 58 + 36, w: w - 80, h: h - 58 - 72, fx: x, fy: y, fw: w, fh: h };
}

const P = {}; // panel variant drawers

/* — checkout: "Center this checkout button." — */
P.checkout = (ctx, beat, t) => {
  const f = panelFrame(ctx, 'your-app — checkout');
  // browser card
  const bx = 150;
  const by = 236;
  const bw = 910;
  const bh = 560;
  glass(ctx, bx, by, bw, bh, { r: 20, fill: 'rgba(14,20,42,0.9)' });
  text(ctx, 'Checkout', bx + 36, by + 66, { size: 32, weight: 750 });
  // items
  [
    ['Pro plan · yearly', '$39.00'],
    ['Priority support', '$10.00'],
  ].forEach(([l, p], i) => {
    const y = by + 96 + i * 74;
    glass(ctx, bx + 30, y, bw - 60, 60, { r: 14, fill: 'rgba(20,28,56,0.7)', stroke: 'rgba(140,160,255,0.13)', sheen: false });
    text(ctx, l, bx + 58, y + 39, { size: 26, weight: 560, color: C.ink });
    text(ctx, p, bx + bw - 58, y + 39, { size: 26, weight: 600, family: FONT_MONO, color: C.muted, align: 'right' });
  });
  // total
  ctx.fillStyle = 'rgba(140,160,255,0.16)';
  ctx.fillRect(bx + 30, by + 262, bw - 60, 2);
  text(ctx, 'Total', bx + 36, by + 312, { size: 30, weight: 600, color: C.muted });
  text(ctx, '$49.00', bx + bw - 36, by + 314, { size: 36, weight: 750, family: FONT_MONO, align: 'right' });

  // the button — deliberately off-centre
  const btw = 340;
  const bth = 78;
  const cardCx = bx + bw / 2;
  const offset = 26;
  const btx = cardCx - btw / 2 + offset;
  const bty = by + 356;
  const askK = span(t, beat.tAsk, beat.tAsk + 0.5);
  const pulseBtn = 1 + 0.035 * pulse(span(t, beat.tAsk, beat.tAsk + 0.5));
  ctx.save();
  ctx.translate(btx + btw / 2, bty + bth / 2);
  ctx.scale(pulseBtn, pulseBtn);
  const bgd = ctx.createLinearGradient(0, -bth / 2, 0, bth / 2);
  bgd.addColorStop(0, '#ffd27a');
  bgd.addColorStop(1, C.gold);
  glowDot(ctx, 0, 0, 240, C.gold, 0.3);
  roundRect(ctx, -btw / 2, -bth / 2, btw, bth, 18);
  ctx.fillStyle = bgd;
  ctx.fill();
  text(ctx, 'Checkout  →', 0, 11, { size: 32, weight: 750, color: '#1a1206', align: 'center' });
  ctx.restore();

  // centre guides
  if (askK > 0) {
    const e = out(askK);
    ctx.save();
    ctx.lineWidth = 2.5;
    ctx.setLineDash([10, 10]);
    // card center line
    ctx.strokeStyle = rgba(C.cobaltHi, 0.85 * e);
    ctx.beginPath();
    ctx.moveTo(cardCx, by + 100);
    ctx.lineTo(cardCx, by + 100 + 420 * e);
    ctx.stroke();
    // button center line
    ctx.strokeStyle = rgba(C.danger, 0.9 * e);
    ctx.beginPath();
    ctx.moveTo(cardCx + offset, by + 330);
    ctx.lineTo(cardCx + offset, by + 512);
    ctx.stroke();
    ctx.setLineDash([]);
    // measure bracket
    const my = by + 498;
    ctx.strokeStyle = rgba(C.danger, 0.95);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cardCx + 2, my);
    ctx.lineTo(cardCx + offset * e, my);
    ctx.moveTo(cardCx, my - 12);
    ctx.lineTo(cardCx, my + 12);
    ctx.stroke();
    text(ctx, `${offset} px off-centre`, cardCx + 44, my + 8, { size: 24, weight: 700, family: FONT_MONO, color: C.danger, alpha: e });
    ctx.restore();
  }

  // user prompt bubble
  const pk = out(span(t, beat.tPrompt, beat.tPrompt + 0.45));
  if (pk > 0) {
    ctx.save();
    ctx.globalAlpha = pk;
    ctx.translate(0, (1 - pk) * 20);
    glass(ctx, 150, 824, 720, 88, { r: 22, fill: rgba(C.cobalt, 0.16), stroke: rgba(C.cobaltHi, 0.5) });
    text(ctx, 'YOU', 180, 862, { size: 19, weight: 700, family: FONT_MONO, ls: 3, color: C.cobaltHi });
    const typed = typer('“Center this checkout button.”', t, beat.tPrompt + 0.25, beat.tPrompt + 1.5);
    text(ctx, typed, 180, 896, { size: 30, weight: 600 });
    ctx.restore();
  }

  // AI reply
  const ak = out(span(t, beat.tAi, beat.tAi + 0.45));
  if (ak > 0) {
    ctx.save();
    ctx.globalAlpha = ak;
    glass(ctx, 1100, 236, 670, 400, { r: 22, fill: 'rgba(13,20,42,0.92)' });
    glowDot(ctx, 1146, 286, 30, C.cobaltHi, 0.9);
    ctx.fillStyle = C.cobaltHi;
    ctx.beginPath();
    ctx.arc(1146, 286, 8, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, 'AI ASSISTANT', 1168, 292, { size: 19, weight: 700, family: FONT_MONO, ls: 3, color: C.muted });
    const msg = 'Certainly — I’ve updated the styling.';
    const typed = typer(msg, t, beat.tAi + 0.2, beat.tAi + 1.5);
    para(ctx, typed, 1140, 366, 590, 46, { size: 34, weight: 600 });
    const dk = out(span(t, beat.tDone, beat.tDone + 0.35));
    if (dk > 0) {
      ctx.save();
      ctx.globalAlpha *= dk;
      ctx.translate(1140, 548);
      const sc = lerp(1.3, 1, ease.outBack(sat(span(t, beat.tDone, beat.tDone + 0.35)), 1.6));
      ctx.scale(sc, sc);
      roundRect(ctx, 0, -26, 186, 52, 26);
      ctx.fillStyle = rgba(C.gold, 0.16);
      ctx.fill();
      ctx.strokeStyle = rgba(C.gold, 0.75);
      ctx.lineWidth = 2.5;
      ctx.stroke();
      glyph(ctx, 'check', 30, 0, 20, C.gold, 3.4);
      text(ctx, 'Updated', 54, 9, { size: 26, weight: 700, color: C.gold });
      ctx.restore();
    }
    ctx.restore();
  }

  // refresh + result
  const rk = span(t, beat.tRefresh, beat.tRefresh + 0.4);
  if (rk > 0) {
    const e = out(rk);
    ctx.save();
    ctx.globalAlpha = e;
    glass(ctx, 1100, 660, 670, 252, { r: 22, fill: 'rgba(13,20,42,0.92)', stroke: beat.tMiss && t >= beat.tMiss ? rgba(C.danger, 0.6) : C.line });
    // spinning refresh glyph
    const spin = io(span(t, beat.tRefresh, beat.tRefresh + 0.85)) * Math.PI * 2.4 + Math.max(0, t - beat.tRefresh - 0.85) * 0.35;
    ctx.save();
    ctx.translate(1172, 730);
    ctx.rotate(spin);
    ctx.strokeStyle = C.cobaltHi;
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 0, 24, -0.4, Math.PI * 1.45);
    ctx.stroke();
    ctx.fillStyle = C.cobaltHi;
    ctx.beginPath();
    ctx.moveTo(24, -16);
    ctx.lineTo(40, 2);
    ctx.lineTo(16, 6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    text(ctx, 'YOU HIT REFRESH', 1216, 738, { size: 20, weight: 700, family: FONT_MONO, ls: 3, color: C.muted });
    if (beat.tMiss && t >= beat.tMiss) {
      const mk = span(t, beat.tMiss, beat.tMiss + 0.4);
      const me = out(mk);
      const sc = lerp(1.35, 1, ease.outCubic(me));
      ctx.save();
      ctx.translate(1140, 830);
      ctx.scale(sc, sc);
      ctx.globalAlpha *= me;
      glowDot(ctx, 0, 0, 90, C.danger, 0.5);
      text(ctx, '0 px moved', 0, 22, { size: 62, weight: 800, color: C.danger, ls: -1 });
      text(ctx, 'the button didn’t even budge', 4, 66, { size: 25, weight: 550, color: C.muted });
      ctx.restore();
    }
    ctx.restore();
  }
};

/* — login: vanished, restored, half as good — */
function drawLoginCard(ctx, cx, cy, w, h, mode, t, alpha = 1) {
  // mode: 'good' | 'ghost' | 'broken'
  const x = cx - w / 2;
  const y = cy - h / 2;
  ctx.save();
  ctx.globalAlpha *= alpha;
  if (mode === 'ghost') {
    ctx.setLineDash([14, 12]);
    ctx.lineWidth = 3;
    ctx.strokeStyle = rgba(C.danger, 0.6);
    roundRect(ctx, x, y, w, h, 26);
    ctx.stroke();
    ctx.setLineDash([]);
    text(ctx, '404', cx, cy - 6, { size: 110, weight: 800, color: rgba(C.danger, 0.35), align: 'center' });
    text(ctx, 'login not found', cx, cy + 46, { size: 26, weight: 600, family: FONT_MONO, color: rgba(C.danger, 0.65), align: 'center' });
    ctx.restore();
    return;
  }
  const broken = mode === 'broken';
  glass(ctx, x, y, w, h, { r: 26, fill: 'rgba(12,18,40,0.95)', stroke: broken ? rgba(C.danger, 0.5) : rgba(C.cobaltHi, 0.28) });
  text(ctx, broken ? 'Welcome bac' : 'Welcome back', cx, y + 96, { size: 44, weight: 780, align: 'center', color: broken ? C.muted : C.ink });
  text(ctx, broken ? 'sign in to continu' : 'sign in to continue', cx, y + 138, { size: 21, weight: 500, family: FONT_MONO, color: C.muted, align: 'center' });
  const fx = x + 44;
  const fw = w - 88;
  // email
  glass(ctx, fx + (broken ? -10 : 0), y + 190, fw, 72, { r: 14, fill: 'rgba(20,28,58,0.7)', stroke: 'rgba(140,160,255,0.18)', sheen: false });
  text(ctx, 'you@studio.co', fx + 26 + (broken ? -10 : 0), y + 236, { size: 27, weight: 500, color: broken ? C.muted : C.ink });
  // password
  if (broken) {
    ctx.save();
    ctx.setLineDash([10, 10]);
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = rgba(C.danger, 0.7);
    roundRect(ctx, fx + 8, y + 276, fw - 60, 72, 14);
    ctx.stroke();
    ctx.restore();
    text(ctx, 'password — missing', fx + 32, y + 322, { size: 24, weight: 600, family: FONT_MONO, color: rgba(C.danger, 0.9) });
  } else {
    glass(ctx, fx, y + 276, fw, 72, { r: 14, fill: 'rgba(20,28,58,0.7)', stroke: 'rgba(140,160,255,0.18)', sheen: false });
    text(ctx, '••••••••••', fx + 26, y + 322, { size: 30, weight: 700, color: C.ink, ls: 3 });
  }
  // button
  const bw2 = broken ? fw - 120 : fw;
  const bx2 = fx + (broken ? 34 : 0);
  const bgd = ctx.createLinearGradient(0, y + 378, 0, y + 450);
  if (broken) {
    bgd.addColorStop(0, rgba(C.cobalt, 0.5));
    bgd.addColorStop(1, rgba(C.cobalt, 0.3));
  } else {
    bgd.addColorStop(0, '#6f85ff');
    bgd.addColorStop(1, C.cobalt);
  }
  if (!broken) glowDot(ctx, cx, y + 414, 220, C.cobalt, 0.35);
  roundRect(ctx, bx2, y + 378, bw2, 72, 16);
  ctx.fillStyle = bgd;
  ctx.fill();
  text(ctx, broken ? 'Sign  inn' : 'Sign in', bx2 + bw2 / 2, y + 424, { size: 30, weight: 700, color: C.ink, align: 'center' });
  text(ctx, broken ? 'Forgot passwor' : 'Forgot password?', cx, y + h - 40, { size: 21, weight: 500, color: C.muted, align: 'center' });
  if (broken) {
    // cracks + faded overlay
    ctx.strokeStyle = rgba(C.danger, 0.55);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x + w - 40, y + 20);
    ctx.lineTo(x + w - 110, y + 120);
    ctx.lineTo(x + w - 70, y + 190);
    ctx.lineTo(x + w - 140, y + 300);
    ctx.stroke();
    ctx.fillStyle = 'rgba(6,8,18,0.22)';
    roundRect(ctx, x, y, w, h, 26);
    ctx.fill();
  }
  ctx.restore();
}

P.login = (ctx, beat, t) => {
  panelFrame(ctx, 'your-app — account');
  const cx = 960;
  const cy = 560;
  const w = 600;
  const h = 660;
  const gone = t >= beat.tVanish && t < beat.tBack;

  // vanish glitch
  if (t >= beat.tVanish && t < beat.tVanish + 0.7) {
    const k = sat((t - beat.tVanish) / 0.7);
    glowDot(ctx, cx, cy, 520, C.danger, 0.5 * (1 - k));
    // shards
    const r = rng(77);
    for (let i = 0; i < 16; i++) {
      const sx = cx - w / 2 + r() * w;
      const sy = cy - h / 2 + r() * h;
      const ang = r() * Math.PI * 2;
      const d = k * (120 + r() * 180);
      ctx.save();
      ctx.globalAlpha = 1 - k;
      ctx.translate(sx + Math.cos(ang) * d, sy + Math.sin(ang) * d);
      ctx.rotate(ang + k * 3);
      ctx.fillStyle = rgba(i % 3 ? C.cobaltHi : C.gold, 0.5);
      ctx.fillRect(-14, -9, 28 + r() * 30, 18);
      ctx.restore();
    }
  }

  const backK = out(span(t, beat.tBack, beat.tBack + 0.55));
  if (t < beat.tVanish) {
    // 2 hours tag
    badge(ctx, '2 HOURS OF WORK', 150, 240, { size: 22, tone: 'gold' });
    // side checklist of what the login has
    const rows = ['email + password', 'session cookie', 'reset flow', 'error states'];
    rows.forEach((s, i) => {
      const k = out(span(t, beat.t0 + 0.3 + i * 0.25, beat.t0 + 0.7 + i * 0.25));
      if (k <= 0) return;
      ctx.save();
      ctx.globalAlpha = k;
      const y = 330 + i * 66;
      glyph(ctx, 'check', 498, y - 8, 22, C.ok, 3.4);
      text(ctx, s, 528, y, { size: 29, weight: 550, color: C.muted });
      ctx.restore();
    });
    drawLoginCard(ctx, cx, cy, w, h, 'good', t, 1);
    badge(ctx, 'v2 · perfected', 1770, 240, { size: 22, tone: 'ok', align: 'right' });
    const sub = out(span(t, beat.t0 + 0.6, beat.t0 + 1.1));
    text(ctx, 'THE SAME LOGIN YOU JUST SPENT TWO HOURS ON', cx, 950, { size: 21, weight: 600, family: FONT_MONO, ls: 3, color: C.dim, align: 'center', alpha: sub });
  } else if (gone) {
    const v = beat.tVanish;
    badge(ctx, '2 HOURS OF WORK', 150, 240, { size: 22, tone: 'gold' });
    drawLoginCard(ctx, cx, cy, w, h, 'ghost', t, 1);
    badge(ctx, 'GONE IN ONE SECOND', 1770, 240, { size: 22, tone: 'danger', align: 'right' });
    const sk = out(span(t, v + 0.4, v + 0.9));
    text(ctx, 'the same login you spent two hours perfecting', cx, 950, { size: 28, weight: 550, color: C.muted, align: 'center', alpha: sk });
    // error chips flying into the prompt bar
    const errs = ['TypeError: Cannot read ‘user’', 'ReferenceError: session is not defined', 'Unhandled rejection · 500'];
    const e0 = beat.tErrors;
    const barK = out(span(t, e0 - 0.1, e0 + 0.4));
    if (barK > 0) {
      glass(ctx, 560, 884, 800, 62, { r: 31, fill: 'rgba(16,24,52,0.95)', stroke: rgba(C.cobaltHi, 0.45) });
      text(ctx, 'Paste the errors back in…', 596, 924, { size: 25, weight: 550, family: FONT_MONO, color: C.muted, alpha: barK });
      glyph(ctx, 'cursor', 1316, 916, 26, C.cobaltHi, 3);
    }
    errs.forEach((e, i) => {
      const k = span(t, e0 + i * 0.22, e0 + i * 0.22 + 0.4);
      if (k <= 0) return;
      const fly = io(span(t, e0 + 0.9 + i * 0.16, e0 + 1.5 + i * 0.16));
      const x0 = 150;
      const y0 = 360 + i * 96;
      const x1 = 960;
      const y1 = 915;
      ctx.save();
      ctx.globalAlpha = out(k) * (1 - fly * 0.85);
      const x = lerp(x0, x1, fly);
      const y = lerp(y0, y1, fly);
      const sc = lerp(1, 0.35, fly);
      ctx.translate(x, y);
      ctx.scale(sc, sc);
      glass(ctx, 0, -34, 560, 68, { r: 16, fill: 'rgba(46,14,24,0.92)', stroke: rgba(C.danger, 0.6), sheen: false });
      ctx.fillStyle = C.danger;
      ctx.beginPath();
      ctx.arc(32, 0, 6, 0, Math.PI * 2);
      ctx.fill();
      text(ctx, e, 52, 9, { size: 25, weight: 600, family: FONT_MONO, color: '#ffd9dd' });
      ctx.restore();
    });
    // AI apology bubble
    const bk = out(span(t, beat.tBubble, beat.tBubble + 0.4));
    if (bk > 0) {
      ctx.save();
      ctx.globalAlpha = bk;
      glass(ctx, 700, 214, 800, 92, { r: 22, fill: 'rgba(13,20,42,0.95)', stroke: rgba(C.cobaltHi, 0.4) });
      glowDot(ctx, 752, 260, 28, C.cobaltHi, 0.9);
      ctx.fillStyle = C.cobaltHi;
      ctx.beginPath();
      ctx.arc(752, 260, 8, 0, Math.PI * 2);
      ctx.fill();
      text(ctx, typer('So sorry about that! Restoring your login now.', t, beat.tBubble + 0.1, beat.tBubble + 0.65), 776, 270, { size: 29, weight: 600 });
      ctx.restore();
    }
  } else {
    // restored
    const broken = t >= beat.tBroken;
    badge(ctx, '2 HOURS OF WORK', 150, 240, { size: 22, tone: 'gold' });
    badge(ctx, broken ? 'v0.5 · half as good' : 'RESTORED ✓', 1770, 240, { size: 22, tone: broken ? 'danger' : 'ok', align: 'right' });
    if (broken) {
      const gk = sat((t - beat.tBroken) / 0.35);
      if (gk < 1) glowDot(ctx, cx, cy, 560, C.danger, 0.5 * (1 - gk));
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(0.018);
      ctx.translate(-cx, -cy);
      drawLoginCard(ctx, cx, cy, w, h, 'broken', t, 1);
      ctx.restore();
      const ck = out(span(t, beat.tBroken + 0.3, beat.tBroken + 0.8));
      text(ctx, 'not even half of the original', cx, 950, { size: 32, weight: 600, color: C.danger, align: 'center', alpha: ck });
    } else {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(lerp(0.94, 1, backK), lerp(0.94, 1, backK));
      ctx.translate(-cx, -cy);
      drawLoginCard(ctx, cx, cy, w, h, 'good', t, sat(backK * 1.4));
      ctx.restore();
    }
  }
};

/* — code editor: todo / duplicate / hallucinate — */
function codeLine(ctx, s, x, y, o = {}) {
  const { size = 27, color = C.ink, alpha = 1, weight = 500 } = o;
  return text(ctx, s, x, y, { size, weight, family: FONT_MONO, color, alpha });
}

P.code = (ctx, beat, t) => {
  if (beat.mode === 'todo') {
    panelFrame(ctx, 'app/api/payment.ts');
    const [c0, c1] = beat.tCount;
    const rem = Math.round(300 * (1 - io(span(t, c0, c1))));
    text(ctx, 'WORKING PAYMENT CODE', 166, 252, { size: 21, weight: 700, family: FONT_MONO, ls: 4, color: C.muted });
    text(ctx, `${rem} lines`, 1754, 252, { size: 30, weight: 700, family: FONT_MONO, color: rem > 0 ? C.cobaltHi : C.danger, align: 'right' });
    // fast scrolling code bars
    const rows = 15;
    const scroll = (t - beat.t0) * 520;
    const vanish = (i) => 1 - span(t, c1 - 0.4 + i * 0.02, c1 - 0.05 + i * 0.02);
    ctx.save();
    roundRect(ctx, 150, 272, 1620, 420, 16);
    ctx.clip();
    for (let i = 0; i < rows; i++) {
      const src = i + Math.floor(scroll / 54);
      const yy = 296 + (i * 54 - (scroll % 54));
      const r = rng(src * 31 + 7);
      const indent = Math.floor(r() * 3) * 44;
      const w1 = 120 + r() * 240;
      const w2 = 120 + r() * 280;
      const w3 = 60 + r() * 200;
      const a = vanish(i) * Math.min(1, span(t, c0, c0 + 0.4));
      codeLine(ctx, String(src + 1).padStart(3, ' '), 180, yy, { size: 20, color: C.dim, alpha: a * 0.7 });
      roundRect(ctx, 250 + indent, yy - 15, w1, 15, 7);
      ctx.fillStyle = rgba(C.cobaltHi, 0.5 * a);
      ctx.fill();
      roundRect(ctx, 250 + indent + w1 + 16, yy - 15, w2, 15, 7);
      ctx.fillStyle = rgba(C.muted, 0.4 * a);
      ctx.fill();
      roundRect(ctx, 250 + indent + w1 + w2 + 32, yy - 15, w3, 15, 7);
      ctx.fillStyle = rgba(C.gold, 0.42 * a);
      ctx.fill();
    }
    ctx.restore();
    // the single comment that replaced it
    const tk = span(t, beat.tType[0], beat.tType[0] + 0.2);
    if (tk > 0) {
      const full = '// TODO: add payment logic here';
      const typed = typer(full, t, beat.tType[0], beat.tType[1]);
      const y = 590;
      const size = 62;
      let x = 220;
      codeLine(ctx, '//', x, y, { size, color: C.dim });
      x += measure(ctx, '// ', size, 500, FONT_MONO);
      const rest = typed.slice(2);
      codeLine(ctx, rest, x, y, { size, weight: 700, color: C.danger });
      const tw = measure(ctx, full.slice(2), size, 700, FONT_MONO);
      if (Math.floor(t * 2.4) % 2 === 0) {
        ctx.fillStyle = C.ink;
        ctx.fillRect(x + measure(ctx, rest, size, 700, FONT_MONO) + 6, y - size * 0.78, 5, size * 0.92);
      }
      text(ctx, 'your payment logic, summarized', 220, 520, { size: 24, weight: 500, family: FONT_MONO, color: C.muted, alpha: tk });
      // strike across the old 300 lines
      const sk = io(span(t, beat.tType[0] - 0.1, beat.tType[0] + 0.5));
      ctx.save();
      ctx.globalAlpha = 0.9;
      ctx.strokeStyle = rgba(C.danger, 0.85);
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(160, 470);
      ctx.lineTo(160 + 1600 * sk, 470);
      ctx.stroke();
      ctx.restore();
      void tw;
    }
    const gk = span(t, beat.tTag, beat.tTag + 0.35);
    if (gk > 0) {
      const e = out(gk);
      const sc = lerp(1.25, 1, e);
      ctx.save();
      ctx.translate(220, 716);
      ctx.scale(sc, sc);
      ctx.globalAlpha = e;
      badge(ctx, '300 LINES OF WORKING CODE  →  1 COMMENT', 0, 0, { size: 25, tone: 'danger', family: FONT_MONO, ls: 2 });
      ctx.restore();
    }
    return;
  }

  if (beat.mode === 'duplicate') {
    panelFrame(ctx, 'utils/');
    const card = (x, title, chip, chipTone, code, at, errLine) => {
      const k = out(span(t, at, at + 0.5));
      if (k <= 0) return;
      ctx.save();
      ctx.globalAlpha = k;
      ctx.translate(0, (1 - k) * 30);
      glass(ctx, x, 240, 780, 560, { r: 20, fill: 'rgba(12,18,38,0.92)', stroke: chipTone === 'danger' ? rgba(C.danger, 0.45) : C.line });
      text(ctx, title, x + 34, 296, { size: 25, weight: 600, family: FONT_MONO, color: C.ink });
      badge(ctx, chip, x + 746, 288, { size: 19, tone: chipTone, align: 'right' });
      ctx.fillStyle = 'rgba(140,160,255,0.12)';
      ctx.fillRect(x + 24, 322, 732, 2);
      code.forEach((ln, i) => {
        const yy = 390 + i * 58;
        const bad = errLine === i;
        codeLine(ctx, String(i + 1), x + 34, yy, { size: 22, color: C.dim });
        codeLine(ctx, ln, x + 96, yy, { size: 27, color: bad ? C.danger : C.ink, weight: bad ? 700 : 500 });
        if (bad) {
          // wavy underline
          ctx.strokeStyle = C.danger;
          ctx.lineWidth = 3;
          ctx.beginPath();
          const w2 = measure(ctx, ln, 27, 700, FONT_MONO);
          for (let xx = 0; xx <= w2; xx += 10) {
            const py = yy + 16 + Math.sin(xx * 0.42) * 4;
            xx ? ctx.lineTo(x + 96 + xx, py) : ctx.moveTo(x + 96, py);
          }
          ctx.stroke();
        }
      });
      ctx.restore();
    };
    card(
      150,
      'utils/format.ts',
      'WRITTEN 3 DAYS AGO',
      'ok',
      ['export function formatPrice(cents) {', "  return '$' + (cents / 100).toFixed(2)", '}'],
      beat.tLeft,
      -1,
    );
    card(
      990,
      'utils/format-helpers.ts',
      'JUST NOW',
      'danger',
      ['export function formatPriceV2(c) {', "  return '$' + (c / 100).toFixed(1)", '}'],
      beat.tRight,
      1,
    );
    const ak = out(span(t, beat.tRight + 0.5, beat.tRight + 0.9));
    if (ak > 0) {
      ctx.save();
      ctx.globalAlpha = ak;
      ctx.strokeStyle = C.danger;
      ctx.lineWidth = 4;
      ctx.setLineDash([10, 10]);
      ctx.beginPath();
      ctx.moveTo(936, 520);
      ctx.lineTo(984, 520);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }
    const gk = span(t, beat.tTag, beat.tTag + 0.35);
    if (gk > 0) {
      const e = out(gk);
      ctx.save();
      ctx.translate(960, 880);
      ctx.scale(lerp(1.25, 1, e), lerp(1.25, 1, e));
      ctx.globalAlpha = e;
      badge(ctx, 'IT FORGOT YOU ALREADY WROTE THIS', 0, 0, { size: 25, tone: 'danger', align: 'center' });
      ctx.restore();
    }
    return;
  }

  // hallucinate
  panelFrame(ctx, 'app/page.tsx');
  const [a0, a1] = beat.tType;
  const l1 = 'import { smartFix } from ';
  const l2 = "'@/lib/magic-utils'";
  text(ctx, '1', 220, 420, { size: 26, weight: 500, family: FONT_MONO, color: C.dim });
  codeLine(ctx, typer(l1 + l2, t, a0, a1), 280, 420, { size: 44, weight: 600 });
  const errK = span(t, beat.tErr, beat.tErr + 0.4);
  if (errK > 0) {
    const x2 = 280 + measure(ctx, l1, 44, 600, FONT_MONO);
    const w2 = measure(ctx, l2, 44, 600, FONT_MONO);
    ctx.save();
    ctx.strokeStyle = C.danger;
    ctx.lineWidth = 4;
    ctx.beginPath();
    for (let xx = 0; xx <= w2; xx += 12) {
      const py = 438 + Math.sin(xx * 0.36 + t * 6) * 5;
      xx ? ctx.lineTo(x2 + xx, py) : ctx.moveTo(x2, py);
    }
    ctx.stroke();
    ctx.restore();
    // tooltip
    const e = out(errK);
    ctx.save();
    ctx.globalAlpha = e;
    ctx.translate(x2, 472 + (1 - e) * 14);
    glass(ctx, 0, 0, 640, 78, { r: 14, fill: 'rgba(46,14,24,0.96)', stroke: rgba(C.danger, 0.6), sheen: false });
    glyph(ctx, 'x', 36, 39, 22, C.danger, 3.4);
    text(ctx, "Cannot find module '@/lib/magic-utils'", 62, 48, { size: 26, weight: 600, family: FONT_MONO, color: '#ffd9dd' });
    ctx.restore();
    // ghost package card
    const pk = out(span(t, beat.tErr + 0.35, beat.tErr + 0.85));
    if (pk > 0) {
      ctx.save();
      ctx.globalAlpha = pk;
      ctx.translate(0, (1 - pk) * 22);
      glass(ctx, 330, 600, 880, 210, { r: 22, fill: 'rgba(12,18,38,0.92)', stroke: rgba(C.cobaltHi, 0.28) });
      roundRect(ctx, 366, 646, 90, 90, 20);
      ctx.fillStyle = rgba(C.cobaltHi, 0.14);
      ctx.fill();
      glyph(ctx, 'doc', 411, 691, 44, C.cobaltHi, 3.4);
      text(ctx, 'magic-utils', 486, 682, { size: 40, weight: 750 });
      text(ctx, 'npm · 0 installs · does not exist', 486, 728, { size: 24, weight: 500, family: FONT_MONO, color: C.danger });
      badge(ctx, 'HALLUCINATED', 1160, 690, { size: 21, tone: 'danger', align: 'right' });
      ctx.restore();
    }
  }
};

/* — cliff: the context cliff — */
P.cliff = (ctx, beat, t) => {
  panelFrame(ctx, 'model output vs. project size');
  const x0 = 270;
  const x1 = 1700;
  const yTop = 290;
  const yBot = 840;
  const xc = 0.56;
  const ceilY = 396;
  // grid
  ctx.save();
  ctx.lineWidth = 1.5;
  for (let i = 0; i <= 4; i++) {
    const y = yTop + ((yBot - yTop) * i) / 4;
    ctx.strokeStyle = 'rgba(140,160,255,0.09)';
    ctx.beginPath();
    ctx.moveTo(x0, y);
    ctx.lineTo(x1, y);
    ctx.stroke();
  }
  text(ctx, 'QUALITY OF OUTPUT', x0, yTop - 26, { size: 21, weight: 600, family: FONT_MONO, ls: 3.5, color: C.dim });
  text(ctx, 'PROJECT SIZE  →', x1, yBot + 48, { size: 21, weight: 600, family: FONT_MONO, ls: 3.5, color: C.dim, align: 'right' });
  ctx.restore();

  // ceiling
  const ck = io(span(t, beat.tCeil, beat.tCeil + 0.9));
  if (ck > 0) {
    ctx.save();
    ctx.globalAlpha = ck;
    ctx.setLineDash([18, 14]);
    ctx.lineWidth = 3;
    ctx.strokeStyle = rgba(t >= beat.tCross ? C.danger : '#a7b6ff', 0.75);
    ctx.beginPath();
    ctx.moveTo(x0, ceilY);
    ctx.lineTo(x0 + (x1 - x0) * ck, ceilY);
    ctx.stroke();
    ctx.setLineDash([]);
    badge(ctx, 'INVISIBLE CEILING', x1 - 4, ceilY - 30, { size: 21, tone: t >= beat.tCross ? 'danger' : 'cobalt', align: 'right', family: FONT_MONO, ls: 3 });
    ctx.restore();
  }

  // curve: brilliant until xc, then falls off
  const q = (x) => {
    if (x <= xc) {
      const k = x / xc;
      return lerp(yBot - 40, ceilY + 64, ease.outCubic(k));
    }
    const k = sat((x - xc) / 0.11);
    return lerp(ceilY + 64, yBot - 6, ease.inCubic(k)) + Math.sin((x - xc - 0.11) * 26) * 8 * sat((x - xc - 0.11) * 8);
  };
  let prog = 0;
  if (t < beat.tCross) prog = io(span(t, beat.t0 + 0.4, beat.tCross)) * xc;
  else prog = xc + io(span(t, beat.tCross, beat.tCross + 0.95)) * 0.2;
  const N = 90;
  const pts = [];
  for (let i = 0; i <= N; i++) {
    const x = (i / N) * prog;
    pts.push([x0 + x * (x1 - x0), q(x)]);
  }
  const fallen = t >= beat.tCross;
  // area
  ctx.save();
  const ag = ctx.createLinearGradient(0, ceilY, 0, yBot);
  ag.addColorStop(0, rgba(fallen ? C.danger : C.cobalt, 0.34));
  ag.addColorStop(1, rgba(fallen ? C.danger : C.cobalt, 0.02));
  ctx.beginPath();
  ctx.moveTo(pts[0][0], yBot);
  pts.forEach(([px, py]) => ctx.lineTo(px, py));
  ctx.lineTo(pts[pts.length - 1][0], yBot);
  ctx.closePath();
  ctx.fillStyle = ag;
  ctx.fill();
  // stroke
  ctx.beginPath();
  pts.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = fallen ? C.danger : C.cobaltHi;
  ctx.shadowColor = rgba(fallen ? C.danger : C.cobalt, 0.8);
  ctx.shadowBlur = 26;
  ctx.stroke();
  ctx.restore();
  // head marker
  const [hx, hy] = pts[pts.length - 1];
  const headCol = fallen ? C.danger : C.gold;
  glowDot(ctx, hx, hy, 90, headCol, 0.85);
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(hx, hy, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = headCol;
  ctx.lineWidth = 5;
  ctx.stroke();

  // "feels brilliant" label on the climb
  const bk = out(span(t, beat.t0 + 1.2, beat.t0 + 1.8)) * (1 - span(t, beat.tCross - 0.1, beat.tCross + 0.3));
  if (bk > 0) {
    const lx = x0 + 0.22 * (x1 - x0);
    const ly = q(0.22) - 44;
    text(ctx, 'feels brilliant here', lx, ly, { size: 33, weight: 650, color: C.gold, alpha: bk });
  }
  // name stamp
  const nk = span(t, beat.tName, beat.tName + 0.4);
  if (nk > 0) {
    const e = out(nk);
    ctx.save();
    ctx.globalAlpha = e;
    ctx.translate(x0 + xc * (x1 - x0) + 60, 600);
    ctx.scale(lerp(1.3, 1, e), lerp(1.3, 1, e));
    text(ctx, 'THE CONTEXT CLIFF', 0, 0, { size: 54, weight: 800, color: C.ink, ls: -0.5 });
    text(ctx, 'invisible until you’re already falling', 2, 42, { size: 25, weight: 500, family: FONT_MONO, color: C.muted });
    ctx.strokeStyle = rgba(C.cobaltHi, 0.7);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(10, -74);
    ctx.lineTo(-22, -152);
    ctx.stroke();
    ctx.fillStyle = C.cobaltHi;
    ctx.beginPath();
    ctx.arc(-22, -156, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  // shockwave + flip label
  const shock = span(t, beat.tCross, beat.tCross + 0.8);
  if (shock > 0 && shock < 1) {
    const sx = x0 + xc * (x1 - x0);
    ctx.strokeStyle = rgba(C.danger, 0.85 * (1 - shock));
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(sx, ceilY + 64, 30 + shock * 240, 0, Math.PI * 2);
    ctx.stroke();
  }
  const fk = out(span(t, beat.tFlip, beat.tFlip + 0.45));
  if (fk > 0) {
    const e = out(span(t, beat.tFlip, beat.tFlip + 0.45));
    ctx.save();
    ctx.globalAlpha = fk;
    ctx.translate(1150, 726);
    ctx.scale(lerp(0.8, 1, ease.outBack(sat(span(t, beat.tFlip, beat.tFlip + 0.45)), 1.5)), lerp(0.8, 1, ease.outBack(sat(span(t, beat.tFlip, beat.tFlip + 0.45)), 1.5)));
    roundRect(ctx, -190, -46, 380, 92, 22);
    ctx.fillStyle = rgba(C.danger, 0.14);
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = rgba(C.danger, 0.8);
    ctx.stroke();
    text(ctx, 'flips overnight', 0, 14, { size: 40, weight: 800, color: C.danger, align: 'center' });
    ctx.restore();
    void e;
  }
  // caption
  const cap = out(span(t, beat.t0 + 0.8, beat.t0 + 1.4));
  text(ctx, fallen ? 'the second you cross the line, the whole experience changes' : 'right up until you cross it, the AI feels brilliant', 960, 950, { size: 29, weight: 550, color: C.muted, align: 'center', alpha: cap });
};

/* — memory window: fits / overflow — */
const FILES = ['page.tsx', 'api.ts', 'schema.ts', 'checkout.tsx', 'auth.ts', 'stripe.ts', 'ui/card.tsx', 'db.ts', 'layout.tsx', 'settings.tsx', 'cart.ts', 'hooks.ts', 'theme.tsx', 'route.ts', 'tests.ts', 'seed.ts', 'mail.ts', 'cron.ts', 'tokens.ts', 'types.ts'];
function fileCard(ctx, x, y, w, h, name, alpha = 1, tone = C.cobaltHi) {
  if (alpha <= 0.003) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  roundRect(ctx, x, y, w, h, 14);
  ctx.fillStyle = 'rgba(20,28,56,0.85)';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = rgba(tone, 0.32);
  ctx.stroke();
  roundRect(ctx, x + 14, y + 16, 34, 34, 9);
  ctx.fillStyle = rgba(tone, 0.16);
  ctx.fill();
  glyph(ctx, 'doc', x + 31, y + 33, 18, tone, 2.6);
  text(ctx, name, x + 58, y + 39, { size: Math.min(23, w * 0.085), weight: 600, family: FONT_MONO, color: C.ink, maxW: w - 70 });
  const r = rng(name.length * 7 + name.charCodeAt(0));
  for (let i = 0; i < 2; i++) {
    roundRect(ctx, x + 16, y + 62 + i * 18, (w - 32) * (0.5 + r() * 0.45), 9, 5);
    ctx.fillStyle = rgba(C.muted, 0.32);
    ctx.fill();
  }
  ctx.restore();
}

P.memory = (ctx, beat, t) => {
  const f = panelFrame(ctx, beat.mode === 'fits' ? 'AI context window — 3 files' : 'AI context window — your whole app');
  const shakeAmt = beat.mode === 'overflow' ? span(t, beat.tFull, beat.tFull + 1) : 0;
  const shx = shakeAmt ? Math.sin(t * 41) * 6 * shakeAmt : 0;
  const shy = shakeAmt ? Math.cos(t * 33) * 4 * shakeAmt : 0;
  ctx.save();
  ctx.translate(shx, shy);

  if (beat.mode === 'fits') {
    const used = 16;
    // capacity bar
    text(ctx, 'CONTEXT USED', 166, 262, { size: 20, weight: 700, family: FONT_MONO, ls: 4, color: C.muted });
    const barX = 440;
    const barW = 740;
    roundRect(ctx, barX, 242, barW, 26, 13);
    ctx.fillStyle = 'rgba(140,160,255,0.12)';
    ctx.fill();
    roundRect(ctx, barX, 242, barW * (used / 100), 26, 13);
    ctx.fillStyle = C.cobalt;
    ctx.fill();
    text(ctx, 'plenty of room', barX + barW + 24, 263, { size: 24, weight: 600, family: FONT_MONO, color: C.ok });
    text(ctx, '400 lines · 3 files', 1754, 263, { size: 22, weight: 600, family: FONT_MONO, color: C.muted, align: 'right' });
    const files = [
      ['page.tsx', 180, 340],
      ['api.ts', 720, 340],
      ['schema.ts', 1260, 340],
    ];
    files.forEach(([nm, x, y], i) => {
      const k = out(span(t, beat.t0 + 0.35 + i * 0.18, beat.t0 + 0.85 + i * 0.18));
      if (k <= 0) return;
      ctx.save();
      ctx.globalAlpha = k;
      ctx.translate(0, (1 - k) * 26);
      fileCard(ctx, x, y, 480, 120, nm, 1, [C.cobaltHi, C.gold, C.cobaltHi][i]);
      ctx.restore();
    });
    // whole-board view
    const vk = out(span(t, beat.tView, beat.tView + 0.5));
    if (vk > 0) {
      text(ctx, 'It sees the whole board.', 960, 560, { size: 46, weight: 750, align: 'center', alpha: vk });
      const nodes = ['variables', 'routes', 'components'];
      nodes.forEach((nm, i) => {
        const at = beat.tNodes[i];
        const k = out(span(t, at, at + 0.4));
        if (k <= 0) return;
        const nx = [420, 960, 1500][i];
        const ny = 730;
        // wire up to its file card
        ctx.save();
        ctx.globalAlpha = k;
        ctx.strokeStyle = rgba(C.cobaltHi, 0.55);
        ctx.lineWidth = 3;
        ctx.setLineDash([8, 8]);
        ctx.beginPath();
        ctx.moveTo(files[i][1] + 240, 462);
        ctx.lineTo(nx, ny - 44);
        ctx.stroke();
        ctx.setLineDash([]);
        glass(ctx, nx - 180, ny - 44, 360, 88, { r: 44, fill: 'rgba(18,26,54,0.95)', stroke: rgba(C.gold, 0.5) });
        glyph(ctx, i === 0 ? 'bolt' : i === 1 ? 'arrow' : 'cube', nx - 136, ny, 26, C.gold, 3.2);
        text(ctx, nm, nx - 108, ny + 10, { size: 30, weight: 650 });
        ctx.restore();
      });
    }
    const tk = out(span(t, beat.tTag, beat.tTag + 0.4));
    if (tk > 0) badge(ctx, 'EVERYTHING IN VIEW ✓', 960, 900, { size: 24, tone: 'ok', align: 'center', alpha: tk });
  } else {
    const fullAt = beat.tFull;
    const pct = lerp(12, 100, io(span(t, beat.t0 + 0.2, fullAt))) + (t > fullAt ? Math.min(24, (t - fullAt) * 30) : 0);
    const over = t >= fullAt;
    text(ctx, 'CONTEXT USED', 166, 262, { size: 20, weight: 700, family: FONT_MONO, ls: 4, color: C.muted });
    const barX = 440;
    const barW = 900;
    roundRect(ctx, barX, 242, barW, 26, 13);
    ctx.fillStyle = 'rgba(140,160,255,0.12)';
    ctx.fill();
    const fillW = barW * Math.min(1, pct / 100);
    roundRect(ctx, barX, 242, fillW, 26, 13);
    ctx.fillStyle = over ? C.danger : C.cobalt;
    ctx.fill();
    if (over) glowDot(ctx, barX + fillW, 255, 60, C.danger, 0.7);
    text(ctx, `${Math.round(pct)}%`, barX + barW + 24, 264, { size: 30, weight: 750, family: FONT_MONO, color: over ? C.danger : C.cobaltHi });
    text(ctx, over ? 'OVERFLOW' : 'filling up…', 1754, 263, { size: 23, weight: 700, family: FONT_MONO, ls: 2, color: over ? C.danger : C.muted, align: 'right' });

    const cols = 6;
    const cw2 = 232;
    const chh = 108;
    const gx = 26;
    const gy = 18;
    const x00 = 168;
    const y00 = 310;
    const tSpill = beat.tSpill;
    ctx.save();
    roundRect(ctx, 146, 290, 1640, 590, 18);
    ctx.clip();
    for (let i = 0; i < 30; i++) {
      const att = beat.t0 + 0.25 + i * ((fullAt - beat.t0 - 0.7) / 30);
      const k = out(span(t, att, att + 0.35));
      if (k <= 0) continue;
      const r = i % cols;
      const c2 = Math.floor(i / cols);
      const jit = over ? Math.sin(t * 29 + i * 1.3) * 4 : 0;
      fileCard(ctx, x00 + r * (cw2 + gx) + jit, y00 + c2 * (chh + gy) + jit * 0.6, cw2, chh, FILES[i % FILES.length], k, over && i > 12 ? C.danger : C.cobaltHi);
    }
    ctx.restore();
    // frame overflowing: cards spill above the top edge
    const sk = io(span(t, tSpill, tSpill + 1.2));
    if (sk > 0) {
      for (let i = 0; i < 6; i++) {
        const px = 200 + i * 268 + Math.sin(t * 3 + i) * 14;
        const py = 292 - sk * (36 + i * 13) - Math.sin(t * 2.2 + i) * 10;
        ctx.save();
        ctx.translate(px + 100, py - 20);
        ctx.rotate(Math.sin(t * 2.6 + i * 1.9) * 0.22 * sk + (i - 2.5) * 0.05);
        ctx.globalAlpha = sat(sk * 1.6);
        fileCard(ctx, -100, -50, 200, 96, FILES[(i * 3 + 1) % FILES.length], 1, C.danger);
        ctx.restore();
      }
    }
    const gk = span(t, beat.tTag, beat.tTag + 0.4);
    if (gk > 0) badge(ctx, 'It can no longer hold your project in its head', 960, 918, { size: 25, tone: 'danger', align: 'center', alpha: out(gk), family: FONT_SANS, ls: 0.3 });
  }
  ctx.restore();
};

/* — roles: five jobs crammed into one thread — */
P.roles = (ctx, beat, t) => {
  panelFrame(ctx, 'one thread · one context window');
  const wx = 1150;
  const wy = 216;
  const ww = 620;
  const wh = 698;
  glass(ctx, wx, wy, ww, wh, { r: 24, fill: 'rgba(12,18,40,0.95)', stroke: rgba(C.cobaltHi, 0.32) });
  text(ctx, 'ONE CHAT THREAD', wx + 32, wy + 52, { size: 21, weight: 700, family: FONT_MONO, ls: 4, color: C.muted });
  glowDot(ctx, wx + ww - 46, wy + 45, 24, C.cobaltHi, 0.9);
  ctx.fillStyle = C.cobaltHi;
  ctx.beginPath();
  ctx.arc(wx + ww - 46, wy + 45, 7, 0, Math.PI * 2);
  ctx.fill();

  const roles = ['Front-end designer', 'Backend architect', 'Database engineer', 'Security auditor', 'QA tester'];
  const icons = ['cube', 'code', 'db', 'shield', 'check'];
  const overflow = t >= beat.tOverflow;
  const admitted = beat.tRoles.filter((a) => t >= a + 0.65).length;
  const pct = lerp(14, 100, Math.min(1, (admitted + (t >= beat.tRoles[0] ? 0.25 : 0)) / roles.length)) + (overflow ? 18 : 0);
  const shake = overflow ? Math.sin(t * 44) * 5 : 0;

  // admitted bars inside the window
  ctx.save();
  roundRect(ctx, wx + 16, wy + 76, ww - 32, wh - 190, 18);
  ctx.clip();
  beat.tRoles.forEach((at, i) => {
    const fly = io(span(t, at + 0.25, at + 0.75));
    if (fly <= 0 || fly >= 1) return;
    // flying card from the left list into the window
    const sx = 170;
    const sy = 226 + i * 128;
    const ex = wx + 48;
    const ey = wy + 100 + i * 84;
    const x = lerp(sx, ex, fly);
    const y = lerp(sy, ey, fly) - Math.sin(fly * Math.PI) * 80;
    const sc = lerp(1, 0.66, fly);
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(sc, sc);
    ctx.globalAlpha = 1 - Math.pow(fly, 6);
    glass(ctx, 0, 0, 660, 96, { r: 20, fill: 'rgba(16,24,52,0.97)', stroke: rgba(C.cobaltHi, 0.45) });
    glyph(ctx, icons[i], 50, 48, 34, C.cobaltHi, 3.4);
    text(ctx, roles[i], 92, 59, { size: 33, weight: 650 });
    ctx.restore();
  });
  beat.tRoles.forEach((at, i) => {
    const k = out(span(t, at + 0.7, at + 1.05));
    if (k <= 0) return;
    const jx = overflow ? Math.sin(t * 37 + i) * 6 : 0;
    const y = wy + 100 + i * 84;
    ctx.save();
    ctx.globalAlpha = k;
    roundRect(ctx, wx + 36 + jx, y, ww - 72, 66, 16);
    ctx.fillStyle = rgba(overflow ? C.danger : C.cobaltHi, 0.14);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = rgba(overflow ? C.danger : C.cobaltHi, 0.4);
    ctx.stroke();
    text(ctx, roles[i], wx + 58 + jx, y + 43, { size: 27, weight: 600, color: overflow ? '#ffd7db' : C.ink, maxW: ww - 190 });
    text(ctx, `job ${i + 1}`, wx + ww - 58 + jx, y + 42, { size: 19, weight: 600, family: FONT_MONO, color: C.dim, align: 'right' });
    ctx.restore();
  });
  ctx.restore();
  // capacity bar
  const barX = wx + 36;
  const barY = wy + wh - 86;
  const barW = ww - 72;
  roundRect(ctx, barX, barY, barW, 22, 11);
  ctx.fillStyle = 'rgba(140,160,255,0.12)';
  ctx.fill();
  roundRect(ctx, barX, barY, barW * Math.min(1, pct / 100), 22, 11);
  ctx.fillStyle = overflow ? C.danger : C.cobalt;
  ctx.fill();
  text(ctx, overflow ? 'CONTEXT OVERFLOW' : 'CONTEXT', barX, barY + 58, { size: 20, weight: 700, family: FONT_MONO, ls: 3.5, color: overflow ? C.danger : C.muted });
  text(ctx, `${Math.min(118, Math.round(pct))}%`, barX + barW, barY + 60, { size: 27, weight: 750, family: FONT_MONO, color: overflow ? C.danger : C.cobaltHi, align: 'right' });

  // role list on the left
  beat.tRoles.forEach((at, i) => {
    const k = out(span(t, at - 0.15, at + 0.3));
    if (k <= 0) return;
    const y = 226 + i * 128;
    ctx.save();
    ctx.globalAlpha = k;
    ctx.translate((1 - k) * -40, 0);
    glass(ctx, 170, y, 660, 96, { r: 22, fill: 'rgba(14,20,42,0.94)', stroke: rgba(C.cobaltHi, 0.3) });
    roundRect(ctx, 194, y + 18, 60, 60, 16);
    ctx.fillStyle = rgba(C.cobaltHi, 0.15);
    ctx.fill();
    glyph(ctx, icons[i], 224, y + 48, 30, C.cobaltHi, 3.2);
    text(ctx, roles[i], 274, y + 60, { size: 34, weight: 680 });
    ctx.restore();
  });
  const tk = out(span(t, beat.tTag, beat.tTag + 0.4));
  if (tk > 0) {
    const e = out(span(t, beat.tTag, beat.tTag + 0.4));
    ctx.save();
    ctx.translate(500, 892);
    ctx.scale(lerp(1.2, 1, e), lerp(1.2, 1, e));
    ctx.globalAlpha = tk;
    badge(ctx, 'ALL AT ONCE · ONE OVERFLOWING WINDOW', 0, 0, { size: 25, tone: 'danger', align: 'center', family: FONT_MONO, ls: 2 });
    ctx.restore();
  }
};

/* — slot machine: pays once, drains after — */
const REEL_SYMS = ['$', 'bolt', 'bug', 'spark', 'x', 'check'];
function reelSymbol(ctx, sym, x, y, size, color) {
  if (sym === '$') {
    text(ctx, '$', x, y + size * 0.34, { size: size * 1.15, weight: 800, color, align: 'center', family: FONT_SANS });
  } else glyph(ctx, sym, x, y, size * 0.9, color, 4.2);
}

P.slot = (ctx, beat, t) => {
  panelFrame(ctx, 'the house always wins', { tone: 'danger' });
  const cx = 700;
  const top = 190;
  const cw = 600;
  const chh = 660;
  // cabinet
  glass(ctx, cx - cw / 2, top, cw, chh, { r: 36, fill: 'rgba(20,16,30,0.96)', stroke: rgba(C.gold, 0.55) });
  glowDot(ctx, cx, top + 210, 380, C.gold, 0.16);
  text(ctx, 'AI SLOT', cx, top + 58, { size: 27, weight: 800, family: FONT_MONO, ls: 12, color: C.gold, align: 'center' });
  // bulbs
  for (let i = 0; i < 9; i++) {
    const bx = cx - 220 + i * 55;
    const on = (Math.floor(t * 6) + i) % 3 === 0;
    glowDot(ctx, bx, top + 92, 16, C.gold, on ? 0.95 : 0.25);
    ctx.fillStyle = on ? '#ffe2ac' : 'rgba(255,180,60,0.3)';
    ctx.beginPath();
    ctx.arc(bx, top + 92, 5.5, 0, Math.PI * 2);
    ctx.fill();
  }
  // reel window
  const rx = cx - 246;
  const ry = top + 128;
  const rw = 492;
  const rh = 300;
  roundRect(ctx, rx, ry, rw, rh, 24);
  ctx.fillStyle = '#07090f';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = rgba(C.gold, 0.45);
  ctx.stroke();
  const winState = t < beat.tStop1 ? 0 : t < beat.tSpin2 ? 1 : t < beat.tStop2 ? 0 : 2;
  const spin1 = span(t, beat.tSpin1, beat.tStop1);
  const spin2 = span(t, beat.tSpin2, beat.tStop2);
  const spinning = (t >= beat.tSpin1 && t < beat.tStop1) || (t >= beat.tSpin2 && t < beat.tStop2);
  const landings = [
    ['spark', 'bolt', 'coin'],
    ['$', '$', '$'],
    ['bug', 'x', 'bug'],
  ];
  const symCol = [C.cobaltHi, C.gold, C.danger][winState];
  ctx.save();
  roundRect(ctx, rx + 6, ry + 6, rw - 12, rh - 12, 18);
  ctx.clip();
  for (let c2 = 0; c2 < 3; c2++) {
    const colX = rx + 86 + c2 * 160;
    const phase = spinning1or2(t, beat, c2);
    const baseSym = winState === 1 ? '$' : winState === 2 ? ['bug', 'x', 'bug'][c2] : ['spark', 'bolt', '$'][c2];
    if (phase.active) {
      // scrolling symbols
      for (let k = -1; k < 4; k++) {
        const yy = ry + rh / 2 + (k + ((phase.p * 4 + c2 * 0.37) % 1)) * 118 - 60;
        const sym = REEL_SYMS[(k + 6 + Math.floor(phase.p * 14 + c2 * 2)) % REEL_SYMS.length];
        ctx.globalAlpha = 0.5;
        reelSymbol(ctx, sym === 'coin' ? '$' : sym, colX, yy - 18, 74, C.muted);
      }
      ctx.globalAlpha = 1;
    } else {
      // settle bounce
      const stopT = winState === 1 ? beat.tStop1 : winState === 2 ? beat.tStop2 : 0;
      const settle = 1 - Math.exp(-Math.max(0, t - stopT) * 9) * Math.cos(Math.max(0, t - stopT) * 22);
      ctx.save();
      ctx.translate(colX, ry + rh / 2 + (1 - settle) * -14);
      reelSymbol(ctx, baseSym, 0, -18, 84, winState === 2 ? C.danger : winState === 1 ? C.gold : C.cobaltHi);
      ctx.restore();
      // separator lines
      ctx.fillStyle = 'rgba(255,255,255,0.06)';
      ctx.fillRect(rx + 40 + c2 * 160 * 1.0 + 60, ry, 2, rh);
    }
  }
  ctx.restore();
  if (winState === 1) {
    const happy = out(span(t, beat.tStop1, beat.tStop1 + 0.4));
    glowDot(ctx, cx, ry + rh / 2, 300, C.gold, 0.4 * happy);
    const r = rng(9);
    for (let i = 0; i < 14; i++) {
      const a = r() * Math.PI * 2;
      const d = 60 + r() * 170 * happy;
      ctx.fillStyle = rgba(i % 2 ? C.gold : '#fff2d4', (1 - happy * 0.7) * 0.9);
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * d, ry + rh / 2 + Math.sin(a) * d * 0.7, 4 + r() * 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // result label under the reels
  const label =
    t < beat.tSpin2
      ? { s: 'FIRST SPIN — PAYS OUT', tone: C.gold, a: out(span(t, beat.tStop1, beat.tStop1 + 0.3)) }
      : { s: 'EVERY SPIN AFTER — TAKES IT BACK', tone: C.danger, a: out(span(t, beat.tStop2, beat.tStop2 + 0.3)) };
  text(ctx, label.s, cx, ry + rh + 64, { size: 27, weight: 750, family: FONT_MONO, ls: 2, color: label.tone, align: 'center', alpha: label.a });
  // lever
  const pull = spinning1or2(t, beat, 0).active ? 1 : 0;
  ctx.save();
  ctx.translate(cx + cw / 2 + 44, top + 286);
  ctx.strokeStyle = C.muted;
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(46, -70 + pull * 76);
  ctx.stroke();
  ctx.fillStyle = C.danger;
  ctx.beginPath();
  ctx.arc(46, -78 + pull * 76, 17, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // payout tray
  roundRect(ctx, cx - 150, top + chh - 90, 300, 44, 14);
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.fill();
  ctx.strokeStyle = rgba(C.gold, 0.35);
  ctx.lineWidth = 2;
  ctx.stroke();

  // wallet panel on the right
  const wx = 1160;
  const wy = 220;
  const ww = 560;
  const wh = 620;
  glass(ctx, wx, wy, ww, wh, { r: 26, fill: 'rgba(12,18,40,0.93)', stroke: rgba(C.cobaltHi, 0.26) });
  text(ctx, 'YOUR WALLET', wx + 36, wy + 56, { size: 21, weight: 700, family: FONT_MONO, ls: 4, color: C.muted });
  const dk = io(span(t, beat.tDrain[0], beat.tDrain[1]));
  const bal = Math.round(100 * (1 - dk));
  text(ctx, `$${bal}`, wx + 36, wy + 216, { size: 140, weight: 800, color: bal > 0 ? C.ink : C.danger, ls: -4 });
  glowDot(ctx, wx + ww - 120, wy + 170, 120, bal > 0 ? C.gold : C.danger, 0.35);
  // wallet bar
  roundRect(ctx, wx + 36, wy + 252, ww - 72, 24, 12);
  ctx.fillStyle = 'rgba(140,160,255,0.12)';
  ctx.fill();
  if (bal > 0) {
    roundRect(ctx, wx + 36, wy + 252, (ww - 72) * (bal / 100), 24, 12);
    const g = ctx.createLinearGradient(wx, 0, wx + ww, 0);
    g.addColorStop(0, C.gold);
    g.addColorStop(1, '#ff8a3c');
    ctx.fillStyle = g;
    ctx.fill();
  }
  // coins leaving the wallet
  const r2 = rng(41);
  for (let i = 0; i < 16; i++) {
    const t0 = beat.tDrain[0] + (i / 16) * (beat.tDrain[1] - beat.tDrain[0]);
    const lt = t - t0;
    if (lt < 0 || lt > 1.1) continue;
    const cxp = wx + 60 + r2() * (ww - 120) + Math.sin(lt * 6 + i) * 16;
    const cyp = wy + 300 + lt * 190;
    ctx.save();
    ctx.globalAlpha = 1 - sat((lt - 0.6) / 0.5);
    ctx.beginPath();
    ctx.arc(cxp, cyp, 15, 0, Math.PI * 2);
    ctx.fillStyle = C.gold;
    ctx.fill();
    ctx.strokeStyle = '#8a5a12';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();
  }
  // top-up nag
  const nag = out(span(t, beat.tStop2 + 0.2, beat.tStop2 + 0.6));
  if (nag > 0) {
    ctx.save();
    ctx.globalAlpha = nag;
    ctx.translate(wx + ww / 2, wy + 500 + Math.sin(t * 5) * 4);
    roundRect(ctx, -196, -40, 392, 80, 40);
    ctx.fillStyle = rgba(C.danger, 0.14);
    ctx.fill();
    ctx.strokeStyle = rgba(C.danger, 0.7);
    ctx.lineWidth = 3;
    ctx.stroke();
    text(ctx, 'TOP UP TO CONTINUE', 0, 10, { size: 27, weight: 750, family: FONT_MONO, ls: 2, color: C.danger, align: 'center' });
    ctx.restore();
  }
  const cap = out(span(t, beat.t0 + 0.5, beat.t0 + 1.2));
  text(ctx, 'a slot machine that pays out on the first spin', 960, 952, { size: 30, weight: 550, color: C.muted, align: 'center', alpha: cap });
};
function spinning1or2(t, beat, seed) {
  const a = t >= beat.tSpin1 && t < beat.tStop1;
  const b2 = t >= beat.tSpin2 && t < beat.tStop2;
  if (a) return { active: true, p: (t - beat.tSpin1) / (beat.tStop1 - beat.tSpin1) + seed * 0.1 };
  if (b2) return { active: true, p: (t - beat.tSpin2) / (beat.tStop2 - beat.tSpin2) + seed * 0.1 };
  return { active: false, p: 0 };
}

/* — foundation: patching the surface while the base rots — */
P.foundation = (ctx, beat, t) => {
  panelFrame(ctx, 'your app — in cross-section');
  const lx = 380;
  const lw = 1160;
  const lh = 108;
  const gap = 26;
  const layers = ['UI · surface', 'State management', 'Data layer', 'Billing & auth'];
  const y0 = 300;
  const crack = (i) => {
    // crack appears bottom-up
    const [c0, c1] = beat.tCrack;
    const start = lerp(c0, c1 - 0.7, 1 - i / (layers.length - 1));
    return io(span(t, start, start + 0.9));
  };
  layers.forEach((nm, i) => {
    const y = y0 + i * (lh + gap);
    const k = out(span(t, beat.t0 + 0.25 + (3 - i) * 0.12, beat.t0 + 0.8 + (3 - i) * 0.12));
    const ck = crack(i);
    const rot = ck;
    ctx.save();
    ctx.globalAlpha = k;
    ctx.translate(0, (1 - k) * 30);
    glass(ctx, lx, y, lw, lh, {
      r: 20,
      fill: i === 0 ? 'rgba(16,24,50,0.95)' : 'rgba(11,16,34,0.95)',
      stroke: rot > 0.2 ? rgba(C.danger, 0.25 + rot * 0.45) : C.line,
      glow: rot > 0.5 ? C.danger : null,
      glowA: 0.22,
    });
    text(ctx, nm, lx + 36, y + lh / 2 + 11, { size: 33, weight: i === 0 ? 700 : 600, color: rot > 0.5 && i > 0 ? '#ffd7db' : C.ink });
    // layer integrity badge
    if (i === 0) {
      badge(ctx, 'patched', lx + lw - 36, y + lh / 2, { size: 21, tone: 'gold', align: 'right' });
    } else if (ck > 0.1) {
      text(ctx, ck > 0.75 ? 'ROTTING' : 'cracking…', lx + lw - 36, y + lh / 2 + 9, { size: 22, weight: 700, family: FONT_MONO, ls: 2.5, color: C.danger, align: 'right', alpha: ck });
    }
    // cracks
    if (ck > 0.02 && i > 0) {
      const r = rng(i * 131 + 7);
      ctx.save();
      roundRect(ctx, lx, y, lw, lh, 20);
      ctx.clip();
      ctx.strokeStyle = rgba(C.danger, 0.85);
      ctx.lineWidth = 3.5;
      ctx.lineJoin = 'round';
      const n = 3;
      for (let j = 0; j < n; j++) {
        let px = lx + 420 + (j * lw) / 3.2 + r() * 120;
        let py = y + lh;
        ctx.beginPath();
        ctx.moveTo(px, py);
        const segs = 5;
        for (let s2 = 0; s2 < segs; s2++) {
          px += (r() - 0.5) * 90;
          py -= lh / segs;
          ctx.lineTo(px, py);
          if (s2 / segs > ck) break;
        }
        ctx.globalAlpha = k * ck;
        ctx.stroke();
      }
      ctx.restore();
    }
    ctx.restore();
    // patch tiles slapped on the surface
    if (i === 0) {
      const labels = ['patch #1', 'hotfix', 'band-aid'];
      beat.tPatches.forEach((at, pi) => {
        const pk = span(t, at, at + 0.4);
        if (pk <= 0) return;
        const e = out(pk);
        const px = lx + 620 + pi * 190;
        ctx.save();
        ctx.translate(px, y - 4);
        ctx.rotate(-0.06 + (1 - e) * -0.5 + pi * 0.05);
        ctx.scale(lerp(1.5, 1, e), lerp(1.5, 1, e));
        ctx.globalAlpha = e;
        roundRect(ctx, -82, -24, 164, 48, 12);
        ctx.fillStyle = rgba(C.gold, 0.92);
        ctx.fill();
        text(ctx, labels[pi], 0, 9, { size: 23, weight: 750, family: FONT_MONO, color: '#1a1206', align: 'center' });
        ctx.restore();
      });
    }
  });
  // arrow: surface vs foundation
  const tk = span(t, beat.tTag, beat.tTag + 0.4);
  if (tk > 0) {
    const e = out(tk);
    ctx.save();
    ctx.globalAlpha = e;
    ctx.translate(650, 790);
    ctx.scale(lerp(1.2, 1, e), lerp(1.2, 1, e));
    badge(ctx, 'symptoms patched · foundation rotting', 0, 0, { size: 26, tone: 'danger', align: 'center', family: FONT_MONO, ls: 1.5 });
    ctx.restore();
  }
  text(ctx, '↓ it looks fine from up here', 380, 898, { size: 23, weight: 500, family: FONT_MONO, color: C.dim, align: 'left', alpha: out(span(t, beat.t0 + 1.2, beat.t0 + 1.8)) });
};

/* — chat: resolved / tuesday — */
P.chat = (ctx, beat, t) => {
  const tuesday = beat.mode === 'tuesday';
  panelFrame(ctx, tuesday ? 'AI assistant — Tuesday 2:07 pm' : 'AI assistant');
  const wx = 360;
  const wy = 200;
  const ww = 1200;
  const wh = 720;
  glass(ctx, wx, wy, ww, wh, { r: 26, fill: 'rgba(11,16,36,0.95)', stroke: C.line });
  const bubble = (s, side, at, o = {}) => {
    const k = out(span(t, at, at + 0.35));
    if (k <= 0) return;
    const fs = o.size || 30;
    const maxW = o.maxW || 620;
    const typ = o.typer ? typer(s, t, at, at + (o.typeDur || 0.9)) : s;
    const w2 = Math.min(maxW, measure(ctx, typ, fs, 600)) + 56;
    const x = side === 'u' ? wx + ww - 56 - w2 : wx + 56;
    const y = o.y;
    const h2 = o.h || fs + 46;
    ctx.save();
    ctx.globalAlpha = k;
    ctx.translate(0, (1 - k) * 18);
    roundRect(ctx, x, y, w2, h2, 22);
    ctx.fillStyle = side === 'u' ? rgba(C.cobalt, 0.26) : 'rgba(22,30,58,0.92)';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = side === 'u' ? rgba(C.cobaltHi, 0.55) : C.line;
    ctx.stroke();
    text(ctx, typ, x + 28, y + h2 / 2 + fs * 0.34, { size: fs, weight: side === 'u' ? 600 : 600, color: C.ink });
    ctx.restore();
  };
  if (!tuesday) {
    // resolved
    bubble('the button still isn’t centered', 'u', beat.tUser, { y: 250, size: 30 });
    const ak = out(span(t, beat.tAi, beat.tAi + 0.45));
    if (ak > 0) {
      const sx = wx + 56;
      const sy = 356;
      const sw = 760;
      const sh = 250;
      // sparkles behind the bubble
      const spark = span(t, beat.tSpark, beat.tSpark + 0.7);
      if (spark > 0 && spark < 1) {
        const r = rng(5);
        for (let i = 0; i < 14; i++) {
          const a = r() * Math.PI * 2;
          const d = 40 + spark * (180 + r() * 190);
          glowDot(ctx, sx + sw / 2 + Math.cos(a) * d, sy + sh / 2 + Math.sin(a) * d * 0.75, 26, i % 2 ? C.gold : C.cobaltHi, (1 - spark) * 0.9);
        }
      }
      ctx.save();
      ctx.globalAlpha = ak;
      ctx.translate(0, (1 - ak) * 24);
      glass(ctx, sx, sy, sw, sh, { r: 28, fill: 'rgba(20,28,56,0.96)', stroke: rgba(C.gold, 0.55), glow: spark < 1 ? C.gold : null, glowA: 0.3 });
      glowDot(ctx, sx + 62, sy + 56, 30, C.cobaltHi, 0.9);
      ctx.fillStyle = C.cobaltHi;
      ctx.beginPath();
      ctx.arc(sx + 62, sy + 56, 8, 0, Math.PI * 2);
      ctx.fill();
      text(ctx, 'AI ASSISTANT', sx + 86, sy + 62, { size: 20, weight: 700, family: FONT_MONO, ls: 3.5, color: C.muted });
      text(ctx, '“I’ve resolved the issue!”', sx + 44, sy + 150, { size: 54, weight: 800, ls: -0.8 });
      const dk = out(span(t, beat.tSpark, beat.tSpark + 0.35));
      ctx.globalAlpha = ak * dk;
      roundRect(ctx, sx + 44, sy + 186, 250, 44, 22);
      ctx.fillStyle = rgba(C.gold, 0.16);
      ctx.fill();
      ctx.strokeStyle = rgba(C.gold, 0.7);
      ctx.lineWidth = 2.5;
      ctx.stroke();
      glyph(ctx, 'check', sx + 72, sy + 208, 18, C.gold, 3.2);
      text(ctx, 'confidence: 100%', sx + 94, sy + 217, { size: 23, weight: 700, family: FONT_MONO, color: C.gold });
      ctx.restore();
    }
    // cracks creeping into the frame
    const ck = span(t, beat.t0 + 1.4, beat.t1 - 0.2);
    if (ck > 0) {
      ctx.save();
      ctx.strokeStyle = rgba(C.danger, 0.75);
      ctx.lineWidth = 3.5;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(wx + ww, wy + 70);
      ctx.lineTo(wx + ww - 90 * ck, wy + 130);
      ctx.lineTo(wx + ww - 60 * ck, wy + 230);
      ctx.lineTo(wx + ww - 140 * ck, wy + 320 + ck * 60);
      ctx.stroke();
      ctx.restore();
    }
    // caption
    const tk = out(span(t, beat.tTag, beat.tTag + 0.45));
    if (tk > 0) {
      text(ctx, 'complete, polite confidence — every single time', 960, 892, { size: 34, weight: 600, color: C.muted, align: 'center', alpha: tk });
    }
    // typing dots while waiting
    const dots = span(t, beat.tUser + 0.5, beat.tAi - 0.1);
    if (dots > 0 && dots < 1) {
      for (let i = 0; i < 3; i++) {
        const a = 0.35 + 0.65 * Math.abs(Math.sin(t * 6 - i * 0.7));
        ctx.fillStyle = rgba(C.cobaltHi, a);
        ctx.beginPath();
        ctx.arc(wx + 88 + i * 22, 322, 7, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else {
    // TUESDAY chip
    const dk = out(span(t, beat.t0 + 0.1, beat.t0 + 0.5));
    ctx.save();
    ctx.globalAlpha = dk;
    roundRect(ctx, wx + 56, 250, 250, 74, 18);
    ctx.fillStyle = rgba(C.gold, 0.14);
    ctx.fill();
    ctx.strokeStyle = rgba(C.gold, 0.65);
    ctx.lineWidth = 2.5;
    ctx.stroke();
    glyph(ctx, 'clock', wx + 98, 287, 30, C.gold, 3.2);
    text(ctx, 'TUESDAY', wx + 128, 296, { size: 28, weight: 750, family: FONT_MONO, ls: 3, color: C.gold });
    ctx.restore();
    bubble('why isn’t my state variable updating?', 'u', beat.tUser, { y: 356, size: 30 });
    bubble('Have you tried adding a useEffect?', 'a', beat.tAi, { y: 456, size: 30, typer: true, typeDur: 0.8 });
    bubble('…no.', 'u', beat.tUser2, { y: 560, size: 32 });
    bubble('Try useMemo.', 'a', beat.tAi2, { y: 656, size: 30, typer: true, typeDur: 0.45 });
    // spinning hours badge
    const hk = out(span(t, beat.t0 + 0.6, beat.t0 + 1.1));
    if (hk > 0) {
      ctx.save();
      ctx.globalAlpha = hk;
      ctx.translate(wx + ww - 132, 290);
      ctx.strokeStyle = rgba(C.cobaltHi, 0.7);
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(0, 0, 44, t * 2.4, t * 2.4 + Math.PI * 1.5);
      ctx.stroke();
      glyph(ctx, 'clock', 0, 0, 40, C.cobaltHi, 3.4);
      ctx.restore();
      text(ctx, 'hours pass', wx + ww - 200, 302, { size: 22, weight: 500, family: FONT_MONO, color: C.dim, align: 'right' });
    }
  }
};

/* — terminal full of red — */
P.terminal = (ctx, beat, t) => {
  panelFrame(ctx, 'terminal — npm run build', { tone: 'danger' });
  const ex = 180;
  const ey = 240;
  const ew = 1560;
  const eh = 660;
  roundRect(ctx, ex, ey, ew, eh, 18);
  ctx.fillStyle = 'rgba(24,6,10,0.9)';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = rgba(C.danger, 0.4);
  ctx.stroke();
  const errs = [
    'ERROR in ./app/checkout.tsx:42:18',
    'TypeError: Cannot read properties of undefined (reading ‘cart’)',
    '  at CheckoutPage (checkout.tsx:42:18)',
    '× Build failed — 17 errors',
    'ReferenceError: session is not defined',
    '  at getSession (auth.ts:9:11)',
    'ERROR in ./lib/stripe.ts:88',
    'Unhandled rejection: 500 Internal Server Error',
    'FAIL src/lib/stripe.test.ts',
    'npm ERR! code 1',
    'npm ERR! path /app',
  ];
  const scroll = (t - beat.t0) * 34;
  ctx.save();
  roundRect(ctx, ex + 2, ey + 2, ew - 4, eh - 4, 16);
  ctx.clip();
  for (let i = 0; i < 15; i++) {
    const src = i + Math.floor(scroll / 44);
    const yy = ey + 56 + i * 44 - (scroll % 44);
    const line = errs[src % errs.length];
    const hot = src % 5 === 1;
    text(ctx, line, ex + 36, yy, { size: 27, weight: hot ? 700 : 500, family: FONT_MONO, color: hot ? '#ff6b79' : rgba(C.danger, 0.72) });
  }
  ctx.restore();
  glowDot(ctx, 300, 880, 400, C.danger, 0.16);
  if (Math.floor(t * 2.4) % 2 === 0) {
    ctx.fillStyle = '#ff6b79';
    ctx.fillRect(ex + 36, ey + eh - 44, 15, 26);
  }
  text(ctx, '$ ', ex + 36, ey + eh - 18, { size: 26, weight: 600, family: FONT_MONO, color: C.muted });
  const tk = span(t, beat.tTag, beat.tTag + 0.4);
  if (tk > 0) {
    const e = out(tk);
    ctx.save();
    ctx.translate(1340, 890);
    ctx.rotate(-0.02);
    ctx.scale(lerp(1.3, 1, e), lerp(1.3, 1, e));
    ctx.globalAlpha = e;
    badge(ctx, '…hear me out', 0, 0, { size: 34, tone: 'gold', align: 'center', family: FONT_SANS, ls: 0.3, weight: 800 });
    ctx.restore();
  }
  const cap = out(span(t, beat.t0 + 0.6, beat.t0 + 1.2));
  text(ctx, 'if you’re sitting on a half-broken project right now —', 960, 952, { size: 30, weight: 550, color: C.muted, align: 'center', alpha: cap });
};

/* — keyhole: brute-forcing a repo through one window — */
P.keyhole = (ctx, beat, t) => {
  panelFrame(ctx, 'through the keyhole');
  // massive codebase block on the left
  const push = io(span(t, beat.tPush, beat.tStrain + 0.8));
  const strain = span(t, beat.tStrain, beat.tStrain + 1.2);
  const shx = strain > 0 ? Math.sin(t * 46) * 7 * strain : 0;
  const bx = 150 + push * 120 + shx;
  const by = 280;
  const bw = 640;
  const bh = 500;
  ctx.save();
  ctx.translate(bx, by);
  ctx.scale(1 - strain * 0.05, 1);
  glass(ctx, 0, 0, bw, bh, { r: 26, fill: 'rgba(14,20,42,0.96)', stroke: rgba(C.cobaltHi, 0.35) });
  text(ctx, 'MASSIVE CODEBASE', 34, 56, { size: 24, weight: 700, family: FONT_MONO, ls: 3.5, color: C.cobaltHi });
  for (let i = 0; i < 7; i++) {
    const r = rng(i * 19 + 3);
    roundRect(ctx, 34, 84 + i * 56, bw - 68 - r() * 120, 36, 10);
    ctx.fillStyle = rgba(C.cobaltHi, 0.1 + 0.04 * (i % 3));
    ctx.fill();
    ctx.strokeStyle = rgba(C.cobaltHi, 0.25);
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = rgba(C.muted, 0.5);
    ctx.fillRect(54, 98 + i * 56, 120 + r() * 220, 8);
  }
  ctx.restore();
  // wall with a tiny keyhole
  const wx = 1320;
  const wy = 210;
  const ww = 400;
  const wh = 680;
  glass(ctx, wx, wy, ww, wh, { r: 26, fill: 'rgba(10,15,32,0.97)', stroke: rgba(C.gold, 0.4) });
  const kx = wx + ww / 2;
  const ky = wy + wh / 2 - 20;
  glowDot(ctx, kx, ky, 150, C.gold, 0.3);
  ctx.save();
  ctx.fillStyle = '#03040a';
  ctx.beginPath();
  ctx.arc(kx, ky - 30, 46, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(kx - 22, ky - 2);
  ctx.lineTo(kx + 22, ky - 2);
  ctx.lineTo(kx + 40, ky + 74);
  ctx.lineTo(kx - 40, ky + 74);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = rgba(C.gold, 0.85);
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(kx, ky - 30, 46, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(kx - 22, ky - 2);
  ctx.lineTo(kx - 40, ky + 74);
  ctx.lineTo(kx + 40, ky + 74);
  ctx.lineTo(kx + 22, ky - 2);
  ctx.stroke();
  ctx.restore();
  text(ctx, 'ONE WINDOW', kx, wy + wh - 78, { size: 24, weight: 700, family: FONT_MONO, ls: 3.5, color: C.gold, align: 'center' });
  text(ctx, 'ONE CONTEXT', kx, wy + wh - 44, { size: 24, weight: 700, family: FONT_MONO, ls: 3.5, color: C.gold, align: 'center' });

  // jammed sliver straining at the keyhole
  const jx = bx + bw * (1 - strain * 0.05);
  const sliv = sat((push * 1.4));
  if (sliv > 0) {
    ctx.save();
    const top = 430;
    const bot = 760;
    const g = ctx.createLinearGradient(jx, 0, wx + 60, 0);
    g.addColorStop(0, rgba(C.cobaltHi, 0.55));
    g.addColorStop(1, rgba(C.gold, 0.9));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(jx, top);
    ctx.lineTo(wx + 40, ky + 26);
    ctx.lineTo(wx + 40, ky + 46);
    ctx.lineTo(jx, bot);
    ctx.closePath();
    ctx.globalAlpha = 0.4 * sliv;
    ctx.fill();
    ctx.restore();
    // impact sparks
    if (strain > 0) {
      const r = rng(23);
      for (let i = 0; i < 9; i++) {
        const lt = ((t * 3 + i / 9) % 1);
        const a = r() * Math.PI * 2;
        const d = 20 + lt * (50 + r() * 50);
        glowDot(ctx, wx + 22 + Math.cos(a) * d * 0.5, ky + 36 + Math.sin(a) * d, 18, i % 2 ? C.gold : C.danger, (1 - lt) * 0.9 * strain);
      }
    }
  }
  const tk = span(t, beat.tTag, beat.tTag + 0.4);
  if (tk > 0) {
    const e = out(tk);
    ctx.save();
    ctx.translate(960, 926);
    ctx.scale(lerp(1.25, 1, e), lerp(1.25, 1, e));
    ctx.globalAlpha = e;
    badge(ctx, 'STOP BRUTE-FORCING IT THROUGH', 0, 0, { size: 27, tone: 'danger', align: 'center', family: FONT_MONO, ls: 3 });
    ctx.restore();
  }
};

/* — close: shut the editor the moment the core flow works — */
P.close = (ctx, beat, t) => {
  panelFrame(ctx, 'your-app — editor');
  const wx = 360;
  const wy = 190;
  const ww = 1200;
  const wh = 720;
  const k = io(span(t, beat.tClose, beat.tShut));
  const closed = t >= beat.tShut;
  ctx.save();
  if (k > 0) {
    // collapse like a closing laptop lid
    ctx.translate(wx + ww / 2, wy + wh);
    ctx.transform(1, 0, -0.22 * k, 1 - k * 0.955, 0, 0);
    ctx.transform(1, 0, 0, 1, -(wx + ww / 2), -(wy + wh));
  }
  glass(ctx, wx, wy, ww, wh, { r: 26, fill: 'rgba(11,16,36,0.96)', stroke: closed ? rgba(C.ok, 0.6) : rgba(C.cobaltHi, 0.3) });
  text(ctx, 'checkout.tsx', wx + 44, wy + 66, { size: 27, weight: 600, family: FONT_MONO, color: C.ink });
  badge(ctx, 'CORE FLOW: WORKING', wx + ww - 44, wy + 58, { size: 21, tone: 'ok', align: 'right' });
  // code bars
  for (let i = 0; i < 9; i++) {
    const r = rng(i * 13 + 5);
    const yy = wy + 130 + i * 58;
    text(ctx, String(i + 1), wx + 44, yy + 18, { size: 20, weight: 500, family: FONT_MONO, color: C.dim });
    roundRect(ctx, wx + 96 + Math.floor(r() * 2) * 44, yy, 160 + r() * 420, 16, 8);
    ctx.fillStyle = rgba(i % 3 === 1 ? C.gold : C.cobaltHi, 0.4);
    ctx.fill();
    roundRect(ctx, wx + 96 + Math.floor(r() * 2) * 44 + 600, yy, 60 + r() * 160, 16, 8);
    ctx.fillStyle = rgba(C.muted, 0.3);
    ctx.fill();
  }
  ctx.restore();
  if (closed) {
    const sk = out(span(t, beat.tShut, beat.tShut + 0.4));
    badge(ctx, 'EDITOR CLOSED', 960, 300, { size: 30, tone: 'ok', align: 'center', alpha: sk, weight: 800, family: FONT_MONO, ls: 4 });
    const pk = span(t, beat.tShip, beat.tShip + 0.45);
    if (pk > 0) {
      const e = out(pk);
      ctx.save();
      ctx.translate(960, 600);
      ctx.scale(lerp(1.15, 1, e), lerp(1.15, 1, e));
      ctx.globalAlpha = e;
      glowDot(ctx, 0, 0, 420, C.gold, 0.28);
      text(ctx, 'Open the editor again only when a user needs something.', 0, 0, { size: 56, weight: 800, align: 'center', ls: -0.6 });
      text(ctx, 'the second the core flow works — close it.', 0, 62, { size: 32, weight: 550, family: FONT_MONO, color: C.gold, align: 'center' });
      ctx.restore();
    }
  } else {
    const kk = out(span(t, beat.t0 + 0.5, beat.t0 + 1.1));
    text(ctx, 'the second the core flow works…', 960, 956, { size: 31, weight: 550, color: C.muted, align: 'center', alpha: kk });
  }
};

/* — next: a working build + strangers who pay — */
function miniDash(ctx, x, y, s = 1, t = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  glass(ctx, 0, 0, 720, 430, { r: 22, fill: 'rgba(11,17,36,0.97)', stroke: rgba(C.cobaltHi, 0.3) });
  // sidebar
  ctx.fillStyle = 'rgba(255,255,255,0.04)';
  roundRect(ctx, 12, 12, 150, 406, 14);
  ctx.fill();
  ['cube', 'chart', 'card', 'gear'].forEach((g, i) => {
    roundRect(ctx, 34, 40 + i * 58, 42, 42, 12);
    ctx.fillStyle = rgba(i === 1 ? C.cobalt : C.muted, i === 1 ? 0.35 : 0.12);
    ctx.fill();
    glyph(ctx, g, 55, 61 + i * 58, 22, i === 1 ? C.ink : C.muted, 2.8);
  });
  text(ctx, 'Revenue', 190, 56, { size: 26, weight: 700 });
  // KPI cards
  [
    ['MRR', '$4.8k', C.gold],
    ['Customers', '128', C.ink],
    ['Churn', '2.1%', C.ok],
  ].forEach(([l, v, c], i) => {
    const kx = 190 + i * 172;
    glass(ctx, kx, 78, 156, 100, { r: 14, fill: 'rgba(18,26,54,0.85)', stroke: 'rgba(140,160,255,0.16)', sheen: false });
    text(ctx, l, kx + 16, 108, { size: 17, weight: 600, family: FONT_MONO, color: C.muted });
    text(ctx, v, kx + 16, 154, { size: 36, weight: 800, color: c });
  });
  // chart
  const cx0 = 206;
  const cy0 = 380;
  const draw = 0.75 + 0.25 * Math.sin(t * 0.7);
  ctx.beginPath();
  for (let i = 0; i <= 22; i++) {
    const kx = cx0 + i * 22;
    const yy = cy0 - (i === 0 ? 20 : 26 + i * 5.2 + Math.sin(i * 0.9) * 10) * draw;
    i ? ctx.lineTo(kx, yy) : ctx.moveTo(kx, yy);
  }
  ctx.strokeStyle = C.cobaltHi;
  ctx.lineWidth = 4.5;
  ctx.lineJoin = 'round';
  ctx.stroke();
  const g = ctx.createLinearGradient(0, 200, 0, cy0);
  g.addColorStop(0, rgba(C.cobalt, 0.35));
  g.addColorStop(1, rgba(C.cobalt, 0));
  ctx.lineTo(cx0 + 22 * 22, 400);
  ctx.lineTo(cx0, 400);
  ctx.closePath();
  ctx.fillStyle = g;
  ctx.fill();
  // last point
  const lx2 = cx0 + 22 * 22;
  const ly2 = cy0 - (26 + 22 * 5.2 + Math.sin(22 * 0.9) * 10) * draw;
  glowDot(ctx, lx2, ly2, 40, C.gold, 0.8);
  ctx.fillStyle = C.gold;
  ctx.beginPath();
  ctx.arc(lx2, ly2, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

P.next = (ctx, beat, t) => {
  panelFrame(ctx, 'a working build');
  const k = out(span(t, beat.tBuild, beat.tBuild + 0.6));
  ctx.save();
  ctx.globalAlpha = k;
  ctx.translate(0, (1 - k) * 30);
  miniDash(ctx, 180, 250, 1, t);
  ctx.restore();
  badge(ctx, 'SHIPPED · CORE FLOW WORKS', 180, 774, { size: 22, tone: 'ok', alpha: k });
  // pays
  const pk = span(t, beat.tPay, beat.tPay + 0.4);
  if (pk > 0) {
    const e = out(pk);
    ctx.save();
    ctx.globalAlpha = e;
    ctx.translate(1010, 330);
    ctx.scale(lerp(0.9, 1, e), lerp(0.9, 1, e));
    glass(ctx, 0, 0, 560, 150, { r: 24, fill: 'rgba(14,22,46,0.95)', stroke: rgba(C.gold, 0.55), glow: C.gold, glowA: 0.25 });
    glyph(ctx, 'card', 62, 75, 40, C.gold, 3.6);
    text(ctx, 'Strangers pay', 112, 66, { size: 40, weight: 780 });
    text(ctx, 'real checkout · real money', 112, 112, { size: 23, weight: 500, family: FONT_MONO, color: C.muted });
    ctx.restore();
  }
  const dk = span(t, beat.tNoDm, beat.tNoDm + 0.4);
  if (dk > 0) {
    const e = out(dk);
    ctx.save();
    ctx.globalAlpha = e;
    ctx.translate(1010, 530);
    ctx.scale(lerp(0.9, 1, e), lerp(0.9, 1, e));
    glass(ctx, 0, 0, 560, 150, { r: 24, fill: 'rgba(14,22,46,0.95)', stroke: rgba(C.cobaltHi, 0.45) });
    glyph(ctx, 'x', 62, 75, 40, C.cobaltHi, 3.6);
    text(ctx, 'No DM begging', 112, 66, { size: 40, weight: 780 });
    text(ctx, 'no “hey, quick question…”', 112, 112, { size: 23, weight: 500, family: FONT_MONO, color: C.muted });
    ctx.restore();
  }
  // pointing to the play button
  const ak = out(span(t, beat.t0 + 0.9, beat.t0 + 1.5));
  ctx.save();
  ctx.globalAlpha = ak;
  glyph(ctx, 'arrow', 1660, 720, 46, C.gold, 4.4);
  ctx.restore();
  const cap = out(span(t, beat.t0 + 0.7, beat.t0 + 1.3));
  text(ctx, 'how I take a working build like this…', 1780, 920, { size: 30, weight: 550, color: C.muted, align: 'right', alpha: cap });
};

/* — endcard: watch next + the closing line — */
P.endcard = (ctx, beat, t) => {
  const lk = out(span(t, beat.tLine, beat.tLine + 0.6));
  text(ctx, 'Shipping the app', 140, 470, { size: 84, weight: 780, alpha: lk, ls: -1.5 });
  const k2 = out(span(t, beat.tLine + 0.35, beat.tLine + 1.0));
  text(ctx, 'was never', 140, 574, { size: 84, weight: 780, alpha: k2, ls: -1.5 });
  text(ctx, 'the finish line.', 140, 678, { size: 84, weight: 800, color: C.gold, alpha: k2, ls: -1.5 });
  const rk = io(span(t, beat.tLine + 0.8, beat.tLine + 1.6));
  ctx.fillStyle = rgba(C.gold, 0.9);
  ctx.fillRect(140, 726, 520 * rk, 5);
  // next-video card
  const ck = out(span(t, beat.tCard, beat.tCard + 0.6));
  if (ck > 0) {
    const x = 1090;
    const y = 240;
    ctx.save();
    ctx.globalAlpha = ck;
    ctx.translate(0, (1 - ck) * 36);
    glass(ctx, x, y, 700, 470, { r: 28, fill: 'rgba(10,15,33,0.96)', stroke: rgba(C.cobaltHi, 0.35) });
    ctx.save();
    roundRect(ctx, x + 16, y + 16, 668, 438, 20);
    ctx.clip();
    ctx.globalAlpha = 0.5;
    miniDash(ctx, x + 16 + 40, y + 44, 0.82, t);
    ctx.restore();
    ctx.fillStyle = 'rgba(4,6,14,0.45)';
    roundRect(ctx, x + 16, y + 16, 668, 438, 20);
    ctx.fill();
    // play button
    const pulseK = 1 + 0.07 * Math.sin(t * 4.4);
    glowDot(ctx, x + 350, y + 236, 190 * pulseK, C.gold, 0.55);
    ctx.beginPath();
    ctx.arc(x + 350, y + 236, 62 * pulseK, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(8,11,24,0.72)';
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = C.gold;
    ctx.stroke();
    glyph(ctx, 'play', x + 364, y + 236, 50, C.gold, 4);
    ctx.restore();
  }
  const ak = out(span(t, beat.tCta, beat.tCta + 0.5));
  if (ak > 0) {
    ctx.save();
    ctx.globalAlpha = ak;
    const ax = 1440;
    const ay = 790 + Math.sin(t * 4.4) * 7;
    badge(ctx, 'WATCH THIS NEXT VIDEO', ax, ay, { size: 28, tone: 'gold', align: 'center', family: FONT_MONO, ls: 3, weight: 800 });
    ctx.restore();
  }
  const cap = out(span(t, beat.tCta + 0.3, beat.tCta + 0.9));
  text(ctx, 'Building the product is the start. Running the business is the job.', 140, 900, { size: 34, weight: 550, color: C.muted, alpha: cap, maxW: 1600 });
};

/* ═════════════════════ video 6 boards ═════════════════════ */

/** The promise card: "The missing playbook" + the route from code to paying users. */
function dPromise(ctx, beat, t) {
  const tk = out(span(t, beat.at.title - 0.15, beat.at.title + 0.75));
  glowDot(ctx, 960, 420, 780, C.gold, 0.1 * tk);
  // soft plate behind the title
  ctx.save();
  ctx.globalAlpha = tk;
  ctx.translate(0, (1 - tk) * 40);
  const size = 168;
  const wa = measure(ctx, 'The missing ', size, 800, FONT_SANS, -3);
  const wb = measure(ctx, 'playbook', size, 800, FONT_SANS, -3);
  const x0 = 960 - (wa + wb) / 2;
  text(ctx, 'The missing', x0, 452, { size, weight: 800, color: C.ink, ls: -3 });
  text(ctx, 'playbook', x0 + wa + measure(ctx, '', size, 800), 452, {
    size,
    weight: 800,
    color: C.gold,
    ls: -3,
    alpha: out(span(t, beat.at.title + 0.35, beat.at.title + 1.05)),
  });
  ctx.restore();
  // route: shipping code ─────────▶ your first paying users
  const y = 720;
  const ax = 316;
  const bx = 1572;
  const ka = cue(t, beat.at.from, 0.5);
  const kb = cue(t, beat.at.to, 0.5);
  const kline = io(span(t, beat.at.from - 0.25, beat.at.to + 0.35));
  if (ka > 0) {
    ctx.save();
    ctx.globalAlpha = ka;
    roundRect(ctx, ax - 190, y - 44, 380, 88, 44);
    ctx.fillStyle = 'rgba(13,19,38,0.9)';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = rgba(C.cobaltHi, 0.55);
    ctx.stroke();
    glyph(ctx, 'code', ax - 132, y, 34, C.cobaltHi, 3.5);
    text(ctx, 'shipping code', ax - 100, y + 11, { size: 34, weight: 700, color: C.ink });
    ctx.restore();
  }
  if (kline > 0) {
    ctx.save();
    ctx.strokeStyle = rgba(C.gold, 0.85);
    ctx.lineWidth = 5;
    ctx.setLineDash([16, 14]);
    ctx.lineDashOffset = -t * 70;
    ctx.beginPath();
    ctx.moveTo(ax + 202, y);
    ctx.lineTo(ax + 202 + (bx - 248 - ax - 202) * kline, y);
    ctx.stroke();
    ctx.restore();
    if (kline > 0.9) {
      ctx.save();
      ctx.fillStyle = C.gold;
      ctx.beginPath();
      ctx.moveTo(bx - 234, y - 14);
      ctx.lineTo(bx - 208, y);
      ctx.lineTo(bx - 234, y + 14);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }
  if (kb > 0) {
    ctx.save();
    ctx.globalAlpha = kb;
    ctx.translate(0, (1 - kb) * 18);
    glowDot(ctx, bx, y, 240, C.gold, 0.22);
    glass(ctx, bx - 252, y - 44, 504, 88, { r: 44, fill: 'rgba(30,22,8,0.92)', stroke: rgba(C.gold, 0.75) });
    glyph(ctx, 'user', bx - 196, y, 34, C.gold, 3.5);
    text(ctx, 'your first paying users', bx - 160, y + 11, { size: 32, weight: 750, color: C.gold });
    ctx.restore();
  }
  const cap = cue(t, beat.at.to + 0.5, 0.6);
  text(ctx, 'the playbook that sits between the two', 960, 820, {
    size: 28,
    weight: 600,
    family: FONT_MONO,
    ls: 3,
    color: C.muted,
    align: 'center',
    alpha: cap,
  });
}

/** Series marker: four leak dots, one lit per card. */
function leakDots(ctx, x, y, n) {
  for (let i = 0; i < 4; i++) {
    const cx = x - (3 - i) * 30;
    ctx.beginPath();
    ctx.arc(cx, y, 7, 0, Math.PI * 2);
    ctx.fillStyle = i < n ? C.danger : 'rgba(140,160,255,0.18)';
    ctx.fill();
    if (i < n) glowDot(ctx, cx, y, 22, C.danger, 0.55);
  }
}

P.leak = (ctx, beat, t) => {
  const f = panelFrame(ctx, `diagnose — leak ${beat.n} of 04`, { tone: 'danger' });
  leakDots(ctx, f.fx + f.fw - 54, f.fy + 30, Number(beat.n));
  const t0 = beat.t0;
  const rel = (at) => t0 + at;

  // ── left: the leak, named
  const lx = f.fx + 56;
  text(ctx, `LEAK ${beat.n}`, lx, f.fy + 128, { size: 34, weight: 800, family: FONT_MONO, ls: 10, color: C.danger });
  const nk = cue(t, t0 + 0.2, 0.5);
  ctx.save();
  ctx.globalAlpha = nk;
  ctx.translate(0, (1 - nk) * 22);
  para(ctx, beat.name, lx, f.fy + 224, 560, 70, { size: 62, weight: 800, color: C.ink, ls: -1.2 });
  ctx.restore();
  text(ctx, 'SPOT IT IN TEN MINUTES', lx, f.fy + 520, {
    size: 22,
    weight: 700,
    family: FONT_MONO,
    ls: 4,
    color: C.muted,
    alpha: cue(t, t0 + 0.5, 0.5),
  });
  // a faint divider column
  ctx.fillStyle = 'rgba(140,160,255,0.12)';
  ctx.fillRect(f.fx + 660, f.fy + 104, 2, f.fh - 180);

  // ── middle: the number that gives it away
  const mx = f.fx + 716;
  const sk = cue(t, t0 + 0.55, 0.55);
  glowDot(ctx, mx + 130, f.fy + 226, 190, C.gold, 0.16 * sk);
  text(ctx, beat.stat.value, mx, f.fy + 268, { size: 150, weight: 800, color: C.gold, ls: -4, alpha: sk });
  text(ctx, beat.stat.label, mx + 4, f.fy + 318, { size: 25, weight: 600, family: FONT_MONO, ls: 1.6, color: C.muted, alpha: sk, maxW: 470 });
  // chart
  const ck = cue(t, t0 + 0.8, 0.6);
  text(ctx, beat.chartLabel, mx, f.fy + 400, { size: 21, weight: 700, family: FONT_MONO, ls: 4, color: C.dim, alpha: ck });
  const base = f.fy + 626;
  const bw = 46;
  const gap = 18;
  const max = Math.max(...beat.chart);
  beat.chart.forEach((v, i) => {
    const g = ease.outCubic(sat(span(t, t0 + 0.9 + i * 0.07, t0 + 1.5 + i * 0.07)));
    const h = Math.max(4, (v / max) * 190 * g);
    const bx = mx + i * (bw + gap);
    const peak = v === max;
    roundRect(ctx, bx, base - h, bw, h, 8);
    ctx.fillStyle = peak ? rgba(C.gold, 0.9) : rgba(C.cobaltHi, 0.42 + 0.28 * (v / max));
    ctx.fill();
    if (peak && g > 0.6) glowDot(ctx, bx + bw / 2, base - h, 60, C.gold, 0.35);
  });
  ctx.fillStyle = 'rgba(140,160,255,0.25)';
  ctx.fillRect(mx - 6, base + 8, beat.chart.length * (bw + gap) - gap + 12, 2);

  // ── right: what it means
  const rx = f.fx + 1210;
  text(ctx, 'WHAT THE DATA SAYS', rx, f.fy + 126, { size: 21, weight: 700, family: FONT_MONO, ls: 4, color: C.dim });
  let py = f.fy + 190;
  beat.points.forEach((p, i) => {
    const k = cue(t, rel(p.at), 0.45);
    if (k > 0) {
      const col = p.tone === 'danger' ? C.danger : C.ink;
      glowDot(ctx, rx + 8, py - 9, 26, p.tone === 'danger' ? C.danger : C.gold, 0.9 * k);
      ctx.fillStyle = rgba(p.tone === 'danger' ? C.danger : C.gold, k);
      ctx.beginPath();
      ctx.arc(rx + 8, py - 9, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.save();
      ctx.globalAlpha = k;
      ctx.translate((1 - k) * 26, 0);
      para(ctx, p.s, rx + 32, py, 420, 32, { size: 27, weight: 600, color: col, ls: -0.2 });
      ctx.restore();
    }
    // estimate wrapped line count to advance the cursor
    let lineW = 0;
    let nLines = 1;
    for (const w of p.s.split(' ')) {
      const ww = measure(ctx, `${w} `, 27, 600);
      if (lineW + ww > 420) {
        nLines++;
        lineW = ww;
      } else lineW += ww;
    }
    py += nLines * 32 + 22;
  });
  // diagnosis box — sits right below the last point, above the fix bar
  const dy = Math.min(Math.max(f.fy + 500, py + 6), f.fy + f.fh - 236);
  const dk = cue(t, rel(beat.diag.at), 0.5);
  if (dk > 0) {
    const dh = f.fy + f.fh - 96 - dy;
    ctx.save();
    ctx.globalAlpha = dk;
    ctx.translate(0, (1 - dk) * 22);
    glass(ctx, rx - 8, dy, 452, dh, { r: 20, fill: 'rgba(30,12,18,0.9)', stroke: rgba(C.danger, 0.6), glow: C.danger, glowA: 0.3 });
    text(ctx, beat.diagHead || 'DIAGNOSIS', rx + 22, dy + 42, { size: 21, weight: 800, family: FONT_MONO, ls: 5, color: C.danger });
    para(ctx, beat.diag.s, rx + 22, dy + 94, 400, 37, { size: 30, weight: 700, color: C.ink, ls: -0.3 });
    ctx.restore();
  }
  // ── the fix, pinned to the bottom of the card
  const fk = cue(t, rel(beat.fix.at), 0.5);
  if (fk > 0) {
    const fy2 = f.fy + f.fh - 68;
    ctx.save();
    ctx.globalAlpha = fk;
    ctx.translate(0, (1 - fk) * 16);
    glass(ctx, f.fx + 40, fy2, f.fw - 80, 60, { r: 30, fill: 'rgba(10,24,20,0.9)', stroke: rgba(C.ok, 0.55) });
    glyph(ctx, 'check', f.fx + 78, fy2 + 30, 26, C.ok, 3.5);
    text(ctx, beat.fix.s, f.fx + 112, fy2 + 39, { size: 29, weight: 700, color: C.ok, maxW: f.fw - 200 });
    ctx.restore();
  }
};

P.checklist = (ctx, beat, t) => {
  const f = panelFrame(ctx, 'chatgpt — new chat');
  const rel = (at) => beat.t0 + at;
  const x0 = f.fx + 54;
  // user prompt bubble
  const pk = cue(t, beat.t0 + 0.25, 0.4);
  const promptTxt = typer(beat.prompt, t, beat.t0 + 0.35, beat.t0 + 1.8);
  ctx.save();
  ctx.globalAlpha = pk;
  const pw = 760;
  glass(ctx, f.fx + f.fw - 54 - pw, f.fy + 92, pw, 84, { r: 26, fill: 'rgba(63,92,255,0.22)', stroke: rgba(C.cobaltHi, 0.5) });
  text(ctx, promptTxt || ' ', f.fx + f.fw - 86, f.fy + 144, { size: 32, weight: 600, color: C.ink, align: 'right' });
  ctx.restore();
  // answer header
  const ak = cue(t, rel(2.2), 0.5);
  if (ak > 0) {
    glowDot(ctx, x0 + 20, f.fy + 232, 30, C.ok, 0.9);
    ctx.fillStyle = C.ok;
    ctx.beginPath();
    ctx.arc(x0 + 20, f.fy + 232, 8, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, 'CHATGPT', x0 + 44, f.fy + 228, { size: 23, weight: 700, family: FONT_MONO, ls: 4, color: C.muted, alpha: ak });
    text(ctx, beat.answer, x0 + 44, f.fy + 276, { size: 34, weight: 600, color: C.ink, alpha: ak });
  }
  // the five generic bullets
  const ry = f.fy + 326;
  beat.items.forEach((it, i) => {
    const k = cue(t, rel(it.at), 0.5);
    const y = ry + i * 92;
    ctx.save();
    ctx.globalAlpha = Math.max(0.0, k);
    ctx.translate((1 - k) * 40, 0);
    glass(ctx, x0, y, 1140, 74, { r: 18, fill: 'rgba(14,20,42,0.82)', stroke: rgba(C.cobaltHi, 0.22), sheen: false });
    roundRect(ctx, x0 + 22, y + 20, 34, 34, 8);
    ctx.fillStyle = rgba(C.gold, 0.22);
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = rgba(C.gold, 0.85);
    ctx.stroke();
    if (k > 0.5) glyph(ctx, 'check', x0 + 39, y + 37, 22, C.gold, 4);
    text(ctx, it.s, x0 + 84, y + 49, { size: 33, weight: 650, color: C.ink });
    // a flat "meh" rating on the right
    for (let s = 0; s < 5; s++) {
      ctx.beginPath();
      ctx.arc(x0 + 1140 - 42 - s * 24, y + 38, 5, 0, Math.PI * 2);
      ctx.fillStyle = s === 0 ? C.gold : 'rgba(140,160,255,0.18)';
      ctx.fill();
    }
    ctx.restore();
  });
  // the stamp — slammed across the bottom rows
  const sk = cue(t, rel(beat.stamp.at), 0.35);
  if (sk > 0) {
    const sx = f.fx + 830;
    const sy = f.fy + 690;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(-0.1);
    const sc = 1.35 - 0.35 * out(span(t, rel(beat.stamp.at), rel(beat.stamp.at) + 0.35));
    ctx.scale(sc, sc);
    ctx.globalAlpha = sk * 0.95;
    ctx.fillStyle = 'rgba(8,6,12,0.72)';
    roundRect(ctx, -280, -46, 560, 92, 16);
    ctx.fill();
    ctx.strokeStyle = C.danger;
    ctx.lineWidth = 6;
    ctx.stroke();
    text(ctx, beat.stamp.s, 0, 12, { size: 34, weight: 800, family: FONT_MONO, ls: 5, color: C.danger, align: 'center' });
    ctx.restore();
  }
  // caret
  if (Math.floor(t * 2.2) % 2 === 0) {
    const cy = ry + beat.items.length * 92 - 10;
    if (t > rel(beat.items[beat.items.length - 1].at) + 0.4) {
      ctx.fillStyle = rgba(C.ink, 0.8);
      ctx.fillRect(x0 + 30, cy - 22, 14, 34);
    }
  }
  // right-hand commentary
  const nx = f.fx + f.fw - 470;
  const nk = cue(t, rel(0.6), 0.6);
  glass(ctx, nx, f.fy + 300, 410, 380, { r: 22, fill: 'rgba(11,16,34,0.9)', stroke: rgba(C.cobaltHi, 0.25) });
  text(ctx, 'YOUR QUESTION', nx + 30, f.fy + 350, { size: 20, weight: 700, family: FONT_MONO, ls: 4, color: C.dim, alpha: nk });
  para(ctx, '“How do I get my first 100 customers?”', nx + 30, f.fy + 400, 350, 40, { size: 30, weight: 650, color: C.ink, alpha: nk });
  text(ctx, 'THE ANSWER', nx + 30, f.fy + 514, { size: 20, weight: 700, family: FONT_MONO, ls: 4, color: C.dim, alpha: cue(t, rel(2.4), 0.6) });
  para(ctx, 'A list written for everyone. Which means written for no one.', nx + 30, f.fy + 562, 350, 38, {
    size: 28,
    weight: 600,
    color: C.muted,
    alpha: cue(t, rel(2.5), 0.6),
  });
  void x0;
};

P.versus = (ctx, beat, t) => {
  const f = panelFrame(ctx, 'comparison video — comments open');
  const rel = (at) => beat.t0 + at;
  beat.rows.forEach((r, i) => {
    const k = cue(t, rel(r.at), 0.5);
    if (k <= 0) return;
    const y = f.fy + 190 + i * 182;
    ctx.save();
    ctx.globalAlpha = k;
    ctx.translate((1 - k) * 50, 0);
    glass(ctx, f.fx + 90, y, 640, 128, { r: 24, fill: 'rgba(14,20,42,0.9)', stroke: rgba(C.cobaltHi, 0.35) });
    text(ctx, r.a, f.fx + 410, y + 80, { size: 52, weight: 800, color: C.ink, align: 'center', ls: -1 });
    glass(ctx, f.fx + 970, y, 640, 128, { r: 24, fill: 'rgba(14,20,42,0.9)', stroke: rgba(C.gold, 0.4) });
    text(ctx, r.b, f.fx + 1290, y + 80, { size: 52, weight: 800, color: C.gold, align: 'center', ls: -1 });
    // vs medallion
    const cx = f.fx + 850;
    const cy = y + 64;
    glowDot(ctx, cx, cy, 130, C.danger, 0.2);
    ctx.beginPath();
    ctx.arc(cx, cy, 50, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(30,10,16,0.95)';
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = C.danger;
    ctx.stroke();
    text(ctx, 'VS', cx, cy + 15, { size: 40, weight: 800, family: FONT_MONO, color: C.danger, align: 'center' });
    ctx.restore();
  });
  const fk = cue(t, rel(beat.footerAt), 0.5);
  text(ctx, beat.footer, f.fx + f.fw / 2, f.fy + f.fh - 46, { size: 30, weight: 600, color: C.muted, align: 'center', alpha: fk });
};

/** Outro: channel subscribe card + the last line. */
function dOutro(ctx, beat, t) {
  const rel = (at) => beat.t0 + at;
  const k = out(span(t, beat.t0 + 0.1, beat.t0 + 0.75));
  glowDot(ctx, 960, 380, 760, C.gold, 0.12 * k);
  text(ctx, 'BUILD · SHIP · GROW', 960, 210, { size: 26, weight: 700, family: FONT_MONO, ls: 10, color: C.gold, align: 'center', alpha: k });
  text(ctx, beat.channel, 960, 388, { size: 164, weight: 800, color: C.ink, align: 'center', alpha: k, ls: -4 });
  // subscribe pill
  const pulse = 1 + 0.035 * Math.sin((t - beat.t0) * 5.2);
  ctx.save();
  ctx.globalAlpha = k;
  ctx.translate(960, 500);
  ctx.scale(pulse, pulse);
  glowDot(ctx, 0, 0, 260, C.gold, 0.3);
  roundRect(ctx, -210, -46, 420, 92, 46);
  ctx.fillStyle = C.gold;
  ctx.fill();
  glyph(ctx, 'bell', -146, 0, 36, '#1a1206', 4);
  text(ctx, 'SUBSCRIBE', 14, 14, { size: 40, weight: 800, family: FONT_MONO, ls: 4, color: '#1a1206', align: 'center' });
  ctx.restore();
  const lk = cue(t, rel(beat.at.sub), 0.5);
  para(ctx, beat.line, 960, 650, 1400, 48, { size: 36, weight: 550, color: C.muted, align: 'center', alpha: lk });
  // brand chip
  const bk = cue(t, rel(1.6), 0.6);
  if (bk > 0) {
    const w = 680;
    glass(ctx, 960 - w / 2, 716, w, 74, { r: 37, fill: 'rgba(30,22,8,0.85)', stroke: rgba(C.gold, 0.6) });
    glowDot(ctx, 960 - w / 2 + 44, 753, 26, C.gold, 0.9 * bk);
    text(ctx, `${beat.site}  ·  link in the description`, 960 - w / 2 + 74, 764, { size: 32, weight: 750, color: C.ink, alpha: bk });
  }
  const byk = cue(t, rel(beat.at.bye), 0.5);
  if (byk > 0) {
    text(ctx, beat.bye, 960, 900 + (1 - byk) * 22, { size: 64, weight: 750, color: C.gold, align: 'center', alpha: byk, ls: -1 });
  }
}

/* ───────────────────────── registry ───────────────────────── */

const DRAW = {
  title: dTitle,
  words: dWords,
  chips: dChips,
  stats: dStats,
  bars: dBars,
  steps: dSteps,
  loop: dLoop,
  stack: dStack,
  diagram: dDiagram,
  compare: dCompare,
  brand: dBrand,
  promise: dPromise,
  outro: dOutro,
  panel: (ctx, beat, t) => {
    const fn = P[beat.v];
    if (fn) fn(ctx, beat, t);
  },
};

export function drawBeat(ctx, beat, t) {
  const fn = DRAW[beat.kind];
  if (fn) fn(ctx, beat, t);
}

/** Background tone for a beat. */
export function beatTone(beat) {
  if (beat.danger) return 'danger';
  if (beat.kind === 'title' || beat.kind === 'brand' || beat.kind === 'endcard' || beat.kind === 'promise' || beat.kind === 'outro') return 'warm';
  if (beat.kind === 'panel' && ['slot', 'cliff', 'terminal', 'keyhole', 'foundation', 'leak'].includes(beat.v)) return 'danger';
  if (beat.kind === 'panel' && (beat.v === 'login' || beat.v === 'checkout')) return 'warm';
  return 'calm';
}
