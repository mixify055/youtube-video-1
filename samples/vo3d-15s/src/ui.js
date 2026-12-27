import { font, roundRect, FONT_MONO, FONT_SANS, sat, lerp } from './kit.js';

const C = {
  ink: '#F2F5FF',
  soft: '#C8D3F2',
  muted: '#8591B4',
  dim: '#59658A',
  faint: '#39445F',
  line: 'rgba(130,150,255,0.16)',
  hair: 'rgba(130,150,255,0.09)',
  panel: '#101627',
  panelHi: '#131A2E',
  cobalt: '#3F5CFF',
  cobaltSoft: '#8EA2FF',
  mint: '#2EE6A6',
  gold: '#FFB43C',
};

function roundClip(ctx, x, y, w, h, r) {
  ctx.save();
  roundRect(ctx, x, y, w, h, r);
  ctx.clip();
}

function star(ctx, cx, cy, r, color) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  const inner = r * 0.32;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 - Math.PI / 2;
    const rad = i % 2 === 0 ? r : inner;
    ctx[i === 0 ? 'moveTo' : 'lineTo'](cx + Math.cos(a) * rad, cy + Math.sin(a) * rad);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/* ───────────── Shot 2 · AI coding tool window ───────────── */

export const WINDOW = { w: 4.6, h: 2.985, cw: 1440, ch: 934 };

const CODE = [
  [['import', 'kw'], [' { ', 'p'], ['Dashboard', 'tag'], [' } ', 'p'], ['from', 'kw'], [' ', 'p'], ['"@/components/dashboard"', 'str']],
  [['import', 'kw'], [' { ', 'p'], ['getRevenue', 'tag'], [' } ', 'p'], ['from', 'kw'], [' ', 'p'], ['"@/lib/analytics"', 'str']],
  [],
  [['export', 'kw'], [' ', 'p'], ['default', 'kw'], [' ', 'p'], ['async', 'kw'], [' ', 'p'], ['function', 'kw'], [' ', 'p'], ['Page', 'fn'], ['() {', 'p']],
  [['  const', 'kw'], [' revenue = ', 'p'], ['await', 'kw'], [' ', 'p'], ['getRevenue', 'fn'], ['()', 'p']],
  [['  return', 'kw'], [' (', 'p']],
  [['    <', 'p'], ['Dashboard', 'tag']],
  [['      theme', 'attr'], ['=', 'p'], ['"dark"', 'str']],
  [['      revenue', 'attr'], ['={', 'p'], ['revenue', 'p'], ['}', 'p']],
  [['    />', 'p']],
  [['  )', 'p']],
  [['}', 'p']],
];

const TOKEN = { kw: '#86A0FF', str: '#F0B65A', fn: '#6BE3BE', tag: '#9FB4FF', attr: '#C8D3F2', p: '#7E8AAE' };

export function drawAiWindow(ctx, W, H) {
  ctx.save();
  roundRect(ctx, 0, 0, W, H, 30);
  ctx.clip();

  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#0D1120');
  bg.addColorStop(1, '#080B14');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Title bar
  ctx.fillStyle = 'rgba(255,255,255,0.022)';
  ctx.fillRect(0, 0, W, 62);
  ctx.fillStyle = C.hair;
  ctx.fillRect(0, 62, W, 1);
  const dots = ['#FF6159', '#FFBD2E', '#28C840'];
  dots.forEach((c, i) => {
    ctx.beginPath();
    ctx.arc(34 + i * 26, 31, 7.5, 0, Math.PI * 2);
    ctx.fillStyle = c;
    ctx.fill();
  });
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  font(ctx, 500, 19, FONT_MONO);
  ctx.fillStyle = '#6F7B9E';
  ctx.fillText('atai — build session', W / 2, 32);
  roundRect(ctx, W - 132, 16, 104, 32, 16);
  ctx.fillStyle = 'rgba(46,230,166,0.12)';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(W - 112, 32, 5, 0, Math.PI * 2);
  ctx.fillStyle = C.mint;
  ctx.fill();
  font(ctx, 600, 17, FONT_MONO);
  ctx.fillStyle = C.mint;
  ctx.textAlign = 'left';
  ctx.fillText('live', W - 100, 33);
  ctx.textAlign = 'left';

  // Sidebar
  ctx.fillStyle = 'rgba(255,255,255,0.016)';
  ctx.fillRect(0, 63, 286, H - 63);
  ctx.fillStyle = C.hair;
  ctx.fillRect(286, 63, 1, H - 63);
  ctx.letterSpacing = '2px';
  font(ctx, 600, 16, FONT_MONO);
  ctx.fillStyle = C.faint;
  ctx.fillText('EXPLORER', 28, 96);
  ctx.letterSpacing = '0px';

  const files = [
    ['▾', 'app/', 0],
    ['', 'page.tsx', 1],
    ['', 'layout.tsx', 1],
    ['▾', 'components/', 0],
    ['', 'Dashboard.tsx', 1],
    ['▸', 'lib/', 0],
    ['', 'package.json', 0],
  ];
  let fy = 134;
  for (const [mark, name, depth] of files) {
    const active = name === 'page.tsx';
    if (active) {
      roundRect(ctx, 14, fy - 19, 258, 38, 10);
      ctx.fillStyle = 'rgba(63,92,255,0.18)';
      ctx.fill();
      ctx.fillStyle = C.cobalt;
      ctx.fillRect(14, fy - 13, 3, 26);
    }
    font(ctx, 500, 20, FONT_MONO);
    ctx.fillStyle = active ? C.ink : C.muted;
    ctx.textAlign = 'left';
    if (mark) {
      ctx.fillStyle = C.faint;
      ctx.fillText(mark, 28, fy + 1);
    }
    ctx.fillStyle = active ? C.ink : C.muted;
    ctx.fillText(name, 30 + depth * 18 + (mark ? 16 : 0), fy);
    fy += 40;
  }

  // Editor
  let ly = 112;
  CODE.forEach((line, i) => {
    font(ctx, 500, 19, FONT_MONO);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#3B4667';
    ctx.fillText(String(i + 1), 382, ly);
    ctx.textAlign = 'left';
    let x = 404;
    if (i === 7) {
      roundRect(ctx, 390, ly - 17, 660, 34, 8);
      ctx.fillStyle = 'rgba(63,92,255,0.10)';
      ctx.fill();
      ctx.fillStyle = C.cobalt;
      ctx.fillRect(390, ly - 17, 3, 34);
    }
    for (const [text, kind] of line) {
      font(ctx, 500, 19, FONT_MONO);
      ctx.fillStyle = TOKEN[kind];
      ctx.fillText(text, x, ly);
      x += ctx.measureText(text).width;
    }
    ly += 40;
  });

  // Prompt bar (click target lives here)
  roundRect(ctx, 330, 812, 1080, 100, 28);
  const bar = ctx.createLinearGradient(0, 812, 0, 912);
  bar.addColorStop(0, '#131A31');
  bar.addColorStop(1, '#0F1528');
  ctx.fillStyle = bar;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(130,150,255,0.30)';
  ctx.stroke();
  star(ctx, 372, 862, 13, C.cobaltSoft);
  font(ctx, 500, 25, FONT_MONO);
  ctx.fillStyle = '#67739A';
  ctx.fillText('Ask AI to build anything…', 400, 864);
  ctx.beginPath();
  ctx.arc(1382, 862, 27, 0, Math.PI * 2);
  ctx.fillStyle = C.cobalt;
  ctx.fill();
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(1382, 874);
  ctx.lineTo(1382, 852);
  ctx.moveTo(1371, 862);
  ctx.lineTo(1382, 851);
  ctx.lineTo(1393, 862);
  ctx.stroke();

  ctx.restore();

  // Window border
  roundRect(ctx, 1.5, 1.5, W - 3, H - 3, 29);
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(140,160,255,0.20)';
  ctx.stroke();
}

/** Cobalt focus ring drawn over the prompt bar once the cursor clicks it. */
export function drawWindowFocus(ctx, W, H) {
  ctx.save();
  ctx.shadowColor = '#3F5CFF';
  ctx.shadowBlur = 34;
  roundRect(ctx, 10, 10, W - 20, H - 20, 32);
  ctx.fillStyle = 'rgba(63,92,255,0.14)';
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#6F8BFF';
  ctx.stroke();
  ctx.restore();
}

/* ───────────── Shot 3a · the prompt being typed ───────────── */

export const PROMPT = {
  w: 5.4,
  h: 1.6,
  cw: 1620,
  ch: 480,
  lines: ['Build me a SaaS dashboard,', 'dark mode, live revenue charts,', 'and make it feel expensive.'],
};

export function drawPrompt(ctx, W, H, state) {
  const { typed = [0, 0, 0], caretOn = true } = state || {};
  roundRect(ctx, 6, 6, W - 12, H - 12, 54);
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#131A31');
  bg.addColorStop(1, '#0C1122');
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(130,150,255,0.26)';
  ctx.stroke();

  star(ctx, 86, 96, 22, C.cobaltSoft);

  const size = 46;
  const xs = 74;
  const ys = [166, 262, 358];
  let caret = null;
  for (let i = 0; i < 3; i++) {
    const target = PROMPT.lines[i];
    const n = Math.max(0, Math.min(target.length, Math.floor(typed[i] || 0)));
    font(ctx, 500, size, FONT_MONO);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = 'rgba(126,140,180,0.28)';
    ctx.fillText(target, xs, ys[i]);
    if (n > 0) {
      const done = target.slice(0, n);
      ctx.fillStyle = C.ink;
      ctx.fillText(done, xs, ys[i]);
    }
    const cx = xs + ctx.measureText(target.slice(0, n)).width;
    caret = { x: cx + 6, y: ys[i] };
  }
  if (caretOn && caret) {
    ctx.fillStyle = '#8EA2FF';
    ctx.fillRect(caret.x, caret.y - 46, 6, 58);
  }
  roundRect(ctx, W - 196, H - 78, 140, 46, 12);
  ctx.fillStyle = 'rgba(255,255,255,0.04)';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(130,150,255,0.22)';
  ctx.stroke();
  font(ctx, 600, 22, FONT_MONO);
  ctx.fillStyle = '#6B77A0';
  ctx.textAlign = 'center';
  ctx.fillText('ENTER', W - 126, H - 47);
  ctx.textAlign = 'left';
}

/* ───────────── Shot 3b · dark mode dashboard ───────────── */

export const DASH = { w: 5.6, h: 3.3, cw: 1680, ch: 990 };

const REV = [0.08, 0.12, 0.1, 0.18, 0.25, 0.22, 0.33, 0.42, 0.4, 0.55, 0.7, 0.86];
const NEW = [0.34, 0.42, 0.36, 0.5, 0.45, 0.62, 0.56, 0.7, 0.64, 0.8, 0.9, 1.0];
const MONTHS = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];

function cr(p0, p1, p2, p3, k) {
  const k2 = k * k;
  const k3 = k2 * k;
  return 0.5 * (2 * p1 + (-p0 + p2) * k + (2 * p0 - 5 * p1 + 4 * p2 - p3) * k2 + (-p0 + 3 * p1 - 3 * p2 + p3) * k3);
}

function revAt(u) {
  const f = sat(u) * (REV.length - 1);
  const i = Math.min(REV.length - 2, Math.floor(f));
  return cr(REV[Math.max(0, i - 1)], REV[i], REV[i + 1], REV[Math.min(REV.length - 1, i + 2)], f - i);
}

const fmt = (n) => Math.round(n).toLocaleString('en-US');

export function drawDashboard(ctx, W, H, state) {
  const { chart = 1, bars = 1, ring = 1, mrr = 1, users = 1, conv = 1, glow = 0 } = state || {};

  roundRect(ctx, 0, 0, W, H, 34);
  const bg = ctx.createLinearGradient(0, 0, W * 0.4, H);
  bg.addColorStop(0, '#0C1120');
  bg.addColorStop(1, '#070A13');
  ctx.fillStyle = bg;
  ctx.fill();

  // header
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  font(ctx, 800, 44);
  ctx.fillStyle = C.ink;
  ctx.fillText('Overview', 56, 88);
  ctx.letterSpacing = '2px';
  font(ctx, 500, 18, FONT_MONO);
  ctx.fillStyle = C.dim;
  ctx.fillText('LIVE PRODUCT ANALYTICS', 58, 116);
  ctx.letterSpacing = '0px';

  roundRect(ctx, 1352, 42, 232, 56, 28);
  ctx.fillStyle = 'rgba(255,255,255,0.035)';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = C.line;
  ctx.stroke();
  font(ctx, 500, 21, FONT_MONO);
  ctx.fillStyle = C.soft;
  ctx.textAlign = 'center';
  ctx.fillText('Last 30 days', 1468, 78);
  ctx.textAlign = 'left';

  // KPI cards
  const kpis = [
    ['MRR', `$${fmt(mrr * 48920)}`, '+18.2%'],
    ['ACTIVE USERS', fmt(users * 12480), '+9.6%'],
    ['CONVERSION', `${(conv * 7.4).toFixed(1)}%`, '+2.1%'],
  ];
  kpis.forEach(([label, value, delta], i) => {
    const x = 56 + i * 534;
    roundRect(ctx, x, 150, 508, 190, 26);
    ctx.fillStyle = C.panel;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = C.hair;
    ctx.stroke();
    ctx.letterSpacing = '1.5px';
    font(ctx, 500, 20, FONT_MONO);
    ctx.fillStyle = C.muted;
    ctx.fillText(label, x + 32, 200);
    ctx.letterSpacing = '0px';
    font(ctx, 800, 70);
    ctx.fillStyle = C.ink;
    ctx.fillText(value, x + 30, 284);
    roundRect(ctx, x + 356, 240, 124, 40, 20);
    ctx.fillStyle = 'rgba(46,230,166,0.12)';
    ctx.fill();
    font(ctx, 600, 21, FONT_MONO);
    ctx.fillStyle = C.mint;
    ctx.textAlign = 'center';
    ctx.fillText(`▲ ${delta}`, x + 418, 267);
    ctx.textAlign = 'left';
  });

  // Revenue chart card
  const cx0 = 56, cy0 = 368, cw = 1032, ch = 572;
  roundRect(ctx, cx0, cy0, cw, ch, 28);
  ctx.fillStyle = '#0D1322';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = C.hair;
  ctx.stroke();
  ctx.letterSpacing = '1.5px';
  font(ctx, 500, 20, FONT_MONO);
  ctx.fillStyle = C.muted;
  ctx.fillText('MONTHLY RECURRING REVENUE', cx0 + 34, cy0 + 50);
  ctx.letterSpacing = '0px';

  const px0 = cx0 + 110, px1 = cx0 + cw - 40, py0 = cy0 + 100, py1 = cy0 + ch - 64;
  const Y = (v) => lerp(py1, py0 + 20, v);
  ctx.lineWidth = 2;
  [0, 0.33, 0.66, 1].forEach((g) => {
    ctx.strokeStyle = 'rgba(130,150,255,0.09)';
    ctx.beginPath();
    ctx.moveTo(px0, Y(g));
    ctx.lineTo(px1, Y(g));
    ctx.stroke();
    font(ctx, 500, 18, FONT_MONO);
    ctx.fillStyle = C.faint;
    ctx.textAlign = 'right';
    ctx.fillText(g === 0 ? '0' : `$${Math.round(g * 60)}k`, px0 - 16, Y(g) + 6);
    ctx.textAlign = 'left';
  });

  const N = 72;
  const pts = [];
  for (let i = 0; i <= N; i++) {
    const u = (i / N) * chart;
    pts.push([lerp(px0, px1, u), Y(revAt(u)), u]);
  }
  if (chart > 0.005) {
    // area
    const grad = ctx.createLinearGradient(0, py0, 0, py1);
    grad.addColorStop(0, 'rgba(76,104,255,0.40)');
    grad.addColorStop(1, 'rgba(76,104,255,0.0)');
    ctx.beginPath();
    ctx.moveTo(pts[0][0], py1);
    for (const p of pts) ctx.lineTo(p[0], p[1]);
    ctx.lineTo(pts[pts.length - 1][0], py1);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();

    // line
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.shadowColor = '#3F5CFF';
    ctx.shadowBlur = 26;
    ctx.strokeStyle = '#6B84FF';
    ctx.lineWidth = 6;
    ctx.beginPath();
    pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p[0], p[1]) : ctx.lineTo(p[0], p[1])));
    ctx.stroke();
    ctx.restore();

    const tip = pts[pts.length - 1];
    ctx.save();
    ctx.shadowColor = '#6B84FF';
    ctx.shadowBlur = 30 + glow * 30;
    ctx.beginPath();
    ctx.arc(tip[0], tip[1], 11 + glow * 5, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.restore();
    ctx.beginPath();
    ctx.arc(tip[0], tip[1], 20 + glow * 10, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(107,132,255,${0.65 - glow * 0.4})`;
    ctx.lineWidth = 3;
    ctx.stroke();
  }

  // x labels
  font(ctx, 500, 18, FONT_MONO);
  ctx.fillStyle = C.faint;
  ctx.textAlign = 'center';
  MONTHS.forEach((m, i) => {
    ctx.fillText(m, lerp(px0, px1, i / (MONTHS.length - 1)), py1 + 34);
  });
  ctx.textAlign = 'left';

  // New customers bars
  const bx = 1112, by = 368, bw = 520, bh = 328;
  roundRect(ctx, bx, by, bw, bh, 26);
  ctx.fillStyle = C.panel;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = C.hair;
  ctx.stroke();
  ctx.letterSpacing = '1.5px';
  font(ctx, 500, 20, FONT_MONO);
  ctx.fillStyle = C.muted;
  ctx.fillText('NEW CUSTOMERS', bx + 32, by + 48);
  ctx.letterSpacing = '0px';
  const baseY = by + bh - 28;
  const maxH = 190;
  const slot = 36;
  NEW.forEach((v, i) => {
    const grow = sat(bars * 1.5 - i * 0.045);
    const k = 1 - Math.pow(1 - grow, 3);
    const h = Math.max(4, v * maxH * k);
    const x = bx + 40 + i * (slot + 4);
    roundRect(ctx, x, baseY - h, 26, h, 10);
    if (i === NEW.length - 1) {
      ctx.save();
      ctx.shadowColor = '#2EE6A6';
      ctx.shadowBlur = 22;
      ctx.fillStyle = C.mint;
      ctx.fill();
      ctx.restore();
    } else {
      ctx.fillStyle = 'rgba(90,118,255,0.55)';
      ctx.fill();
    }
  });

  // Donut card
  const dx = 1112, dy = 720, dw = 520, dh = 220;
  roundRect(ctx, dx, dy, dw, dh, 26);
  ctx.fillStyle = C.panel;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = C.hair;
  ctx.stroke();
  ctx.letterSpacing = '1.5px';
  font(ctx, 500, 20, FONT_MONO);
  ctx.fillStyle = C.muted;
  ctx.fillText('PLAN MIX', dx + 32, dy + 46);
  ctx.letterSpacing = '0px';
  const ox = dx + 116, oy = dy + 122, or = 56;
  const segs = [
    [0.52, '#4C68FF'],
    [0.30, '#FFB43C'],
    [0.18, '#2EE6A6'],
  ];
  let a0 = -Math.PI / 2;
  segs.forEach(([frac, col]) => {
    const a1 = a0 + frac * Math.PI * 2 * ring;
    ctx.beginPath();
    ctx.arc(ox, oy, or, a0, a1);
    ctx.strokeStyle = col;
    ctx.lineWidth = 26;
    ctx.lineCap = 'butt';
    ctx.stroke();
    a0 += frac * Math.PI * 2;
  });
  [['Pro', '52%', '#4C68FF'], ['Team', '30%', '#FFB43C'], ['Starter', '18%', '#2EE6A6']].forEach(([n, v, col], i) => {
    const y = dy + 92 + i * 44;
    ctx.beginPath();
    ctx.arc(dx + 256, y - 7, 8, 0, Math.PI * 2);
    ctx.fillStyle = col;
    ctx.fill();
    font(ctx, 600, 22);
    ctx.fillStyle = C.soft;
    ctx.fillText(n, dx + 280, y);
    font(ctx, 500, 22, FONT_MONO);
    ctx.fillStyle = C.muted;
    ctx.textAlign = 'right';
    ctx.fillText(v, dx + dw - 32, y);
    ctx.textAlign = 'left';
  });

  // border
  roundRect(ctx, 1.5, 1.5, W - 3, H - 3, 33);
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(140,160,255,0.22)';
  ctx.stroke();
}

/* ───────────── Shot 3b · satellite chips ───────────── */

export const NOTICE = { w: 1.7, h: 0.72, cw: 1020, ch: 432 };

export function drawNotice(ctx, W, H) {
  roundRect(ctx, 4, 4, W - 8, H - 8, 44);
  ctx.fillStyle = 'rgba(13,18,34,0.96)';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(140,160,255,0.24)';
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(104, 150, 42, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(46,230,166,0.14)';
  ctx.fill();
  ctx.strokeStyle = C.mint;
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(84, 152);
  ctx.lineTo(100, 168);
  ctx.lineTo(126, 134);
  ctx.stroke();
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  font(ctx, 600, 46);
  ctx.fillStyle = C.ink;
  ctx.fillText('Payment received', 172, 142);
  font(ctx, 600, 58, FONT_MONO);
  ctx.fillStyle = C.mint;
  ctx.fillText('+$249.00', 168, 234);
  font(ctx, 500, 30, FONT_MONO);
  ctx.fillStyle = C.dim;
  ctx.fillText('Stripe · just now', 172, 306);
  font(ctx, 500, 30, FONT_MONO);
  ctx.textAlign = 'right';
  ctx.fillStyle = C.faint;
  ctx.fillText('NOW', W - 56, 300);
}

export const MINI = { w: 1.5, h: 0.95, cw: 900, ch: 570 };

export function drawMini(ctx, W, H) {
  roundRect(ctx, 4, 4, W - 8, H - 8, 44);
  ctx.fillStyle = 'rgba(13,18,34,0.96)';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(140,160,255,0.24)';
  ctx.stroke();
  ctx.letterSpacing = '2px';
  font(ctx, 500, 34, FONT_MONO);
  ctx.fillStyle = C.muted;
  ctx.fillText('PAYING CHURN', 58, 106);
  ctx.letterSpacing = '0px';
  font(ctx, 800, 92);
  ctx.fillStyle = C.ink;
  ctx.fillText('2.1%', 54, 210);
  roundRect(ctx, 300, 150, 150, 60, 30);
  ctx.fillStyle = 'rgba(46,230,166,0.14)';
  ctx.fill();
  font(ctx, 600, 34, FONT_MONO);
  ctx.fillStyle = C.mint;
  ctx.textAlign = 'center';
  ctx.fillText('▼ 1.4', 375, 190);
  ctx.textAlign = 'left';
  // sparkline
  const data = [0.8, 0.72, 0.76, 0.6, 0.66, 0.52, 0.55, 0.4, 0.44, 0.3, 0.36, 0.22];
  const x0 = 58, x1 = W - 58, y0 = 480, y1 = 330;
  ctx.beginPath();
  data.forEach((v, i) => {
    const x = lerp(x0, x1, i / (data.length - 1));
    const y = lerp(y0, y1, v);
    ctx[i === 0 ? 'moveTo' : 'lineTo'](x, y);
  });
  ctx.strokeStyle = '#FFB43C';
  ctx.lineWidth = 8;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.stroke();
  const lx = x1, ly = lerp(y0, y1, data[data.length - 1]);
  ctx.beginPath();
  ctx.arc(lx, ly, 13, 0, Math.PI * 2);
  ctx.fillStyle = '#FFF3D6';
  ctx.fill();
}

/* ───────────── Shot 4 · calendar + coins ───────────── */

export const CAL = { w: 2.7, h: 3.0, cw: 1215, ch: 1350 };

export const CAL_LAYOUT = {
  pad: 72,
  colW: (1215 - 144) / 7,
  gridTop: 470,
  rowH: 156,
  target: { day: 22, row: 3, col: 1 },
};

export function calCellCenter(layout = CAL_LAYOUT) {
  const x = layout.pad + layout.colW * (layout.target.col + 0.5);
  const y = layout.gridTop + layout.rowH * (layout.target.row + 0.5);
  return {
    u: x / CAL.cw,
    v: 1 - y / CAL.ch,
    x: (x / CAL.cw - 0.5) * CAL.w,
    y: (0.5 - y / CAL.ch) * CAL.h,
  };
}

export function drawCalendar(ctx, W, H) {
  const L = CAL_LAYOUT;
  roundRect(ctx, 0, 0, W, H, 46);
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#0F1424');
  bg.addColorStop(1, '#080B14');
  ctx.fillStyle = bg;
  ctx.fill();

  // top band
  ctx.save();
  roundRect(ctx, 0, 0, W, 320, 46);
  ctx.clip();
  const band = ctx.createLinearGradient(0, 0, W, 320);
  band.addColorStop(0, '#3448EE');
  band.addColorStop(1, '#1B2AB4');
  ctx.fillStyle = band;
  ctx.fillRect(0, 0, W, 320);
  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.lineWidth = 3;
  for (const r of [210, 300, 400]) {
    ctx.beginPath();
    ctx.arc(W - 40, 40, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  font(ctx, 800, 82);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText('DECEMBER', 70, 172);
  ctx.letterSpacing = '3px';
  font(ctx, 500, 27, FONT_MONO);
  ctx.fillStyle = 'rgba(235,240,255,0.78)';
  ctx.fillText('2026 · WEEK 52', 74, 236);
  ctx.letterSpacing = '0px';

  // weekday row
  ['M', 'T', 'W', 'T', 'F', 'S', 'S'].forEach((d, i) => {
    ctx.textAlign = 'center';
    font(ctx, 600, 26, FONT_MONO);
    ctx.fillStyle = i >= 5 ? C.faint : C.dim;
    ctx.fillText(d, L.pad + L.colW * (i + 0.5), 410);
  });

  // dates — December 2026 begins on a Tuesday
  let day = 1;
  for (let r = 0; r < 5 && day <= 31; r++) {
    for (let c = 0; c < 7 && day <= 31; c++) {
      if (r === 0 && c === 0) continue;
      const x = L.pad + L.colW * (c + 0.5);
      const y = L.gridTop + L.rowH * (r + 0.5);
      const isTarget = r === L.target.row && c === L.target.col;
      if (isTarget) {
        ctx.save();
        ctx.shadowColor = '#FFB43C';
        ctx.shadowBlur = 46;
        roundRect(ctx, x - 72, y - 78, 144, 156, 34);
        ctx.fillStyle = 'rgba(255,180,60,0.22)';
        ctx.fill();
        ctx.restore();
        roundRect(ctx, x - 72, y - 78, 144, 156, 34);
        ctx.lineWidth = 4;
        ctx.strokeStyle = 'rgba(255,180,60,0.75)';
        ctx.stroke();
        font(ctx, 800, 50);
        ctx.fillStyle = C.gold;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(day), x, y + 4);
        ctx.textBaseline = 'alphabetic';
      } else {
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        font(ctx, 600, 46);
        ctx.fillStyle = c >= 5 ? '#79839E' : '#C6D0EC';
        ctx.fillText(String(day), x, y + 4);
        ctx.textBaseline = 'alphabetic';
      }
      day++;
    }
  }

  // footer
  roundRect(ctx, L.pad, 1258, 470, 58, 29);
  ctx.fillStyle = 'rgba(46,230,166,0.10)';
  ctx.fill();
  ctx.textAlign = 'left';
  font(ctx, 600, 27, FONT_MONO);
  ctx.fillStyle = C.mint;
  ctx.fillText('▲ $12,480 today', L.pad + 28, 1297);
  ctx.textAlign = 'right';
  font(ctx, 600, 25, FONT_MONO);
  ctx.fillStyle = C.gold;
  ctx.fillText('PAYDAY → TUE', W - L.pad, 1297);
  ctx.textAlign = 'left';

  roundRect(ctx, 1.5, 1.5, W - 3, H - 3, 45);
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(160,175,255,0.22)';
  ctx.stroke();
}

/** Face of the raised day tile, drawn twice: dark (idle) and gold (flipped). */
export function drawDayTile(ctx, W, H, gold) {
  roundRect(ctx, 4, 4, W - 8, H - 8, 40);
  if (gold) {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#FFD98A');
    g.addColorStop(1, '#F0A32B');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#FFE7B4';
    ctx.stroke();
    font(ctx, 800, 190);
    ctx.fillStyle = '#5A3405';
  } else {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#18203A');
    g.addColorStop(1, '#0E1426');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.strokeStyle = 'rgba(255,180,60,0.65)';
    ctx.stroke();
    font(ctx, 800, 190);
    ctx.fillStyle = '#FFC866';
  }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('22', W / 2, H / 2 + 14);
}

export function drawCoinFace(ctx, W, H) {
  const c = W / 2;
  ctx.beginPath();
  ctx.arc(c, c, c - 6, 0, Math.PI * 2);
  const g = ctx.createRadialGradient(c - 30, c - 36, 10, c, c, c);
  g.addColorStop(0, '#FFE7A8');
  g.addColorStop(0.55, '#F5B63F');
  g.addColorStop(1, '#C8861A');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(c, c, c * 0.78, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(120,72,10,0.55)';
  ctx.lineWidth = 12;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  font(ctx, 800, 190);
  ctx.fillStyle = '#7A4A0A';
  ctx.fillText('$', c, c + 12);
}

export function drawDigit(ctx, W, H, digit) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#FFFFFF');
  g.addColorStop(0.55, '#EDF1FF');
  g.addColorStop(1, '#A9BAFF');
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(90,120,255,0.55)';
  ctx.shadowBlur = 26;
  font(ctx, 900, H * 0.74);
  ctx.fillStyle = g;
  ctx.fillText(String(digit), W / 2, H * 0.53);
}

export function drawCursor(ctx, W, H) {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.6)';
  ctx.shadowBlur = 16;
  ctx.shadowOffsetY = 6;
  ctx.beginPath();
  const p = [
    [18, 12],
    [18, 122],
    [46, 96],
    [66, 144],
    [88, 134],
    [68, 86],
    [106, 84],
  ];
  p.forEach(([x, y], i) => ctx[i === 0 ? 'moveTo' : 'lineTo'](x, y));
  ctx.closePath();
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 9;
  ctx.strokeStyle = '#0A0E1A';
  ctx.stroke();
  ctx.restore();
}

export function drawSpark(ctx, W, H) {
  star(ctx, W / 2, H / 2, W * 0.42, '#A9BAFF');
}
