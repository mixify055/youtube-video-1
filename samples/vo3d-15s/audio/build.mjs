/**
 * Builds the soundtrack for the full voiceover (10:23):
 * the complete ElevenLabs VO + synthesized sound design hit-synced to the
 * beat sheet in src/script.js.
 *
 *   node samples/vo3d-15s/audio/build.mjs              # full film → audio/full-mix.m4a
 *   node samples/vo3d-15s/audio/build.mjs --cut 16.3   # cold open only → audio/sample-mix.m4a
 *
 * The SFX bus is measured against the voice and mixed ~9 dB under active
 * speech so effects sit behind the narrator instead of on top of him.
 */

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import ffmpegBin from '@ffmpeg-installer/ffmpeg';
import { BEATS, DURATION, INTRO } from '../src/script.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../../..');
const VO = path.join(ROOT, 'assets/audio/sample-vo.mp3');
const TMP = path.join(HERE, '.mix');
const FF = ffmpegBin.path;

const argv = process.argv.slice(2);
const flag = (name, fallback) => {
  const i = argv.indexOf(`--${name}`);
  return i === -1 ? fallback : argv[i + 1];
};
const CUT = flag('cut', null);
const DUR = CUT ? Number(CUT) : DURATION;
const OUT = path.join(HERE, CUT ? 'sample-mix.m4a' : 'full-mix.m4a');

const SR = 48000;
const N = Math.round(SR * DUR);
const SFX_DB_BELOW_VOICE = 9; // how far the SFX bus sits under active speech

let seed = 20261227;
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
run(['-v', 'error', '-y', '-i', VO, '-t', String(DUR), '-f', 'f32le', '-ac', '2', '-ar', String(SR), raw], 64 * 1024 * 1024);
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

function noiseBurst(t0, dur, fc, fcEnd, q, gain, pan = 0) {
  whoosh(t0, dur, fc, fcEnd, q, gain, pan, 0.6);
}

function click(t0, gain = 0.5, pitch = 1, pan = 0) {
  noiseBurst(t0, 0.02, 2400 * pitch, 1400 * pitch, 1.6, gain * 0.9, pan);
  ping(t0 + 0.004, 1900 * pitch, 0.09, gain * 0.35, pan, [[1, 1], [2.2, 0.4]]);
  thump(t0, 220, 120, 0.08, gain * 0.25);
}

function flipTick(t0, gain = 0.42, pitch = 1) {
  noiseBurst(t0, 0.03, 1700 * pitch, 900 * pitch, 2.2, gain, rr(-0.2, 0.2));
  ping(t0 + 0.003, 430 * pitch, 0.14, gain * 0.55, 0, [[1, 1], [2.4, 0.35]]);
  thump(t0, 150, 80, 0.12, gain * 0.5);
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

/** short descending "denied" blip */
function blipDown(t0, gain = 0.16, pan = 0) {
  ping(t0, 440, 0.14, gain, pan, [[1, 1]]);
  ping(t0 + 0.08, 311, 0.18, gain, pan, [[1, 1]]);
}
/** bright 3-note chime */
function chime(t0, gain = 0.1, root = 880, pan = 0) {
  ping(t0, root, 0.55, gain, pan * 0.5 - 0.15, [[1, 1], [2, 0.35]]);
  ping(t0 + 0.06, root * 1.5, 0.5, gain * 0.85, pan * 0.5 + 0.2, [[1, 1], [2, 0.3]]);
  ping(t0 + 0.12, root * 2, 0.45, gain * 0.7, pan * 0.5, [[1, 1]]);
}
/** low two-tone error buzz */
function buzz(t0, gain = 0.18, pan = 0) {
  ping(t0, 196, 0.16, gain, pan, [[1, 1], [3, 0.3]]);
  ping(t0 + 0.1, 147, 0.22, gain * 0.95, pan, [[1, 1], [2.7, 0.3]]);
  thump(t0, 120, 60, 0.14, gain * 0.7);
}
function tickRun(t0, t1, every, gain, pitch = 1) {
  for (let t = t0; t < t1; t += every) noiseBurst(t, 0.02, 2600 * pitch, 1500 * pitch, 1.8, gain * rr(0.8, 1.1), rr(-0.35, 0.35));
}

/* ───────────── cold open cues (0 – 16.3 s) ───────────── */

const TL = INTRO;
const cdEnd = 0.2 + 0.45 * 5;
const LINES = ['Build me a SaaS dashboard,', 'dark mode, live revenue charts,', 'and make it feel expensive.'];

pad(0.0, 3.1, [55, 82.5, 110], 0.05, 0.6, 0.5);
pad(TL.s2, 3.3, [49, 73.5, 98], 0.045, 0.4, 0.6);
pad(TL.s3, 6.05, [42, 63, 84], 0.05, 0.4, 0.9);
pad(TL.s4, 3.95, [36.7, 55, 73.4, 110], 0.055, 0.3, 1.4);

for (let i = 0; i < 5; i++) flipTick(0.2 + i * 0.45 + 0.02, 0.4, 1 + i * 0.045);
ping(cdEnd, 784, 0.5, 0.2, 0, [[1, 1], [2, 0.35], [3, 0.12]]);
ping(cdEnd + 0.02, 1175, 0.45, 0.12, 0);
thump(cdEnd, 95, 48, 0.34, 0.5);
whoosh(cdEnd + 0.02, 0.5, 3200, 400, 0.8, 0.3, 0, 0.7);

whoosh(TL.s2 - 0.1, 0.5, 420, 2800, 1.1, 0.34, -0.3, 0.55);
thump(TL.s2, 82, 46, 0.26, 0.34);
whoosh(TL.s2 + 0.15, 0.75, 2500, 620, 1.2, 0.16, 0.35, 0.7);
ping(TL.s2 + 0.2, 1318, 0.3, 0.06, 0.4, [[1, 1], [2, 0.3]]);

click(TL.opened, 0.42, 1.0, 0.15);
ping(TL.opened + 0.05, 880, 0.22, 0.07, 0.15, [[1, 1], [1.5, 0.4]]);
noiseBurst(TL.opened + 0.02, 0.22, 1200, 3200, 2.2, 0.06, 0.1);

whoosh(TL.s3 - 0.1, 0.42, 300, 2600, 1.3, 0.32, 0, 1.8);
thump(TL.s3, 88, 50, 0.2, 0.3);

for (let l = 0; l < 3; l++) {
  const [a, b] = TL[`type${l + 1}`];
  const n = LINES[l].length;
  for (let c = 0; c < n; c++) {
    const t = a + ((c + 0.5) / n) * (b - a);
    const p = rr(0.85, 1.25);
    noiseBurst(t, 0.018, 2100 * p, 1300 * p, 1.8, 0.16 + rr(-0.03, 0.03), rr(-0.25, 0.25));
    ping(t + 0.002, 540 * p, 0.05, 0.05, rr(-0.2, 0.2), [[1, 1]]);
  }
}

click(TL.send, 0.5, 0.92, 0.2);
whoosh(TL.send - 0.02, 0.68, 420, 4200, 1.5, 0.26, 0, 2.2);
thump(TL.morph, 76, 44, 0.3, 0.4);

for (let i = 0; i < 46; i++) {
  const k = i / 45;
  const t = TL.morph - 0.02 + Math.pow(k, 0.85) * 2.2;
  ping(t, rr(1400, 4200) * (1 + k * 0.4), rr(0.1, 0.26), 0.028 + k * 0.022, rr(-0.8, 0.8), [[1, 1], [2.1, 0.35]]);
}
whoosh(TL.morph, 2.1, 900, 5200, 2.2, 0.1, 0, 1.6);

thump(TL.appear, 70, 40, 0.42, 0.62);
whoosh(TL.appear - 0.32, 0.55, 5200, 900, 1.4, 0.3, 0, 0.55);
pad(TL.appear, 1.9, [220, 329.63, 440, 554.37], 0.11, 0.03, 1.2);
ping(TL.appear, 880, 0.75, 0.13, -0.25, [[1, 1], [2, 0.4], [3, 0.16]]);
ping(TL.appear + 0.05, 1318.5, 0.7, 0.1, 0.3, [[1, 1], [2, 0.35]]);
ping(TL.appear + 0.1, 1760, 0.6, 0.07, 0, [[1, 1]]);

for (let i = 0; i < 7; i++) ping(TL.appear + 0.35 + i * 0.19, 2400 + i * 170, 0.06, 0.03, rr(-0.4, 0.4), [[1, 1]]);
noiseBurst(TL.appear + 0.22, 0.16, 1400, 3600, 2.0, 0.12, -0.6);
noiseBurst(TL.appear + 0.52, 0.16, 1600, 4200, 2.0, 0.12, 0.6);
ping(TL.appear + 0.28, 990, 0.3, 0.07, -0.6, [[1, 1], [1.5, 0.35]]);
ping(TL.appear + 0.58, 1175, 0.3, 0.07, 0.6, [[1, 1], [1.5, 0.35]]);

whoosh(TL.s4 - 0.12, 0.55, 360, 2400, 1.1, 0.36, 0.25, 0.6);
thump(TL.s4, 72, 40, 0.4, 0.52);
pad(TL.s4, 3.9, [146.8, 220, 293.7, 370, 440], 0.085, 0.5, 1.5);

for (let i = 0; i < 40; i++) {
  const k = Math.pow(i / 39, 0.8);
  clink(12.45 + k * 3.3, 0.09 + k * 0.1, rr(-0.85, 0.85));
}
whoosh(12.5, 2.4, 6000, 3200, 2.5, 0.07, 0, 1);

thump(TL.rich, 90, 42, 0.4, 0.6);
whoosh(TL.rich, 0.95, 280, 1900, 2.0, 0.3, 0.1, 1.7);
ping(TL.rich + 0.02, 587.3, 0.6, 0.12, -0.2, [[1, 1], [2, 0.4]]);
ping(TL.rich + 0.02, 880, 0.6, 0.09, 0.2, [[1, 1], [2, 0.35]]);

ping(TL.tuesday, 1568, 0.9, 0.2, -0.15, [[1, 1], [2, 0.55], [3, 0.25], [4.2, 0.12]]);
ping(TL.tuesday + 0.09, 2093, 0.85, 0.16, 0.2, [[1, 1], [2, 0.5], [3, 0.2]]);
ping(TL.tuesday + 0.19, 2637, 0.8, 0.12, 0, [[1, 1], [2, 0.45]]);
thump(TL.tuesday, 110, 48, 0.36, 0.5);
noiseBurst(TL.tuesday, 0.5, 5200, 9000, 3.0, 0.14, 0);
whoosh(TL.tuesday + 0.02, 0.8, 900, 5200, 1.6, 0.14, 0, 0.6);

for (let i = 0; i < 10; i++) clink(15.25 + i * 0.09, 0.07 - i * 0.004, rr(-0.8, 0.8));
pad(15.15, 1.15, [146.8, 220, 293.7, 440, 523.3], 0.085, 0.3, 0.9);
whoosh(15.9, 0.42, 4200, 600, 1.0, 0.1, 0, 0.8);

/* ───────────── beat cues for the full film ───────────── */

const staged = () => {
  // every beat after the cold open gets a soft transition breath
  for (const b of BEATS) {
    if (b.kind === 'intro' || b.t0 < INTRO.end - 0.01) continue;
    whoosh(b.t0 - 0.1, 0.42, 420, 1900, 1.3, 0.13, 0.15, 0.7);
  }
};

function lineReveals(b, fn) {
  const n = b.lines.length;
  b.lines.forEach((ln, i) => fn(b.t0 + 0.22 + ((b.t1 - b.t0) * 0.34 * i) / n + 0.05, i, ln));
}

function cuesFor(b) {
  const dur = b.t1 - b.t0;
  switch (b.kind) {
    case 'title': {
      thump(b.t0, 84, 40, 0.55, 0.55);
      whoosh(b.t0 - 0.12, 0.8, 260, 3600, 1.4, 0.26, 0, 1.4);
      pad(b.t0, Math.min(3.6, dur), [110, 164.8, 220, 293.7], 0.085, 0.12, 0.9);
      ping(b.t0 + 0.02, 220, 1.0, 0.14, 0, [[1, 1], [2, 0.4]]);
      ping(b.t0 + 0.12, 329.6, 0.8, 0.08, 0.3, [[1, 1], [2, 0.3]]);
      break;
    }
    case 'words': {
      lineReveals(b, (t, i) => ping(t, 660 * Math.pow(1.122, i), 0.18, 0.055, i % 2 ? 0.25 : -0.25, [[1, 1], [2, 0.3]]));
      b.lines.forEach((ln, i) => {
        if (ln.strike) {
          whoosh(b.t0 + 1.1, 0.36, 2000, 380, 2.2, 0.15, 0, 0.8);
          thump(b.t0 + 1.45, 130, 55, 0.24, 0.34);
          blipDown(b.t0 + 1.5, 0.11, 0.2);
        }
      });
      if (b.tag) {
        thump(b.tag.at, 100, 46, 0.3, 0.38);
        ping(b.tag.at, 523.3, 0.34, 0.1, -0.1, [[1, 1], [2, 0.35]]);
        whoosh(b.tag.at - 0.16, 0.3, 700, 2600, 2.4, 0.1, -0.1);
      }
      if (b.after) click(b.after.at, 0.2, 0.85);
      break;
    }
    case 'chips': {
      b.items.forEach((it, i) => {
        const t = b.t0 + (it.at || 0);
        click(t, 0.22, 0.95 + (i % 3) * 0.06, i % 2 ? 0.3 : -0.3);
        ping(t + 0.03, 520 + i * 40, 0.16, 0.05, i % 2 ? 0.3 : -0.3, [[1, 1]]);
        if (it.state === 'strike') {
          whoosh(t + 0.62, 0.45, 1700, 320, 2.3, 0.13, 0);
          blipDown(t + 1.08, 0.1, 0);
        }
        if (it.state === 'ok') ping(t + 0.5, 880, 0.22, 0.06, 0, [[1, 1], [2, 0.3]]);
      });
      if (b.footer) click(b.footerAt ?? b.t0 + 1.5, 0.16, 0.9);
      break;
    }
    case 'stats': {
      const n = b.stats.length;
      for (let i = 0; i < 5; i++) click(b.t0 + 0.45 + i * 0.16, 0.13, 1.1 + i * 0.05, -0.3 + i * 0.12);
      thump(b.t0 + 1.22, 96, 46, 0.34, 0.42);
      ping(b.t0 + 1.22, b.danger ? 233 : 466, 0.5, 0.1, 0, [[1, 1], [2, 0.35]]);
      if (b.danger) blipDown(b.t0 + 1.26, 0.12, 0);
      if (b.footer) click(b.footerAt ?? b.t0 + 2, 0.16, 0.85);
      void n;
      break;
    }
    case 'bars': {
      const rowAt = b.t0 + 0.4;
      whoosh(rowAt, 1.0, 320, 1100, 2.4, 0.1, 0, 0.8);
      b.rows.forEach((r, i) => {
        const t = rowAt + 1.0 + i * 0.35;
        thump(t, b.danger || r.tone === 'danger' ? 110 : 140, 60, 0.2, 0.3);
        ping(t, b.danger || r.tone === 'danger' ? 247 : 660, 0.26, 0.09, 0, [[1, 1], [2, 0.3]]);
        if (b.danger || r.tone === 'danger') buzz(t + 0.06, 0.1, 0);
      });
      if (b.footer) click(b.footerAt ?? b.t0 + 2, 0.16, 0.85);
      break;
    }
    case 'steps': {
      const n = b.steps.length;
      b.steps.forEach((st, i) => {
        const t = b.t0 + 0.3 + i * Math.min(0.55, (dur * 0.45) / n);
        click(t + 0.05, 0.22, 0.9 + i * 0.08, n > 2 ? -0.4 + (0.8 * i) / (n - 1) : i ? 0.3 : -0.3);
        ping(t + 0.1, st.tone === 'gold' ? 784 : 587, 0.24, 0.065, 0, [[1, 1], [2, 0.3]]);
      });
      break;
    }
    case 'loop': {
      const laps = b.laps || 2;
      const period = dur / laps;
      for (let k = 0; k < laps * 2; k++) {
        whoosh(b.t0 + (k * period) / 2, period * 0.46, 520, 1500, 2.6, 0.065, k % 2 ? 0.4 : -0.4, 1.1);
      }
      click(b.t0 + 0.3, 0.16, 0.9);
      if (b.center2) {
        whoosh(b.center2At - 0.12, 0.55, 280, 2200, 1.5, 0.2, 0);
        thump(b.center2At, 92, 44, 0.34, 0.4);
        buzz(b.center2At + 0.1, 0.1, 0);
      }
      break;
    }
    case 'stack': {
      b.tiles.forEach((tl, i) => {
        thump(tl.at, 140, 58, 0.2, 0.4);
        noiseBurst(tl.at, 0.06, 1000, 520, 2.0, 0.15, i % 2 ? 0.25 : -0.25);
        ping(tl.at + 0.02, 392 * Math.pow(1.08, i), 0.18, 0.05, 0, [[1, 1]]);
      });
      if (b.wobble) for (let k = 0; k < Math.floor(dur * 2); k++) noiseBurst(b.t0 + 0.4 + k * 0.5, 0.02, 2300, 1900, 4.0, 0.055, k % 2 ? 0.5 : -0.5);
      if (b.footer) click(b.footerAt ?? b.t0 + 2, 0.17, 0.85);
      break;
    }
    case 'diagram': {
      b.nodes.forEach((n, i) => {
        const t = (n.at ?? b.t0 + 0.15) + 0.08;
        ping(t, 494 * Math.pow(1.06, i), 0.22, 0.06, -0.4 + (0.8 * i) / Math.max(1, b.nodes.length - 1), [[1, 1], [2, 0.3]]);
        if (n.rewriteAt) {
          whoosh(n.rewriteAt - 0.1, 0.42, 2400, 480, 1.6, 0.2, 0);
          thump(n.rewriteAt, 120, 50, 0.24, 0.34);
          buzz(n.rewriteAt + 0.06, 0.11, 0);
        }
      });
      b.wires.forEach((w, i) => {
        if (w.breakAt) {
          noiseBurst(w.breakAt, 0.16, 3800, 600, 0.9, 0.3, 0.2);
          thump(w.breakAt, 150, 48, 0.3, 0.4);
          blipDown(w.breakAt + 0.05, 0.14, 0.2);
        } else if (!w.dim) {
          const pan = -0.35 + (0.7 * i) / Math.max(1, b.wires.length - 1);
          whoosh(w.at, 0.42, 700, 2300, 2.2, 0.075, pan);
        }
        if (w.pulse) {
          for (let k = 0; k < 4; k++) {
            const t = w.pulse[0] + ((w.pulse[1] - w.pulse[0]) * k) / 4;
            ping(t, 660 * Math.pow(1.18, k), 0.2, 0.06, -0.35 + (0.7 * i) / Math.max(1, b.wires.length - 1), [[1, 1], [2, 0.3]]);
          }
          ping(w.pulse[1], 1046, 0.36, 0.085, 0.1, [[1, 1], [2, 0.3]]);
        }
      });
      (b.chips || []).forEach((c) => {
        click(c.at, 0.2, c.tone === 'danger' ? 0.8 : 0.95, 0.2);
        if (c.tone === 'danger') blipDown(c.at + 0.05, 0.09, 0.2);
      });
      if (b.footer) click(b.footerAt ?? b.t0 + 3, 0.15, 0.9);
      break;
    }
    case 'compare': {
      click(b.t0 + 0.2, 0.2, 0.9, -0.35);
      click(b.t0 + 0.36, 0.2, 1.0, 0.35);
      b.left.items.forEach((_, i) => click(b.t0 + 0.65 + i * 0.42, 0.12, 1.05, -0.3));
      b.right.items.forEach((_, i) => click(b.t0 + 0.81 + i * 0.42, 0.12, 1.12, 0.3));
      if (b.verdict) {
        thump(b.verdict.at, 100, 50, 0.3, 0.4);
        chime(b.verdict.at, 0.075, 698.5, 0);
      }
      break;
    }
    case 'brand': {
      if (b.mode === 'mini') {
        chime(b.t0 + 0.12, 0.1, 880, 0);
        pad(b.t0 + 0.1, Math.min(3.2, dur), [220, 329.6, 440], 0.07, 0.15, 0.9);
        ping(b.t0 + 1.05, 660, 0.3, 0.07, 0, [[1, 1]]);
        ping(b.t0 + 1.3, 494, 0.34, 0.07, 0, [[1, 1]]);
      } else {
        chime(b.t0 + 0.15, 0.11, 880, 0);
        pad(b.t0 + 0.1, Math.min(4.2, dur), [220, 329.6, 440, 554.4], 0.08, 0.2, 1.0);
        whoosh(b.t0 + 1.2, 2.0, 600, 2600, 2.6, 0.06, 0, 1);
        tickRun(b.t0 + 1.6, b.t0 + 3.2, 0.08, 0.07, 1.1);
        whoosh(b.t0 + 3.4, 2.2, 2000, 240, 0.8, 0.18, 0, 0.85);
        thump(b.t0 + 5.6, 90, 40, 0.5, 0.42);
        noiseBurst(b.t0 + 5.6, 0.3, 900, 300, 0.8, 0.26, 0);
        blipDown(b.t0 + 5.7, 0.1, 0);
      }
      break;
    }
    case 'panel': {
      const v = b.v;
      if (v === 'checkout') {
        click(b.tPrompt, 0.22, 1.0, -0.35);
        click(b.tAsk, 0.2, 1.25, -0.2);
        ping(b.tAsk + 0.06, 988, 0.18, 0.06, -0.2, [[1, 1]]);
        click(b.tAi, 0.2, 0.9, 0.35);
        tickRun(b.tAi + 0.25, b.tAi + 1.5, 0.085, 0.1, 1.05);
        chime(b.tDone, 0.085, 988, 0.25);
        whoosh(b.tRefresh, 0.85, 1500, 800, 3.2, 0.13, 0.3, 0.55);
        for (let k = 0; k < 3; k++) click(b.tRefresh + 0.16 + k * 0.24, 0.13, 1.15, 0.3);
        thump(b.tMiss, 120, 50, 0.26, 0.36);
        blipDown(b.tMiss + 0.03, 0.13, 0.3);
      } else if (v === 'login') {
        pad(b.t0 + 0.1, 2.0, [261.6, 329.6, 392], 0.07, 0.2, 0.7);
        click(b.t0 + 0.3, 0.15, 0.95);
        whoosh(b.tVanish - 0.08, 0.55, 2600, 240, 0.9, 0.28, 0, 0.85);
        noiseBurst(b.tVanish, 0.35, 5200, 600, 0.7, 0.3, 0);
        thump(b.tVanish, 130, 44, 0.34, 0.44);
        for (let i = 0; i < 3; i++) buzz(b.tErrors + i * 0.22, 0.13, -0.4 + i * 0.1);
        for (let i = 0; i < 3; i++) whoosh(b.tErrors + 0.9 + i * 0.16, 0.45, 600, 2000, 2.0, 0.09, 0, 1.2);
        click(b.tBubble, 0.18, 1.0, 0.25);
        chime(b.tBack, 0.085, 784, 0.1);
        buzz(b.tBroken, 0.18, 0);
        blipDown(b.tBroken + 0.12, 0.15, 0);
        noiseBurst(b.tBroken, 0.25, 3000, 700, 1.0, 0.18, 0);
      } else if (v === 'code') {
        if (b.mode === 'todo') {
          tickRun(b.tCount[0], b.tCount[1], 0.075, 0.085, 1.15);
          whoosh(b.tCount[1] - 0.25, 0.6, 2600, 300, 1.0, 0.2, 0, 0.8);
          tickRun(b.tType[0], b.tType[1], 0.11, 0.12, 0.95);
          thump(b.tTag, 100, 46, 0.3, 0.38);
          blipDown(b.tTag + 0.05, 0.11, 0);
        } else if (b.mode === 'duplicate') {
          click(b.tLeft, 0.2, 0.9, -0.35);
          click(b.tRight, 0.2, 1.05, 0.35);
          tickRun(b.tRight + 0.3, b.tRight + 1.2, 0.1, 0.08, 1.0);
          thump(b.tTag, 100, 48, 0.26, 0.34);
          buzz(b.tTag + 0.04, 0.13, 0);
        } else {
          tickRun(b.tType[0], b.tType[1], 0.08, 0.11, 1.0);
          buzz(b.tErr, 0.2, 0);
          whoosh(b.tErr + 0.35, 0.4, 600, 2200, 2.4, 0.08, 0.3);
        }
      } else if (v === 'cliff') {
        whoosh(b.t0 + 0.4, b.tCross - b.t0 - 0.4, 320, 1300, 2.8, 0.09, 0, 1.2);
        thump(b.tName, 84, 42, 0.5, 0.46);
        ping(b.tName, 196, 0.7, 0.11, 0, [[1, 1], [2, 0.3]]);
        thump(b.tCross, 96, 36, 0.6, 0.6);
        noiseBurst(b.tCross, 0.3, 4200, 800, 0.8, 0.3, 0);
        whoosh(b.tCross, 0.95, 1500, 240, 1.0, 0.24, 0, 0.9);
        buzz(b.tFlip, 0.16, 0);
      } else if (v === 'memory') {
        if (b.mode === 'fits') {
          for (let i = 0; i < 3; i++) click(b.t0 + 0.4 + i * 0.18, 0.18, 0.95 + i * 0.08, -0.4 + i * 0.4);
          click(b.tView, 0.18, 0.9);
          b.tNodes.forEach((t, i) => ping(t, 587 * Math.pow(1.12, i), 0.24, 0.065, -0.4 + i * 0.4, [[1, 1], [2, 0.3]]));
          chime(b.tTag, 0.075, 880, 0);
        } else {
          tickRun(b.t0 + 0.25, b.tFull, 0.11, 0.1, 1.15);
          whoosh(b.t0 + 0.4, b.tFull - b.t0, 400, 1500, 2.6, 0.09, 0, 1.3);
          buzz(b.tFull, 0.16, 0);
          ping(b.tFull + 0.04, 1975, 0.3, 0.06, 0, [[1, 1]]);
          noiseBurst(b.tSpill, 0.5, 2200, 500, 1.0, 0.2, 0);
          tickRun(b.tSpill, b.tSpill + 0.7, 0.07, 0.1, 0.9);
          thump(b.tTag, 100, 44, 0.32, 0.4);
        }
      } else if (v === 'roles') {
        b.tRoles.forEach((at, i) => {
          whoosh(at + 0.22, 0.55, 700 + i * 120, 1900, 2.2, 0.09, -0.3, 1.2);
          thump(at + 0.68, 150, 70, 0.16, 0.26);
        });
        whoosh(b.tOverflow - 0.1, 0.5, 380, 1600, 1.6, 0.18, 0.3);
        buzz(b.tOverflow, 0.16, 0.3);
        thump(b.tTag, 100, 46, 0.3, 0.38);
      } else if (v === 'slot') {
        const sp = (a, z, k) => {
          whoosh(a, z - a, 380, 1100, 3.0, 0.1, 0, 0.9);
          for (let t = a; t < z; t += 0.075) noiseBurst(t, 0.016, 1900 + (k ? 400 : 0), 1100, 3.4, 0.075, rr(-0.3, 0.3));
        };
        sp(b.tSpin1, b.tStop1, 0);
        // jackpot
        chime(b.tStop1, 0.12, 1046, -0.2);
        chime(b.tStop1 + 0.14, 0.1, 1318, 0.2);
        for (let i = 0; i < 14; i++) clink(b.tStop1 + 0.04 + i * 0.055, 0.11 - i * 0.004, rr(-0.7, 0.7));
        thump(b.tStop1, 110, 50, 0.3, 0.4);
        sp(b.tSpin2, b.tStop2, 1);
        thump(b.tStop2, 100, 42, 0.34, 0.44);
        blipDown(b.tStop2 + 0.04, 0.16, 0);
        for (let i = 0; i < 16; i++) {
          const k = i / 16;
          const t = b.tDrain[0] + k * (b.tDrain[1] - b.tDrain[0]);
          ping(t, 1400 * Math.pow(0.94, i), 0.2, 0.07, rr(-0.5, 0.5), [[1, 1], [2.4, 0.4]]);
        }
        whoosh(b.tDrain[0], b.tDrain[1] - b.tDrain[0], 1400, 300, 1.6, 0.1, 0, 0.8);
        buzz(b.tStop2 + 0.24, 0.1, 0.3);
      } else if (v === 'foundation') {
        b.tPatches.forEach((t, i) => {
          thump(t, 160, 80, 0.16, 0.3);
          noiseBurst(t, 0.05, 1400, 700, 2.2, 0.14, -0.2 + i * 0.2);
          ping(t + 0.01, 392, 0.14, 0.05, 0, [[1, 1]]);
        });
        whoosh(b.tCrack[0], 1.6, 240, 700, 4.0, 0.1, 0, 0.8);
        whoosh(b.tCrack[1] - 0.9, 1.4, 300, 900, 3.6, 0.11, 0, 0.9);
        noiseBurst(b.tCrack[1] - 0.3, 0.4, 1200, 420, 1.2, 0.13, 0);
        thump(b.tTag, 100, 46, 0.3, 0.4);
        buzz(b.tTag + 0.05, 0.11, 0);
      } else if (v === 'chat') {
        const popMsg = (t, pan, pitch) => {
          click(t, 0.18, pitch, pan);
          ping(t + 0.03, 620 * pitch, 0.16, 0.05, pan, [[1, 1]]);
        };
        if (b.mode === 'resolved') {
          popMsg(b.tUser, 0.3, 1.05);
          popMsg(b.tAi, -0.3, 0.9);
          tickRun(b.tUser + 0.5, b.tAi - 0.1, 0.1, 0.05, 1.2);
          chime(b.tAi + 0.15, 0.1, 880, -0.1);
          for (let i = 0; i < 10; i++) ping(b.tSpark + i * 0.05, rr(1600, 4200), 0.18, 0.035, rr(-0.7, 0.7), [[1, 1]]);
          click(b.tTag, 0.15, 0.85);
        } else {
          popMsg(b.tUser, 0.3, 1.05);
          popMsg(b.tAi, -0.3, 0.92);
          popMsg(b.tUser2, 0.3, 1.08);
          popMsg(b.tAi2, -0.3, 0.95);
          for (let k = 0; k < 7; k++) noiseBurst(b.t0 + 0.7 + k * 0.9, 0.02, 2300, 1900, 4.2, 0.06, k % 2 ? 0.4 : -0.4);
          click(b.t0 + 0.6, 0.16, 0.88);
        }
      } else if (v === 'terminal') {
        pad(b.t0, dur, [55, 58.3], 0.06, 0.4, 0.6);
        for (const t of [562.5, 563.6, 564.8, 566.0]) buzz(t, 0.11, rr(-0.3, 0.3));
        tickRun(b.t0 + 0.2, b.t1 - 0.5, 0.3, 0.05, 0.8);
        chime(b.tTag, 0.085, 784, 0.2);
      } else if (v === 'keyhole') {
        whoosh(b.tPush, b.tStrain - b.tPush + 1.0, 180, 620, 3.0, 0.12, 0, 0.9);
        noiseBurst(b.tStrain, 0.25, 500, 240, 5.0, 0.16, -0.2);
        thump(b.tStrain, 84, 44, 0.3, 0.36);
        for (let k = 0; k < 4; k++) noiseBurst(b.tStrain + 0.3 + k * 0.22, 0.05, 3400, 1200, 2.6, 0.1, 0.4);
        thump(b.tTag, 100, 46, 0.32, 0.4);
      } else if (v === 'close') {
        whoosh(b.tClose, b.tShut - b.tClose + 0.1, 1400, 220, 1.2, 0.2, 0, 0.8);
        thump(b.tShut, 120, 44, 0.34, 0.5);
        noiseBurst(b.tShut, 0.08, 1800, 600, 1.6, 0.22, 0);
        chime(b.tShip, 0.11, 880, 0);
        pad(b.tShip, Math.max(1.2, b.t1 - b.tShip), [220, 329.6, 440], 0.07, 0.08, 0.6);
      } else if (v === 'next') {
        click(b.tBuild, 0.18, 0.95, -0.2);
        chime(b.tPay, 0.09, 880, 0.25);
        chime(b.tNoDm, 0.09, 988, 0.25);
      } else if (v === 'endcard') {
        whoosh(b.tCard - 0.1, 0.55, 500, 2400, 1.5, 0.18, 0.2);
        pad(b.tCard, 4.6, [146.8, 220, 293.7, 440], 0.085, 0.3, 1.8);
        thump(b.tLine, 88, 42, 0.5, 0.5);
        ping(b.tLine, 220, 0.9, 0.12, 0, [[1, 1], [2, 0.35]]);
        chime(b.tCta, 0.1, 880, 0.15);
        ping(b.tCta + 0.2, 1318, 0.6, 0.07, -0.1, [[1, 1]]);
      }
      break;
    }
  }
}

if (DUR > INTRO.end + 1) {
  staged();
  for (const b of BEATS) {
    if (b.kind === 'intro') continue;
    if (b.t0 >= DUR) break;
    cuesFor(b);
  }
}

/* ───────────── balance SFX bus against active speech ───────────── */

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

let sfxActive = 0;
let sfxCount = 0;
let sfxPeak = 0;
for (let i = 0; i < N; i++) {
  const m = (SL[i] + SR_[i]) * 0.5;
  const a = Math.abs(m);
  if (a > 0.004) {
    sfxActive += m * m;
    sfxCount++;
    if (a > sfxPeak) sfxPeak = a;
  }
}
const sfxRms = Math.sqrt(sfxActive / Math.max(1, sfxCount));

const targetSfxRms = voRms * VO_GAIN * Math.pow(10, -SFX_DB_BELOW_VOICE / 20);
const sfxGain = sfxRms > 1e-6 ? targetSfxRms / sfxRms : 1;
const oldDb = 20 * Math.log10((voRms * VO_GAIN) / Math.max(1e-6, sfxRms));
console.log(`speech RMS ${voRms.toFixed(4)} | sfx RMS ${sfxRms.toFixed(4)} → bus gain ${sfxGain.toFixed(3)} (was ${oldDb.toFixed(1)} dB under speech, now ${SFX_DB_BELOW_VOICE} dB)`);

/* ───────────── final mix + wav ───────────── */

const L = new Float32Array(N);
const R = new Float32Array(N);
const fadeOut = (t) => (t > DUR - 0.25 ? Math.max(0, (DUR - t) / 0.25) : 1);
for (let i = 0; i < N; i++) {
  const t = i / SR;
  const g = VO_GAIN * Math.min(1, i / (SR * 0.01)) * fadeOut(t);
  const o = i * 2;
  const vl = i < frames ? vo[o] : 0;
  const vr = i < frames ? vo[o + 1] : 0;
  L[i] = vl * g + SL[i] * sfxGain;
  R[i] = vr * g + SR_[i] * sfxGain;
}

let peak = 0;
for (let i = 0; i < N; i++) {
  const t = i / SR;
  const end = t > DUR - 0.06 ? (DUR - t) / 0.06 : 1;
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
