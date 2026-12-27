/**
 * Timeline engine for the 2D editorial boards: picks the active beat, draws
 * the studio background + board, crossfades board-to-board transitions and
 * drives the screen flash. 'world' beats are rendered by src/world.js and are
 * skipped here, so a cut from or to the 3D set is a clean hard cut.
 */

import { BEATS, DURATION, beatAt, chapterAt } from './script.js';
import { W as BW, H as BH, drawBg, drawBeat, drawChrome, beatTone } from './boards.js';
import { clamp, sat, span, ease } from './kit.js';

export const W = BW;
export const H = BH;
export const IN = 0.5; // beat transition length (s)

function beatIndex(t) {
  let lo = 0;
  let hi = BEATS.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (BEATS[mid].t0 <= t) lo = mid;
    else hi = mid - 1;
  }
  return lo;
}

/** Strong board beats get a soft flash; world beats flash in main.js. */
function flashFor(t) {
  for (const b of BEATS) {
    const d = t - b.t0;
    if (d < 0) break;
    if (b.kind === 'world') continue;
    const dec = b.kind === 'title' ? 0.07 : 0.045;
    if (d > dec * 6) continue;
    const amp = b.kind === 'title' ? 0.3 : b.kind === 'brand' && b.mode === 'mini' ? 0.2 : 0;
    if (amp > 0) return { amp: amp * Math.exp(-d / dec), warm: b.kind === 'title' };
  }
  return { amp: 0, warm: false };
}

export class Film {
  constructor(canvas, flashEl) {
    this.cvs = canvas;
    this.cvs.width = BW;
    this.cvs.height = BH;
    this.ctx = canvas.getContext('2d');
    this.flashEl = flashEl;
  }

  setFlash(t, beat) {
    const f = flashFor(t);
    this.flashEl.style.opacity = f.amp.toFixed(3);
    this.flashEl.style.background = f.warm || (beat && beat.danger) ? '#ffe6bd' : '#dfe6ff';
  }

  beatAt(t) {
    return beatAt(clamp(t, 0, DURATION));
  }

  draw(t) {
    const ctx = this.ctx;
    const tt = clamp(t, 0, DURATION);
    const i = beatIndex(tt);
    const b = BEATS[i];
    const ch = chapterAt(tt);
    const prev = i > 0 ? BEATS[i - 1] : null;
    // a beat marked `cut` lands on a hard cut instead of the slide blend
    const canBlend = prev && prev.kind !== 'world' && b.kind !== 'world' && !b.cut;
    const kIn = canBlend ? ease.outCubic(span(tt, b.t0, b.t0 + IN)) : 1;

    if (canBlend && kIn < 1) {
      drawBg(ctx, tt, beatTone(prev));
      ctx.save();
      ctx.globalAlpha = 1 - kIn;
      ctx.translate(-90 * kIn, 0);
      drawBeat(ctx, prev, tt);
      ctx.restore();
    }

    ctx.save();
    ctx.globalAlpha = kIn;
    if (kIn < 1) ctx.translate(110 * (1 - kIn), 0);
    drawBg(ctx, tt, beatTone(b));
    drawBeat(ctx, b, tt);
    ctx.restore();

    drawChrome(ctx, tt, b, ch, DURATION);
    this.setFlash(tt, b);
  }
}
