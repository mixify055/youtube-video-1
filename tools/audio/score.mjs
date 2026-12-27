/**
 * The score for "The $0 SaaS Graveyard" (7:17).
 *
 * Five cues, one per part, each on its own tempo and chord loop, all in
 * D minor / F major so the signature motif (D-F-E-C, lifted to F-A-G-D in the
 * reset) carries across chapters. Every note is scheduled from the same
 * timestamps the picture uses, so the music changes gear on the same word.
 *
 *   Hook      0:00 - 1:05  108 bpm  Dm9  Bbmaj7 Fmaj7 Cadd9   half-time, tense, builds
 *   Dopamine  1:05 - 2:57  122 bpm  same loop, four-on-floor casino bounce that curdles
 *   Autopsy   2:57 - 4:53   92 bpm  Dm9  Bbmaj7 Gm7   A7sus   half-time, FM keys + pad
 *   Reset     4:53 - 6:22  112 bpm  F    C/E    Dm7   Bb      lift, flowing arps, anthem lead
 *   Challenge 6:22 - 7:17  116 bpm  Bb   F      C     Dm7     full drive into the end card
 */

import * as I from './instruments.mjs';
import { rand, randRange } from './dsp.mjs';

/* ---------------------------------------------------------- harmony --- */

const CH = {
  Dm9: { root: 38, pad: [50, 57, 60, 64, 65], arp: [62, 65, 69, 72, 76, 77], keys: [57, 60, 64, 65, 69] },
  Bbmaj7: { root: 34, pad: [46, 53, 57, 62, 65], arp: [58, 62, 65, 69, 72, 74], keys: [53, 57, 62, 65, 69] },
  Fmaj7: { root: 41, pad: [53, 60, 64, 67, 69], arp: [60, 64, 67, 69, 72, 76], keys: [60, 64, 67, 69, 72] },
  Cadd9: { root: 36, pad: [48, 55, 62, 64, 67], arp: [60, 62, 64, 67, 72, 74], keys: [55, 62, 64, 67, 72] },
  Gm7: { root: 43, pad: [43, 50, 53, 58, 62], arp: [55, 58, 62, 65, 70, 74], keys: [50, 53, 58, 62, 65] },
  A7sus: { root: 45, pad: [45, 52, 55, 62, 64], arp: [57, 62, 64, 67, 69, 74], keys: [52, 55, 62, 64, 69] },
  F: { root: 41, pad: [53, 60, 65, 67, 69], arp: [65, 69, 72, 77, 79, 84], keys: [60, 65, 67, 69, 72] },
  C: { root: 36, pad: [48, 55, 60, 64, 67], arp: [64, 67, 72, 76, 79, 84], keys: [55, 60, 64, 67, 72] },
  C_E: { root: 40, pad: [52, 55, 60, 64, 67], arp: [64, 67, 72, 76, 79, 84], keys: [55, 60, 64, 67, 72] },
  Dm7: { root: 38, pad: [50, 57, 60, 65, 69], arp: [62, 65, 69, 72, 77, 81], keys: [57, 60, 65, 69, 72] },
  Bb: { root: 34, pad: [46, 53, 58, 62, 65], arp: [58, 62, 65, 70, 74, 77], keys: [53, 58, 62, 65, 70] },
};

// Signature motif (F major pentatonic / D minor relative) and its answer.
const MOTIF_D = [74, 77, 76, 72]; // D5 F5 E5 C5
const MOTIF_F = [77, 81, 79, 74]; // F5 A5 G5 D5
const ANSWER_F = [72, 77, 79, 81]; // C5 F5 G5 A5

/* ---------------------------------------------------------- helpers --- */

/** Piecewise-linear automation: [[t, value], ...] (seconds, sorted). */
function ramp(pts, t) {
  if (t <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) {
    if (t <= pts[i][0]) {
      const a = pts[i - 1];
      const b = pts[i];
      return b[0] === a[0] ? b[1] : a[1] + ((b[1] - a[1]) * (t - a[0])) / (b[0] - a[0]);
    }
  }
  return pts[pts.length - 1][1];
}

const at = (pts) => (t) => ramp(pts, t);

/** Call fn(step, time, bar, stepInBar) for every 16th from t0 until t1. */
function steps(t0, t1, bpm, fn) {
  const stepDur = 60 / bpm / 4;
  const n = Math.ceil((t1 - t0) / stepDur - 1e-6);
  for (let s = 0; s < n; s++) {
    const t = t0 + s * stepDur;
    if (t >= t1 - 1e-6) break;
    fn(s, t, Math.floor(s / 16), s % 16);
  }
}

/** Play a motif as a contiguous run of notes (lengths in beats). */
function phrase(ctx, t, beatLen, notes, lens, opts) {
  let cur = 0;
  for (let i = 0; i < notes.length; i++) {
    I.lead(ctx, t + cur * beatLen, { note: notes[i], dur: lens[i] * beatLen * 0.92, ...opts });
    cur += lens[i];
  }
}

function padBar(ctx, t, dur, chord, gain, opts = {}) {
  if (gain <= 0.015) return;
  I.pad(ctx, t, {
    notes: chord.pad,
    dur,
    gain,
    cutoff: 820,
    attack: 0.24,
    release: 0.85,
    send: 0.32,
    ...opts,
  });
}

function subBar(ctx, t, dur, chord, gain) {
  if (gain <= 0.015) return;
  I.sub(ctx, t, { note: chord.root - 12, dur, gain: gain * 0.095, attack: 0.06, release: 0.3, send: 0.04 });
}

/* ============================================================== HOOK === */

function hook(ctx) {
  const t0 = 0.0;
  const t1 = 65.2;
  const bpm = 108;
  const beat = 60 / bpm;
  const stepDur = beat / 4;
  const barLen = beat * 4;
  const chords = [CH.Dm9, CH.Bbmaj7, CH.Fmaj7, CH.Cadd9];

  const kickA = at([
    [0, 0.86], [29.4, 0.9], [29.52, 0.3], [37.5, 0.3], [40.85, 0.0], [45.58, 0.0], [45.68, 0.58],
    [56.0, 0.82], [58.84, 0.94], [65.2, 0.84],
  ]);
  const clapA = at([[8.1, 0], [8.26, 0.74], [29.4, 0.8], [29.52, 0], [45.58, 0], [45.68, 0.66], [58.84, 0.82], [65.2, 0.66]]);
  const hatA = at([[0, 0.5], [8.26, 0.84], [29.4, 0.84], [29.52, 0.45], [40.85, 0.24], [45.58, 0.3], [45.68, 0.86], [65.2, 0.72]]);
  const bassA = at([[0, 0.52], [3.1, 0.6], [8.26, 0.9], [29.4, 0.9], [29.52, 0.42], [37.5, 0.5], [40.85, 0.22], [43.9, 0.28], [45.68, 0.86], [65.2, 0.72]]);
  const padA = at([[0, 0.82], [29.5, 0.9], [40.9, 1.0], [58.84, 1.05], [65.2, 0.9]]);
  const arpA = at([[0, 0], [8.1, 0], [8.26, 0.6], [29.4, 0.68], [29.52, 0.16], [37.5, 0.16], [40.85, 0], [42.3, 0.24], [45.68, 0.72], [58.84, 0.86], [65.2, 0.44]]);
  const leadA = at([[0, 0], [29.5, 0], [33.0, 0.5], [37.5, 0.45], [40.85, 0], [49.8, 0], [49.9, 0.48], [58.84, 0.68], [65.2, 0]]);
  const subA = at([[0, 0.8], [45.58, 0.55], [45.68, 0.85], [65.2, 0.8]]);
  const sparkA = at([[0, 0], [8.26, 0.0], [8.5, 0.5], [62.0, 0.5], [65.2, 0.35]]);

  const ARP = [0, 2, 1, 3, 2, 4, 3, 5, 4, 2, 3, 1, 2, 4, 3, 2];
  const kickSteps = new Set([0, 6, 10]);

  steps(t0, t1, bpm, (s, t, bar, sb) => {
    const ch = chords[bar % 4];
    const odd = bar % 2 === 1;
    const kickHit = kickSteps.has(sb) || (odd && sb === 14);
    if (kickHit) {
      const g = kickA(t);
      if (g > 0.02) I.kick(ctx, t, { gain: g, decay: 0.31, f1: 47, send: 0.02 });
    }
    if (sb === 8) {
      const g = clapA(t);
      if (g > 0.02) I.clap(ctx, t, { gain: g, decay: 0.1, send: 0.2 });
      if (odd) {
        const sg = clapA(t) * 0.28;
        if (sg > 0.02) I.snare(ctx, t + stepDur * 0.02, { gain: sg, decay: 0.045, tune: 1.4, body: 0.15, send: 0.1 });
      }
    }
    if (odd && sb === 15) {
      const sg = clapA(t + stepDur) * 0.22;
      if (sg > 0.02) I.snare(ctx, t, { gain: sg, decay: 0.05, tune: 1.3, body: 0.2, send: 0.1 });
    }
    // hats: 8ths with ghost 16ths, open hat lift on odd bars
    const hg = hatA(t);
    if (hg > 0.02) {
      if (sb % 2 === 0) {
        const vel = [1, 0.52, 0.84, 0.56, 0.95, 0.52, 0.84, 0.64][sb / 2];
        I.hat(ctx, t, { gain: 0.36 * hg * vel, decay: 0.03, pan: sb % 4 === 0 ? -0.18 : 0.18 });
      } else if (sb === 7 || (odd && sb === 15) || (sb === 13 && bar % 4 === 3)) {
        I.hat(ctx, t, { gain: 0.36 * hg * 0.42, decay: 0.022, pan: 0.25 });
      }
      if (odd && sb === 14) I.hat(ctx, t, { gain: 0.32 * hg * 0.6, open: true, decay: 0.14, pan: -0.2 });
    }
    // bass
    if (sb === 0 || sb === 6 || sb === 10 || (odd && sb === 14)) {
      const bg = bassA(t);
      if (bg > 0.02) {
        const up = sb === 14 ? 12 : 0;
        const dur = sb === 0 ? stepDur * 2.05 : sb === 10 ? stepDur * 1.7 : stepDur * 1.35;
        I.bass(ctx, t, { note: ch.root + up, dur, gain: bg, cutoff: 620 + 120 * bg, send: 0 });
      }
    }
    // arp
    const ag = arpA(t);
    if (ag > 0.02) {
      const idx = ARP[sb];
      const v = [0.95, 0.6, 0.78, 0.62][sb % 4];
      I.pluck(ctx, t, {
        note: ch.arp[idx],
        gain: 0.78 * ag * v,
        decay: 0.2,
        cutoff: 3700,
        env: 0.09,
        pan: sb % 2 ? 0.3 : -0.3,
        delay: stepDur * 3,
        fb: 0.32,
        send: 0.22,
        echoes: 3,
      });
    }
  });

  // Pads + sub per bar
  for (let bar = 0; bar * barLen < t1; bar++) {
    const t = t0 + bar * barLen;
    const ch = chords[bar % 4];
    const dur = Math.min(barLen * 0.97, t1 - 0.25 - t);
    if (dur <= 0.2) break;
    padBar(ctx, t, dur, ch, 0.52 * padA(t), { cutoff: 980 });
    subBar(ctx, t, dur, ch, subA(t));
  }

  // Lead motif in the back half of the hook
  for (let bar = 0; bar * barLen < t1; bar++) {
    const t = t0 + bar * barLen;
    if (bar % 4 !== 3) continue;
    const g = leadA(t);
    if (g > 0.03) {
      phrase(ctx, t, beat, MOTIF_D, [1, 1, 1, 1.85], {
        gain: 0.5 * g,
        cutoff: 3500,
        delay: stepDur * 3,
        fb: 0.32,
        send: 0.28,
      });
    }
  }

  // Sparkles that open phrases
  for (let bar = 0; bar * barLen < t1; bar++) {
    const t = t0 + bar * barLen;
    if (bar % 4 === 2 && sparkA(t) > 0.03) {
      I.sparkle(ctx, t + stepDur * 8, { notes: [86, 89, 93, 96], gain: 0.32 * sparkA(t), spread: 0.055, decay: 0.55 });
    }
  }
}

/* ========================================================== DOPAMINE === */

function dopamine(ctx) {
  const t0 = 65.2;
  const t1 = 176.6;
  const bpm = 122;
  const beat = 60 / bpm;
  const stepDur = beat / 4;
  const barLen = beat * 4;
  const chords = [CH.Dm9, CH.Bbmaj7, CH.Fmaj7, CH.Cadd9];
  const start = 67.86;

  const kickA = at([
    [67.8, 0], [67.88, 0.9], [90.3, 0.92], [90.38, 0.68], [112.0, 0.7], [121.5, 0.6], [129.2, 0.76],
    [148.4, 0.82], [157.1, 0.6], [163.2, 0.0], [163.38, 0.26], [166.86, 0.26], [166.96, 0.86], [176.6, 0.8],
  ]);
  const clapA = at([[67.8, 0], [67.9, 0.8], [121.5, 0.7], [148.4, 0.76], [157.1, 0.54], [163.2, 0], [166.9, 0], [166.96, 0.74], [176.6, 0.66]]);
  const hatA = at([[67.8, 0], [67.9, 0.86], [121.5, 0.8], [148.4, 0.72], [163.2, 0], [163.4, 0.28], [166.9, 0], [166.96, 0.82], [176.6, 0.7]]);
  const bassA = at([[67.8, 0], [67.9, 0.9], [121.5, 0.85], [148.4, 0.8], [157.1, 0.8], [163.2, 0.24], [163.4, 0.56], [166.9, 0], [166.96, 0.88], [176.6, 0.8]]);
  const padA = at([[65.2, 0.55], [67.8, 0.85], [148.4, 0.95], [163.2, 1.0], [176.6, 0.9]]);
  const arpA = at([[67.8, 0], [67.92, 0.72], [121.5, 0.62], [148.4, 0.52], [157.1, 0.36], [163.2, 0.16], [166.9, 0], [166.96, 0.7], [176.6, 0.55]]);
  const sparkA = at([[67.8, 0], [67.92, 0.55], [148.4, 0.4], [157.1, 0.24], [163.2, 0], [166.9, 0], [166.96, 0.62], [176.6, 0.4]]);
  const subA = at([[67.8, 0], [67.9, 0.75], [176.6, 0.75]]);

  const ARP = [
    0, 2, 1, 3, 2, 4, 3, 5, 4, 2, 3, 1, 2, 4, 3, 1,
    0, 2, 1, 3, 2, 4, 3, 5, 4, 3, 2, 4, 5, 4, 3, 2,
  ];
  const BASS = [0, 0, 12, 0, 0, 0, 12, 7];

  steps(start, t1, bpm, (s, t, bar, sb) => {
    const ch = chords[bar % 4];
    const odd = bar % 2 === 1;
    if (sb === 0 || sb === 4 || sb === 8 || sb === 12 || (odd && bar % 4 === 3 && sb === 14)) {
      const g = kickA(t) * (sb === 14 ? 0.7 : 1);
      if (g > 0.02) I.kick(ctx, t, { gain: g, decay: 0.27, f1: 49, f0: 175, click: 0.45, send: 0.02 });
    }
    if (sb === 4 || sb === 12) {
      const g = clapA(t);
      if (g > 0.02) I.clap(ctx, t, { gain: g, decay: 0.095, send: 0.2 });
    }
    const hg = hatA(t);
    if (hg > 0.02) {
      if (sb % 2 === 0) I.hat(ctx, t, { gain: 0.32 * hg * [0.92, 0.52, 0.82, 0.55][(sb / 2) % 4], decay: 0.026, pan: sb % 4 === 0 ? -0.15 : 0.15 });
      if (sb === 2 || sb === 6 || sb === 10 || sb === 14) {
        I.hat(ctx, t, { gain: 0.34 * hg * 0.62, open: true, decay: 0.12, pan: 0.2 });
      }
      if (sb === 7 || sb === 15) I.hat(ctx, t, { gain: 0.32 * hg * 0.3, decay: 0.02, pan: -0.24 });
    }
    if (sb % 2 === 0) {
      const bg = bassA(t);
      if (bg > 0.02) {
        const off = BASS[sb / 2];
        const dur = sb % 4 === 0 ? stepDur * 1.75 : stepDur * 1.25;
        I.bass(ctx, t, { note: ch.root + off, dur, gain: bg, cutoff: 700 + 140 * bg, send: 0 });
      }
    }
    const ag = arpA(t);
    if (ag > 0.02) {
      const idx = ARP[s % 32];
      const v = [1, 0.58, 0.8, 0.62][sb % 4];
      I.pluck(ctx, t, {
        note: ch.arp[idx],
        gain: 0.76 * ag * v,
        decay: 0.16,
        cutoff: 4700,
        env: 0.075,
        shape: 0.35,
        pan: sb % 2 ? 0.34 : -0.34,
        delay: stepDur * 3,
        fb: 0.34,
        send: 0.22,
      });
    }
  });

  for (let bar = 0; t0 + bar * barLen < t1; bar++) {
    const t = t0 + bar * barLen;
    const ch = chords[bar % 4];
    const dur = Math.min(barLen * 0.97, t1 - 0.25 - t);
    if (dur <= 0.2) break;
    padBar(ctx, t, dur, ch, 0.48 * padA(t), { cutoff: 1220 });
    subBar(ctx, t, dur, ch, subA(t));
  }

  for (let bar = 0; t0 + bar * barLen < t1; bar++) {
    const t = t0 + bar * barLen;
    const g = sparkA(t);
    if (bar % 2 === 0 && g > 0.03) {
      const ch = chords[bar % 4];
      const notes = [ch.arp[2] + 24, ch.arp[3] + 24, ch.arp[4] + 24, ch.arp[5] + 24];
      I.sparkle(ctx, t + stepDur * 2, { notes, gain: 0.32 * g, spread: 0.05, decay: 0.5 });
    }
  }
}

/* =========================================================== AUTOPSY === */

function autopsy(ctx) {
  const t0 = 176.6;
  const t1 = 293.34;
  const bpm = 92;
  const beat = 60 / bpm;
  const stepDur = beat / 4;
  const barLen = beat * 4;
  const chords = [CH.Dm9, CH.Bbmaj7, CH.Gm7, CH.A7sus];
  const start = 180.0;

  const kickA = at([
    [180, 0.42], [188.6, 0.48], [195.38, 0.7], [199.86, 0.82], [216.9, 0.9], [274.5, 0.88], [281.7, 0.68],
    [285.6, 0.34], [292.6, 0.2], [293.34, 0.0],
  ]);
  const snareA = at([[188.6, 0], [188.7, 0.3], [195.38, 0.62], [199.86, 0.72], [216.9, 0.8], [274.5, 0.76], [281.7, 0], [293.34, 0]]);
  const hatA = at([[188.6, 0], [188.7, 0.48], [216.9, 0.78], [274.5, 0.68], [281.7, 0.22], [285.6, 0], [293.34, 0]]);
  const bassA = at([[180, 0], [180.04, 0.6], [216.9, 0.85], [274.5, 0.8], [281.7, 0.58], [285.6, 0.44], [293.34, 0.34]]);
  const keysA = at([[180, 0], [180.04, 0.82], [216.9, 0.76], [281.7, 0.92], [293.34, 0.84]]);
  const padA = at([[176.6, 0.62], [180, 0.8], [216.9, 0.82], [281.7, 0.96], [293.34, 0.9]]);
  const arpA = at([[188.6, 0], [188.72, 0.26], [216.9, 0.5], [246.4, 0.52], [274.5, 0.44], [281.7, 0.3], [285.6, 0.36], [293.34, 0.2]]);
  const leadA = at([[195.3, 0], [195.4, 0.4], [216.9, 0.5], [246.4, 0.44], [274.5, 0.4], [281.7, 0.14], [293.34, 0]]);
  const subA = at([[180, 0.62], [216.9, 0.8], [281.7, 0.85], [293.34, 0.8]]);

  const ARP = [0, 2, 1, 3, 2, 4, 3, 5];

  steps(start, t1, bpm, (s, t, bar, sb) => {
    const ch = chords[bar % 4];
    const odd = bar % 2 === 1;
    const kg = kickA(t);
    if (sb === 0 || sb === 10 || (odd && sb === 7)) {
      if (kg > 0.02) I.kick(ctx, t, { gain: kg * (sb === 7 ? 0.72 : 1), decay: 0.36, f1: 44, f0: 140, click: 0.3, send: 0.03 });
    }
    if (sb === 8) {
      const sg = snareA(t);
      if (sg > 0.02) I.snare(ctx, t, { gain: sg, decay: 0.17, tune: 0.94, snap: 0.85, body: 0.7, send: 0.18 });
      if (odd && sg > 0.02) I.snare(ctx, t + stepDur * 2.6, { gain: sg * 0.22, decay: 0.05, tune: 1.35, body: 0.15, send: 0.1 });
    }
    const hg = hatA(t);
    if (hg > 0.02) {
      if (sb % 2 === 0) I.hat(ctx, t, { gain: 0.3 * hg * [0.85, 0.5, 0.72, 0.55][(sb / 2) % 4], decay: 0.034, pan: sb % 4 === 0 ? -0.16 : 0.18 });
      if (sb === 6 && odd) I.hat(ctx, t, { gain: 0.28 * hg * 0.55, open: true, decay: 0.13, pan: -0.2 });
      if (sb === 14 && bar % 4 === 2) I.hat(ctx, t, { gain: 0.3 * hg * 0.32, decay: 0.022, pan: 0.24 });
    }
    // bass
    if (sb === 0 || sb === 6 || sb === 10 || (sb === 14 && odd)) {
      const bg = bassA(t);
      if (bg > 0.02) {
        const up = sb === 14 ? 12 : 0;
        const dur = sb === 0 ? stepDur * 3.1 : sb === 10 ? stepDur * 1.8 : stepDur * 1.4;
        I.bass(ctx, t, { note: ch.root + up, dur, gain: bg, cutoff: 620 + 140 * bg, send: 0.02 });
      }
    }
    // keys
    const kgn = keysA(t);
    if (kgn > 0.02) {
      if (sb === 0) {
        const notes = ch.keys;
        for (let k = 0; k < notes.length; k++) {
          I.keys(ctx, t + k * 0.012, {
            note: notes[k],
            dur: beat * 1.55,
            gain: 0.4 * kgn * (k === 0 ? 1 : 0.78),
            decay: 1.35,
            index: 3.6,
            pan: (k - 2) * 0.16,
            send: 0.3,
          });
        }
      } else if (sb === 10) {
        for (let k = 2; k < ch.keys.length; k++) {
          I.keys(ctx, t + (k - 2) * 0.014, {
            note: ch.keys[k],
            dur: beat * 0.8,
            gain: 0.3 * kgn,
            decay: 0.8,
            index: 2.8,
            pan: (k - 3) * 0.2,
            send: 0.3,
          });
        }
      }
    }
    // sparse arp on 8ths
    const ag = arpA(t);
    if (ag > 0.02 && sb % 2 === 0) {
      I.pluck(ctx, t, {
        note: ch.arp[ARP[sb / 2]],
        gain: 0.7 * ag * [0.9, 0.6, 0.78, 0.64][(sb / 2) % 4],
        decay: 0.3,
        cutoff: 2850,
        env: 0.12,
        shape: 0.3,
        pan: (sb / 2) % 2 ? 0.3 : -0.3,
        delay: stepDur * 3,
        fb: 0.36,
        send: 0.26,
        echoes: 3,
      });
    }
  });

  for (let bar = 0; t0 + bar * barLen < t1; bar++) {
    const t = t0 + bar * barLen;
    const ch = chords[bar % 4];
    const dur = Math.min(barLen * 0.97, t1 - 0.3 - t);
    if (dur <= 0.2) break;
    padBar(ctx, t, dur, ch, 0.52 * padA(t), { cutoff: 1000, release: 1.0, lfo: 0.2 });
    subBar(ctx, t, dur, ch, subA(t));
  }

  for (let bar = 0; t0 + bar * barLen < t1; bar++) {
    const t = t0 + bar * barLen;
    if (bar % 4 !== 2) continue;
    const g = leadA(t);
    if (g > 0.03) {
      phrase(ctx, t, beat, MOTIF_D, [1, 1, 1, 2.1], {
        gain: 0.48 * g,
        cutoff: 3050,
        delay: stepDur * 3,
        fb: 0.34,
        send: 0.3,
        vib: 0.004,
      });
    }
  }
}

/* ============================================================ RESET === */

function reset(ctx) {
  const t0 = 293.34;
  const t1 = 382.3;
  const bpm = 112;
  const beat = 60 / bpm;
  const stepDur = beat / 4;
  const barLen = beat * 4;
  const chords = [CH.F, CH.C_E, CH.Dm7, CH.Bb];
  const start = 296.1;

  const kickA = at([[296.0, 0], [296.12, 0.5], [313.2, 0.82], [330.44, 0.9], [375.92, 0.92], [382.3, 0.9]]);
  const clapA = at([[306.3, 0], [306.4, 0.42], [318.28, 0.7], [330.44, 0.78], [382.3, 0.76]]);
  const hatA = at([[296.05, 0], [296.12, 0.34], [313.2, 0.72], [330.44, 0.82], [375.92, 0.86], [382.3, 0.8]]);
  const bassA = at([[296.05, 0], [296.12, 0.55], [313.2, 0.82], [330.44, 0.9], [382.3, 0.85]]);
  const padA = at([[293.34, 0.68], [296.1, 0.86], [313.2, 0.9], [330.44, 0.95], [375.92, 1.0], [382.3, 0.95]]);
  const arpA = at([[296.05, 0], [296.12, 0.42], [313.2, 0.64], [330.44, 0.76], [375.92, 0.82], [382.3, 0.7]]);
  const leadA = at([[306.3, 0], [306.4, 0.34], [330.44, 0.56], [375.92, 0.64], [382.3, 0.58]]);
  const glitA = at([[313.2, 0], [313.3, 0.3], [330.44, 0.5], [375.92, 0.56], [382.3, 0.46]]);
  const subA = at([[296.05, 0], [296.12, 0.6], [330.44, 0.76], [382.3, 0.76]]);

  const ARP = [0, 1, 2, 3, 4, 3, 2, 1, 2, 3, 4, 5, 4, 3, 2, 1];
  const BASS = [0, 0, 12, 0, 0, 12, 0, 7];

  steps(start, t1, bpm, (s, t, bar, sb) => {
    const ch = chords[bar % 4];
    if (sb === 0 || sb === 4 || sb === 8 || sb === 12 || (sb === 14 && bar % 4 === 3)) {
      const g = kickA(t) * (sb === 14 ? 0.7 : 1);
      if (g > 0.02) I.kick(ctx, t, { gain: g, decay: 0.27, f1: 48, f0: 158, click: 0.34, send: 0.025 });
    }
    if (sb === 4 || sb === 12) {
      const g = clapA(t);
      if (g > 0.02) I.clap(ctx, t, { gain: g, decay: 0.1, send: 0.2 });
    }
    const hg = hatA(t);
    if (hg > 0.02) {
      if (sb % 2 === 0) I.hat(ctx, t, { gain: 0.32 * hg * [0.9, 0.52, 0.8, 0.56][(sb / 2) % 4], decay: 0.027, pan: sb % 4 === 0 ? -0.16 : 0.16 });
      if (sb === 2 || sb === 6 || sb === 10 || sb === 14) I.hat(ctx, t, { gain: 0.34 * hg * 0.6, open: true, decay: 0.115, pan: 0.2 });
      if (sb === 3 || sb === 7 || sb === 11 || sb === 15) I.hat(ctx, t, { gain: 0.3 * hg * 0.26, decay: 0.02, pan: -0.22 });
    }
    if (sb % 2 === 0) {
      const bg = bassA(t);
      if (bg > 0.02) {
        const dur = sb % 4 === 0 ? stepDur * 1.75 : stepDur * 1.25;
        I.bass(ctx, t, { note: ch.root + BASS[sb / 2], dur, gain: bg, cutoff: 680 + 140 * bg, send: 0 });
      }
    }
    const ag = arpA(t);
    if (ag > 0.02) {
      const v = [0.95, 0.6, 0.8, 0.64][sb % 4];
      I.pluck(ctx, t, {
        note: ch.arp[ARP[sb]],
        gain: 0.76 * ag * v,
        decay: 0.19,
        cutoff: 4650,
        env: 0.085,
        shape: 0.36,
        pan: sb % 2 ? 0.32 : -0.32,
        delay: stepDur * 3,
        fb: 0.32,
        send: 0.24,
      });
    }
    // high bell arpeggio for lift
    const gg = glitA(t);
    if (gg > 0.02 && sb % 4 === 0) {
      const high = ch.arp.slice(2).map((n) => n + 12);
      const note = high[(sb / 4 + bar) % high.length];
      I.bell(ctx, t, {
        note,
        gain: 0.36 * gg,
        decay: 0.6,
        ratio: 3.5,
        index: 1.35,
        pan: sb % 8 === 0 ? -0.4 : 0.4,
        delay: stepDur * 3,
        fb: 0.3,
        send: 0.36,
        echoes: 2,
      });
    }
  });

  for (let bar = 0; t0 + bar * barLen < t1; bar++) {
    const t = t0 + bar * barLen;
    const ch = chords[bar % 4];
    const dur = Math.min(barLen * 0.97, t1 - 0.3 - t);
    if (dur <= 0.2) break;
    padBar(ctx, t, dur, ch, 0.52 * padA(t), { cutoff: 1480, lfo: 0.14, send: 0.34 });
    subBar(ctx, t, dur, ch, subA(t));
  }

  for (let bar = 0; t0 + bar * barLen < t1; bar++) {
    const t = t0 + bar * barLen;
    const g = leadA(t);
    if (g <= 0.03) continue;
    const opts = { gain: 0.5 * g, cutoff: 4000, delay: stepDur * 3, fb: 0.32, send: 0.3, vib: 0.0038 };
    if (bar % 4 === 1) phrase(ctx, t, beat, MOTIF_F, [0.5, 0.5, 0.5, 1.9], opts);
    if (bar % 4 === 3) phrase(ctx, t, beat, ANSWER_F, [0.5, 0.5, 0.5, 1.9], opts);
  }
}

/* ======================================================== CHALLENGE === */

function challenge(ctx, hit) {
  const t0 = 382.3;
  const tEnd = 435.04; // the last two seconds are a written-out ending
  const t1 = 437.08;
  const bpm = 116;
  const beat = 60 / bpm;
  const stepDur = beat / 4;
  const barLen = beat * 4;
  const chords = [CH.Bb, CH.F, CH.C, CH.Dm7];
  const start = 384.62;

  const kickA = at([
    [384.5, 0], [384.62, 0.6], [390.36, 0.58], [390.5, 0.3], [393.72, 0.3], [393.8, 0.9], [418.0, 0.9],
    [429.4, 0.92], [435.0, 0.9],
  ]);
  const clapA = at([[384.5, 0], [384.7, 0.5], [390.36, 0.46], [390.5, 0], [393.72, 0], [393.8, 0.8], [429.4, 0.85], [435.0, 0.8]]);
  const hatA = at([[384.55, 0], [384.68, 0.5], [390.36, 0.5], [390.5, 0.2], [393.8, 0.85], [418.06, 0.85], [435.0, 0.7]]);
  const bassA = at([[384.55, 0], [384.68, 0.7], [390.36, 0.6], [390.5, 0.42], [393.75, 0.42], [393.8, 0.9], [435.0, 0.85]]);
  const padA = at([[382.3, 0.78], [384.62, 0.9], [393.8, 1.0], [429.4, 1.0], [435.0, 0.95]]);
  const arpA = at([[384.55, 0], [384.68, 0.48], [393.8, 0.72], [429.4, 0.76], [434.9, 0.7]]);
  const leadA = at([[384.6, 0], [384.72, 0.4], [393.8, 0.58], [429.4, 0.62], [434.9, 0.6]]);
  const glitA = at([[393.7, 0], [393.85, 0.36], [410.34, 0.38], [429.4, 0.56], [434.9, 0.5]]);
  const subA = at([[384.55, 0], [384.68, 0.62], [393.8, 0.8], [435.0, 0.8]]);

  const ARP = [0, 1, 2, 3, 4, 3, 2, 1, 4, 3, 2, 3, 4, 5, 4, 2];
  const BASS = [0, 0, 12, 0, 0, 12, 0, 7];

  steps(start, tEnd, bpm, (s, t, bar, sb) => {
    const ch = chords[bar % 4];
    if (sb === 0 || sb === 4 || sb === 8 || sb === 12 || (sb === 14 && bar % 2 === 1)) {
      const g = kickA(t) * (sb === 14 ? 0.72 : 1);
      if (g > 0.02) I.kick(ctx, t, { gain: g, decay: 0.28, f1: 48, f0: 165, click: 0.4, send: 0.025 });
    }
    if (sb === 4 || sb === 12) {
      const g = clapA(t);
      if (g > 0.02) I.clap(ctx, t, { gain: g, decay: 0.1, send: 0.2 });
    }
    if (sb === 15 && bar % 2 === 1) {
      const sg = clapA(t + stepDur) * 0.26;
      if (sg > 0.02) I.snare(ctx, t, { gain: sg, decay: 0.05, tune: 1.28, body: 0.2, send: 0.1 });
    }
    const hg = hatA(t);
    if (hg > 0.02) {
      if (sb % 2 === 0) I.hat(ctx, t, { gain: 0.32 * hg * [0.92, 0.52, 0.82, 0.56][(sb / 2) % 4], decay: 0.027, pan: sb % 4 === 0 ? -0.16 : 0.16 });
      if (sb === 2 || sb === 6 || sb === 10 || sb === 14) I.hat(ctx, t, { gain: 0.34 * hg * 0.62, open: true, decay: 0.11, pan: 0.2 });
      if (sb === 7 || sb === 15) I.hat(ctx, t, { gain: 0.3 * hg * 0.28, decay: 0.02, pan: -0.22 });
    }
    if (sb % 2 === 0) {
      const bg = bassA(t);
      if (bg > 0.02) {
        const dur = sb % 4 === 0 ? stepDur * 1.75 : stepDur * 1.25;
        I.bass(ctx, t, { note: ch.root + BASS[sb / 2], dur, gain: bg, cutoff: 720 + 140 * bg, send: 0 });
      }
    }
    const ag = arpA(t);
    if (ag > 0.02) {
      const v = [0.95, 0.6, 0.8, 0.64][sb % 4];
      I.pluck(ctx, t, {
        note: ch.arp[ARP[sb]],
        gain: 0.78 * ag * v,
        decay: 0.18,
        cutoff: 4800,
        env: 0.08,
        shape: 0.4,
        pan: sb % 2 ? 0.32 : -0.32,
        delay: stepDur * 3,
        fb: 0.32,
        send: 0.24,
      });
    }
    const gg = glitA(t);
    if (gg > 0.02 && sb % 4 === 0) {
      const high = ch.arp.slice(2).map((n) => n + 12);
      const note = high[(sb / 4 + bar) % high.length];
      I.bell(ctx, t, {
        note,
        gain: 0.36 * gg,
        decay: 0.6,
        ratio: 3.5,
        index: 1.35,
        pan: sb % 8 === 0 ? -0.4 : 0.4,
        delay: stepDur * 3,
        fb: 0.3,
        send: 0.36,
        echoes: 2,
      });
    }
  });

  for (let bar = 0; t0 + bar * barLen < tEnd; bar++) {
    const t = t0 + bar * barLen;
    const ch = chords[bar % 4];
    const dur = Math.min(barLen * 0.97, tEnd - t + 0.06);
    if (dur <= 0.2) break;
    padBar(ctx, t, dur, ch, 0.52 * padA(t), { cutoff: 1520, lfo: 0.14, send: 0.34 });
    subBar(ctx, t, dur, ch, subA(t));
  }

  for (let bar = 0; t0 + bar * barLen < tEnd - 1.2; bar++) {
    const t = t0 + bar * barLen;
    const g = leadA(t);
    if (g <= 0.03) continue;
    const opts = { gain: 0.52 * g, cutoff: 4150, delay: stepDur * 3, fb: 0.32, send: 0.3, vib: 0.0038 };
    if (bar % 4 === 0) phrase(ctx, t, beat, MOTIF_F, [0.5, 0.5, 0.5, 1.9], opts);
    if (bar % 4 === 1) phrase(ctx, t, beat, ANSWER_F, [0.5, 0.5, 0.5, 1.9], opts);
  }

  // Written-out landing on "I'll see you in the next one." (435.04)
  const e = tEnd;
  I.impact(hit, e, { gain: 0.95, f0: 125, f1: 36, decay: 0.6, noiseK: 0.45, send: 0.34 });
  I.braam(hit, e, { note: 41, gain: 0.85, dur: 1.55, cutoff: 1650, send: 0.42 });
  I.sub(hit, e, { note: 29, dur: 1.35, gain: 0.25, attack: 0.03, release: 0.6, send: 0.05 });
  I.pad(hit, e, { notes: [53, 60, 65, 67, 69, 72], dur: 1.25, gain: 0.42, cutoff: 1750, attack: 0.06, release: 0.7, send: 0.4 });
  const ring = [77, 81, 84, 89];
  for (let k = 0; k < ring.length; k++) {
    I.bell(hit, e + 0.1 + k * 0.17, {
      note: ring[k],
      gain: 0.3 - k * 0.03,
      decay: 1.1,
      ratio: 3.5,
      index: 1.2,
      pan: k % 2 ? 0.4 : -0.4,
      delay: 0.39,
      fb: 0.3,
      send: 0.42,
      echoes: 2,
    });
  }
  I.kick(hit, e, { gain: 0.85, decay: 0.4, f1: 44, f0: 160, send: 0.06 });
  I.clap(hit, e, { gain: 0.75, decay: 0.16, send: 0.3 });
  void t1;
}

/* ======================================================= transitions === */

const SLATES = [
  { t: 65.2, root: 38, cutoff: 1500, chord: [0, 0, 12, 7, 12, 19, 24], bell: 74 },
  { t: 176.6, root: 38, cutoff: 1350, chord: [0, 0, 12, 7, 12, 19, 24], bell: 74 },
  { t: 293.34, root: 41, cutoff: 1750, chord: [0, 0, 12, 7, 16, 19, 24], bell: 77 },
  { t: 382.3, root: 41, cutoff: 1850, chord: [0, 0, 12, 7, 16, 19, 24], bell: 77 },
];

function transitions(ctx, hit) {
  // Cold open
  I.impact(hit, 0.02, { gain: 1.0, f0: 125, f1: 36, decay: 0.62, noiseK: 0.5, send: 0.36 });
  I.braam(hit, 0.02, { note: 38, gain: 0.86, dur: 1.9, cutoff: 1400, send: 0.4 });
  I.sub(hit, 0.04, { note: 26, dur: 1.6, gain: 0.22, attack: 0.02, release: 0.5, send: 0.05 });

  for (const s of SLATES) {
    I.riser(hit, s.t - 1.45, { dur: 1.45, gain: 0.66, f0: 240, f1: 6200, tone: 0.05, send: 0.24 });
    I.swell(hit, s.t - 0.34, { dur: 0.34, gain: 0.3, f0: 1500, f1: 8000, pan: 0, send: 0.18 });
    I.impact(hit, s.t, { gain: 0.95, f0: 125, f1: 37, decay: 0.56, noiseK: 0.45, send: 0.34 });
    I.braam(hit, s.t, { note: s.root, gain: 0.9, dur: 2.2, cutoff: s.cutoff, chord: s.chord, send: 0.42 });
    I.sub(hit, s.t, { note: s.root - 12, dur: 1.9, gain: 0.24, attack: 0.03, release: 0.7, send: 0.05 });
    I.bell(hit, s.t + 0.27, {
      note: s.bell,
      gain: 0.28,
      decay: 1.1,
      ratio: 3.5,
      index: 1.2,
      pan: 0,
      delay: 0.31,
      fb: 0.32,
      send: 0.42,
      echoes: 2,
    });
  }
}

/* ------------------------------------------------------------ render --- */

/**
 * ctx  = { bus, rev }        the continuous bed (ducked under narration)
 * hit  = { bus, rev }        cold-open hit, slate risers/braams, final landing
 * Keeping the accents on their own bus lets the bed sit well under the voice
 * while the chapter slams still knock.
 */
export function renderScore(ctx, hit) {
  hook(ctx);
  dopamine(ctx);
  autopsy(ctx);
  reset(ctx);
  challenge(ctx, hit);
  transitions(ctx, hit);
  void rand;
  void randRange;
}
