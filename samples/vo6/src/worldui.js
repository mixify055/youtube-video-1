/**
 * Canvas-drawn surfaces for the Loop District set: the roadside billboard, the
 * marketing monitor, the atai console holo-screen, the workspace panels and
 * the little pill labels that pop around props.
 */

import { roundRect, FONT_MONO, FONT_SANS } from './kit.js';

export const CO = {
  cobalt: '#3F5CFF',
  cobaltHi: '#8EA2FF',
  gold: '#FFB43C',
  cyan: '#38E8FF',
  mint: '#2EE6A6',
  red: '#FF4D5E',
  ink: '#F2F5FF',
  muted: '#9AA6CF',
  dim: '#63709B',
  bg: '#060810',
};

export const TONE = {
  cobalt: CO.cobaltHi,
  gold: CO.gold,
  red: CO.red,
  cyan: CO.cyan,
  mint: CO.mint,
  ink: CO.ink,
};

const rgba = (hex, a) => {
  const v = parseInt(hex.slice(1), 16);
  return `rgba(${(v >> 16) & 255},${(v >> 8) & 255},${v & 255},${Math.max(0, Math.min(1, a))})`;
};

function tx(ctx, s, x, y, o = {}) {
  const { size = 40, weight = 700, family = FONT_SANS, color = CO.ink, align = 'left', ls = 0, alpha = 1, base = 'alphabetic' } = o;
  if (alpha <= 0.003) return 0;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = base;
  ctx.font = `${weight} ${size}px ${family}`;
  ctx.letterSpacing = `${ls}px`;
  ctx.fillText(s, x, y);
  const w = ctx.measureText(s).width;
  ctx.restore();
  return w;
}

function fitText(ctx, s, x, y, maxW, o = {}) {
  let size = o.size || 40;
  ctx.save();
  while (size > 10) {
    ctx.font = `${o.weight || 700} ${size}px ${o.family || FONT_SANS}`;
    if (ctx.measureText(s).width <= maxW) break;
    size -= 2;
  }
  ctx.restore();
  return tx(ctx, s, x, y, { ...o, size });
}

function dotGrid(ctx, w, h, color, step = 64, a = 0.06) {
  ctx.save();
  ctx.fillStyle = rgba(color, a);
  for (let y = step / 2; y < h; y += step) {
    for (let x = step / 2; x < w; x += step) {
      ctx.fillRect(x, y, 2.5, 2.5);
    }
  }
  ctx.restore();
}

/* ───────────────────────── pill labels ───────────────────────── */

export function drawTag(ctx, w, h, arg = {}) {
  const { text = '', sub = '', tone = 'cobalt', k = 1 } = arg;
  if (k <= 0.01 || !text) return;
  const col = TONE[tone] || CO.cobaltHi;
  ctx.save();
  ctx.globalAlpha = k;
  const pad = 16;
  roundRect(ctx, pad, pad, w - pad * 2, h - pad * 2, 62);
  ctx.fillStyle = 'rgba(7,10,22,0.86)';
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = rgba(col, 0.85);
  ctx.stroke();
  // left accent dot
  ctx.beginPath();
  ctx.arc(pad + 78, h / 2, 17, 0, Math.PI * 2);
  ctx.fillStyle = col;
  ctx.fill();
  ctx.save();
  ctx.shadowColor = col;
  ctx.shadowBlur = 26;
  ctx.fill();
  ctx.restore();
  if (sub) {
    fitText(ctx, text.toUpperCase(), pad + 122, h / 2 - 14, w - 260, { size: 86, weight: 800, family: FONT_MONO, color: CO.ink, ls: 2 });
    tx(ctx, sub.toUpperCase(), pad + 124, h / 2 + 66, { size: 44, weight: 600, family: FONT_MONO, color: col, ls: 2 });
  } else {
    fitText(ctx, text.toUpperCase(), pad + 122, h / 2 + 30, w - 250, { size: 92, weight: 800, family: FONT_MONO, color: CO.ink, ls: 2 });
  }
  ctx.restore();
}

/* ───────────────────────── the roadside billboard ───────────────────────── */

export function drawBillboard(ctx, w, h, arg = {}) {
  const { mode = 'idle', views = 0, bots = 0, signups = 0, dim = 0, live = 0, t = 0, qa = 0, qb = 0, domain = 0 } = arg;
  ctx.save();
  ctx.fillStyle = '#05070f';
  ctx.fillRect(0, 0, w, h);
  dotGrid(ctx, w, h, CO.cobaltHi, 80, 0.05);

  if (mode === 'idle') {
    // calm standby screen: the app's name + a heartbeat dot
    const glow = 0.35 + 0.15 * Math.sin(t * 2.2);
    tx(ctx, 'YOUR-APP.COM', w / 2, h / 2 + 26, { size: 150, weight: 800, color: rgba(CO.cobaltHi, 0.5), align: 'center', ls: 6 });
    ctx.beginPath();
    ctx.arc(w / 2 - 470, h / 2 - 160, 16, 0, Math.PI * 2);
    ctx.fillStyle = rgba(CO.gold, glow);
    ctx.fill();
    tx(ctx, 'LIVE', w / 2 - 436, h / 2 - 144, { size: 40, weight: 700, family: FONT_MONO, color: rgba(CO.gold, glow), ls: 6 });
    tx(ctx, 'SHIPPED IN A WEEKEND', w / 2, h / 2 + 160, { size: 54, weight: 600, family: FONT_MONO, color: rgba(CO.muted, 0.7), align: 'center', ls: 8 });
    ctx.restore();
    return;
  }

  if (mode === 'question') {
    tx(ctx, 'TOMORROW MORNING', w / 2, 96, { size: 44, weight: 700, family: FONT_MONO, color: CO.muted, align: 'center', ls: 10 });
    tx(ctx, 'WHY ARE YOU CODING TODAY?', w / 2, 240, { size: 104, weight: 800, color: CO.ink, align: 'center', ls: -1 });
    ctx.fillStyle = rgba(CO.cobaltHi, 0.3);
    ctx.fillRect(180, 286, w - 360, 3);
    const drawOpt = (y, letter, label, sub, col, k, tone) => {
      ctx.save();
      ctx.globalAlpha = 0.3 + 0.7 * Math.max(k, 0.001);
      roundRect(ctx, 150, y, w - 300, 190, 36);
      roundRect(ctx, 150, y, w - 300, 190, 36);
      ctx.fillStyle = rgba(tone, 0.08 + 0.14 * k);
      ctx.fill();
      ctx.lineWidth = k > 0.05 ? 6 : 3;
      ctx.strokeStyle = rgba(col, 0.35 + 0.6 * k);
      ctx.stroke();
      tx(ctx, letter, 240, y + 128, { size: 96, weight: 800, family: FONT_MONO, color: col, align: 'center' });
      tx(ctx, label, 340, y + 100, { size: 74, weight: 800, color: CO.ink });
      tx(ctx, sub, 344, y + 152, { size: 38, weight: 600, family: FONT_MONO, color: CO.muted });
      ctx.restore();
    };
    drawOpt(340, 'A', 'Because users need this', 'the product gets better today', CO.cobaltHi, qa, CO.cobalt);
    drawOpt(580, 'B', 'Because it’s easier', 'than putting the app in front of people', CO.red, qb, CO.red);
    ctx.restore();
    return;
  }

  // mode 'launch': launch-day scoreboard
  const dk = 1 - 0.42 * dim;
  ctx.save();
  ctx.globalAlpha = dk;
  tx(ctx, 'LAUNCH DAY', 96, 110, { size: 50, weight: 700, family: FONT_MONO, color: CO.gold, ls: 10 });
  tx(ctx, domain > 0.5 ? 'your-app.com' : 'link posted…', w - 96, 110, { size: 50, weight: 700, family: FONT_MONO, color: CO.muted, align: 'right', ls: 4, alpha: live * 0.9 + 0.1 });
  ctx.fillStyle = rgba(CO.cobaltHi, 0.28);
  ctx.fillRect(96, 156, w - 192, 3);
  const cols = [
    { label: 'VIEWS', value: views, color: CO.cobaltHi },
    { label: 'BOTS', value: bots, color: CO.cyan },
    { label: 'SIGN-UPS', value: signups, color: CO.red },
  ];
  cols.forEach((c, i) => {
    const cx = w / 2 + (i - 1) * 512;
    tx(ctx, String(c.value), cx, 520, { size: 320, weight: 800, family: FONT_MONO, color: c.color, align: 'center', ls: -6 });
    tx(ctx, c.label, cx, 650, { size: 64, weight: 700, family: FONT_MONO, color: CO.muted, align: 'center', ls: 12 });
    if (i < 2) {
      ctx.fillStyle = rgba(CO.cobaltHi, 0.18);
      ctx.fillRect(cx + 256, 220, 3, 470);
    }
  });
  // the silence cursor
  if (dim > 0.5) {
    const blink = Math.floor(t * 1.6) % 2 === 0 ? 1 : 0.15;
    ctx.fillStyle = rgba(CO.ink, blink);
    ctx.fillRect(w / 2 + 512 + 150, 300, 44, 230);
    tx(ctx, 'silence', w / 2, 770, { size: 52, weight: 600, family: FONT_MONO, color: rgba(CO.muted, 0.75), align: 'center', ls: 14, alpha: dim });
  }
  ctx.restore();
  ctx.restore();
}

/* ───────────────────────── the marketing monitor ───────────────────────── */

export function drawMarketing(ctx, w, h, arg = {}) {
  const { t = 0, hours = 0, replies = 0, flat = 0, nobar = 0 } = arg;
  ctx.save();
  ctx.fillStyle = '#05070e';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = rgba(CO.cobaltHi, 0.08);
  ctx.lineWidth = 2;
  for (let y = 120; y < h; y += 110) {
    ctx.beginPath();
    ctx.moveTo(70, y);
    ctx.lineTo(w - 70, y);
    ctx.stroke();
  }
  tx(ctx, 'MARKETING', 76, 108, { size: 68, weight: 800, color: CO.ink, ls: -1 });
  tx(ctx, 'THE EXACT OPPOSITE', 78, 160, { size: 36, weight: 700, family: FONT_MONO, color: CO.muted, ls: 8 });

  // hour clock, top right
  const cx = w - 190;
  const cy = 190;
  ctx.beginPath();
  ctx.arc(cx, cy, 96, 0, Math.PI * 2);
  ctx.lineWidth = 12;
  ctx.strokeStyle = rgba(CO.cobaltHi, 0.18);
  ctx.stroke();
  if (hours > 0.02) {
    ctx.beginPath();
    ctx.arc(cx, cy, 96, -Math.PI / 2, -Math.PI / 2 + (hours / 4) * Math.PI * 2);
    ctx.strokeStyle = CO.gold;
    ctx.stroke();
  }
  tx(ctx, `${hours.toFixed(1)}h`, cx, cy + 16, { size: 46, weight: 800, family: FONT_MONO, color: CO.gold, align: 'center' });
  tx(ctx, 'WRITING POSTS', cx, cy + 146, { size: 26, weight: 600, family: FONT_MONO, color: CO.dim, align: 'center', ls: 4 });

  // the flat trace
  const x0 = 84;
  const x1 = w - 420;
  const mid = 500;
  ctx.beginPath();
  ctx.moveTo(x0, mid);
  for (let x = x0; x <= x1; x += 8) {
    const u = (x - x0) / (x1 - x0);
    const wob = 3 * Math.sin(x * 0.09 + t * 1.4) + 2 * Math.sin(x * 0.21 - t * 0.8);
    ctx.lineTo(x, mid + wob);
  }
  ctx.strokeStyle = rgba(CO.cyan, 0.85);
  ctx.lineWidth = 5;
  ctx.stroke();
  // red baseline under it
  ctx.fillStyle = rgba(CO.red, 0.55);
  ctx.fillRect(x0, mid + 10, (x1 - x0) * Math.min(1, hours / 4), 3);

  // replies counter
  tx(ctx, String(replies), w - 190, 560, { size: 200, weight: 800, family: FONT_MONO, color: replies > 0 ? CO.gold : CO.red, align: 'center', ls: -4 });
  tx(ctx, 'REPLIES', w - 190, 622, { size: 42, weight: 700, family: FONT_MONO, color: CO.muted, align: 'center', ls: 8 });

  // no progress bar
  if (nobar > 0.01) {
    const bx = 110;
    const by = 690;
    const bw = w - 220;
    roundRect(ctx, bx, by, bw, 46, 23);
    ctx.lineWidth = 4;
    ctx.strokeStyle = rgba(CO.muted, 0.55 * nobar);
    ctx.setLineDash([14, 12]);
    ctx.stroke();
    ctx.setLineDash([]);
    tx(ctx, 'NO PROGRESS BAR', bx + bw / 2, by + 34, { size: 34, weight: 700, family: FONT_MONO, color: rgba(CO.muted, nobar), align: 'center', ls: 8 });
  }
  tx(ctx, 'NO DOPAMINE', 84, 668, { size: 40, weight: 800, family: FONT_MONO, color: rgba(CO.red, 0.9 * Math.min(1, flat * 1.4 + 0.15)), ls: 6 });
  ctx.restore();
}

/* ───────────────────────── the atai console screen ───────────────────────── */

export function drawConsole(ctx, w, h, arg = {}) {
  const { mode = 'brand', k = 1, t = 0, sub = 0, checks = [0, 0, 0, 0] } = arg;
  ctx.save();
  ctx.clearRect(0, 0, w, h);
  if (mode === 'brand') {
    // wordmark
    const wm = 220;
    ctx.save();
    ctx.globalAlpha = k;
    ctx.font = `800 ${wm}px ${FONT_SANS}`;
    ctx.letterSpacing = '-6px';
    const wa = ctx.measureText('atai').width;
    const wb = ctx.measureText('.ink').width;
    const x0 = w / 2 - (wa + wb) / 2;
    ctx.fillStyle = CO.ink;
    ctx.textBaseline = 'alphabetic';
    ctx.fillText('atai', x0, 330);
    ctx.fillStyle = CO.gold;
    ctx.fillText('.ink', x0 + wa, 330);
    ctx.restore();
    tx(ctx, 'RUN THE BUSINESS AROUND YOUR CODE', w / 2, 420, { size: 46, weight: 700, family: FONT_MONO, color: CO.muted, align: 'center', ls: 6, alpha: k });
    tx(ctx, 'connect a live site or a GitHub codebase — whatever you already built', w / 2, 590, {
      size: 42,
      weight: 600,
      color: CO.muted,
      align: 'center',
      alpha: Math.min(1, sub) * 0.9,
    });
    // the wire that links code to the workspace
    const lk = Math.min(1, Math.max(0, sub));
    if (lk > 0.01) {
      ctx.fillStyle = rgba(CO.gold, 0.8 * lk);
      ctx.fillRect(w / 2 - 420 * lk, 680, 840 * lk, 4);
      ctx.beginPath();
      ctx.arc(w / 2, 682, 14, 0, Math.PI * 2);
      ctx.fillStyle = CO.gold;
      ctx.fill();
    }
    ctx.restore();
    return;
  }
  // 'workspace' mode: the assessment + the stack
  tx(ctx, 'atai', 96, 190, { size: 116, weight: 800, color: CO.ink, ls: -3 });
  tx(ctx, '.ink', 96 + 232, 190, { size: 116, weight: 800, color: CO.gold, ls: -3 });
  tx(ctx, 'READING WHAT YOU BUILT…', w - 96, 128, { size: 40, weight: 700, family: FONT_MONO, color: CO.muted, align: 'right', ls: 6 });
  tx(ctx, 'HONEST FIRST ASSESSMENT', w - 96, 190, { size: 52, weight: 800, family: FONT_MONO, color: CO.gold, align: 'right', ls: 3, alpha: Math.min(1, k * 1.4) });
  ctx.fillStyle = rgba(CO.cobaltHi, 0.3);
  ctx.fillRect(96, 244, w - 192, 3);
  const rows = ['atai analytics', 'customers & payments', 'AI marketing team', 'AI operations team'];
  rows.forEach((r, i) => {
    const a = checks[i] || 0;
    if (a <= 0.01) return;
    const y = 330 + i * 118;
    ctx.save();
    ctx.globalAlpha = a;
    ctx.translate((1 - a) * 60, 0);
    roundRect(ctx, 96, y, w - 192, 92, 24);
    ctx.fillStyle = rgba(CO.cobaltHi, 0.09);
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = rgba(CO.cobaltHi, 0.35);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(156, y + 46, 22, 0, Math.PI * 2);
    ctx.fillStyle = CO.mint;
    ctx.fill();
    tx(ctx, '✓', 156, y + 60, { size: 40, weight: 800, color: '#04140f', align: 'center' });
    tx(ctx, r, 206, y + 64, { size: 54, weight: 750, color: CO.ink });
    ctx.restore();
  });
  ctx.restore();
}

/* ───────────────────────── workspace ring panels ───────────────────────── */

export function drawPanel(ctx, w, h, arg = {}) {
  const { kind = 'assess', title = '', k = 1, t = 0 } = arg;
  ctx.save();
  ctx.clearRect(0, 0, w, h);
  // card
  roundRect(ctx, 6, 6, w - 12, h - 12, 34);
  ctx.fillStyle = 'rgba(7,11,24,0.93)';
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = rgba(CO.cobaltHi, 0.5);
  ctx.stroke();
  // header
  ctx.fillStyle = rgba(CO.cobaltHi, 0.16);
  ctx.fillRect(40, 88, w - 80, 3);
  tx(ctx, title, 44, 68, { size: 44, weight: 800, family: FONT_MONO, color: CO.ink, ls: 2 });
  ctx.beginPath();
  ctx.arc(w - 58, 54, 12, 0, Math.PI * 2);
  ctx.fillStyle = CO.gold;
  ctx.fill();

  if (kind === 'assess') {
    tx(ctx, 'SCORE', 44, 152, { size: 30, weight: 700, family: FONT_MONO, color: CO.dim, ls: 4 });
    tx(ctx, '6.5', 44, 300, { size: 132, weight: 800, family: FONT_MONO, color: CO.gold, ls: -2 });
    tx(ctx, '/ 10', 240, 300, { size: 54, weight: 700, family: FONT_MONO, color: CO.muted });
    const bars = [['clarity', 0.7], ['trust', 0.55], ['activation', 0.4], ['pricing', 0.35]];
    bars.forEach(([l, v], i) => {
      const y = 356 + i * 62;
      tx(ctx, l, 44, y + 26, { size: 28, weight: 600, family: FONT_MONO, color: CO.muted });
      roundRect(ctx, 190, y, w - 250, 22, 11);
      ctx.fillStyle = rgba(CO.cobaltHi, 0.16);
      ctx.fill();
      roundRect(ctx, 190, y, (w - 250) * v * Math.min(1, k * 1.2), 22, 11);
      ctx.fillStyle = v < 0.5 ? CO.red : CO.cobaltHi;
      ctx.fill();
    });
  } else if (kind === 'analytics') {
    const vals = [0.22, 0.3, 0.26, 0.42, 0.48, 0.6, 0.74];
    vals.forEach((v, i) => {
      const bw = 54;
      const x = 52 + i * (bw + 26);
      const bh = (h - 200) * v * Math.min(1, k * 1.1);
      roundRect(ctx, x, h - 60 - bh, bw, bh, 10);
      ctx.fillStyle = i === vals.length - 1 ? CO.gold : rgba(CO.cobaltHi, 0.7);
      ctx.fill();
    });
    tx(ctx, '+18% this week', 44, h - 86, { size: 30, weight: 700, family: FONT_MONO, color: CO.mint });
  } else if (kind === 'revenue') {
    tx(ctx, 'MRR', 44, 170, { size: 30, weight: 700, family: FONT_MONO, color: CO.dim, ls: 4 });
    tx(ctx, '$1,240', 44, 262, { size: 92, weight: 800, family: FONT_MONO, color: CO.mint, ls: -2 });
    const pts = [0.1, 0.14, 0.13, 0.22, 0.26, 0.36, 0.5, 0.64, 0.8];
    ctx.beginPath();
    pts.forEach((p, i) => {
      const x = 50 + (i / (pts.length - 1)) * (w - 100);
      const y = h - 70 - p * Math.min(1, k * 1.2) * (h - 300);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.strokeStyle = CO.gold;
    ctx.lineWidth = 8;
    ctx.stroke();
    tx(ctx, '12 customers · 9 paying', 44, h - 40, { size: 28, weight: 600, family: FONT_MONO, color: CO.muted });
  } else if (kind === 'marketing') {
    const rows = [['reddit · niche agencies', 0.8], ['cold email · 40 sent', 0.55], ['seo · pain keywords', 0.3]];
    rows.forEach(([l, v], i) => {
      const y = 150 + i * 116;
      tx(ctx, l, 44, y + 34, { size: 32, weight: 650, color: CO.ink });
      roundRect(ctx, 44, y + 54, w - 88, 20, 10);
      ctx.fillStyle = rgba(CO.cobaltHi, 0.16);
      ctx.fill();
      roundRect(ctx, 44, y + 54, (w - 88) * v * Math.min(1, k * 1.2), 20, 10);
      ctx.fillStyle = CO.cobaltHi;
      ctx.fill();
    });
    tx(ctx, 'AI marketing team', 44, h - 40, { size: 28, weight: 600, family: FONT_MONO, color: CO.gold });
  } else {
    // ops
    const rows = ['reply to every new sign-up', 'follow up on stale trials', 'weekly revenue recap'];
    rows.forEach((l, i) => {
      const y = 170 + i * 112;
      ctx.beginPath();
      ctx.arc(66, y - 10, 20, 0, Math.PI * 2);
      ctx.fillStyle = CO.mint;
      ctx.fill();
      tx(ctx, '✓', 66, y + 2, { size: 34, weight: 800, color: '#04140f', align: 'center' });
      tx(ctx, l, 104, y, { size: 34, weight: 650, color: CO.ink });
    });
    tx(ctx, 'AI operations team', 44, h - 40, { size: 28, weight: 600, family: FONT_MONO, color: CO.gold });
  }
  ctx.restore();
}
