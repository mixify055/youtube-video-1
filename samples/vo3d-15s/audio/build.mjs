/**
 * Builds samples/vo3d-15s/audio/sample-mix.m4a:
 * the first 16.3 s of the ElevenLabs voiceover + synthesized sound design
 * (ticks, clicks, whooshes, chimes, coin clinks) hit-synced to the visuals.
 *
 *   node samples/vo3d-15s/audio/build.mjs
 */

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import ffmpegBin from '@ffmpeg-installer/ffmpeg';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../../..');
const VO = path.join(ROOT, 'assets/audio/sample-vo.mp3');
const OUT = path.join(HERE, 'sample-mix.m4a');
const TMP = path.join(HERE, '.mix');

const SR = 48000;
const DUR = 16.3;
const N = Math.round(SR * DUR);
const FF = ffmpegBin.path;

/* cue sheet — mirrors samples/vo3d-15s/src/main.js */
const TL = {
  cdStart: 0.2, cdSlot: 0.45, cdEnd: 2.45,
  s2: 3.05, opened: 4.44, dive: 5.95, s3: 6.35,
  type: [[6.5, 6.93], [7.0, 7.45], [7.5, 7.93]],
  send: 7.99, morph: 8.08, appear: 10.26, s4: 12.35,
  rich: 14.46, tuesday: 15.0,
};
const LINES = ['Build me a SaaS dashboard,', 'dark mode, live revenue charts,', 'and make it feel expensive.'];

let seed = 20261227;
const rnd = () => {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 4294967296;
};
const rr = (a, b) => a + (b - a) * rnd();

function run(args, maxBuffer = 1024 * 1024) {
  return execFileSync(FF, args, { stdio: ['ignore', 'pipe', 'inherit'], maxBuffer });
}

/* ───────────── voiceover ───────────── */

fs.mkdirSync(TMP, { recursive: true });
const voRaw = run(['-v', 'error', '-i', VO, '-t', String(DUR), '-f', 'f32le', '-ac', '2', '-ar', String(SR), '-'], 64 * 1024 * 1024);
const vo = new Float32Array(voRaw.buffer, voRaw.byteOffset, voRaw.length / 4);
const L = new Float32Array(N);
const R = new Float32Array(N);

/* vo with a short fade-out so the clip ends cleanly */
const fadeOut = (i) => {
  const t = i / SR;
  return t > DUR - 0.22 ? Math.max(0, (DUR - t) / 0.22) : 1;
};
const fadeIn = (i) => Math.min(1, i / (SR * 0.01));
for (let i = 0; i < N; i++) {
  const o = Math.min(i * 2, vo.length - 2);
  const g = 0.92 * fadeIn(i) * fadeOut(i);
  L[i] += (vo[o] || 0) * g;
  R[i] += (vo[o + 1] || 0) * g;
}

/* ───────────── tiny synth toolkit ───────────── */

function write(t0, dur, fn) {
  const i0 = Math.max(0, Math.round(t0 * SR));
  const i1 = Math.min(N, Math.round((t0 + dur) * SR));
  for (let i = i0; i < i1; i++) {
    const t = (i - i0) / SR;
    const [l, r] = fn(t, dur);
    L[i] += l;
    R[i] += r;
  }
}
const panGains = (p) => [Math.cos(((p + 1) * Math.PI) / 4), Math.sin(((p + 1) * Math.PI) / 4)];

/* decaying sine partial with optional inharmonic overtone */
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

/* band-passed noise sweep (one-pole state-variable filter) */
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
    // SVF (Chamberlin)
    bp += fc * (x - lp - damp * bp);
    lp += fc * bp;
    const env = Math.pow(Math.sin(Math.PI * Math.min(1, k)), 1.6) * Math.min(1, t / 0.015);
    const s = bp * env * gain;
    return [s * gl, s * gr];
  });
}

function noiseBurst(t0, dur, fc, fcEnd, q, gain, pan = 0) {
  whoosh(t0, dur, fc, fcEnd, q, gain, pan, 0.6);
}

/* soft UI click: two micro ticks */
function click(t0, gain = 0.5, pitch = 1, pan = 0) {
  noiseBurst(t0, 0.02, 2400 * pitch, 1400 * pitch, 1.6, gain * 0.9, pan);
  ping(t0 + 0.004, 1900 * pitch, 0.09, gain * 0.35, pan, [[1, 1], [2.2, 0.4]]);
  thump(t0, 220, 120, 0.08, gain * 0.25);
}

/* mechanical flip tick for the countdown cards */
function flipTick(t0, gain = 0.42, pitch = 1) {
  noiseBurst(t0, 0.03, 1700 * pitch, 900 * pitch, 2.2, gain, rr(-0.2, 0.2));
  ping(t0 + 0.003, 430 * pitch, 0.14, gain * 0.55, 0, [[1, 1], [2.4, 0.35]]);
  thump(t0, 150, 80, 0.12, gain * 0.5);
}

/* metallic coin clink */
function clink(t0, gain, pan) {
  const f = rr(2300, 5200);
  ping(t0, f, rr(0.16, 0.34), gain, pan, [[1, 1], [2.76, 0.5], [5.4, 0.22]]);
  noiseBurst(t0, 0.03, f * 1.6, f * 0.9, 3.5, gain * 0.4, pan);
}

/* soft sustained chord pad */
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

/* ───────────── sound design ───────────── */

/* low drone under the whole piece */
pad(0.0, 3.1, [55, 82.5, 110], 0.05, 0.6, 0.5);
pad(TL.s2, 3.3, [49, 73.5, 98], 0.045, 0.4, 0.6);
pad(TL.s3, 6.05, [42, 63, 84], 0.05, 0.4, 0.9);
pad(TL.s4, 3.95, [36.7, 55, 73.4, 110], 0.055, 0.3, 1.4);

/* 05 · countdown: five flips, then the completion chime */
for (let i = 0; i < 5; i++) flipTick(TL.cdStart + i * TL.cdSlot + 0.02, 0.4, 1 + i * 0.045);
ping(TL.cdEnd, 784, 0.5, 0.2, 0, [[1, 1], [2, 0.35], [3, 0.12]]);
ping(TL.cdEnd + 0.02, 1175, 0.45, 0.12, 0);
thump(TL.cdEnd, 95, 48, 0.34, 0.5);
whoosh(TL.cdEnd + 0.02, 0.5, 3200, 400, 0.8, 0.3, 0, 0.7);

/* cut into the AI coding tool window */
whoosh(TL.s2 - 0.1, 0.5, 420, 2800, 1.1, 0.34, -0.3, 0.55);
thump(TL.s2, 82, 46, 0.26, 0.34);
whoosh(TL.s2 + 0.15, 0.75, 2500, 620, 1.2, 0.16, 0.35, 0.7);
ping(TL.s2 + 0.2, 1318, 0.3, 0.06, 0.4, [[1, 1], [2, 0.3]]);

/* cursor click on the prompt bar at "opened" */
click(TL.opened, 0.42, 1.0, 0.15);
ping(TL.opened + 0.05, 880, 0.22, 0.07, 0.15, [[1, 1], [1.5, 0.4]]);
noiseBurst(TL.opened + 0.02, 0.22, 1200, 3200, 2.2, 0.06, 0.1);

/* dive into the prompt field */
whoosh(TL.dive, 0.42, 300, 2600, 1.3, 0.32, 0, 1.8);
thump(TL.s3, 88, 50, 0.2, 0.3);

/* typing: one key tick per revealed character */
for (let l = 0; l < 3; l++) {
  const [a, b] = TL.type[l];
  const n = LINES[l].length;
  for (let c = 0; c < n; c++) {
    const t = a + ((c + 0.5) / n) * (b - a);
    const p = rr(0.85, 1.25);
    noiseBurst(t, 0.018, 2100 * p, 1300 * p, 1.8, 0.16 + rr(-0.03, 0.03), rr(-0.25, 0.25));
    ping(t + 0.002, 540 * p, 0.05, 0.05, rr(-0.2, 0.2), [[1, 1]]);
  }
}

/* send click + energy riser into the particle cloud */
click(TL.send, 0.5, 0.92, 0.2);
whoosh(TL.send - 0.02, 0.68, 420, 4200, 1.5, 0.26, 0, 2.2);
thump(TL.morph, 76, 44, 0.3, 0.4);

/* particles: rising shimmer pings from the send click into the reveal */
for (let i = 0; i < 46; i++) {
  const k = i / 45;
  const t = TL.morph - 0.02 + Math.pow(k, 0.85) * 2.2;
  ping(t, rr(1400, 4200) * (1 + k * 0.4), rr(0.1, 0.26), 0.028 + k * 0.022, rr(-0.8, 0.8), [[1, 1], [2.1, 0.35]]);
}
whoosh(TL.morph, 2.1, 900, 5200, 2.2, 0.1, 0, 1.6);

/* "dashboard appear out of thin air" */
thump(TL.appear, 70, 40, 0.42, 0.62);
whoosh(TL.appear - 0.32, 0.55, 5200, 900, 1.4, 0.3, 0, 0.55);
pad(TL.appear, 1.9, [220, 329.63, 440, 554.37], 0.11, 0.03, 1.2);
ping(TL.appear, 880, 0.75, 0.13, -0.25, [[1, 1], [2, 0.4], [3, 0.16]]);
ping(TL.appear + 0.05, 1318.5, 0.7, 0.1, 0.3, [[1, 1], [2, 0.35]]);
ping(TL.appear + 0.1, 1760, 0.6, 0.07, 0, [[1, 1]]);

/* chart drawing ticks + satellite flip-ins */
for (let i = 0; i < 7; i++) {
  ping(TL.appear + 0.35 + i * 0.19, 2400 + i * 170, 0.06, 0.03, rr(-0.4, 0.4), [[1, 1]]);
}
noiseBurst(TL.appear + 0.22, 0.16, 1400, 3600, 2.0, 0.12, -0.6);
noiseBurst(TL.appear + 0.52, 0.16, 1600, 4200, 2.0, 0.12, 0.6);
ping(TL.appear + 0.28, 990, 0.3, 0.07, -0.6, [[1, 1], [1.5, 0.35]]);
ping(TL.appear + 0.58, 1175, 0.3, 0.07, 0.6, [[1, 1], [1.5, 0.35]]);

/* cut into the payoff */
whoosh(TL.s4 - 0.12, 0.55, 360, 2400, 1.1, 0.36, 0.25, 0.6);
thump(TL.s4, 72, 40, 0.4, 0.52);
pad(TL.s4, 3.9, [146.8, 220, 293.7, 370, 440], 0.085, 0.5, 1.5);

/* coin rain: scattered metallic clinks, densifying toward "rich" */
for (let i = 0; i < 40; i++) {
  const k = Math.pow(i / 39, 0.8);
  const t = 12.45 + k * 3.3;
  clink(t, 0.09 + k * 0.1, rr(-0.85, 0.85));
}
whoosh(12.5, 2.4, 6000, 3200, 2.5, 0.07, 0, 1);

/* "rich": burst + rising curve sweep */
thump(TL.rich, 90, 42, 0.4, 0.6);
whoosh(TL.rich, 0.95, 280, 1900, 2.0, 0.3, 0.1, 1.7);
ping(TL.rich + 0.02, 587.3, 0.6, 0.12, -0.2, [[1, 1], [2, 0.4]]);
ping(TL.rich + 0.02, 880, 0.6, 0.09, 0.2, [[1, 1], [2, 0.35]]);

/* "Tuesday?": the day tile flips to gold — bright cha-ching */
ping(TL.tuesday, 1568, 0.9, 0.2, -0.15, [[1, 1], [2, 0.55], [3, 0.25], [4.2, 0.12]]);
ping(TL.tuesday + 0.09, 2093, 0.85, 0.16, 0.2, [[1, 1], [2, 0.5], [3, 0.2]]);
ping(TL.tuesday + 0.19, 2637, 0.8, 0.12, 0, [[1, 1], [2, 0.45]]);
thump(TL.tuesday, 110, 48, 0.36, 0.5);
noiseBurst(TL.tuesday, 0.5, 5200, 9000, 3.0, 0.14, 0);
whoosh(TL.tuesday + 0.02, 0.8, 900, 5200, 1.6, 0.14, 0, 0.6);

/* tail: coin clinks settle + soft shimmer, then air out */
for (let i = 0; i < 10; i++) clink(15.25 + i * 0.09, 0.07 - i * 0.004, rr(-0.8, 0.8));
pad(15.15, 1.15, [146.8, 220, 293.7, 440, 523.3], 0.085, 0.3, 0.9);
whoosh(15.9, 0.42, 4200, 600, 1.0, 0.1, 0, 0.8);

/* ───────────── master ───────────── */

let peak = 0;
for (let i = 0; i < N; i++) {
  const t = i / SR;
  // final clip fade so the render ends without a click
  const end = t > DUR - 0.06 ? (DUR - t) / 0.06 : 1;
  L[i] = Math.tanh(L[i] * 1.15) * end;
  R[i] = Math.tanh(R[i] * 1.15) * end;
  peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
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
console.log(`mix -> ${path.relative(ROOT, OUT)}  (${(fs.statSync(OUT).size / 1024).toFixed(0)} KB, peak ${peak.toFixed(2)})`);
