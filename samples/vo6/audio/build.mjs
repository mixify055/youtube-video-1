/**
 * Builds the soundtrack for video 6 (07:06):
 * the complete ElevenLabs VO (assets/audio/v6-vo.mp3) + a synthesized score
 * (one harmonic bed per chapter) + sound design hit-synced to the beat sheet
 * in src/script.js — 3D Loop District shots and 2D boards alike.
 *
 *   node samples/vo6/audio/build.mjs        # full film → audio/full-mix.m4a
 *
 * Knobs: --music-gain, --sfx-gain, --duck, --cut <seconds>, --out <path>
 */

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import ffmpegBin from '@ffmpeg-installer/ffmpeg';
import { BEATS, DURATION } from '../src/script.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../../..');
const VO = path.join(ROOT, 'assets/audio/v6-vo.mp3');
const TMP = path.join(HERE, '.mix');
const FF = ffmpegBin.path;

const argv = process.argv.slice(2);
const flag = (name, fallback) => {
  const i = argv.indexOf(`--${name}`);
  return i === -1 ? fallback : argv[i + 1];
};
const CUT = flag('cut', null);
const DUR = CUT ? Number(CUT) : DURATION;
const OUT = flag('out', null) ? path.resolve(HERE, flag('out', null)) : path.join(HERE, CUT ? 'sample-mix.m4a' : 'full-mix.m4a');
const MUSIC_GAIN = Number(flag('music-gain', 1));
const SFX_GAIN = Number(flag('sfx-gain', 1));
const DUCK = Number(flag('duck', 0.42));

const SR = 48000;
const N = Math.round(SR * DUR);
const SFX_DB_BELOW_VOICE = 9;
const MUSIC_DB_BELOW_VOICE = 13;

let seed = 20261214;
const rnd = () => {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 4294967296;
};
const rr = (a, b) => a + (b - a) * rnd();
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);

function run(args, maxBuffer = 1024 * 1024) {
  return execFileSync(FF, args, { stdio: ['ignore', 'pipe', 'inherit'], maxBuffer });
}

/* ───────────── voiceover → float buffer ───────────── */

fs.mkdirSync(TMP, { recursive: true });
const raw = path.join(TMP, 'vo.f32');
run(['-v', 'error', '-y', '-i', VO, '-t', String(DUR), '-f', 'f32le', '-ac', '2', '-ar', String(SR), raw], 96 * 1024 * 1024);
const voBuf = fs.readFileSync(raw);
fs.rmSync(raw);
const vo = new Float32Array(voBuf.buffer, voBuf.byteOffset, Math.floor(voBuf.length / 4));
const frames = Math.min(N, Math.floor(vo.length / 2));

/* ───────────── tiny synth toolkit (dry → SFX bus) ───────────── */

const SL = new Float32Array(N);
const SR_ = new Float32Array(N);

function write(t0, dur, fn) {
  if (t0 >= DUR) return;
  const i0 = Math.max(0, Math.round(t0 * SR));
  const i1 = Math.min(N, Math.round((t0 + dur) * SR));
  for (let i = i0; i < i1; i++) {
    const t = (i - i0) / SR;
    const [l, r] = fn(t, dur);
    SL[i] += l;
    SR_[i] += r;
  }
}
const panGains = (p) => [Math.cos(((p + 1) * Math.PI) / 4), Math.sin(((p + 1) * Math.PI) / 4)];

function ping(t0, f, dur, gain, pan = 0, partials = [[1, 1]]) {
  const [gl, gr] = panGains(pan);
  write(t0, dur, (t) => {
    const env = Math.exp(-t / (dur * 0.22)) * Math.min(1, t / 0.002);
    let s = 0;
    partials.forEach(([mult, amp, dec]) => {
      s += Math.sin(2 * Math.PI * f * mult * t) * amp * Math.exp(-t * (dec || 0));
    });
    return [s * env * gain * gl, s * env * gain * gr];
  });
}
function thump(t0, f0, f1, dur, gain) {
  write(t0, dur, (t) => {
    const f = f0 + (f1 - f0) * Math.exp(-t * 18);
    const env = Math.exp(-t / (dur * 0.3)) * Math.min(1, t / 0.003);
    const s = Math.sin(2 * Math.PI * f * t) * env * gain;
    return [s, s];
  });
}
function whoosh(t0, dur, f0, f1, q, gain, pan = 0, curve = 1) {
  const [gl, gr] = panGains(pan);
  let lp = 0;
  let bp = 0;
  write(t0, dur, (t) => {
    const k = t / dur;
    const f = f0 * Math.pow(f1 / f0, Math.pow(k, curve));
    const fc = 2 * Math.sin((Math.PI * Math.min(f, SR * 0.45)) / SR);
    const damp = 1 / q;
    const x = rr(-1, 1);
    bp += fc * (x - lp - damp * bp);
    lp += fc * bp;
    const env = Math.pow(Math.sin(Math.PI * Math.min(1, k)), 1.6) * Math.min(1, t / 0.015);
    const s = bp * env * gain;
    return [s * gl, s * gr];
  });
}
const noiseBurst = (t0, dur, fc, fcEnd, q, gain, pan = 0) => whoosh(t0, dur, fc, fcEnd, q, gain, pan, 0.6);
function click(t0, gain = 0.5, pitch = 1, pan = 0) {
  noiseBurst(t0, 0.02, 2400 * pitch, 1400 * pitch, 1.6, gain * 0.9, pan);
  ping(t0 + 0.004, 1900 * pitch, 0.09, gain * 0.35, pan, [[1, 1], [2.2, 0.4]]);
  thump(t0, 220, 120, 0.08, gain * 0.25);
}
function clink(t0, gain, pan) {
  const f = rr(2300, 5200);
  ping(t0, f, rr(0.16, 0.34), gain, pan, [[1, 1], [2.76, 0.5], [5.4, 0.22]]);
  noiseBurst(t0, 0.03, f * 1.6, f * 0.9, 3.5, gain * 0.4, pan);
}
function pad(t0, dur, freqs, gain, attack = 0.25, release = 0.5) {
  write(t0, dur, (t) => {
    const env = Math.min(1, t / attack) * Math.min(1, (dur - t) / release);
    let sl = 0;
    let sr = 0;
    freqs.forEach((f, i) => {
      const det = 1 + (i % 2 ? 0.003 : -0.003);
      const v = Math.sin(2 * Math.PI * f * det * t) + 0.3 * Math.sin(2 * Math.PI * f * 2 * t);
      if (i % 2) sr += v;
      else sl += v;
    });
    const g = (env * gain) / freqs.length;
    return [sl * g, sr * g];
  });
}
function blipDown(t0, gain = 0.16, pan = 0) {
  ping(t0, 440, 0.14, gain, pan, [[1, 1]]);
  ping(t0 + 0.08, 311, 0.18, gain, pan, [[1, 1]]);
}
function chime(t0, gain = 0.1, root = 880, pan = 0) {
  ping(t0, root, 0.55, gain, pan * 0.5 - 0.15, [[1, 1], [2, 0.35]]);
  ping(t0 + 0.06, root * 1.5, 0.5, gain * 0.85, pan * 0.5 + 0.2, [[1, 1], [2, 0.3]]);
  ping(t0 + 0.12, root * 2, 0.45, gain * 0.7, pan * 0.5, [[1, 1]]);
}
function buzz(t0, gain = 0.18, pan = 0) {
  ping(t0, 196, 0.16, gain, pan, [[1, 1], [3, 0.3]]);
  ping(t0 + 0.1, 147, 0.22, gain * 0.95, pan, [[1, 1], [2.7, 0.3]]);
  thump(t0, 120, 60, 0.14, gain * 0.7);
}
function tickRun(t0, t1, every, gain, pitch = 1) {
  for (let t = t0; t < t1; t += every) noiseBurst(t, 0.02, 2600 * pitch, 1500 * pitch, 1.8, gain * rr(0.8, 1.1), rr(-0.35, 0.35));
}

/* ═════════════════════════ SCORE ═════════════════════════ */

/* per-chapter harmonic beds: root + chord ratios + energy */
const SCORE = [
  { t0: 0, t1: 59.86, root: 55.0, chord: [1, 1.2, 1.5, 2.0], bpm: 88, drums: 0.0, arp: 0.18, pad: 1.0, air: 0.8 },
  { t0: 59.86, t1: 118.82, root: 61.74, chord: [1, 1.189, 1.498, 1.782], bpm: 94, drums: 0.7, arp: 0.5, pad: 0.9, air: 0.4 },
  { t0: 118.82, t1: 202.84, root: 65.41, chord: [1, 1.26, 1.498, 1.89], bpm: 96, drums: 0.8, arp: 0.62, pad: 0.85, air: 0.3 },
  { t0: 202.84, t1: 297.88, root: 58.27, chord: [1, 1.2, 1.414, 1.782], bpm: 92, drums: 0.55, arp: 0.42, pad: 1.0, air: 0.5 },
  { t0: 297.88, t1: 376.54, root: 49.0, chord: [1, 1.26, 1.498, 1.888], bpm: 98, drums: 0.9, arp: 0.7, pad: 0.95, air: 0.2 },
  { t0: 376.54, t1: DURATION, root: 55.0, chord: [1, 1.26, 1.498, 2.0], bpm: 92, drums: 0.6, arp: 0.5, pad: 1.1, air: 0.5 },
];

const ML = new Float32Array(N);
const MR = new Float32Array(N);
function mwrite(t0, dur, fn) {
  if (t0 >= DUR) return;
  const i0 = Math.max(0, Math.round(t0 * SR));
  const i1 = Math.min(N, Math.round((t0 + dur) * SR));
  for (let i = i0; i < i1; i++) {
    const t = (i - i0) / SR;
    const [l, r] = fn(t, dur);
    ML[i] += l;
    MR[i] += r;
  }
}
function mpad(t0, dur, freqs, gain, attack = 1.4, release = 1.6) {
  mwrite(t0, dur, (t) => {
    const env = Math.min(1, t / attack) * Math.min(1, (dur - t) / release);
    const lfo = 0.85 + 0.15 * Math.sin(2 * Math.PI * 0.07 * t);
    let sl = 0;
    let sr = 0;
    freqs.forEach((f, i) => {
      const det = 1 + (i % 2 ? 0.004 : -0.004);
      const v = Math.sin(2 * Math.PI * f * det * t) + 0.22 * Math.sin(2 * Math.PI * f * 2 * t) + 0.1 * Math.sin(2 * Math.PI * f * 3 * t);
      if (i % 2) sr += v;
      else sl += v;
    });
    const g = (env * lfo * gain) / freqs.length;
    return [sl * g, sr * g];
  });
}
function mbass(t0, dur, f, gain) {
  mwrite(t0, dur, (t) => {
    const env = Math.min(1, t / 0.012) * Math.exp(-t / (dur * 0.55));
    const s = Math.sin(2 * Math.PI * f * t) * env * gain;
    return [s, s];
  });
}
function mkick(t0, gain) {
  mwrite(t0, 0.3, (t) => {
    const f = 52 + 70 * Math.exp(-t * 32);
    const env = Math.exp(-t / 0.09) * Math.min(1, t / 0.002);
    const s = Math.sin(2 * Math.PI * f * t) * env * gain;
    return [s, s];
  });
}
function mrim(t0, gain, pan = 0.2) {
  const [gl, gr] = panGains(pan);
  let lp = 0;
  let bp = 0;
  mwrite(t0, 0.08, (t) => {
    const fc = 2 * Math.sin((Math.PI * 6200) / SR);
    const x = rr(-1, 1);
    bp += fc * (x - lp - 0.9 * bp);
    lp += fc * bp;
    const env = Math.exp(-t / 0.018);
    const s = bp * env * gain;
    return [s * gl, s * gr];
  });
}
function mpluck(t0, f, gain, pan = 0) {
  const [gl, gr] = panGains(pan);
  mwrite(t0, 0.5, (t) => {
    const env = Math.exp(-t / 0.11) * Math.min(1, t / 0.004);
    const s = (Math.sin(2 * Math.PI * f * t) + 0.35 * Math.sin(2 * Math.PI * f * 2 * t) + 0.12 * Math.sin(2 * Math.PI * f * 3 * t)) * env * gain;
    return [s * gl, s * gr];
  });
}
function mswell(t0, dur, f0, f1, gain) {
  let lp = 0;
  let bp = 0;
  mwrite(t0, dur, (t) => {
    const k = t / dur;
    const f = f0 + (f1 - f0) * k * k;
    const fc = 2 * Math.sin((Math.PI * Math.min(f, SR * 0.4)) / SR);
    const x = rr(-1, 1);
    bp += fc * (x - lp - 1.2 * bp);
    lp += fc * bp;
    const env = Math.pow(k, 2.2) * Math.min(1, (dur - t) / 0.25) * gain;
    return [bp * env, bp * env * 0.92];
  });
}

for (const sc of SCORE) {
  const a = Math.max(0, sc.t0);
  const b = Math.min(DUR, sc.t1);
  if (b - a < 1) continue;
  // pad chords: change every 4 bars, alternate root and its fourth/fifth
  const bar = (60 / sc.bpm) * 4;
  const prog = [0, 2.0 / 3, -1 / 3, 1.0]; // I, IV, V-ish movement in root multiples (below)
  const chordRoots = [1, 4 / 3, 2 / 3, 1.5];
  let ci = 0;
  for (let t = a; t < b - 0.2; t += bar * 2, ci++) {
    const dur = Math.min(bar * 2 + 1.2, b - t + 1.0);
    const cr = sc.root * chordRoots[ci % chordRoots.length];
    const freqs = sc.chord.map((r) => cr * r);
    mpad(t - 0.6, dur, [freqs[0] * 2, freqs[1] * 2, freqs[2] * 2, freqs[3] * 2], 0.085 * sc.pad);
    void prog;
  }
  // pulse grid
  const beat = 60 / sc.bpm;
  let step = 0;
  for (let t = a + 0.2; t < b - 0.05; t += beat / 2, step++) {
    const cr = sc.root * chordRoots[Math.floor((t - a) / (bar * 2)) % chordRoots.length];
    const onBeat = step % 4 === 0; // bar of 8 eighth-notes → beat every 4 eighths
    const half = step % 4 === 2;
    if (sc.drums > 0) {
      if (onBeat) mkick(t, 0.2 * sc.drums);
      if (half) mrim(t, 0.05 * sc.drums, step % 8 === 2 ? 0.25 : -0.25);
      if (step % 8 === 0) mbass(t, beat * 1.6, cr, 0.14 * sc.drums + 0.04);
      if (step % 8 === 5) mbass(t, beat * 0.9, cr * 1.5, 0.08 * sc.drums);
    }
    // arp: chord tones stepping up in a triangle wave
    if (sc.arp > 0) {
      const pattern = [1, 1.5, 2, 1.5, 1.26, 1.5, 2, 3];
      const mult = pattern[step % 8];
      const note = cr * 4 * mult;
      const g = sc.arp * 0.055 * (step % 2 === 0 ? 1 : 0.62);
      mpluck(t, note, g, step % 2 ? 0.3 : -0.3);
    }
  }
  // air / tension bed
  if (sc.air > 0) {
    mswell(a - 1.5, Math.min(14, b - a), 180, 900, 0.02 * sc.air);
    for (let t = a + 24; t < b - 6; t += 32) mswell(t - 4, 6, 220, 1400, 0.018 * sc.air);
  }
}
// chapter transitions: a low impact + reverse swell into each chapter
for (const sc of SCORE.slice(1)) {
  mswell(sc.t0 - 2.4, 2.4, 240, 2400, 0.05);
  mkick(sc.t0, 0.3);
  mpad(sc.t0, 3.2, [sc.root * 2, sc.root * 2 * 1.5, sc.root * 4], 0.09, 0.05, 2.4);
}

/* ═════════════════════════ SFX (beat-driven) ═════════════════════════ */

const staged = () => {
  for (const b of BEATS) {
    if (b.t0 > 0.01) whoosh(b.t0 - 0.1, 0.42, 420, 1900, 1.3, 0.11, 0.15, 0.7);
  }
};

function lineReveals(b, fn) {
  const n = b.lines.length;
  b.lines.forEach((ln, i) => fn(b.t0 + 0.22 + ((b.t1 - b.t0) * 0.34 * i) / n + 0.05, i, ln));
}

function worldCues(b) {
  for (const c of b.cues || []) {
    const at = c.at;
    switch (c.k) {
      case 'riser':
        whoosh(at, 1.5, 180, 2400, 1.5, 0.18, 0, 1.5);
        pad(at, 1.8, [55, 82.5, 110], 0.05, 0.5, 0.6);
        thump(at + 1.35, 78, 40, 0.4, 0.4);
        break;
      case 'whoosh':
        whoosh(at - 0.1, 0.55, 420, 2000, 1.3, 0.13, 0.15, 0.7);
        break;
      case 'item':
        whoosh(at - 0.22, 0.3, 700, 2500, 2.4, 0.08, -0.1);
        click(at, 0.22, 1.0, -0.15);
        ping(at + 0.04, 660, 0.2, 0.055, -0.1, [[1, 1], [2, 0.3]]);
        chime(at + 0.14, 0.045, 1046, 0.15);
        break;
      case 'spark':
        ping(at, 1568, 0.3, 0.055, 0.2, [[1, 1], [2.4, 0.4]]);
        noiseBurst(at, 0.06, 5200, 2600, 4, 0.07, 0.2);
        break;
      case 'clank':
        ping(at, 220, 0.26, 0.12, 0, [[1, 1], [2.6, 0.55], [5.1, 0.3]]);
        noiseBurst(at, 0.07, 1800, 700, 2.2, 0.1, 0);
        thump(at, 150, 70, 0.18, 0.2);
        break;
      case 'impact':
        thump(at, 96, 44, 0.5, 0.4);
        noiseBurst(at, 0.12, 900, 260, 1.4, 0.14, 0);
        break;
      case 'sign':
        ping(at, 392, 0.5, 0.08, 0, [[1, 1], [2, 0.4]]);
        ping(at + 0.1, 587, 0.45, 0.06, 0.1, [[1, 1]]);
        break;
      case 'pulse':
        thump(at, 130, 62, 0.26, 0.24);
        ping(at, 587, 0.24, 0.06, 0, [[1, 1], [2, 0.3]]);
        break;
      case 'chime':
        chime(at, 0.08, 880, 0.12);
        break;
      case 'drop':
        thump(at, 70, 34, 0.45, 0.32);
        blipDown(at + 0.05, 0.1);
        break;
      case 'buzz':
        buzz(at, 0.14, 0);
        break;
      case 'thump':
        thump(at, 92, 46, 0.32, 0.3);
        break;
      case 'lever':
        noiseBurst(at, 0.05, 1400, 600, 2.6, 0.12, -0.2);
        ping(at + 0.03, 320, 0.2, 0.09, -0.2, [[1, 1], [3, 0.4]]);
        thump(at + 0.05, 150, 80, 0.12, 0.16);
        break;
      case 'tick':
        noiseBurst(at, 0.02, 3000, 1800, 2.2, 0.1, 0.15);
        ping(at, 1180, 0.1, 0.04, 0.15, [[1, 1]]);
        break;
      case 'click':
        click(at, 0.24, 1.1, 0.1);
        break;
      case 'powerdown':
        ping(at, 330, 0.4, 0.1, 0, [[1, 1], [1.5, 0.4]]);
        ping(at + 0.12, 220, 0.5, 0.09, 0, [[1, 1]]);
        whoosh(at, 0.7, 1800, 160, 1.6, 0.1, 0, 0.7);
        break;
      default:
        break;
    }
  }
}

function cuesFor(b) {
  const t = b.t0;
  const t1 = b.t1;
  switch (b.kind) {
    case 'world':
      worldCues(b);
      break;
    case 'title':
      thump(t + 0.08, 86, 40, 0.5, 0.36);
      pad(t, 2.6, [110, 164.8, 220, 329.6], 0.07, 0.2, 1.4);
      ping(t + 0.3, 440, 0.6, 0.07, 0, [[1, 1], [2, 0.4]]);
      break;
    case 'promise':
      thump(b.at.title - 0.05, 84, 40, 0.55, 0.34);
      pad(b.at.title, 5.2, [146.8, 220, 293.7, 440], 0.075, 0.4, 2.0);
      ping(b.at.title + 0.1, 587, 0.8, 0.07, -0.1, [[1, 1], [2, 0.35]]);
      chime(b.at.from, 0.05, 784, 0.15);
      whoosh(b.at.from, 1.4, 500, 2400, 1.5, 0.07, 0.2, 0.8);
      chime(b.at.to, 0.08, 1046, -0.1);
      break;
    case 'words':
      lineReveals(b, (at, i, ln) => {
        noiseBurst(at, 0.025, 2400, 1500, 1.8, 0.055, 0.1);
        if (i === b.lines.length - 1) ping(at + 0.08, 494, 0.3, 0.035, 0, [[1, 1]]);
      });
      if (b.tag) {
        chime(b.tag.at, 0.06, 880, 0);
        ping(b.tag.at, 660, 0.3, 0.05, 0.1, [[1, 1]]);
      }
      break;
    case 'chips':
      (b.items || []).forEach((it, i) => {
        const at = t + (it.at || i * 0.5);
        thump(at, it.state === 'bad' ? 120 : 140, 70, 0.16, 0.18);
        ping(at, it.state === 'bad' ? 294 : 784, 0.24, 0.06, i % 2 ? 0.2 : -0.2, [[1, 1], [2, 0.3]]);
        if (it.state === 'bad') buzz(at + 0.05, 0.07, 0);
      });
      if (b.footer) ping(b.footerAt, 392, 0.4, 0.06, 0, [[1, 1], [2, 0.35]]);
      break;
    case 'steps':
      (b.steps || []).forEach((st, i) => {
        const at = t + 0.16 + i * Math.min(1.4, (t1 - t) * 0.24);
        click(at, 0.16, 0.9 + i * 0.08, i % 2 ? 0.15 : -0.15);
        ping(at + 0.08, st.tone === 'gold' ? 784 : 587, 0.24, 0.055, 0, [[1, 1], [2, 0.3]]);
      });
      break;
    case 'compare':
      if (b.verdict) {
        thump(b.verdict.at, 100, 48, 0.3, 0.26);
        ping(b.verdict.at + 0.04, 523, 0.35, 0.06, 0, [[1, 1], [2, 0.3]]);
      }
      noiseBurst(t + 0.2, 0.2, 900, 1800, 1.6, 0.05, -0.2);
      break;
    case 'panel':
      if (b.v === 'checklist') {
        click(t + 0.3, 0.2, 1.1, 0.2);
        for (let k = 0; k < 22; k++) noiseBurst(t + 0.4 + k * 0.062, 0.014, 3000, 2000, 2.2, 0.05, 0.2);
        ping(t + 2.25, 660, 0.3, 0.06, -0.1, [[1, 1], [2, 0.3]]);
        (b.items || []).forEach((it, i) => {
          click(t + it.at, 0.18, 1 + i * 0.06, 0);
          ping(t + it.at + 0.05, 392 * Math.pow(2, (i * 2) / 12), 0.3, 0.05, i % 2 ? 0.2 : -0.2, [[1, 1]]);
        });
        // the stamp slams
        const sa = t + b.stamp.at;
        thump(sa, 92, 42, 0.4, 0.36);
        noiseBurst(sa, 0.16, 1100, 300, 1.3, 0.16, 0);
        buzz(sa + 0.06, 0.09, 0);
      } else if (b.v === 'leak') {
        thump(t + 0.12, 84, 44, 0.4, 0.28);
        click(t + 0.62, 0.2, 0.9, 0);
        (b.points || []).forEach((p, i) => {
          const at = t + p.at;
          noiseBurst(at, 0.03, 2200, 1400, 1.9, 0.055, 0.2);
          ping(at + 0.03, p.tone === 'danger' ? 311 : 587, 0.24, 0.05, 0.2, [[1, 1], [2, 0.3]]);
          if (p.tone === 'danger') buzz(at + 0.06, 0.07, 0);
        });
        const da = t + b.diag.at;
        thump(da, 110, 55, 0.3, 0.22);
        ping(da + 0.03, 440, 0.4, 0.06, -0.1, [[1, 1], [2, 0.35]]);
        const fa = t + b.fix.at;
        chime(fa, 0.06, 880, 0.1);
        ping(fa + 0.1, 659, 0.4, 0.05, 0, [[1, 1]]);
      } else if (b.v === 'versus') {
        (b.rows || []).forEach((r, i) => {
          const at = t + r.at;
          thump(at, 110, 58, 0.22, 0.24);
          noiseBurst(at, 0.08, 1400, 700, 1.8, 0.09, -0.2);
          noiseBurst(at + 0.14, 0.08, 1400, 700, 1.8, 0.09, 0.2);
          ping(at + 0.1, 330, 0.24, 0.07, 0, [[1, 1], [2.4, 0.35]]);
          thump(at + 0.1, 140, 70, 0.14, 0.12);
        });
        if (b.footer) ping(t + b.footerAt, 392, 0.4, 0.05, 0, [[1, 1]]);
      }
      break;
    case 'outro':
      chime(t + 0.2, 0.09, 659, 0.1);
      pad(t, 8, [110, 164.8, 220, 329.6, 440], 0.085, 0.5, 2.4);
      thump(t + 0.35, 96, 46, 0.45, 0.26);
      chime(t + b.at.sub, 0.07, 880, -0.1);
      ping(t + b.at.sub + 0.2, 1318, 0.5, 0.05, 0.1, [[1, 1]]);
      chime(t + b.at.bye, 0.09, 784, 0);
      break;
    default:
      break;
  }
}

staged();
for (const b of BEATS) {
  if (b.t0 >= DUR) break;
  cuesFor(b);
}

/* ───────────── balance buses against active speech ───────────── */

const VO_GAIN = 0.92;
let voActive = 0;
let voCount = 0;
for (let i = 0; i < frames; i++) {
  const m = (vo[i * 2] + vo[i * 2 + 1]) * 0.5;
  if (Math.abs(m) > 0.015) {
    voActive += m * m;
    voCount++;
  }
}
const voRms = Math.sqrt(voActive / Math.max(1, voCount));

function busRms(L, R) {
  let acc = 0;
  let n = 0;
  for (let i = 0; i < N; i++) {
    const m = (L[i] + R[i]) * 0.5;
    if (Math.abs(m) > 0.004) {
      acc += m * m;
      n++;
    }
  }
  return Math.sqrt(acc / Math.max(1, n));
}

const sfxRms = busRms(SL, SR_);
const musicRms = busRms(ML, MR);
const sfxGain = (sfxRms > 1e-6 ? (voRms * Math.pow(10, -SFX_DB_BELOW_VOICE / 20)) / sfxRms : 1) * SFX_GAIN;
const musicGain = (musicRms > 1e-6 ? (voRms * Math.pow(10, -MUSIC_DB_BELOW_VOICE / 20)) / musicRms : 1) * MUSIC_GAIN;
console.log(
  `speech RMS ${voRms.toFixed(4)} | sfx ${sfxRms.toFixed(4)} → ${sfxGain.toFixed(3)} | music ${musicRms.toFixed(4)} → ${musicGain.toFixed(3)}`,
);

/* ───────────── sidechain envelope from the voice ───────────── */

const env = new Float32Array(N);
{
  let e = 0;
  const att = 1 - Math.exp(-1 / (0.03 * SR));
  const rel = 1 - Math.exp(-1 / (0.22 * SR));
  for (let i = 0; i < N; i++) {
    const m = i < frames ? Math.abs((vo[i * 2] + vo[i * 2 + 1]) * 0.5) : 0;
    const target = Math.min(1, m * 9);
    e += (target > e ? att : rel) * (target - e);
    env[i] = e;
  }
}

/* ───────────── final mix + wav ───────────── */

const L = new Float32Array(N);
const R = new Float32Array(N);
const fadeOut = (t) => (t > DUR - 0.35 ? Math.max(0, (DUR - t) / 0.35) : 1);
for (let i = 0; i < N; i++) {
  const t = i / SR;
  const g = VO_GAIN * Math.min(1, i / (SR * 0.01)) * fadeOut(t);
  const o = i * 2;
  const vl = i < frames ? vo[o] : 0;
  const vr = i < frames ? vo[o + 1] : 0;
  const duckM = 1 - DUCK * env[i];
  const duckS = 1 - DUCK * 0.55 * env[i];
  L[i] = vl * g + SL[i] * sfxGain * duckS + ML[i] * musicGain * duckM;
  R[i] = vr * g + SR_[i] * sfxGain * duckS + MR[i] * musicGain * duckM;
}

let peak = 0;
for (let i = 0; i < N; i++) {
  const t = i / SR;
  const end = t > DUR - 0.08 ? Math.max(0, (DUR - t) / 0.08) : 1;
  L[i] = Math.tanh(L[i] * 1.08) * end;
  R[i] = Math.tanh(R[i] * 1.08) * end;
  const a = Math.max(Math.abs(L[i]), Math.abs(R[i]));
  if (a > peak) peak = a;
}
const norm = 0.94 / Math.max(peak, 1e-6);

const wav = Buffer.alloc(44 + N * 4);
wav.write('RIFF', 0);
wav.writeUInt32LE(36 + N * 4, 4);
wav.write('WAVEfmt ', 8);
wav.writeUInt32LE(16, 16);
wav.writeUInt16LE(1, 20);
wav.writeUInt16LE(2, 22);
wav.writeUInt32LE(SR, 24);
wav.writeUInt32LE(SR * 4, 28);
wav.writeUInt16LE(4, 32);
wav.writeUInt16LE(16, 34);
wav.write('data', 36);
wav.writeUInt32LE(N * 4, 40);
for (let i = 0; i < N; i++) {
  wav.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(L[i] * norm * 32767))), 44 + i * 4);
  wav.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(R[i] * norm * 32767))), 46 + i * 4);
}
const wavFile = path.join(TMP, 'mix.wav');
fs.writeFileSync(wavFile, wav);
run(['-v', 'error', '-y', '-i', wavFile, '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', OUT]);
fs.rmSync(wavFile);
console.log(`mix -> ${path.relative(ROOT, OUT)}  (${(fs.statSync(OUT).size / 1024 / 1024).toFixed(1)} MB, ${DUR.toFixed(1)} s, peak ${peak.toFixed(2)})`);
