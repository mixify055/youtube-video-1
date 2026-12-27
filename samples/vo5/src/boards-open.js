/**
 * Video 5 cold open, redrawn as a 2D screen story (0:00 – 1:32).
 *
 * The film used to open on a slow 3D conveyor set. It now opens on the thing
 * the narration is actually about: a laptop at 2 a.m., a prompt being typed
 * into an AI coding tool, the button nobody clicks, the "billion dollar
 * company" whisper, four prompts of feature drift, a tropical island — and
 * the zoom-out into the brick wall.
 *
 * Every drawer is a pure function of time, drawn on the same 1920×1080 board
 * canvas as the rest of the 2D film. boards.js hands in its drawing toolkit.
 */

export function openBoards(T) {
  const { text, measure, glass, glowDot, badge, roundRect, rgba, glyph, C, W, H, FONT_SANS, FONT_MONO, span, sat, lerp, ease, pulse } = T;
  const out = (k) => ease.outCubic(sat(k));
  const io = (k) => ease.inOutCubic(sat(k));
  const typed = (s, t, t0, t1) => s.slice(0, Math.round(sat((t - t0) / (t1 - t0)) * s.length));
  const blink = (t) => (Math.floor(t * 2.2) % 2 === 0 ? 1 : 0);
  const hexOf = (h) => {
    const v = parseInt(h.slice(1), 16);
    return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
  };
  const mixHex = (a, b, k) => {
    const A = hexOf(a);
    const B = hexOf(b);
    return `rgb(${Math.round(lerp(A[0], B[0], k))},${Math.round(lerp(A[1], B[1], k))},${Math.round(lerp(A[2], B[2], k))})`;
  };
  const fillRR = (ctx, x, y, w, h, r, fill, stroke, lw = 2) => {
    roundRect(ctx, x, y, w, h, r);
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (stroke) {
      ctx.lineWidth = lw;
      ctx.strokeStyle = stroke;
      ctx.stroke();
    }
  };
  const caret = (ctx, x, y, h, alpha = 1) => {
    if (alpha <= 0.01) return;
    ctx.save();
    ctx.globalAlpha *= alpha;
    ctx.fillStyle = C.gold;
    ctx.fillRect(x, y - h, 4, h);
    ctx.restore();
  };

  /* ══════════════════════════════════════════════════════════════════
     BEAT 1 · 0:00 – 0:06 — "Be honest with yourself for five seconds…
     …when was the last time you sat down at two in the morning"
     A five-second countdown that flips into the 2:07 clock inside the
     same ring, so the hook lands before the first sentence is over.
     ══════════════════════════════════════════════════════════════════ */

  function dOpen(ctx, beat, t) {
    const tB = 2.72;
    const A = 1 - span(t, tB - 0.22, tB + 0.06);
    const B = span(t, tB, tB + 0.42);
    const ringX = 1578;
    const ringY = 556;
    const ringR = 170;

    // the ring is the hinge: countdown → clock face
    const tick0 = 0.95;
    const tickLen = 0.36;
    const left = Math.max(0, Math.min(5, 5 - Math.floor((t - tick0) / tickLen)));
    const kCount = sat((t - tick0) / (tB - tick0));

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineWidth = 16;
    ctx.strokeStyle = rgba(C.cobaltHi, 0.16);
    ctx.beginPath();
    ctx.arc(ringX, ringY, ringR, 0, Math.PI * 2);
    ctx.stroke();
    if (A > 0.01) {
      ctx.save();
      ctx.globalAlpha = A;
      ctx.strokeStyle = C.gold;
      ctx.beginPath();
      ctx.arc(ringX, ringY, ringR, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - kCount));
      ctx.stroke();
      glowDot(ctx, ringX, ringY, 240, C.gold, 0.1 + 0.08 * pulse(span(t, 0.9, 1.6)));
      const since = t - tick0 - Math.floor((t - tick0) / tickLen) * tickLen;
      const pop = 1 + 0.22 * (1 - ease.outCubic(sat(since / 0.28)));
      text(ctx, String(left), ringX, ringY + 58, { size: 172 * pop, weight: 800, color: C.ink, align: 'center', ls: -4 });
      text(ctx, 'SECONDS', ringX, ringY + 132, { size: 24, weight: 700, family: FONT_MONO, ls: 6, color: C.muted, align: 'center' });
      ctx.restore();
    }
    if (B > 0.01) {
      ctx.save();
      ctx.globalAlpha = B;
      // clock ticks appear around the ring
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
        const r0 = ringR - (i % 3 === 0 ? 34 : 22);
        ctx.strokeStyle = rgba(C.cobaltHi, i % 3 === 0 ? 0.65 : 0.32);
        ctx.lineWidth = i % 3 === 0 ? 6 : 4;
        ctx.beginPath();
        ctx.moveTo(ringX + Math.cos(a) * r0, ringY + Math.sin(a) * r0);
        ctx.lineTo(ringX + Math.cos(a) * (ringR - 2), ringY + Math.sin(a) * (ringR - 2));
        ctx.stroke();
      }
      glowDot(ctx, ringX, ringY, 260, C.gold, 0.14);
      text(ctx, '2:07', ringX, ringY + 24, { size: 128, weight: 800, color: C.ink, align: 'center', ls: -3 });
      text(ctx, 'A.M.', ringX, ringY + 78, { size: 34, weight: 700, family: FONT_MONO, ls: 8, color: C.gold, align: 'center' });
      ctx.restore();
    }
    ctx.restore();

    // ── left column, part A ──────────────────────────────────────────
    if (A > 0.01) {
      ctx.save();
      ctx.globalAlpha = A;
      ctx.translate(0, (1 - A) * -40);
      const l1 = out(span(t, 0.04, 0.5));
      text(ctx, 'Be honest', 140, 412 + (1 - l1) * 40, { size: 148, weight: 800, color: C.ink, alpha: l1, ls: -4 });
      const l2 = out(span(t, 0.52, 1.0));
      text(ctx, 'with yourself', 140, 574 + (1 - l2) * 40, { size: 148, weight: 800, color: C.ink, alpha: l2, ls: -4 });
      const l3 = out(span(t, 1.2, 1.7));
      text(ctx, 'for five seconds.', 140, 736 + (1 - l3) * 40, { size: 148, weight: 800, color: C.gold, alpha: l3, ls: -4, maxW: 1300 });
      ctx.restore();
    }

    // ── left column, part B ──────────────────────────────────────────
    if (B > 0.01) {
      ctx.save();
      ctx.globalAlpha = B;
      ctx.translate((1 - B) * 46, 0);
      const k0 = out(span(t, 2.9, 3.35));
      text(ctx, 'THE LAST TIME YOU', 146, 356, { size: 30, weight: 700, family: FONT_MONO, ls: 7, color: C.muted, alpha: k0 });
      const k1 = out(span(t, 3.02, 3.5));
      text(ctx, 'sat down at', 140, 470 + (1 - k1) * 36, { size: 116, weight: 800, color: C.ink, alpha: k1, ls: -3 });
      const k2 = out(span(t, 3.4, 3.9));
      text(ctx, 'two in the', 140, 610 + (1 - k2) * 36, { size: 116, weight: 800, color: C.ink, alpha: k2, ls: -3 });
      const k3 = out(span(t, 4.2, 4.8));
      text(ctx, 'morning,', 140, 750 + (1 - k3) * 36, { size: 116, weight: 800, color: C.gold, alpha: k3, ls: -3 });
      ctx.restore();
    }
  }

  /* ══════════════════════════════════════════════════════════════════
     BEAT 2 · 0:06 – 0:13.4 — "opened your AI coding tool, added a
     completely unnecessary animation to a button nobody has ever clicked"
     A fake coding-assistant window; the prompt types itself in.
     ══════════════════════════════════════════════════════════════════ */

  const PROMPT = 'add a completely unnecessary animation to a button nobody has ever clicked';
  const FILE_TREE = ['app/page.tsx', 'app/layout.tsx', 'components/HeroButton.tsx', 'components/Card.tsx', 'lib/utils.ts', 'tailwind.config.ts', 'package.json'];

  function dDevtool(ctx, beat, t) {
    const WX = 140;
    const WY = 158;
    const WW = 1640;
    const WH = 772;
    const kIn = out(span(t, beat.t0, beat.t0 + 0.42));
    const sent = t >= 12.42;
    ctx.save();
    ctx.globalAlpha = kIn;
    ctx.translate(0, (1 - kIn) * 46);

    glass(ctx, WX, WY, WW, WH, { r: 26, fill: 'rgba(8,11,22,0.95)', stroke: rgba(C.cobaltHi, 0.26) });
    // title bar
    ctx.fillStyle = 'rgba(140,160,255,0.10)';
    ctx.fillRect(WX, WY + 62, WW, 2);
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = [C.danger, C.gold, C.ok][i];
      ctx.globalAlpha = kIn * 0.85;
      ctx.beginPath();
      ctx.arc(WX + 42 + i * 28, WY + 32, 8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = kIn;
    text(ctx, 'atai-code', WX + 128, WY + 41, { size: 24, weight: 700, family: FONT_MONO, color: C.muted, ls: 1.5 });
    text(ctx, '2:07 am · unsaved changes', WX + WW - 36, WY + 41, { size: 22, weight: 500, family: FONT_MONO, color: C.dim, align: 'right' });

    // file sidebar
    ctx.fillStyle = 'rgba(140,160,255,0.10)';
    ctx.fillRect(WX + 296, WY + 64, 2, WH - 64);
    text(ctx, 'FILES', WX + 34, WY + 112, { size: 20, weight: 700, family: FONT_MONO, ls: 4, color: C.dim });
    FILE_TREE.forEach((f, i) => {
      const on = f.includes('HeroButton');
      const y = WY + 160 + i * 52;
      if (on) glass(ctx, WX + 20, y - 32, 262, 44, { r: 10, fill: rgba(C.cobalt, 0.22), stroke: rgba(C.cobaltHi, 0.5), sheen: false, lw: 1.5 });
      text(ctx, f, WX + 34, y, { size: 21, weight: on ? 700 : 500, family: FONT_MONO, color: on ? C.ink : C.muted, maxW: 236 });
    });

    // ── transcript / empty state ─────────────────────────────────────
    const PX = WX + 330;
    const PW = WW - 366;
    const kSent = out(span(t, 12.42, 12.75));
    if (kSent < 0.7) {
      ctx.save();
      ctx.globalAlpha = kIn * (1 - kSent);
      text(ctx, 'NEW CHAT', PX, WY + 150, { size: 22, weight: 700, family: FONT_MONO, ls: 4, color: C.dim });
      text(ctx, 'what are we building at 2 a.m.?', PX, WY + 236, { size: 62, weight: 800, color: rgba(C.ink, 0.9), ls: -1.5 });
      text(ctx, 'describe it in a sentence. the agent handles the rest.', PX, WY + 292, { size: 30, weight: 500, color: C.muted });
      ctx.restore();
    }
    // the sent prompt becomes a message bubble
    if (kSent > 0.01) {
      const k = ease.outCubic(kSent);
      ctx.save();
      ctx.globalAlpha = kIn * k;
      ctx.translate(0, (1 - k) * 30);
      glass(ctx, PX + 40, WY + 96, PW - 40, 150, { r: 22, fill: rgba(C.cobalt, 0.16), stroke: rgba(C.cobaltHi, 0.42) });
      text(ctx, 'YOU', PX + 74, WY + 134, { size: 20, weight: 700, family: FONT_MONO, ls: 4, color: C.cobaltHi });
      text(ctx, PROMPT, PX + 74, WY + 184, { size: 36, weight: 600, color: C.ink, maxW: PW - 150 });
      ctx.restore();
      // agent row
      const kA = out(span(t, 12.62, 12.95));
      if (kA > 0.01) {
        ctx.save();
        ctx.globalAlpha = kIn * kA;
        glowDot(ctx, PX + 26, WY + 330, 26, C.gold, 0.85);
        text(ctx, 'atai-code', PX + 52, WY + 338, { size: 28, weight: 700, color: C.gold });
        const dots = '.'.repeat(1 + (Math.floor(t * 5) % 3));
        text(ctx, `editing HeroButton.tsx${dots}`, PX + 200, WY + 338, { size: 28, weight: 550, color: C.muted, family: FONT_MONO });
        const k2 = out(span(t, 12.8, 13.2));
        if (k2 > 0.01) {
          glass(ctx, PX, WY + 372, 720, 148, { r: 18, fill: 'rgba(14,20,42,0.9)', stroke: rgba(C.cobaltHi, 0.22) });
          text(ctx, 'HeroButton.tsx', PX + 28, WY + 418, { size: 26, weight: 600, family: FONT_MONO, color: C.ink });
          text(ctx, '+84', PX + 520, WY + 418, { size: 26, weight: 700, family: FONT_MONO, color: C.ok });
          text(ctx, '−0', PX + 612, WY + 418, { size: 26, weight: 700, family: FONT_MONO, color: C.danger });
          let cx2 = PX + 28;
          ['glow pulse', 'hover sparkle', 'spring bounce'].forEach((s, i) => {
            const chip = badge(ctx, s, cx2, WY + 476, { size: 20, tone: i === 0 ? 'gold' : 'ink', alpha: k2, padX: 16 });
            cx2 += chip.w + 10;
          });
        }
        ctx.restore();
      }
    }

    // ── prompt input ─────────────────────────────────────────────────
    const IX = PX;
    const IY = WY + WH - 196;
    const IW = PW;
    const IH = 156;
    glass(ctx, IX, IY, IW, IH, { r: 22, fill: 'rgba(12,17,34,0.95)', stroke: rgba(C.cobaltHi, 0.3) });
    const typedNow = sent ? '' : typed(PROMPT, t, 8.06, 12.3);
    if (!typedNow) {
      text(ctx, 'Ask atai-code to build anything…', IX + 34, IY + 70, { size: 34, weight: 500, color: rgba(C.muted, 0.75) });
    } else {
      const bi = PROMPT.indexOf('button');
      if (typedNow.length > bi) {
        const line1 = typedNow.slice(0, bi).trim();
        const line2 = typedNow.slice(bi);
        text(ctx, line1, IX + 34, IY + 66, { size: 36, weight: 600, color: C.ink });
        text(ctx, line2, IX + 34, IY + 114, { size: 36, weight: 600, color: C.ink });
        caret(ctx, IX + 34 + measure(ctx, line2, 36, 600, FONT_SANS, -0.5) + 6, IY + 118, 34, blink(t));
      } else {
        text(ctx, typedNow, IX + 34, IY + 88, { size: 36, weight: 600, color: C.ink });
        caret(ctx, IX + 34 + measure(ctx, typedNow, 36, 600, FONT_SANS, -0.5) + 6, IY + 92, 34, blink(t));
      }
    }
    // send button + enter hint
    const ready = typedNow.length >= PROMPT.length - 1 && !sent;
    const sendK = sent ? 0.25 : ready ? 1 : 0.35;
    badge(ctx, sent ? 'sent ↵' : '↵ send', IX + IW - 26, IY + IH - 40, { size: 20, tone: sent ? 'ok' : ready ? 'gold' : 'ink', align: 'right', alpha: sendK });

    ctx.restore();
  }

  /* ══════════════════════════════════════════════════════════════════
     BEAT 3 · 0:13.4 – 0:20.9 — "leaned back in your chair, and whispered
     to yourself… yeah, this is definitely a billion dollar company"
     ══════════════════════════════════════════════════════════════════ */

  function dBillion(ctx, beat, t) {
    const tB = 16.05;
    const A = 1 - span(t, tB - 0.2, tB + 0.08);
    const B = span(t, tB, tB + 0.4);

    if (A > 0.01) {
      ctx.save();
      ctx.globalAlpha = A;
      ctx.translate(0, -(1 - A) * 40);
      const k1 = out(span(t, 13.45, 13.95));
      text(ctx, 'leaned back in your chair,', 140, 430 + (1 - k1) * 40, { size: 112, weight: 800, color: C.ink, alpha: k1, ls: -3, maxW: 1640 });
      const k2 = out(span(t, 14.35, 14.85));
      text(ctx, 'and whispered to yourself', 140, 580 + (1 - k2) * 40, { size: 112, weight: 800, color: C.muted, alpha: k2, ls: -3, maxW: 1640 });
      // the whisper itself, small and gold
      const k3 = out(span(t, 15.1, 15.7));
      text(ctx, '“ … ”', 148, 760, { size: 96, weight: 800, color: C.gold, alpha: k3 * 0.9 });
      ctx.restore();
    }

    if (B > 0.01) {
      ctx.save();
      ctx.globalAlpha = B;
      ctx.translate(0, (1 - B) * 44);
      const k0 = out(span(t, 16.1, 16.5));
      text(ctx, 'WHISPERED TO YOURSELF', 150, 250, { size: 28, weight: 700, family: FONT_MONO, ls: 7, color: C.gold, alpha: k0 });
      const k1 = out(span(t, 16.25, 16.7));
      text(ctx, '“ yeah, this is definitely', 140, 392 + (1 - k1) * 34, { size: 96, weight: 800, color: C.ink, alpha: k1, ls: -2.6, maxW: 1080 });
      const k2 = out(span(t, 16.75, 17.2));
      text(ctx, 'a billion-dollar', 140, 522 + (1 - k2) * 34, { size: 96, weight: 800, color: C.gold, alpha: k2, ls: -2.6, maxW: 1080 });
      const k3 = out(span(t, 17.7, 18.2));
      text(ctx, 'company I’m building. ”', 140, 652 + (1 - k3) * 34, { size: 96, weight: 800, color: C.ink, alpha: k3, ls: -2.6, maxW: 1080 });

      // valuation card
      const kC = out(span(t, 16.4, 16.9));
      const CX = 1296;
      const CY = 318;
      const CW = 500;
      const CH = 470;
      ctx.save();
      ctx.globalAlpha = B * kC;
      ctx.translate((1 - kC) * 60, 0);
      glass(ctx, CX, CY, CW, CH, { r: 26, fill: 'rgba(12,18,38,0.92)', stroke: rgba(C.gold, 0.4), glow: C.gold, glowA: 0.25 });
      text(ctx, 'VALUATION', CX + 36, CY + 62, { size: 24, weight: 700, family: FONT_MONO, ls: 5, color: C.muted });
      const roll = ease.outCubic(span(t, 16.5, 19.2));
      const val = Math.round(roll * 1e9);
      text(ctx, `$${val.toLocaleString('en-US')}`, CX + 32, CY + 186, { size: 56, weight: 800, color: C.gold, ls: -1.5, maxW: CW - 64 });
      glowDot(ctx, CX + CW / 2, CY + 160, 230, C.gold, 0.1 * roll);
      ctx.fillStyle = rgba(C.cobaltHi, 0.18);
      ctx.fillRect(CX + 36, CY + 240, CW - 72, 2);
      const rows = [
        ['CLICKS ON THE BUTTON', '0'],
        ['USERS', '0'],
        ['REVENUE', '$0'],
      ];
      rows.forEach(([k, v], i) => {
        const y = CY + 300 + i * 58;
        text(ctx, k, CX + 36, y, { size: 22, weight: 600, family: FONT_MONO, ls: 2, color: C.dim });
        text(ctx, v, CX + CW - 36, y, { size: 30, weight: 800, family: FONT_MONO, color: i === 2 ? C.danger : C.ink, align: 'right' });
      });
      ctx.restore();
      ctx.restore();
    }
  }

  /* ══════════════════════════════════════════════════════════════════
     BEAT 4 · 0:30.4 – 0:44.6 — the feature drift
     prompt → boom → dark mode → animated charts → page transition →
     a settings page with 17 toggles wired to nothing
     ══════════════════════════════════════════════════════════════════ */

  const DRIFT_TOGGLES = ['Dark mode', 'Confetti', 'Haptics', 'Sound FX', 'Glow', 'Rounded', 'Grid lines', 'Auto-save', 'Analytics', 'Beta flags', 'Hover sound', 'Cursor trail', 'Particles', '3D cards', 'Blur glass', 'Scanlines', 'Vibrate'];

  function dDrift(ctx, beat, t) {
    /* prompts on the left */
    const prompts = [
      { at: 30.5, t1: 31.42, boom: 31.86, s: 'make it dark mode' },
      { at: 34.05, t1: 34.95, boom: 35.36, s: 'add animated charts' },
      { at: 37.56, t1: 38.3, boom: 38.42, s: 'slick page transitions' },
      { at: 39.46, t1: 40.2, boom: 40.44, s: 'add a settings menu' },
    ];
    prompts.forEach((p, i) => {
      const kIn = out(span(t, p.at - 0.12, p.at + 0.2));
      if (kIn <= 0.01) return;
      const y = 262 + i * 128;
      ctx.save();
      ctx.globalAlpha = kIn;
      ctx.translate((1 - kIn) * -40, 0);
      text(ctx, `PROMPT 0${i + 1}`, 136, y - 18, { size: 20, weight: 700, family: FONT_MONO, ls: 4, color: C.dim });
      glass(ctx, 120, y - 4, 470, 66, { r: 33, fill: 'rgba(14,20,42,0.9)', stroke: rgba(C.cobaltHi, 0.3) });
      const s = typed(p.s, t, p.at, p.t1);
      const sentK = out(span(t, p.t1, p.t1 + 0.2));
      text(ctx, `› ${s}`, 150, y + 39, { size: 28, weight: 600, color: sentK > 0.5 ? C.ink : C.muted });
      caret(ctx, 150 + measure(ctx, `› ${s}`, 28, 600) + 6, y + 43, 26, s.length < p.s.length ? blink(t) : 0);
      // the boom
      const bk = span(t, p.boom, p.boom + 0.5);
      if (bk > 0 && bk < 1) {
        const r = 26 + ease.outCubic(bk) * 210;
        ctx.strokeStyle = rgba(C.gold, (1 - bk) * 0.9);
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(560, y + 29, r, 0, Math.PI * 2);
        ctx.stroke();
        glowDot(ctx, 560, y + 29, 120, C.gold, (1 - bk) * 0.7);
      }
      const doneK = out(span(t, p.boom + 0.15, p.boom + 0.4));
      if (doneK > 0.01) {
        glowDot(ctx, 560, y + 29, 30, C.ok, doneK);
        glyph(ctx, 'check', 560, y + 29, 26, C.ok, 4);
      }
      ctx.restore();
    });
    text(ctx, 'TYPED INTO THE SAME PROJECT. NOBODY ASKED FOR ANY OF IT.', 136, 768, { size: 22, weight: 600, family: FONT_MONO, ls: 3, color: C.dim, alpha: out(span(t, 43.4, 43.9)) });

    /* the app window on the right */
    const WX = 686;
    const WY = 178;
    const WW = 1108;
    const WH = 724;
    const dk = io(span(t, 32.0, 32.65));
    const boomK = Math.max(...prompts.map((p) => pulse(span(t, p.boom, p.boom + 0.34))));
    ctx.save();
    ctx.translate(WX + WW / 2, WY + WH / 2);
    ctx.scale(1 + 0.014 * boomK, 1 + 0.014 * boomK);
    ctx.translate(-(WX + WW / 2), -(WY + WH / 2));

    const frameBg = mixHex('#dfe5f2', '#080c18', dk);
    glass(ctx, WX, WY, WW, WH, { r: 26, fill: frameBg, stroke: rgba(C.cobaltHi, 0.3) });
    // browser bar
    const barInk = mixHex('#3c445c', '#8d97ba', dk);
    ctx.save();
    roundRect(ctx, WX, WY, WW, WH, 26);
    ctx.clip();
    ctx.fillStyle = mixHex('#cdd5e6', '#0d1324', dk);
    ctx.fillRect(WX, WY, WW, 58);
    ctx.restore();
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = mixHex('#b9c2d6', '#25304f', dk);
      ctx.beginPath();
      ctx.arc(WX + 36 + i * 24, WY + 29, 7, 0, Math.PI * 2);
      ctx.fill();
    }
    const routeK = span(t, 38.42, 38.98);
    const route = routeK < 0.5 ? '/dashboard' : '/settings';
    fillRR(ctx, WX + 136, WY + 12, 360, 34, 17, mixHex('#eff2f9', '#16203a', dk), null);
    text(ctx, `localhost:3000${route}`, WX + 158, WY + 36, { size: 19, weight: 600, family: FONT_MONO, color: barInk });

    // feature counter in the browser bar (right)
    const feats = [
      [32.72, 12],
      [36.2, 24],
      [38.62, 35],
      [42.1, 47],
    ];
    let fv = 0;
    let prev = 0;
    for (const [at, v] of feats) {
      fv += (v - prev) * out(span(t, at, at + 0.35));
      prev = v;
    }
    text(ctx, `FEATURES ${Math.round(fv)}`, WX + WW - 210, WY + 36, { size: 20, weight: 700, family: FONT_MONO, ls: 2, color: mixHex('#5b6177', C.gold, dk), align: 'right' });
    text(ctx, 'USERS 0', WX + WW - 36, WY + 36, { size: 20, weight: 800, family: FONT_MONO, ls: 2, color: mixHex('#5b6177', C.danger, dk), align: 'right' });

    // content viewport
    const CX = WX + 24;
    const CY = WY + 80;
    const CW = WW - 48;
    const CH = WH - 104;
    ctx.save();
    roundRect(ctx, CX, CY, CW, CH, 16);
    ctx.clip();
    const pageBg = mixHex('#e9edf7', '#0a0f1e', dk);
    ctx.fillStyle = pageBg;
    ctx.fillRect(CX, CY, CW, CH);

    const pageK = io(span(t, 38.42, 38.98));
    const ink = mixHex('#101526', '#eaf0ff', dk);
    const muted = mixHex('#5b6177', '#8590b2', dk);
    const cardBg = mixHex('#ffffff', '#111a31', dk);
    const accent = mixHex('#2f48e0', '#8ea2ff', dk);

    /* ── dashboard page (slides out to the left) ── */
    if (pageK < 0.999) {
      ctx.save();
      ctx.translate(-pageK * CW, 0);
      const px = CX + 40;
      // brand
      text(ctx, 'acme', px, CY + 62, { size: 30, weight: 800, color: ink, ls: -0.5 });
      ['Overview', 'Reports', 'Billing'].forEach((s, i) => text(ctx, s, CX + CW - 330 + i * 108, CY + 60, { size: 22, weight: 600, color: muted }));
      // hero
      text(ctx, 'Ship faster.', px, CY + 172, { size: 84, weight: 800, color: ink, ls: -2.5 });
      text(ctx, 'The all-in-one workspace for teams that ship.', px, CY + 226, { size: 30, weight: 500, color: muted });
      fillRR(ctx, px, CY + 266, 230, 62, 31, accent, null);
      text(ctx, 'Get started', px + 115, CY + 306, { size: 26, weight: 700, color: dk > 0.5 ? '#0a0f1e' : '#ffffff', align: 'center' });
      // KPI tiles
      const kpi = [
        ['MRR', '$0'],
        ['Users', '0'],
        ['Features', `${Math.round(fv)}`],
      ];
      kpi.forEach(([k, v], i) => {
        const x = px + i * 196;
        const y = CY + 374;
        fillRR(ctx, x, y, 176, 104, 16, cardBg, rgba(C.cobaltHi, 0.22));
        text(ctx, k, x + 20, y + 36, { size: 20, weight: 600, color: muted });
        text(ctx, v, x + 20, y + 84, { size: 38, weight: 800, color: ink });
      });
      // chart card
      const chK = out(span(t, 36.05, 36.5));
      if (chK > 0.01) {
        const GX = CX + 700;
        const GY = CY + 118;
        const GW = CW - 740;
        const GH = 360;
        ctx.save();
        ctx.globalAlpha = chK;
        ctx.translate(0, (1 - chK) * 24);
        fillRR(ctx, GX, GY, GW, GH, 18, cardBg, rgba(C.cobaltHi, 0.22));
        text(ctx, 'SIGNUPS · 7D', GX + 22, GY + 40, { size: 19, weight: 700, family: FONT_MONO, ls: 2, color: muted });
        text(ctx, '+312%', GX + GW - 22, GY + 44, { size: 24, weight: 800, family: FONT_MONO, color: C.ok, align: 'right' });
        const bars = [0.34, 0.52, 0.44, 0.7, 0.58, 0.88, 1];
        bars.forEach((b, i) => {
          const grow = ease.outCubic(span(t, 36.14 + i * 0.08, 36.6 + i * 0.08));
          const bw = (GW - 76) / 7 - 14;
          const bx = GX + 30 + i * ((GW - 60) / 7);
          const bh = (GH - 110) * b * grow;
          fillRR(ctx, bx, GY + GH - 30 - bh, bw, bh, 8, i === 6 ? C.gold : accent, null);
        });
        // sparkline over the bars
        const lineK = span(t, 36.4, 37.0);
        if (lineK > 0.01) {
          ctx.strokeStyle = C.cyan;
          ctx.lineWidth = 4;
          ctx.lineJoin = 'round';
          ctx.beginPath();
          const pts = bars.map((b, i) => [GX + 30 + i * ((GW - 60) / 7) + ((GW - 60) / 7 - 14) / 2, GY + GH - 44 - (GH - 130) * b]);
          const n = Math.max(2, Math.ceil(pts.length * ease.outCubic(lineK)));
          for (let i = 0; i < n; i++) {
            if (i === 0) ctx.moveTo(pts[0][0], pts[0][1]);
            else {
              const p0 = pts[i - 1];
              const p1 = pts[i];
              ctx.quadraticCurveTo(p0[0] + 30, p0[1], (p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2);
            }
          }
          ctx.stroke();
        }
        ctx.restore();
      }
      // feature pills added along the bottom
      const pills = [
        ['dark mode', 32.72],
        ['animated charts', 36.25],
        ['page transitions', 38.5],
      ];
      pills.forEach(([s, at], i) => {
        const k = ease.outBack(span(t, at, at + 0.32));
        if (k <= 0.001) return;
        ctx.save();
        ctx.globalAlpha = Math.min(1, k);
        badge(ctx, s, px + i * 218, CY + CH - 52, { size: 21, tone: i === 0 ? 'gold' : i === 1 ? 'ok' : 'cobalt', padX: 18 });
        ctx.restore();
      });
      ctx.restore();
    }

    /* ── settings page (slides in from the right) ── */
    if (pageK > 0.001) {
      ctx.save();
      ctx.translate((1 - pageK) * CW, 0);
      const px = CX + 40;
      text(ctx, 'Settings', px, CY + 76, { size: 58, weight: 800, color: ink, ls: -1.5 });
      text(ctx, '17 toggles', px + 262, CY + 74, { size: 26, weight: 700, family: FONT_MONO, color: C.gold });
      // toggles, 2 columns × 9 rows
      const ON0 = 40.72;
      DRIFT_TOGGLES.forEach((name, i) => {
        const col = i < 9 ? 0 : 1;
        const row = i < 9 ? i : i - 9;
        const x = px + col * 530;
        const y = CY + 128 + row * 44;
        const k = out(span(t, ON0 + i * 0.088, ON0 + i * 0.088 + 0.2));
        text(ctx, name, x, y + 8, { size: 24, weight: 600, color: k > 0.5 ? ink : muted });
        const tx = x + 356;
        const ty = y - 12;
        const fill = mixHex(dk > 0.5 ? '#1b2540' : '#c6cde0', '#3f5cff', k);
        fillRR(ctx, tx, ty, 62, 32, 16, fill, null);
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(tx + 16 + k * 30, ty + 16, 12, 0, Math.PI * 2);
        ctx.fill();
        if (k > 0.5) glowDot(ctx, tx + 31 + k * 15, ty + 16, 26, C.cobaltHi, 0.35);
      });
      // the note
      const nk = out(span(t, 42.15, 42.6));
      if (nk > 0.01) {
        ctx.save();
        ctx.globalAlpha = nk;
        const ny = CY + CH - 76;
        ctx.setLineDash([10, 8]);
        ctx.strokeStyle = rgba(C.danger, 0.8);
        ctx.lineWidth = 3;
        roundRect(ctx, px - 14, ny - 42, CW - 60, 64, 16);
        ctx.stroke();
        ctx.setLineDash([]);
        text(ctx, '0 of 17 connect to anything yet', px + 18, ny + 2, { size: 29, weight: 700, color: C.danger });
        ctx.restore();
      }
      ctx.restore();
    }

    ctx.restore(); // end viewport clip
    // scanline glare on "boom"
    ctx.restore();
  }

  /* ══════════════════════════════════════════════════════════════════
     BEAT 5 · 0:58.4 – 1:03 — "and buying a tropical island, until you
     zoom out."  A postcard island that shrinks into the city grid.
     ══════════════════════════════════════════════════════════════════ */

  function drawPostcard(ctx, w, h, t, kIn) {
    const hw = w / 2;
    const hh = h / 2;
    ctx.save();
    ctx.globalAlpha *= kIn;
    // card body
    ctx.shadowColor = 'rgba(0,0,0,0.55)';
    ctx.shadowBlur = 60;
    roundRect(ctx, -hw, -hh, w, h, 26);
    ctx.fillStyle = '#0b1a33';
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.save();
    roundRect(ctx, -hw, -hh, w, h, 26);
    ctx.clip();
    const hor = hh * 0.14; // horizon line (local y)
    const sky = ctx.createLinearGradient(0, -hh, 0, hor);
    sky.addColorStop(0, '#081a3a');
    sky.addColorStop(0.55, '#1f4d86');
    sky.addColorStop(1, '#f0a94b');
    ctx.fillStyle = sky;
    ctx.fillRect(-hw, -hh, w, hh + hor);
    // sun
    glowDot(ctx, hw * 0.34, hor - 54, 230, '#ffd27a', 0.75);
    ctx.fillStyle = '#ffd88a';
    ctx.beginPath();
    ctx.arc(hw * 0.34, hor - 54, 74, 0, Math.PI * 2);
    ctx.fill();
    // clouds
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    for (let i = 0; i < 4; i++) {
      const cx = -hw * 0.7 + i * hw * 0.52 + Math.sin(t * 0.2 + i) * 18;
      const cy = -hh * 0.6 + (i % 2) * 46;
      roundRect(ctx, cx, cy, 170 - i * 22, 22, 11);
      ctx.fill();
    }
    // sea
    const sea = ctx.createLinearGradient(0, hor, 0, hh);
    sea.addColorStop(0, '#12587a');
    sea.addColorStop(1, '#07223a');
    ctx.fillStyle = sea;
    ctx.fillRect(-hw, hor, w, hh - hor);
    ctx.fillStyle = 'rgba(255,220,150,0.35)';
    for (let i = 0; i < 7; i++) {
      const yy = hor + 26 + i * 30;
      const ww = 240 - i * 26 + Math.sin(t * 1.4 + i) * 14;
      roundRect(ctx, hw * 0.34 - ww / 2, yy, ww, 8, 4);
      ctx.fill();
    }
    // island + palms (silhouettes)
    ctx.fillStyle = '#07130f';
    ctx.beginPath();
    ctx.ellipse(-hw * 0.16, hor + 22, hw * 0.46, 54, 0, Math.PI, 0);
    ctx.fill();
    const palm = (x, base, s) => {
      ctx.strokeStyle = '#07130f';
      ctx.lineWidth = 12 * s;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x, base);
      ctx.quadraticCurveTo(x + 26 * s, base - 96 * s, x - 6 * s, base - 168 * s);
      ctx.stroke();
      const tx = x - 6 * s;
      const ty = base - 168 * s;
      for (let i = 0; i < 6; i++) {
        const a = -Math.PI * 0.92 + (i / 5) * Math.PI * 0.84;
        ctx.beginPath();
        ctx.moveTo(tx, ty);
        ctx.quadraticCurveTo(tx + Math.cos(a) * 62 * s, ty + Math.sin(a) * 62 * s - 16 * s, tx + Math.cos(a) * 108 * s, ty + Math.sin(a) * 108 * s + 22 * s);
        ctx.lineWidth = 9 * s;
        ctx.stroke();
      }
    };
    palm(-hw * 0.34, hor + 14, 1.05);
    palm(-hw * 0.06, hor + 26, 0.82);
    ctx.restore();
    // border + stamp corner
    roundRect(ctx, -hw, -hh, w, h, 26);
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(255,255,255,0.3)';
    ctx.stroke();
    ctx.save();
    ctx.translate(hw - 96, -hh + 70);
    ctx.rotate(0.08);
    fillRR(ctx, -62, -38, 124, 76, 10, 'rgba(255,180,60,0.16)', rgba(C.gold, 0.8), 2);
    text(ctx, 'ONE', 0, -6, { size: 22, weight: 800, family: FONT_MONO, ls: 3, color: C.gold, align: 'center' });
    text(ctx, 'WEEKEND', 0, 22, { size: 20, weight: 800, family: FONT_MONO, ls: 2, color: C.gold, align: 'center' });
    ctx.restore();
    // caption strip
    fillRR(ctx, -hw + 30, hh - 76, 470, 48, 24, 'rgba(4,6,14,0.66)', rgba(C.cobaltHi, 0.3), 1.5);
    text(ctx, 'quit your job · buy this island', -hw + 58, hh - 44, { size: 22, weight: 600, color: C.ink });
    ctx.restore();
  }

  function dIsland(ctx, beat, t) {
    const tZoom = 60.98;
    const z = io(span(t, tZoom, 62.9));
    // the city grid we pull back to
    if (z > 0.01) {
      ctx.save();
      ctx.globalAlpha = z * 0.9;
      ctx.strokeStyle = rgba(C.cobaltHi, 0.1);
      ctx.lineWidth = 2;
      const step = 96;
      const off = (t * 26) % step;
      for (let x = -step + (off % step); x < W + step; x += step) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, H);
        ctx.stroke();
      }
      for (let y = 60; y < H; y += step) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(W, y);
        ctx.stroke();
      }
      ctx.restore();
    }
    const s = lerp(1, 0.22, z);
    const cw = 1060;
    const ch = 630;
    ctx.save();
    ctx.translate(960, lerp(566, 566, z));
    ctx.scale(s, s);
    ctx.rotate(-0.015 + 0.015 * z);
    drawPostcard(ctx, cw, ch, t, out(span(t, beat.t0, beat.t0 + 0.45)));
    ctx.restore();

    // headline above the card (only while it's large)
    const headA = 1 - span(t, tZoom - 0.1, tZoom + 0.4);
    if (headA > 0.01) {
      ctx.save();
      ctx.globalAlpha = headA;
      const k = out(span(t, 58.55, 59.05));
      const wA = text(ctx, 'and buying a ', 146, 196, { size: 64, weight: 800, color: C.ink, alpha: k, ls: -1.5 });
      text(ctx, 'tropical island.', 146 + wA + 8, 196, { size: 64, weight: 800, color: C.gold, alpha: out(span(t, 59.35, 59.85)), ls: -1.5 });
      ctx.restore();
    }
    // zoom label
    const zk = out(span(t, tZoom + 0.15, tZoom + 0.6));
    if (zk > 0.01) {
      ctx.save();
      ctx.globalAlpha = zk;
      const bob = Math.sin(t * 2.2) * 4;
      badge(ctx, 'UNTIL YOU ZOOM OUT', 960, 980 + bob, { size: 28, tone: 'gold', align: 'center', alpha: zk });
      ctx.restore();
    }
    // little tag under the shrinking card
    const tk = out(span(t, tZoom + 0.5, tZoom + 1.0));
    if (tk > 0.01) {
      ctx.save();
      ctx.globalAlpha = tk;
      text(ctx, 'your app', 960, 566 + ch * 0.22 * s + 66, { size: 26, weight: 700, family: FONT_MONO, ls: 3, color: C.muted, align: 'center' });
      ctx.restore();
    }
  }

  /* ══════════════════════════════════════════════════════════════════
     BEAT 6 · 1:03 – 1:10.7 — "your five-star AI-powered assembly line
     is dumping you straight into a solid brick wall"
     ══════════════════════════════════════════════════════════════════ */

  const DUMP_WALL_X = 1520;
  const DUMP_BELT_Y = 734;
  const DUMP_N = 9;

  function dumpCubePos(i, t, t0) {
    const tHit = t0 + 2.15 + i * 0.4;
    const speed = 760;
    const startX = DUMP_WALL_X - 74;
    const x0 = startX - speed * 2.25;
    if (t < tHit) return { x: Math.min(startX, x0 + speed * (t - (tHit - 2.25))), y: DUMP_BELT_Y - 52, rot: 0, flying: false, shown: t > tHit - 2.4 };
    const dt = Math.min(1, (t - tHit) / 0.5);
    const row = Math.floor(i / 4);
    const col = i % 4;
    const sx = 1446 - col * 102 - (row % 2) * 46;
    const sy = 878 - row * 96;
    const e = ease.outCubic(dt);
    return {
      x: lerp(startX, sx, e),
      y: lerp(DUMP_BELT_Y - 52, sy, e) - Math.sin(dt * Math.PI) * 74,
      rot: (1 - e) * 0.9 + (i % 2 ? 0.12 : -0.14),
      flying: dt < 1,
      shown: true,
    };
  }

  function drawFactorySide(ctx, t, t0, o = {}) {
    const { pile = 1 } = o;
    // belt
    ctx.fillStyle = '#0d1324';
    ctx.fillRect(-200, DUMP_BELT_Y, 1740, 30);
    ctx.fillStyle = rgba(C.cobalt, 0.85);
    ctx.fillRect(-200, DUMP_BELT_Y - 4, 1740, 5);
    // moving chevrons
    const off = (t * 190) % 96;
    ctx.strokeStyle = rgba(C.cobaltHi, 0.6);
    ctx.lineWidth = 6;
    ctx.lineJoin = 'round';
    for (let x = -220 + off; x < DUMP_WALL_X - 20; x += 96) {
      ctx.beginPath();
      ctx.moveTo(x, DUMP_BELT_Y + 6);
      ctx.lineTo(x + 22, DUMP_BELT_Y + 15);
      ctx.lineTo(x, DUMP_BELT_Y + 24);
      ctx.stroke();
    }
    // legs
    ctx.fillStyle = '#080d1a';
    for (let x = -120; x < DUMP_WALL_X; x += 240) ctx.fillRect(x, DUMP_BELT_Y + 30, 20, 130);
    // wall
    const wx = DUMP_WALL_X;
    const wy = 214;
    const ww = 176;
    const wh = 700;
    ctx.fillStyle = '#232838';
    roundRect(ctx, wx, wy, ww, wh, 6);
    ctx.fill();
    const bh = 44;
    for (let r = 0; r * bh < wh - 6; r++) {
      for (let c = 0; c < 3; c++) {
        const bw = 70;
        const bx = wx + 8 + c * (bw + 6) + (r % 2 ? -38 : 0);
        const by = wy + 8 + r * bh;
        ctx.save();
        roundRect(ctx, wx + 6, wy + 6, ww - 12, wh - 12, 4);
        ctx.clip();
        ctx.fillStyle = (r + c) % 3 === 0 ? '#3b4356' : (r + c) % 3 === 1 ? '#333b4d' : '#2d3444';
        roundRect(ctx, bx, by, bw, bh - 8, 4);
        ctx.fill();
        ctx.restore();
      }
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 4;
    roundRect(ctx, wx, wy, ww, wh, 6);
    ctx.stroke();
    // CUSTOMERS: 0 sign
    glowDot(ctx, wx + ww / 2, wy - 54, 150, C.danger, 0.4);
    fillRR(ctx, wx - 34, wy - 88, ww + 68, 62, 14, 'rgba(40,8,16,0.92)', rgba(C.danger, 0.85), 3);
    text(ctx, 'CUSTOMERS: 0', wx + ww / 2, wy - 47, { size: 28, weight: 800, family: FONT_MONO, ls: 2, color: '#ff6b79', align: 'center' });

    // cubes riding + piling up
    for (let i = 0; i < DUMP_N; i++) {
      const p = dumpCubePos(i, t, t0);
      if (!p.shown) continue;
      const size = 92;
      if (!p.flying) {
        ctx.fillStyle = 'rgba(0,0,0,0.35)';
        ctx.beginPath();
        ctx.ellipse(p.x, DUMP_BELT_Y - 6, size * 0.5, 9, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      glowDot(ctx, 0, 0, size * 1.5, C.cobalt, 0.22);
      fillRR(ctx, -size / 2, -size / 2, size, size, 16, '#152452', rgba(C.cobaltHi, 0.9), 2.5);
      fillRR(ctx, -size / 2 + 12, -size / 2 + 12, size - 24, size - 24, 8, 'rgba(142,162,255,0.18)', rgba(C.cobaltHi, 0.35), 1.5);
      ctx.fillStyle = C.gold;
      roundRect(ctx, -size / 2 + 10, -size / 2 + 10, size - 20, 6, 3);
      ctx.fill();
      ctx.restore();
      void pile;
    }
  }

  function dDump(ctx, beat, t) {
    const t0 = beat.t0;
    const camK = io(span(t, t0, t0 + 3.6));
    const s = lerp(1.14, 1.0, camK);
    const cx = lerp(1330, 960, camK);
    const cy = lerp(560, 540, camK);
    ctx.save();
    ctx.translate(960, 540);
    ctx.scale(s, s);
    ctx.translate(-cx, -cy);
    drawFactorySide(ctx, t, t0);
    ctx.restore();

    // captions, stacked top-left so they never cross the belt or the pile
    const k1 = out(span(t, 63.2, 63.7));
    text(ctx, 'your five-star, AI-powered', 132, 190, { size: 54, weight: 800, color: C.ink, alpha: k1, ls: -1.2, maxW: 1100 });
    const k2 = out(span(t, 65.9, 66.4));
    text(ctx, 'assembly line', 132, 256, { size: 54, weight: 800, color: C.gold, alpha: k2, ls: -1.2 });
    const k3 = out(span(t, 68.4, 68.9));
    text(ctx, 'straight into a', 132, 344, { size: 54, weight: 800, color: C.ink, alpha: k3, ls: -1.2 });
    const k4 = out(span(t, 69.1, 69.7));
    text(ctx, 'solid brick wall.', 132, 410, { size: 54, weight: 800, color: C.danger, alpha: k4, ls: -1.2 });
  }

  /* ══════════════════════════════════════════════════════════════════
     BEAT 7 · 1:10.7 – 1:24.1 — "nobody ordered what you're building…
     not a single human being is standing on the other side with a
     credit card waiting"
     ══════════════════════════════════════════════════════════════════ */

  function dNobody(ctx, beat, t) {
    const tCut = 75.9;
    const A = 1 - span(t, tCut, tCut + 0.3);
    const B = span(t, tCut + 0.04, tCut + 0.5);

    if (A > 0.01) {
      ctx.save();
      ctx.globalAlpha = A;
      // the factory side has stopped: pile is settled
      ctx.save();
      ctx.translate(560, 470);
      ctx.scale(0.92, 0.92);
      ctx.translate(-1260, -500);
      drawFactorySide(ctx, 70.7, 62.98);
      ctx.restore();
      // stamps
      const k1 = out(span(t, 70.9, 71.35));
      text(ctx, 'nobody ordered', 132, 268 + (1 - k1) * 30, { size: 88, weight: 800, color: C.ink, alpha: k1, ls: -2.5 });
      const k2 = out(span(t, 71.85, 72.3));
      text(ctx, 'what you’re building', 132, 366 + (1 - k2) * 30, { size: 88, weight: 800, color: C.ink, alpha: k2, ls: -2.5, maxW: 1040 });
      const k3 = out(span(t, 73.0, 73.45));
      text(ctx, 'and nobody definitely knows', 132, 494 + (1 - k3) * 30, { size: 66, weight: 800, color: C.gold, alpha: k3, ls: -1.6, maxW: 1040 });
      const k4 = out(span(t, 74.45, 74.95));
      text(ctx, 'it exists.', 132, 578 + (1 - k4) * 30, { size: 66, weight: 800, color: C.gold, alpha: k4, ls: -1.6 });
      ctx.restore();
    }

    if (B > 0.01) {
      ctx.save();
      ctx.globalAlpha = B;
      ctx.translate((1 - B) * 70, 0);
      // the other side of the wall: an empty street
      ctx.fillStyle = 'rgba(6,10,20,0.9)';
      ctx.fillRect(0, 700, W, H - 700);
      ctx.fillStyle = '#0b1220';
      ctx.fillRect(0, 700, W, 78);
      // street lamps
      [560, 1120, 1700].forEach((x, i) => {
        ctx.fillStyle = '#141c2e';
        ctx.fillRect(x - 5, 330, 10, 372);
        ctx.fillRect(x - 5, 330, 96, 10);
        glowDot(ctx, x + 82, 366 + 8, 190, C.gold, 0.4);
        ctx.fillStyle = '#ffd27a';
        ctx.beginPath();
        ctx.arc(x + 82, 370, 12, 0, Math.PI * 2);
        ctx.fill();
        glowDot(ctx, x + 60, 700, 300, C.gold, 0.14);
        void i;
      });
      // rope barrier — nobody behind it
      [1140, 1330, 1520, 1710].forEach((x) => {
        ctx.fillStyle = '#1a2338';
        ctx.fillRect(x - 7, 596, 14, 108);
        ctx.beginPath();
        ctx.arc(x, 592, 14, 0, Math.PI * 2);
        ctx.fillStyle = '#26314e';
        ctx.fill();
      });
      ctx.strokeStyle = 'rgba(255,180,60,0.6)';
      ctx.lineWidth = 5;
      for (let i = 0; i < 3; i++) {
        const x0 = 1140 + i * 190;
        ctx.beginPath();
        ctx.moveTo(x0, 604);
        ctx.quadraticCurveTo(x0 + 95, 654, x0 + 190, 604);
        ctx.stroke();
      }
      // the credit card, hovering over an empty spot
      const bob = Math.sin(t * 1.9) * 8;
      ctx.save();
      ctx.translate(1420, 470 + bob);
      ctx.rotate(-0.08);
      glowDot(ctx, 0, 0, 420, C.cobalt, 0.3);
      const cg = ctx.createLinearGradient(-220, -135, 220, 135);
      cg.addColorStop(0, '#3f5cff');
      cg.addColorStop(0.6, '#22307e');
      cg.addColorStop(1, '#131b44');
      fillRR(ctx, -215, -132, 430, 264, 26, cg, rgba(C.cobaltHi, 0.75), 2.5);
      fillRR(ctx, -176, -78, 66, 50, 10, C.gold, null);
      text(ctx, '••••  ••••  ••••  0000', -176, 58, { size: 30, weight: 700, family: FONT_MONO, color: 'rgba(255,255,255,0.9)', ls: 2 });
      text(ctx, 'WAITING TO BUY', -176, 108, { size: 21, weight: 700, family: FONT_MONO, ls: 3, color: rgba(C.cobaltHi, 0.95) });
      text(ctx, 'YOUR SAAS', 176, -92, { size: 20, weight: 700, family: FONT_MONO, ls: 2, color: 'rgba(255,255,255,0.6)', align: 'right' });
      // nobody there
      const nk = out(span(t, 80.6, 81.2));
      if (nk > 0.01) {
        ctx.save();
        ctx.globalAlpha = nk;
        ctx.setLineDash([12, 10]);
        ctx.strokeStyle = rgba(C.danger, 0.85);
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.ellipse(0, 268, 168, 60, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        text(ctx, '0 PEOPLE HERE', 0, 280, { size: 30, weight: 800, family: FONT_MONO, ls: 2, color: C.danger, align: 'center' });
        ctx.restore();
      }
      ctx.restore();

      // type, left column
      const k0 = out(span(t, 76.0, 76.45));
      text(ctx, 'not a single human being', 132, 224 + (1 - k0) * 26, { size: 74, weight: 800, color: C.ink, alpha: k0, ls: -2, maxW: 900 });
      const k1 = out(span(t, 76.95, 77.4));
      text(ctx, 'on planet Earth', 132, 308 + (1 - k1) * 26, { size: 74, weight: 800, color: C.ink, alpha: k1, ls: -2 });
      const k2 = out(span(t, 78.35, 78.8));
      text(ctx, 'is standing on the other side', 132, 416 + (1 - k2) * 26, { size: 52, weight: 700, color: C.muted, alpha: k2, ls: -1.2, maxW: 960 });
      const k3 = out(span(t, 80.35, 80.8));
      text(ctx, 'with a credit card', 132, 520 + (1 - k3) * 26, { size: 84, weight: 800, color: C.gold, alpha: k3, ls: -2.2, maxW: 980 });
      const k4 = out(span(t, 81.05, 81.5));
      text(ctx, 'waiting to buy your', 132, 632 + (1 - k4) * 26, { size: 52, weight: 700, color: C.muted, alpha: k4, ls: -1 });
      const k5 = out(span(t, 81.9, 82.5));
      text(ctx, 'billion-dollar SaaS.', 132, 770 + (1 - k5) * 26, { size: 84, weight: 800, color: C.ink, alpha: k5, ls: -2.2, maxW: 1000 });
      // the big zero
      const zk = out(span(t, 78.9, 79.5));
      if (zk > 0.01) {
        ctx.save();
        ctx.globalAlpha = zk;
        glowDot(ctx, 620, 920, 210, C.danger, 0.22);
        text(ctx, '0', 560, 990, { size: 230, weight: 800, color: C.danger, alpha: zk, align: 'center', ls: -6 });
        text(ctx, 'BUYERS', 700, 990, { size: 34, weight: 800, family: FONT_MONO, ls: 6, color: C.muted, alpha: zk });
        ctx.restore();
      }
      ctx.restore();
    }
  }

  return { open: dOpen, devtool: dDevtool, billion: dBillion, drift: dDrift, island: dIsland, dump: dDump, nobody: dNobody };
}
