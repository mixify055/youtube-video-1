/**
 * Canvas textures for the Feature Factory set (src/world.js): the overhead
 * counter, the revenue monitor, the neon signs and the tileable surface maps.
 * Every drawer is a pure function of its state so frames stay deterministic.
 */

import { FONT_SANS, FONT_MONO, roundRect } from './kit.js';

export const C = {
  ink: '#F2F5FF',
  muted: '#8791B3',
  dim: '#5E6A8C',
  cobalt: '#3F5CFF',
  cobaltHi: '#8EA2FF',
  gold: '#FFB43C',
  cyan: '#38E8FF',
  mint: '#2EE6A6',
  red: '#FF4D5E',
  card: '#0B1020',
  line: 'rgba(140,160,255,0.25)',
};

const font = (ctx, weight, size, family = FONT_SANS, ls = 0) => {
  ctx.font = `${weight} ${size}px ${family}`;
  ctx.letterSpacing = `${ls}px`;
};
const txt = (ctx, s, x, y, o = {}) => {
  const { size = 40, weight = 700, color = C.ink, align = 'left', family = FONT_SANS, ls = 0, alpha = 1, glow = 0 } = o;
  ctx.save();
  ctx.globalAlpha *= alpha;
  font(ctx, weight, size, family, ls);
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  if (glow) {
    ctx.shadowColor = color;
    ctx.shadowBlur = glow;
  }
  ctx.fillStyle = color;
  ctx.fillText(s, x, y);
  ctx.restore();
};
const glass = (ctx, x, y, w, h, o = {}) => {
  const { r = 24, fill = 'rgba(9,14,30,0.94)', stroke = C.line, lw = 3, glow = null } = o;
  ctx.save();
  roundRect(ctx, x, y, w, h, r);
  if (glow) {
    ctx.shadowColor = glow;
    ctx.shadowBlur = 46;
  }
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.lineWidth = lw;
  ctx.strokeStyle = stroke;
  ctx.stroke();
  ctx.restore();
};

/* ───────────── tileable surface textures ───────────── */

/** Moving conveyor top: chevrons in cobalt on near-black. */
export function drawBelt(ctx, w, h) {
  ctx.fillStyle = '#070b18';
  ctx.fillRect(0, 0, w, h);
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, 'rgba(63,92,255,0.22)');
  g.addColorStop(0.5, 'rgba(10,16,36,0)');
  g.addColorStop(1, 'rgba(63,92,255,0.22)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = 'rgba(120,148,255,0.85)';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const step = 128;
  for (let x = -step; x < w + step; x += step) {
    ctx.beginPath();
    ctx.moveTo(x + 24, h * 0.26);
    ctx.lineTo(x + 88, h * 0.5);
    ctx.lineTo(x + 24, h * 0.74);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(56,232,255,0.2)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, 14);
  ctx.lineTo(w, 14);
  ctx.moveTo(0, h - 14);
  ctx.lineTo(w, h - 14);
  ctx.stroke();
}

/** Blocky poured-concrete wall with seams, stains and hairline cracks. */
export function drawConcrete(ctx, w, h) {
  ctx.fillStyle = '#1b1f27';
  ctx.fillRect(0, 0, w, h);
  let seed = 4242;
  const rnd = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 24000; i++) {
    const g = 22 + Math.floor(rnd() * 42);
    ctx.fillStyle = `rgba(${g},${g + 3},${g + 9},${0.12 + rnd() * 0.2})`;
    const s = 2 + rnd() * 7;
    ctx.fillRect(rnd() * w, rnd() * h, s, s);
  }
  // large soft stains
  for (let i = 0; i < 14; i++) {
    const x = rnd() * w;
    const y = rnd() * h;
    const r = 70 + rnd() * 160;
    const gr = ctx.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, 'rgba(8,10,14,0.34)');
    gr.addColorStop(1, 'rgba(8,10,14,0)');
    ctx.fillStyle = gr;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // form-work seams
  ctx.strokeStyle = 'rgba(6,8,12,0.75)';
  ctx.lineWidth = 6;
  for (let i = 1; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo((w / 4) * i, 0);
    ctx.lineTo((w / 4) * i, h);
    ctx.stroke();
  }
  for (let j = 1; j < 5; j++) {
    ctx.beginPath();
    ctx.moveTo(0, (h / 5) * j);
    ctx.lineTo(w, (h / 5) * j);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(120,130,150,0.12)';
  ctx.lineWidth = 2;
  for (let j = 1; j < 5; j++) {
    ctx.beginPath();
    ctx.moveTo(0, (h / 5) * j + 5);
    ctx.lineTo(w, (h / 5) * j + 5);
    ctx.stroke();
  }
  // tie holes
  for (let j = 0; j < 5; j++) {
    for (let i = 0; i < 4; i++) {
      const x = (w / 8) * (2 * i + 1) + (rnd() - 0.5) * 14;
      const y = (h / 5) * (j + 0.5);
      ctx.fillStyle = 'rgba(4,6,10,0.85)';
      ctx.beginPath();
      ctx.arc(x, y, 9, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // cracks
  ctx.strokeStyle = 'rgba(4,6,10,0.8)';
  ctx.lineWidth = 3;
  for (let c = 0; c < 5; c++) {
    let x = rnd() * w;
    let y = 0;
    ctx.beginPath();
    ctx.moveTo(x, y);
    while (y < h) {
      x += (rnd() - 0.5) * 46;
      y += 26 + rnd() * 40;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
}

/** Dark city street grid seen from above, tiled over the outer ground. */
export function drawCityMap(ctx, w, h) {
  ctx.fillStyle = '#04060d';
  ctx.fillRect(0, 0, w, h);
  let seed = 90210;
  const rnd = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const cells = 30;
  const cs = w / cells;
  for (let gy = 0; gy < cells; gy++) {
    for (let gx = 0; gx < cells; gx++) {
      const x = gx * cs;
      const y = gy * cs;
      const block = cs * 0.74;
      const ox = x + cs * 0.13;
      const oy = y + cs * 0.13;
      // block body
      ctx.fillStyle = rnd() > 0.25 ? '#080d1a' : '#0a1020';
      ctx.fillRect(ox, oy, block, block);
      // window specks
      const n = Math.floor(2 + rnd() * 9);
      for (let i = 0; i < n; i++) {
        const warm = rnd() > 0.55;
        ctx.fillStyle = warm ? `rgba(255,180,60,${0.25 + rnd() * 0.5})` : `rgba(120,200,255,${0.2 + rnd() * 0.45})`;
        const s = 2 + rnd() * 3;
        ctx.fillRect(ox + rnd() * (block - s), oy + rnd() * (block - s), s, s);
      }
    }
  }
  // street glow lines
  ctx.strokeStyle = 'rgba(48,78,190,0.32)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= cells; i++) {
    ctx.beginPath();
    ctx.moveTo(i * cs, 0);
    ctx.lineTo(i * cs, h);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i * cs);
    ctx.lineTo(w, i * cs);
    ctx.stroke();
  }
  // a few bright intersections
  for (let i = 0; i < 26; i++) {
    const x = Math.floor(rnd() * cells) * cs;
    const y = Math.floor(rnd() * cells) * cs;
    const gr = ctx.createRadialGradient(x, y, 0, x, y, 26);
    gr.addColorStop(0, 'rgba(120,190,255,0.5)');
    gr.addColorStop(1, 'rgba(120,190,255,0)');
    ctx.fillStyle = gr;
    ctx.fillRect(x - 26, y - 26, 52, 52);
  }
}

/** Volumetric spotlight cone gradient (apex at v=0). */
export function drawCone(ctx, w, h) {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, 'rgba(255,255,255,0.85)');
  g.addColorStop(0.25, 'rgba(255,255,255,0.4)');
  g.addColorStop(0.7, 'rgba(255,255,255,0.12)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  // soften the left/right silhouette
  const s = ctx.createLinearGradient(0, 0, w, 0);
  s.addColorStop(0, 'rgba(0,0,0,1)');
  s.addColorStop(0.22, 'rgba(0,0,0,0)');
  s.addColorStop(0.78, 'rgba(0,0,0,0)');
  s.addColorStop(1, 'rgba(0,0,0,1)');
  ctx.globalCompositeOperation = 'destination-out';
  ctx.fillStyle = s;
  ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = 'source-over';
}

/** Product-cube face: a glowing mini dashboard. */
export function drawCubeFace(ctx, w, h) {
  ctx.fillStyle = '#0a1024';
  ctx.fillRect(0, 0, w, h);
  const g = ctx.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, 'rgba(63,92,255,0.85)');
  g.addColorStop(1, 'rgba(56,232,255,0.55)');
  ctx.fillStyle = g;
  ctx.fillRect(10, 10, w - 20, h - 20);
  ctx.fillStyle = 'rgba(6,10,24,0.86)';
  roundRect(ctx, 22, 22, w - 44, 44, 10);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.arc(46 + i * 22, 44, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(6,10,24,0.86)';
  for (let i = 0; i < 3; i++) roundRect(ctx, 22, 82 + i * 52, w - 44, 40, 8), ctx.fill();
  ctx.fillStyle = 'rgba(142,162,255,0.8)';
  ctx.fillRect(34, 96, 110, 10);
  ctx.fillRect(34, 148, 150, 10);
  ctx.fillRect(34, 200, 80, 10);
  ctx.fillStyle = 'rgba(255,180,60,0.9)';
  ctx.fillRect(w - 96, 94, 58, 16);
}

/** Striped shop awning. */
export function drawAwning(ctx, w, h) {
  for (let i = 0; i < 12; i++) {
    ctx.fillStyle = i % 2 ? '#FFB43C' : '#1a2140';
    ctx.fillRect((w / 12) * i, 0, w / 12, h);
  }
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, 'rgba(255,255,255,0.2)');
  g.addColorStop(1, 'rgba(0,0,0,0.35)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
}

/* ───────────── billboards ───────────── */

/** Overhead counter: FEATURES ticking up, USERS stuck at zero. */
export function drawCounter(ctx, w, h, s = {}) {
  const { mode = 'features', feat = 47, pulse = 0 } = s;
  ctx.clearRect(0, 0, w, h);
  glass(ctx, 6, 6, w - 12, h - 12, {
    r: 34,
    fill: 'rgba(6,10,24,0.93)',
    stroke: pulse > 0.02 ? `rgba(255,180,60,${0.5 + 0.5 * pulse})` : 'rgba(140,160,255,0.35)',
    lw: 4 + pulse * 4,
    glow: pulse > 0.02 ? C.gold : null,
  });
  ctx.save();
  ctx.fillStyle = 'rgba(140,160,255,0.18)';
  ctx.fillRect(w / 2, 34, 3, h - 68);
  ctx.restore();

  if (mode === 'idea') {
    // billion-dollar idea mode
    const g = ctx.createLinearGradient(0, 0, w, 0);
    g.addColorStop(0, 'rgba(255,180,60,0)');
    g.addColorStop(0.5, 'rgba(255,180,60,0.16)');
    g.addColorStop(1, 'rgba(255,180,60,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    txt(ctx, 'VALUATION', w / 2, 84, { size: 34, weight: 700, family: FONT_MONO, ls: 8, color: C.muted, align: 'center' });
    txt(ctx, '$1,000,000,000', w / 2, 222, { size: 124, weight: 800, family: FONT_SANS, ls: -2, color: C.gold, align: 'center', glow: 34 });
    txt(ctx, 'USERS: 0', w / 2, 296, { size: 40, weight: 700, family: FONT_MONO, ls: 6, color: C.red, align: 'center', glow: 18 });
    return;
  }

  // FEATURES
  txt(ctx, 'FEATURES', 64, 92, { size: 36, weight: 700, family: FONT_MONO, ls: 6, color: C.gold });
  txt(ctx, String(feat), 64, 268, { size: 168, weight: 800, family: FONT_SANS, ls: -4, color: pulse > 0.05 ? '#FFD27A' : C.ink, glow: 10 + pulse * 34 });
  // USERS
  txt(ctx, 'USERS', w / 2 + 56, 92, { size: 36, weight: 700, family: FONT_MONO, ls: 6, color: C.red });
  txt(ctx, '0', w / 2 + 56, 268, { size: 168, weight: 800, family: FONT_SANS, ls: -4, color: C.red, glow: 14 });
  const blink = 0.6 + 0.4 * Math.sin(s.time * 4.2);
  ctx.fillStyle = `rgba(255,77,94,${blink})`;
  ctx.beginPath();
  ctx.arc(w / 2 + 250, 80, 12, 0, Math.PI * 2);
  ctx.fill();
  txt(ctx, 'live', w / 2 + 272, 90, { size: 28, weight: 600, family: FONT_MONO, ls: 2, color: C.dim });
}

/** Floating prompt chip that glides in when a prompt "arrives". */
export function drawPromptChip(ctx, w, h, s = {}) {
  const { text = '', k = 1, color = C.gold } = s;
  ctx.clearRect(0, 0, w, h);
  ctx.save();
  ctx.globalAlpha = k;
  const pw = Math.min(w - 16, 120 + text.length * 30);
  const x = (w - pw) / 2;
  glass(ctx, x, h * 0.18, pw, h * 0.64, { r: (h * 0.64) / 2, fill: 'rgba(10,15,32,0.94)', stroke: `${color}AA`, lw: 4, glow: color });
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x + 52, h * 0.5, 12, 0, Math.PI * 2);
  ctx.fill();
  txt(ctx, 'PROMPT', x + 80, h * 0.5 + 11, { size: 30, weight: 700, family: FONT_MONO, ls: 4, color: C.muted });
  txt(ctx, text, x + 232, h * 0.5 + 15, { size: 46, weight: 750, color: C.ink });
  ctx.restore();
}

export function drawClicks(ctx, w, h, s = {}) {
  const { pulse = 0 } = s;
  ctx.clearRect(0, 0, w, h);
  glass(ctx, 6, 6, w - 12, h - 12, {
    r: 30,
    fill: 'rgba(6,10,24,0.94)',
    stroke: pulse > 0.02 ? `rgba(255,77,94,${0.5 + pulse * 0.5})` : 'rgba(140,160,255,0.35)',
    lw: 4,
  });
  txt(ctx, 'BUTTON CLICKS', w / 2, 92, { size: 34, weight: 700, family: FONT_MONO, ls: 6, color: C.muted, align: 'center' });
  txt(ctx, '0', w / 2, 262, { size: 160, weight: 800, family: FONT_SANS, ls: -4, color: C.red, align: 'center', glow: 16 });
}

/** Neon "CUSTOMERS: 0" sign sitting on top of the brick wall. */
export function drawCustomerSign(ctx, w, h, s = {}) {
  const { glow = 1, flick = 1 } = s;
  ctx.clearRect(0, 0, w, h);
  glass(ctx, 8, 8, w - 16, h - 16, { r: 26, fill: 'rgba(8,8,14,0.95)', stroke: 'rgba(255,77,94,0.45)', lw: 5 });
  ctx.save();
  ctx.globalAlpha = glow * flick;
  txt(ctx, 'CUSTOMERS:', w / 2 - 76, h / 2 + 34, { size: 92, weight: 800, family: FONT_MONO, ls: 6, color: '#FF6B7A', align: 'center', glow: 44 });
  txt(ctx, '0', w / 2 + 316, h / 2 + 34, { size: 100, weight: 800, family: FONT_MONO, ls: 0, color: '#FFB0B8', align: 'center', glow: 40 });
  ctx.restore();
}

export function drawPlate(ctx, w, h, s = {}) {
  const { text = 'LAUNCH', sub = '', color = C.red, pulse = 0, size = 96, mono = true } = s;
  ctx.clearRect(0, 0, w, h);
  glass(ctx, 6, 6, w - 12, h - 12, { r: 24, fill: 'rgba(9,10,18,0.95)', stroke: `${color}AA`, lw: 5 + pulse * 4, glow: pulse > 0.05 ? color : null });
  txt(ctx, text, w / 2, sub ? h / 2 + 12 : h / 2 + size * 0.34, {
    size,
    weight: 800,
    family: mono ? FONT_MONO : FONT_SANS,
    ls: mono ? 8 : -1,
    color: C.ink,
    align: 'center',
    glow: 18 + pulse * 30,
  });
  if (sub) txt(ctx, sub, w / 2, h - 44, { size: 32, weight: 600, family: FONT_MONO, ls: 4, color: C.muted, align: 'center' });
}

/** Split-flap board on the factory floor. */
export function drawFlipSign(ctx, w, h, s = {}) {
  const { state = 0, flip = 0, glow = 0.6 } = s;
  ctx.clearRect(0, 0, w, h);
  glass(ctx, 8, 8, w - 16, h - 16, { r: 30, fill: 'rgba(7,11,24,0.96)', stroke: 'rgba(140,160,255,0.4)', lw: 5 });
  ctx.save();
  ctx.translate(w / 2, h / 2);
  const sy = 1 - Math.abs(Math.sin(flip * Math.PI)) * 0.94;
  ctx.scale(1, Math.max(0.04, sy));
  if (state === 0) {
    txt(ctx, 'FEATURES', w * 0.27, 26, { size: 108, weight: 800, family: FONT_SANS, ls: -2, color: C.gold, align: 'center' });
    txt(ctx, '→', -w * 0.02 + 0, 22, { size: 88, weight: 700, family: FONT_MONO, color: C.muted, align: 'center' });
    txt(ctx, 'USERS', w * 0.29, 26, { size: 108, weight: 800, family: FONT_SANS, ls: -2, color: C.red, align: 'center', glow: 20 });
    txt(ctx, 'USERS: 0', 0, h / 2 - 52, { size: 44, weight: 700, family: FONT_MONO, ls: 8, color: C.muted, align: 'center' });
  } else {
    txt(ctx, 'PAIN', -w * 0.3, 30, { size: 108, weight: 800, family: FONT_SANS, ls: -2, color: '#FF6B7A', align: 'center', glow: 26 });
    txt(ctx, '→', -w * 0.115, 24, { size: 80, weight: 700, family: FONT_MONO, color: C.muted, align: 'center' });
    txt(ctx, 'MVP', w * 0.02, 30, { size: 108, weight: 800, family: FONT_SANS, ls: -2, color: C.ink, align: 'center' });
    txt(ctx, '→', w * 0.155, 24, { size: 80, weight: 700, family: FONT_MONO, color: C.muted, align: 'center' });
    txt(ctx, 'PAID', w * 0.32, 30, { size: 108, weight: 800, family: FONT_SANS, ls: -2, color: C.mint, align: 'center', glow: 26 });
    txt(ctx, 'IN THAT ORDER', 0, h / 2 - 54, { size: 40, weight: 700, family: FONT_MONO, ls: 10, color: C.muted, align: 'center' });
  }
  ctx.restore();
  // flap hinge
  ctx.strokeStyle = 'rgba(140,160,255,0.22)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(40, h / 2);
  ctx.lineTo(w - 40, h / 2);
  ctx.stroke();
  void glow;
}

/** Generic billboard chip: kicker + headline (+ optional sub). */
export function drawTag(ctx, w, h, s = {}) {
  const { kicker = '', text = '', sub = '', color = C.gold, alpha = 1, glow = 0, size = 0 } = s;
  ctx.clearRect(0, 0, w, h);
  if (alpha <= 0.004) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  glass(ctx, 8, 8, w - 16, h - 16, { r: 26, fill: 'rgba(7,11,24,0.94)', stroke: `${color}99`, lw: 4 + glow * 4, glow: glow > 0.05 ? color : null });
  let ty = h / 2 + 18;
  if (kicker) {
    txt(ctx, kicker, 54, 74, { size: 30, weight: 700, family: FONT_MONO, ls: 5, color });
    ty += 14;
  }
  txt(ctx, text, 54, ty, { size: size || (text.length > 16 ? 52 : 66), weight: 800, color: C.ink, ls: -1 });
  if (sub) txt(ctx, sub, 54, h - 42, { size: 32, weight: 600, family: FONT_MONO, ls: 2, color: C.muted });
  ctx.restore();
}

/* ───────────── the giant revenue monitor ───────────── */

export function drawMonitor(ctx, w, h, s = {}) {
  const { mode = 'silence', t = 0, since = 0, flash = 0, buzz = 0, card = 0, drop = 0, crash = 0, forbes = 0, cards = [] } = s;
  const W = w;
  const H = h;
  ctx.fillStyle = '#05070f';
  ctx.fillRect(0, 0, W, H);
  // subtle screen bezel inner glow
  const edge = ctx.createLinearGradient(0, 0, 0, H);
  edge.addColorStop(0, 'rgba(63,92,255,0.16)');
  edge.addColorStop(0.5, 'rgba(0,0,0,0)');
  edge.addColorStop(1, 'rgba(63,92,255,0.1)');
  ctx.fillStyle = edge;
  ctx.fillRect(0, 0, W, H);

  /* header */
  const hy = 86;
  ctx.fillStyle = 'rgba(140,160,255,0.14)';
  ctx.fillRect(56, hy, W - 112, 2);
  txt(ctx, 'STRIPE · REVENUE', 60, 66, { size: 34, weight: 700, family: FONT_MONO, ls: 6, color: C.muted });
  const live = mode === 'hype';
  ctx.fillStyle = live ? `rgba(46,230,166,${0.55 + 0.45 * Math.sin(t * 6)})` : 'rgba(255,77,94,0.85)';
  ctx.beginPath();
  ctx.arc(W - 330, 54, 11, 0, Math.PI * 2);
  ctx.fill();
  txt(ctx, live ? 'LIVE' : 'OFFLINE', W - 306, 64, { size: 30, weight: 700, family: FONT_MONO, ls: 4, color: live ? C.mint : C.red });

  /* chart panel (left 62%) */
  const px = 56;
  const py = 118;
  const pw = Math.floor(W * 0.6);
  const ph = H - 118 - 130;
  glass(ctx, px, py, pw, ph, { r: 22, fill: 'rgba(8,12,26,0.9)', stroke: 'rgba(140,160,255,0.22)', lw: 2 });
  // grid
  ctx.strokeStyle = 'rgba(140,160,255,0.12)';
  ctx.lineWidth = 2;
  for (let i = 1; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(px + 30, py + (ph / 4) * i);
    ctx.lineTo(px + pw - 30, py + (ph / 4) * i);
    ctx.stroke();
  }
  const baseY = py + ph - 58;
  if (mode === 'hype') {
    // fantasy hockey-stick
    const k = Math.min(1, since / 3.2);
    ctx.strokeStyle = C.mint;
    ctx.lineWidth = 8;
    ctx.lineJoin = 'round';
    ctx.shadowColor = C.mint;
    ctx.shadowBlur = 26;
    ctx.beginPath();
    const N = 60;
    for (let i = 0; i <= N; i++) {
      const kk = (i / N) * k;
      const x = px + 40 + kk * (pw - 80);
      const y = baseY - Math.pow(kk, 3.4) * (ph - 96) * (0.6 + 0.4 * Math.sin(t * 5));
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.shadowBlur = 0;
    const rev = Math.floor(Math.pow(k, 2.2) * 4820);
    txt(ctx, `$${rev.toLocaleString('en-US')}`, px + pw - 44, py + 96, { size: 76, weight: 800, color: C.mint, align: 'right', glow: 22 });
    if (crash > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, crash);
      ctx.fillStyle = 'rgba(255,77,94,0.92)';
      roundRect(ctx, px + 40, py + ph / 2 - 58, pw - 80, 116, 18);
      ctx.fill();
      txt(ctx, '503 · SERVERS CRASHING', px + pw / 2, py + ph / 2 + 16, { size: 48, weight: 800, family: FONT_MONO, ls: 3, color: '#1a0306', align: 'center' });
      ctx.restore();
    }
  } else {
    // dead flat line on the floor
    ctx.strokeStyle = C.red;
    ctx.lineWidth = 8;
    ctx.lineJoin = 'round';
    ctx.shadowColor = C.red;
    ctx.shadowBlur = 22 + flash * 30;
    ctx.beginPath();
    ctx.moveTo(px + 40, baseY);
    ctx.lineTo(px + pw - 40, baseY);
    ctx.stroke();
    ctx.shadowBlur = 0;
    txt(ctx, '$0.00', px + pw - 44, py + ph - 88, { size: 104, weight: 800, color: '#FF6B7A', align: 'right', glow: 26 + flash * 30 });
    txt(ctx, 'flat-lined · since launch', px + 44, py + 62, { size: 28, weight: 600, family: FONT_MONO, ls: 2, color: C.dim });
    if (drop > 0) {
      // "refreshing…" flash that resolves to nothing
      const a = Math.sin(Math.min(1, drop) * Math.PI);
      ctx.fillStyle = `rgba(255,255,255,${0.06 * a})`;
      ctx.fillRect(px + 2, py + 2, pw - 4, ph - 4);
      txt(ctx, 'refreshed · still $0.00', px + pw - 44, baseY - 22, { size: 28, weight: 600, family: FONT_MONO, ls: 2, color: C.muted, align: 'right', alpha: a });
    }
  }
  // x axis label
  txt(ctx, 'LAUNCH', px + 44, py + ph - 20, { size: 24, weight: 600, family: FONT_MONO, ls: 3, color: C.dim });
  txt(ctx, 'NOW', px + pw - 44, py + ph - 20, { size: 24, weight: 600, family: FONT_MONO, ls: 3, color: C.dim, align: 'right' });

  /* right column: notifications */
  const nx = px + pw + 34;
  const nw = W - nx - 56;
  glass(ctx, nx, py, nw, ph, { r: 22, fill: 'rgba(8,12,26,0.9)', stroke: 'rgba(140,160,255,0.22)', lw: 2 });
  txt(ctx, 'NOTIFICATIONS', nx + 30, py + 52, { size: 28, weight: 700, family: FONT_MONO, ls: 4, color: C.muted });

  if (mode === 'hype') {
    ctx.save();
    roundRect(ctx, nx + 2, py + 2, nw - 4, ph - 4, 22);
    ctx.clip();
    for (const c of cards) {
      if (c.k <= 0) continue;
      const y = py + 78 + c.slot * 78 + (1 - c.k) * 18;
      ctx.globalAlpha = c.k;
      glass(ctx, nx + 24, y, nw - 48, 64, { r: 14, fill: 'rgba(16,24,48,0.95)', stroke: 'rgba(46,230,166,0.5)', lw: 2 });
      txt(ctx, c.text, nx + 44, y + 41, { size: 30, weight: 700, family: FONT_MONO, color: C.mint });
      txt(ctx, c.right || '', nx + nw - 44, y + 41, { size: 28, weight: 700, family: FONT_MONO, color: C.ink, align: 'right' });
    }
    ctx.restore();
    if (forbes > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, forbes);
      const fy = py + ph - 150;
      glass(ctx, nx + 24, fy, nw - 48, 112, { r: 18, fill: 'rgba(20,16,8,0.96)', stroke: C.gold, lw: 4, glow: C.gold });
      txt(ctx, 'INCOMING CALL', nx + 48, fy + 40, { size: 24, weight: 700, family: FONT_MONO, ls: 4, color: C.gold });
      txt(ctx, 'FORBES', nx + 48, fy + 88, { size: 52, weight: 800, color: C.ink });
      ctx.restore();
    }
  } else if (mode === 'buzz') {
    // one message card popping in
    if (card > 0) {
      const a = Math.min(1, card);
      const y = py + 96 - (1 - easeOut(card)) * 40;
      ctx.save();
      ctx.globalAlpha = a * (1 - drop * 0.75);
      glass(ctx, nx + 24, y, nw - 48, ph - 190, { r: 20, fill: 'rgba(14,20,42,0.96)', stroke: buzz > 0.5 ? C.gold : 'rgba(140,160,255,0.4)', lw: 3 + buzz * 2, glow: buzz > 0.5 ? C.gold : null });
      // avatar
      ctx.fillStyle = 'rgba(63,92,255,0.8)';
      ctx.beginPath();
      ctx.arc(nx + 78, y + 62, 30, 0, Math.PI * 2);
      ctx.fill();
      txt(ctx, '@', nx + 78, y + 74, { size: 38, weight: 800, family: FONT_MONO, color: C.ink, align: 'center' });
      txt(ctx, 'indie_hacker_42', nx + 124, y + 56, { size: 32, weight: 750, color: C.ink });
      txt(ctx, 'just now', nx + 124, y + 90, { size: 24, weight: 600, family: FONT_MONO, color: C.dim });
      ctx.fillStyle = 'rgba(140,160,255,0.18)';
      ctx.fillRect(nx + 50, y + 118, nw - 100, 2);
      txt(ctx, '“clean UI, bro”', nx + nw / 2 - 24, y + 200, { size: 60, weight: 800, color: C.gold, align: 'center', glow: 18 });
      txt(ctx, '+ 14 pity likes', nx + nw / 2 - 24, y + 258, { size: 32, weight: 700, family: FONT_MONO, color: C.muted, align: 'center' });
      ctx.restore();
    } else {
      txt(ctx, '0 new', nx + 30, py + 106, { size: 44, weight: 750, family: FONT_SANS, color: C.dim });
    }
    if (drop > 0) {
      txt(ctx, 'tab closed', nx + nw / 2, py + ph - 44, { size: 28, weight: 700, family: FONT_MONO, ls: 4, color: C.red, align: 'center', alpha: Math.min(1, drop) });
    }
  } else {
    // silence: empty inbox
    const dots = '.'.repeat(1 + (Math.floor(t * 2) % 3));
    txt(ctx, `0 new${dots}`, nx + 30, py + 112, { size: 44, weight: 750, color: C.dim });
    txt(ctx, 'no sign-ups', nx + 30, py + 176, { size: 30, weight: 600, family: FONT_MONO, color: C.dim });
    txt(ctx, 'no replies', nx + 30, py + 222, { size: 30, weight: 600, family: FONT_MONO, color: C.dim });
    txt(ctx, 'no sales', nx + 30, py + 268, { size: 30, weight: 600, family: FONT_MONO, color: C.dim });
  }

  /* bottom stats strip */
  const by = H - 96;
  ctx.fillStyle = 'rgba(140,160,255,0.12)';
  ctx.fillRect(56, by - 22, W - 112, 2);
  const stats = mode === 'hype'
    ? [['SIGN-UPS', `${Math.floor(Math.min(1, since / 3) * 1400)}`], ['REFUNDS', '0'], ['UPTIME', crash > 0 ? '0%' : '99.98%']]
    : [['VISITORS', '0'], ['SIGN-UPS', '0'], ['REFRESHES', `${17 + Math.floor(Math.max(0, t) * 0.2)}×`]];
  stats.forEach(([k, v], i) => {
    const x = 64 + i * 380;
    txt(ctx, k, x, by + 14, { size: 24, weight: 700, family: FONT_MONO, ls: 4, color: C.dim });
    txt(ctx, v, x + 168, by + 16, { size: 40, weight: 800, family: FONT_MONO, color: mode === 'hype' ? C.mint : C.red });
  });

  // screen flash
  if (flash > 0.01) {
    ctx.fillStyle = `rgba(223,230,255,${Math.min(0.6, flash)})`;
    ctx.fillRect(0, 0, W, H);
  }
}

const easeOut = (k) => 1 - Math.pow(1 - Math.max(0, Math.min(1, k)), 3);
