/**
 * Foley cue sheet.
 *
 * Every sound is derived from the same shot table the picture uses: cuts,
 * pop lines, stamp slams, typed prompts, inbox rows, counters, chips — plus a
 * handful of hand-placed earcons keyed by shot id. Times are absolute seconds
 * into the cut, so a retime of the picture only needs `npm run mix` again.
 */

import { SR, TAU, mulberry32, noise, svfCoef } from './dsp.mjs';
import * as I from './instruments.mjs';

const POP_NOTES = [74, 77, 79, 81, 84]; // F major pentatonic: D F G A C
const FLASHES = new Set(['h-goodenough', 'h-truth', 'c1-rejection', 'c1-sure', 'c1-stockholm', 'c1-trap', 'c2-realproblem', 'c3-flip', 'c3-difference', 'c4-close', 'c4-laugh']);
const BIG_IMAGES = new Set(['h-2am', 'h-polish', 'h-zero', 'h-pretty', 'c1-dopamine', 'c1-hostage', 'c2-stressed', 'c2-six', 'c3-scout', 'c3-agents', 'c4-threepeople', 'c4-atai']);

/* ------------------------------------------------------------ builder --- */

export function buildCues(SHOTS) {
  const cues = [];
  const rnd = mulberry32(0x5f3759df);
  let popN = 0;
  let cutN = 0;

  const push = (t, type, o = {}) => cues.push({ t, type, ...o });
  const pop = (t, gain = 0.36, o = {}) => {
    const note = o.note ?? POP_NOTES[popN % POP_NOTES.length];
    push(t, 'pop', { gain, pan: popN % 2 ? 0.12 : -0.12, thump: 0.55, ...o, note });
    popN++;
  };

  const cut = (s, kind, gain, extra = {}) => {
    const dir = cutN++ % 2 === 0 ? 1 : -1;
    const p = {
      image: { dur: 0.3, f0: 5200, f1: 480, q: 1.0, shape: 1.35, gain: 0.3 },
      flash: { dur: 0.24, f0: 650, f1: 5600, q: 1.2, shape: 0.85, gain: 0.26 },
      type: { dur: 0.19, f0: 4200, f1: 950, q: 1.15, shape: 1.2, gain: 0.11 },
      ui: { dur: 0.25, f0: 3300, f1: 700, q: 1.15, shape: 1.2, gain: 0.2 },
      board: { dur: 0.24, f0: 2900, f1: 620, q: 1.1, shape: 1.25, gain: 0.16 },
      logos: { dur: 0.28, f0: 4700, f1: 520, q: 1.05, shape: 1.3, gain: 0.24 },
    }[kind];
    push(s.t0, 'sweep', {
      ...p,
      gain: p.gain * gain,
      pan0: kind === 'flash' ? -0.25 : -0.55 * dir,
      pan1: kind === 'flash' ? 0.25 : 0.55 * dir,
      ...extra,
    });
  };

  for (const s of SHOTS) {
    const flash = s.trans?.in === 'flash';
    if (s.id === 'h-open') continue; // the score's cold-open impact owns this cut

    if (s.kind === 'image') {
      const big = BIG_IMAGES.has(s.id);
      cut(s, 'image', big ? 1.1 : 0.85);
      push(s.t0, 'thud', { gain: big ? 0.42 : 0.32, decay: 0.19, f0: 104, f1: 44, pan: 0, send: 0.08 });
      if (big) push(s.t0 - 0.24, 'swell', { dur: 0.24, gain: 0.15, f0: 1400, f1: 7000, pan: 0 });
      if (s.tag && s.tagAt) {
        pop(s.tagAt, 0.42, { note: 84, thump: 0.35 });
        push(s.tagAt + 0.02, 'chime', { note: 89, gain: 0.16, decay: 0.7, delay: 0.26 });
      }
      continue;
    }

    if (s.kind === 'type') {
      if (flash) {
        push(s.t0 - 0.3, 'swell', { dur: 0.3, gain: 0.22, f0: 1200, f1: 7600, pan: 0 });
        cut(s, 'flash', 1.0);
        push(s.t0, 'thud', { gain: 0.2, decay: 0.1, f0: 110, f1: 52, send: 0.04 });
      } else {
        cut(s, 'type', 1.0);
      }
      for (const line of s.lines || []) {
        const t = line.at ?? s.t0;
        if (line.pop) {
          pop(t, line.accent === 'pink' ? 0.42 : 0.38, { note: undefined, thump: line.cls === 'mid' ? 0.62 : 0.5 });
        } else if (t > s.t0 + 0.02) {
          push(t, 'tick', { gain: 0.075, freq: 1350, pan: 0.1 });
        }
      }
      continue;
    }

    if (s.kind === 'slate') continue; // risers, braams and impacts live in score.mjs

    if (s.kind === 'stamp') {
      const at = s.t0 + (s.delay ?? 0.18);
      push(at - 0.34, 'swell', { dur: 0.34, gain: 0.22, f0: 1000, f1: 6500, pan: 0 });
      push(at, 'stamp', { gain: 0.82, pitch: 1 });
      continue;
    }

    if (s.kind === 'logos') {
      cut(s, 'logos', 1.0);
      push(s.t0, 'thud', { gain: 0.26, decay: 0.16, f0: 100, f1: 46 });
      for (const item of s.items || []) {
        pop(item.at ?? s.t0 + 1, 0.34, { note: undefined });
      }
      if (s.noteAt) {
        push(s.noteAt - 0.22, 'swell', { dur: 0.22, gain: 0.15, f0: 1300, f1: 6500, pan: 0 });
        pop(s.noteAt, 0.4, { note: 79 });
      }
      continue;
    }

    if (s.kind === 'board') {
      cut(s, 'board', 1.0);
      if (s.graph === 'counter') {
        const from = s.t0 + 0.15;
        const land = s.land ?? s.t1 - 0.6;
        const n = 16;
        for (let k = 0; k < n; k++) {
          const kk = k / (n - 1);
          const t = from + (land - from) * (1 - Math.pow(1 - kk, 1.7));
          push(t, 'tick', { gain: 0.06 + 0.05 * kk, freq: 1050 + 450 * kk, pan: k % 2 ? 0.15 : -0.15 });
        }
        pop(land, 0.5, { note: 77, thump: 0.8 });
        push(land + 0.04, 'sparkle', { notes: [86, 89, 93], gain: 0.11, spread: 0.055, decay: 0.55 });
        if (s.capAt) push(s.capAt, 'tick', { gain: 0.09, freq: 1500, pan: 0.1 });
      } else if (s.graph === 'chips') {
        let i = 0;
        for (const item of s.items || []) {
          const t = item.at ?? s.t0 + 0.2 + i * 0.6;
          const note = POP_NOTES[(i + 1) % POP_NOTES.length];
          pop(t, item.hot ? 0.44 : 0.3, { note, thump: item.hot ? 0.65 : 0.45 });
          if (item.hot) {
            push(t + 0.03, 'coin', { gain: 0.14, root: 83 });
            push(t + 0.05, 'sparkle', { notes: [84, 89, 93], gain: 0.1, spread: 0.05, decay: 0.5 });
          }
          i++;
        }
        if (s.capAt) push(s.capAt, 'tick', { gain: 0.09, freq: 1500, pan: 0.1 });
      } else if (s.graph === 'bars') {
        const items = s.items || [];
        if (items[0]) {
          const t = items[0].at ?? s.t0 + 0.3;
          push(t, 'barRise', { dur: 0.5, gain: 0.26, from: 150, to: 460, pan: -0.2 });
          push(t + 0.5, 'thud', { gain: 0.34, decay: 0.15, f0: 100, f1: 46 });
        }
        if (items[1]) {
          const t = items[1].at ?? s.t0 + 2.6;
          push(t, 'tick', { gain: 0.14, freq: 820, pan: 0.25 });
          push(t + 0.03, 'tick', { gain: 0.08, freq: 620, pan: 0.25 });
        }
        if (s.capAt) push(s.capAt + 0.02, 'chime', { note: 72, gain: 0.13, decay: 0.6 });
      } else if (s.graph === 'ledger') {
        let i = 0;
        for (const item of s.items || []) {
          const t = item.at ?? s.t0 + 0.2 + i * 0.5;
          push(t, 'tick', { gain: 0.13, freq: 1250, pan: -0.1 });
          push(t + 0.05, 'chime', { note: [72, 76, 79, 84][i % 4], gain: 0.17, decay: 0.5 });
          i++;
        }
      } else {
        let i = 0;
        for (const item of s.items || []) {
          push(item.at ?? s.t0 + 0.3 + i * 0.5, 'tick', { gain: 0.09, freq: 1200 });
          i++;
        }
      }
      continue;
    }

    if (s.kind === 'ui') {
      cut(s, 'ui', 1.0);
      const app = s.app || 'editor';
      if (app === 'prompt') {
        const text = s.text || '';
        const cps = s.cps ?? 34;
        const start = s.t0 + 0.25;
        for (let c = 0; c < text.length; c++) {
          if (text[c] === ' ') continue;
          const t = start + c / cps;
          push(t, 'key', {
            gain: 0.115 + rnd() * 0.05 + (c === 0 ? 0.04 : 0),
            pitch: 0.9 + rnd() * 0.26,
            pan: -0.16 + rnd() * 0.32,
          });
        }
        const endType = start + text.length / cps;
        push(endType, 'key', { gain: 0.2, pitch: 0.68, pan: 0 });
        push(endType + 0.02, 'click', { gain: 0.12, pan: 0.05 });
        if (s.clockAt) {
          push(s.clockAt, 'chime', { note: 74, gain: 0.13, decay: 0.45 });
          const span = s.clockSpan ?? 1.7;
          push(s.clockAt, 'barRise', { dur: span, gain: 0.15, from: 130, to: 390, pan: 0.1, swellOnly: true });
        }
        const cardNotes = [74, 77, 81, 84];
        (s.cards || []).forEach((card, i) => {
          const t = card.at ?? s.t0 + 1 + i;
          push(t, 'chime', { note: cardNotes[i % cardNotes.length], gain: 0.23, decay: 0.62, pan: i % 2 ? 0.25 : -0.25, delay: 0.27 });
          push(t, 'tick', { gain: 0.08, freq: 1400, pan: 0 });
        });
      } else if (app === 'reddit') {
        const at = s.removeAt ?? s.t0 + 1.9;
        push(at, 'buzz', { gain: 0.3 });
        push(at, 'sweep', { dur: 0.28, gain: 0.24, f0: 4200, f1: 420, q: 1.0, shape: 1.3, pan0: 0.3, pan1: -0.3 });
        push(at + 0.02, 'thud', { gain: 0.26, decay: 0.14, f0: 96, f1: 44 });
      } else if (app === 'inbox') {
        const rowsAt = s.rowsAt ?? s.t0 + 0.15;
        const nineAt = s.nineAt ?? s.t0 + 2.6;
        const replyAt = s.replyAt ?? s.t0 + 4.6;
        const unsubAt = s.unsubAt ?? s.t0 + 6.1;
        push(rowsAt, 'send', { gain: 0.24, note: 74, chimeGain: 0.05, dur: 0.2 });
        for (let i = 0; i < (s.items || []).length; i++) {
          push(rowsAt + i * 0.14, 'tick', { gain: 0.085 - i * 0.003, freq: 1250 + i * 30, pan: -0.2 + i * 0.045 });
        }
        push(nineAt, 'sweep', { dur: 0.4, gain: 0.17, f0: 1900, f1: 420, q: 1.1, shape: 1.1, pan0: -0.2, pan1: 0.3 });
        for (let i = 0; i < 9; i++) push(nineAt + i * 0.05, 'tick', { gain: 0.05, freq: 880 - i * 22, pan: 0.2 - i * 0.04 });
        push(replyAt, 'coin', { gain: 0.24, root: 83 });
        push(replyAt + 0.08, 'chime', { note: 81, gain: 0.18, decay: 0.6 });
        push(unsubAt, 'buzz', { gain: 0.3 });
      } else if (app === 'comments') {
        const likeAt = s.likeAt ?? s.t0 + 0.6;
        const byAt = s.byAt ?? s.t0 + 1.2;
        push(likeAt, 'pop', { note: 81, gain: 0.32, thump: 0.3, pan: 0.1 });
        push(byAt, 'tick', { gain: 0.07, freq: 1350 });
        (s.items || []).forEach((item, i) => {
          const t = item.at ?? s.t0 + 1 + i * 0.8;
          push(t, 'chime', { note: [79, 77, 74][i % 3], gain: 0.19, decay: 0.5, pan: i % 2 ? 0.2 : -0.2, delay: 0.2, fb: 0.25 });
        });
      } else if (app === 'site') {
        const countAt = s.countAt ?? s.t0 + 1.5;
        for (let k = 0; k < 6; k++) {
          push(countAt + k * 0.5, 'tick', { gain: 0.085, freq: k % 2 ? 940 : 1220, pan: k % 2 ? 0.2 : -0.2 });
        }
        (s.qs || []).forEach((q, i) => {
          const t = q.at ?? s.t0 + 1 + i * 1.2;
          push(t, 'slide', { gain: 0.15, dur: 0.3, from: 247 - i * 26, to: 175 - i * 18, pan: i % 2 ? 0.25 : -0.25 });
          push(t, 'tick', { gain: 0.07, freq: 900 });
        });
      } else if (app === 'editor') {
        const cps = s.cps ?? 34;
        const n = Math.min(90, Math.floor((s.t1 - s.t0 - 0.4) * cps));
        for (let c = 0; c < n; c++) {
          push(s.t0 + 0.25 + c / cps, 'key', { gain: 0.085 + rnd() * 0.04, pitch: 0.9 + rnd() * 0.25, pan: -0.15 + rnd() * 0.3 });
        }
      } else if (app === 'email') {
        const text = s.text || '';
        const cps = s.cps ?? 30;
        for (let c = 0; c < text.length; c++) {
          if (text[c] === ' ') continue;
          push(s.t0 + 0.3 + c / cps, 'key', { gain: 0.1 + rnd() * 0.04, pitch: 0.9 + rnd() * 0.25, pan: -0.1 + rnd() * 0.2 });
        }
      } else if (app === 'reviews') {
        (s.items || []).forEach((item, i) => {
          pop(s.t0 + 0.15 + i * (s.stagger ?? 0.75), 0.28, { note: POP_NOTES[i % POP_NOTES.length] });
        });
      } else if (app === 'loom') {
        for (let k = 0; k < Math.floor((s.t1 - s.t0) * 2); k++) push(s.t0 + k * 0.5, 'tick', { gain: 0.06, freq: 1100 });
        (s.items || []).forEach((_, i) => pop(s.t0 + 0.2 + i * (s.stagger ?? 0.9), 0.24, {}));
      }
      continue;
    }
  }

  /* ---------------------------------------------- hand-placed moments --- */

  const add = (t, type, o = {}) => cues.push({ t, type, ...o });
  const popOn = (t, gain, note, extra = {}) => add(t, 'pop', { note, gain, pan: 0, thump: 0.55, ...extra });

  // Hook
  popOn(9.54, 0.48, 74, { thump: 0.75 }); // "...a GRAVEYARD of projects"
  popOn(14.98, 0.4, 77, { thump: 0.6 });
  add(21.2, 'coin', { gain: 0.17, root: 81 }); // "pro plans"
  add(22.66, 'coin', { gain: 0.2, root: 83 }); // "API credits"
  add(30.22, 'send', { gain: 0.22, dur: 0.22, note: 79, chimeGain: 0.09 }); // "so you launched"
  add(31.58, 'slide', { gain: 0.2, dur: 0.62, from: 392, to: 185 });
  add(33.9, 'tick', { gain: 0.08, freq: 1250 });
  add(37.62, 'slide', { gain: 0.19, dur: 0.55, from: 349, to: 175 });
  add(40.98, 'heart', { gain: 0.34 }); // "a quiet, sinking feeling"
  popOn(43.9, 0.44, 79, { thump: 0.65 }); // "just isn't good enough"
  popOn(51.8, 0.4, 81, { thump: 0.6 }); // "bad builder"
  popOn(57.3, 0.46, 79, { thump: 0.75 }); // "built a business"
  add(57.62, 'sparkle', { notes: [86, 89, 93], gain: 0.08, spread: 0.05, decay: 0.5, send: 0.4 });
  add(63.3, 'tick', { gain: 0.08, freq: 1450 });

  // Chapter one — the dopamine trap
  popOn(150.1, 0.4, 77, { thump: 0.6 }); // "with a VS Code theme"
  add(163.3, 'slide', { gain: 0.15, dur: 0.42, from: 330, to: 165 });

  // Chapter two — autopsy
  add(199.94, 'flatline', { gain: 0.058, dur: 1.3, freq: 880, pan: 0.15 });
  add(199.9, 'heart', { gain: 0.28 });
  add(237.2, 'heart', { gain: 0.24 }); // owner stressed, under the narration
  add(243.2, 'tick', { gain: 0.08, freq: 1350 });
  popOn(254.4, 0.44, 84, { thump: 0.7 }); // "SaaS" chip lands hot
  add(254.42, 'coin', { gain: 0.16, root: 84 });
  add(268.06, 'sweep', { dur: 0.22, gain: 0.24, f0: 4600, f1: 650, q: 1.1, shape: 1.1, pan0: 0.35, pan1: -0.35 }); // "close the tab"
  add(268.1, 'click', { gain: 0.12, pan: -0.1 });
  add(283.34, 'slide', { gain: 0.12, dur: 0.7, from: 311, to: 155 }); // "I was exhausted"
  add(285.68, 'heart', { gain: 0.3 }); // solo burnout
  add(288.35, 'heart', { gain: 0.26 });
  add(290.9, 'heart', { gain: 0.2 });

  // Chapter three — the reset
  popOn(299.86, 0.44, 84, { thump: 0.55 }); // "atai.ink"
  add(299.88, 'sparkle', { notes: [84, 89, 93, 96], gain: 0.11, spread: 0.055, decay: 0.55 });
  popOn(322.12, 0.42, 77, { thump: 0.6 }); // "upside down"
  popOn(329.14, 0.38, 81, { thump: 0.55 }); // "front-end code"
  popOn(355.0, 0.46, 84, { thump: 0.7 }); // "unmistakable"
  add(355.03, 'sparkle', { notes: [86, 89, 93], gain: 0.1, spread: 0.05, decay: 0.5 });
  popOn(370.5, 0.42, 77, { thump: 0.65 }); // "notice the difference?"
  add(373.8, 'tick', { gain: 0.08, freq: 1400 });
  // "Yes, I need this." — the emotional peak before the challenge
  popOn(380.1, 0.52, 81, { thump: 0.8 });
  add(380.14, 'chime', { note: 77, gain: 0.2, decay: 0.8, delay: 0.27 });
  add(380.24, 'chime', { note: 81, gain: 0.2, decay: 0.8, pan: 0.25, delay: 0.27 });
  add(380.34, 'chime', { note: 84, gain: 0.2, decay: 0.9, pan: -0.25, delay: 0.27 });
  add(380.4, 'sparkle', { notes: [84, 89, 93, 96], gain: 0.12, spread: 0.06, decay: 0.6 });

  // Chapter four — the challenge
  popOn(401.95, 0.48, 77, { thump: 0.75 }); // "in one single sentence"
  popOn(419.62, 0.42, 84, { thump: 0.5 }); // "atai.ink · link in description"
  add(419.65, 'chime', { note: 89, gain: 0.17, decay: 0.75, delay: 0.26 });
  popOn(423.14, 0.42, 79, { thump: 0.6 }); // "drop a comment"
  popOn(427.96, 0.42, 81, { thump: 0.62 }); // "not to laugh"
  popOn(433.14, 0.48, 84, { thump: 0.8 }); // "past week two"
  add(433.16, 'sparkle', { notes: [86, 89, 93], gain: 0.1, spread: 0.05, decay: 0.55 });
  popOn(435.16, 0.5, 81, { thump: 0.8 }); // "I'll see you in the next one."
  add(436.2, 'chime', { note: 89, gain: 0.16, decay: 0.9, delay: 0.3 });

  cues.sort((a, b) => a.t - b.t);
  return cues;
}

/* ------------------------------------------------------- extra voices --- */

/** Rising tonal + noise lift under a growing bar (or the builder's clock). */
function barRise(ctx, t, o = {}) {
  const { dur = 0.5, gain = 0.25, from = 150, to = 460, pan = 0, swellOnly = false } = o;
  const i0 = Math.round(t * SR);
  const n = Math.floor(dur * SR);
  let ph = 0;
  let co = svfCoef(500, 1.3);
  let ic1 = 0;
  let ic2 = 0;
  const b = ctx.bus;
  const rv = ctx.rev;
  const p = pan;
  for (let i = 0; i < n; i++) {
    const k = i / n;
    const tt = i / SR;
    const f = from * Math.pow(to / from, k);
    ph += f / SR;
    const env = Math.pow(k, 1.35) * (k > 0.96 ? (1 - k) / 0.04 : 1);
    let s = 0;
    if (!swellOnly) {
      s += (Math.sin(ph * TAU) + 0.35 * Math.sin(ph * TAU * 2)) * 0.35;
      if ((i & 31) === 0) co = svfCoef(420 * Math.pow(9, k), 1.3);
      const x = noise();
      const v3 = x - ic2;
      const v1 = co.a1 * ic1 + co.a2 * v3;
      const v2 = ic2 + co.a2 * ic1 + co.a3 * v3;
      ic1 = 2 * v1 - ic1;
      ic2 = 2 * v2 - ic2;
      s += v1 * 0.55;
    } else {
      s += Math.sin(ph * TAU) * 0.4 + noise() * 0.05 * k;
    }
    const out = s * env * gain * Math.min(1, tt / 0.01);
    const a = (p + 1) * 0.25 * Math.PI;
    const idx = i0 + i;
    if (idx >= b.n) break;
    b.L[idx] += out * Math.cos(a);
    b.R[idx] += out * Math.sin(a);
    if (rv) {
      rv.L[idx] += out * Math.cos(a) * 0.2;
      rv.R[idx] += out * Math.sin(a) * 0.2;
    }
  }
}

/* --------------------------------------------------------------- render --- */

export function renderSfx(ctx, cues) {
  for (const c of cues) {
    switch (c.type) {
      case 'pop':
        I.popHit(ctx, c.t, { note: c.note ?? 74, gain: c.gain ?? 0.36, pan: c.pan ?? 0, thump: c.thump ?? 0.55, send: 0.24 });
        break;
      case 'tick':
        I.tick(ctx, c.t, { gain: c.gain ?? 0.08, pan: c.pan ?? 0, freq: c.freq ?? 1200, decay: 0.006, send: 0.07 });
        break;
      case 'sweep':
        I.sweep(ctx, c.t, {
          dur: c.dur ?? 0.3,
          gain: c.gain ?? 0.2,
          f0: c.f0 ?? 4000,
          f1: c.f1 ?? 600,
          q: c.q ?? 1.1,
          pan0: c.pan0 ?? -0.5,
          pan1: c.pan1 ?? 0.5,
          shape: c.shape ?? 1.2,
          send: 0.14,
        });
        break;
      case 'swell':
        I.swell(ctx, c.t, { dur: c.dur ?? 0.3, gain: c.gain ?? 0.2, f0: c.f0 ?? 1300, f1: c.f1 ?? 7000, pan: c.pan ?? 0, send: 0.15 });
        break;
      case 'thud':
        I.thud(ctx, c.t, { gain: c.gain ?? 0.3, pan: c.pan ?? 0, decay: c.decay ?? 0.16, f0: c.f0 ?? 100, f1: c.f1 ?? 46, send: c.send ?? 0.08 });
        break;
      case 'stamp':
        I.stampSlam(ctx, c.t, { gain: c.gain ?? 0.8, pitch: c.pitch ?? 1, send: 0.36 });
        break;
      case 'key':
        I.key(ctx, c.t, { gain: c.gain ?? 0.12, pan: c.pan ?? 0, pitch: c.pitch ?? 1, send: 0.03 });
        break;
      case 'click':
        I.mouseClick(ctx, c.t, { gain: c.gain ?? 0.12, pan: c.pan ?? 0, double: c.double ?? false });
        break;
      case 'chime':
        I.chime(ctx, c.t, {
          note: c.note ?? 76,
          gain: c.gain ?? 0.2,
          decay: c.decay ?? 0.6,
          pan: c.pan ?? 0,
          delay: c.delay ?? 0,
          fb: c.fb ?? 0.3,
          send: 0.36,
        });
        break;
      case 'sparkle':
        I.sparkle(ctx, c.t, { notes: c.notes, gain: c.gain ?? 0.1, spread: c.spread ?? 0.05, decay: c.decay ?? 0.5, send: c.send ?? 0.4 });
        break;
      case 'coin':
        I.coin(ctx, c.t, { gain: c.gain ?? 0.2, root: c.root ?? 83, pan: c.pan ?? 0.1 });
        break;
      case 'buzz':
        I.buzz(ctx, c.t, { gain: c.gain ?? 0.3, pan: c.pan ?? 0 });
        break;
      case 'send':
        I.sendWhoosh(ctx, c.t, { gain: c.gain ?? 0.25, dur: c.dur ?? 0.22, note: c.note ?? 79, chimeGain: c.chimeGain ?? 0.1, pan: c.pan ?? 0 });
        break;
      case 'slide':
        I.slide(ctx, c.t, { gain: c.gain ?? 0.16, dur: c.dur ?? 0.5, from: c.from ?? 392, to: c.to ?? 185, pan: c.pan ?? 0 });
        break;
      case 'heart':
        I.heart(ctx, c.t, { gain: c.gain ?? 0.3, pan: c.pan ?? 0 });
        break;
      case 'flatline':
        I.flatline(ctx, c.t, { gain: c.gain ?? 0.06, dur: c.dur ?? 1.2, freq: c.freq ?? 880, pan: c.pan ?? 0 });
        break;
      case 'barRise':
        barRise(ctx, c.t, { dur: c.dur ?? 0.5, gain: c.gain ?? 0.25, from: c.from ?? 150, to: c.to ?? 460, pan: c.pan ?? 0, swellOnly: c.swellOnly ?? false });
        break;
      case 'impact':
        I.impact(ctx, c.t, { gain: c.gain ?? 0.9, send: 0.32 });
        break;
      default:
        throw new Error(`unknown sfx cue: ${c.type}`);
    }
  }
}
