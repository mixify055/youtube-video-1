/**
 * Builds the soundtrack for video 5 (11:55):
 * the complete ElevenLabs VO (assets/audio/v5-vo.mp3) + an original synthesized
 * score (one harmonic bed per act, split into sub-beds) + sound design
 * hit-synced to the beat sheet in src/script.js — 2D board beats and the 3D
 * Feature Factory shots alike.
 *
 *   node samples/vo5/audio/build.mjs        # full film → audio/full-mix.m4a
 *
 * Knobs: --music-gain, --duck, --cut <seconds>
 * The SFX bus is measured against the voice and mixed ~9 dB under active
 * speech; the score sits ~13 dB under it and ducks further while he speaks.
 */

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import ffmpegBin from '@ffmpeg-installer/ffmpeg';
import { BEATS, DURATION } from '../src/script.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../../..');
const VO = path.join(ROOT, 'assets/audio/v5-vo.mp3');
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
const MUSIC_DB_BELOW_VOICE = 11; // how far the score sits under active speech
const MUSIC_GAIN = Number(flag('music-gain', 1));
const DUCK = Number(flag('duck', 0.42));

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

/* ───────────── beat cues for the full film ───────────── */

const staged = () => {
  // every beat gets a soft transition breath
  for (const b of BEATS) {
    if (b.t0 > 0.01) whoosh(b.t0 - 0.1, 0.42, 420, 1900, 1.3, 0.13, 0.15, 0.7);
  }
};

function lineReveals(b, fn) {
  const n = b.lines.length;
  b.lines.forEach((ln, i) => fn(b.t0 + 0.22 + ((b.t1 - b.t0) * 0.34 * i) / n + 0.05, i, ln));
}


/** Foley for the 3D Feature Factory shots: each beat lists absolute-time cues. */
function worldCues(b) {
  for (const c of b.cues || []) {
    const at = c.at;
    switch (c.k) {
      case 'riser':
        whoosh(at, 1.5, 180, 2400, 1.5, 0.2, 0, 1.5);
        pad(at, 1.8, [55, 82.5, 110], 0.06, 0.5, 0.6);
        thump(at + 1.35, 78, 40, 0.4, 0.45);
        break;
      case 'whoosh':
        whoosh(at - 0.1, 0.55, 420, 2000, 1.3, 0.14, 0.15, 0.7);
        break;
      case 'item':
        whoosh(at - 0.22, 0.3, 700, 2500, 2.4, 0.09, -0.1);
        click(at, 0.24, 1.0, -0.15);
        ping(at + 0.04, 660, 0.2, 0.06, -0.1, [[1, 1], [2, 0.3]]);
        chime(at + 0.14, 0.05, 1046, 0.15);
        break;
      case 'clank':
        thump(at, 150, 62, 0.22, 0.42);
        noiseBurst(at, 0.07, 3200, 900, 1.2, 0.22, 0.15);
        ping(at, 220, 0.22, 0.08, 0.15, [[1, 1], [2.4, 0.4]]);
        break;
      case 'spark':
        noiseBurst(at, 0.2, 5200, 2400, 1.6, 0.18, 0.25);
        noiseBurst(at + 0.06, 0.12, 4200, 1800, 2.0, 0.12, -0.25);
        break;
      case 'impact':
        thump(at, 84, 34, 0.62, 0.66);
        noiseBurst(at, 0.32, 1400, 240, 0.9, 0.3, 0);
        pad(at, 1.7, [49, 73.4], 0.09, 0.04, 1.2);
        blipDown(at + 0.4, 0.08, 0);
        break;
      case 'sign':
        buzz(at, 0.1, 0);
        ping(at + 0.12, 82, 0.7, 0.12, 0, [[1, 1], [3, 0.3]]);
        break;
      case 'pulse':
        thump(at, 100, 50, 0.3, 0.36);
        ping(at, 587.3, 0.5, 0.1, 0, [[1, 1], [2, 0.35]]);
        break;
      case 'chime':
        chime(at, 0.09, 880, 0.15);
        break;
      case 'drop':
        blipDown(at, 0.16, 0);
        break;
      case 'buzz':
        buzz(at, 0.13, 0.1);
        break;
      case 'thump':
        thump(at, 96, 44, 0.34, 0.42);
        break;
      case 'lever':
        noiseBurst(at, 0.14, 900, 260, 1.0, 0.3, 0.1);
        thump(at, 120, 40, 0.4, 0.6);
        ping(at + 0.02, 110, 0.5, 0.12, 0, [[1, 1], [2.4, 0.4]]);
        thump(at + 0.24, 70, 34, 0.5, 0.5);
        break;
      case 'confetti':
        whoosh(at, 0.7, 500, 4200, 1.6, 0.16, 0, 1.6);
        for (let i = 0; i < 18; i++) clink(at + 0.05 + i * 0.07, 0.06, rr(-0.7, 0.7));
        pad(at, 2.6, [146.8, 220, 293.7, 440], 0.08, 0.1, 1.4);
        break;
      case 'paya':
        chime(at, 0.1, 988, 0.2);
        ping(at + 0.1, 1318.5, 0.5, 0.08, -0.15, [[1, 1]]);
        for (let i = 0; i < 6; i++) clink(at + 0.02 + i * 0.055, 0.09 - i * 0.01, rr(-0.6, 0.6));
        break;
      case 'powerdown':
        whoosh(at, 1.0, 2400, 180, 1.0, 0.3, 0, 0.8);
        thump(at + 0.25, 80, 40, 0.6, 0.4);
        buzz(at + 0.45, 0.08, 0);
        break;
      case 'notice':
        click(at, 0.24, 1.1, 0.3);
        ping(at + 0.04, 880, 0.3, 0.08, 0.3, [[1, 1], [1.5, 0.4]]);
        break;
      default:
        break;
    }
  }
}

function cuesFor(b) {
  const dur = b.t1 - b.t0;
  // 2D beats can carry an explicit cue list too (the cold open does)
  if (b.kind !== 'world' && b.cues && b.cues.length) {
    worldCues(b);
    return;
  }
  switch (b.kind) {
    case 'world': {
      worldCues(b);
      break;
    }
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

staged();
for (const b of BEATS) {
  if (b.kind === 'intro') continue;
  if (b.t0 >= DUR) break;
  cuesFor(b);
}

/* ═════════════════════════ SCORE (original music bed) ═════════════════════════ */

/* Per-act harmonic beds: root + chord ratios + energy. Long acts are split
   into sub-beds so each one changes key and pulse instead of looping a chord. */
const SCORE = [
  { t0: 0, t1: 92.2, root: 55.0, chord: [1, 1.189, 1.498, 2.0], bpm: 84, drums: 0.0, arp: 0.2, pad: 1.0, air: 0.9 },
  { t0: 92.2, t1: 160.4, root: 58.27, chord: [1, 1.26, 1.498, 1.782], bpm: 90, drums: 0.42, arp: 0.32, pad: 0.95, air: 0.5 },
  { t0: 160.4, t1: 222.0, root: 61.74, chord: [1, 1.189, 1.498, 1.888], bpm: 94, drums: 0.55, arp: 0.42, pad: 0.9, air: 0.4 },
  { t0: 222.0, t1: 300.0, root: 51.91, chord: [1, 1.26, 1.414, 1.782], bpm: 92, drums: 0.62, arp: 0.46, pad: 0.95, air: 0.45 },
  { t0: 300.0, t1: 362.0, root: 65.41, chord: [1, 1.189, 1.498, 2.0], bpm: 96, drums: 0.7, arp: 0.52, pad: 0.9, air: 0.3 },
  { t0: 362.0, t1: 423.1, root: 49.0, chord: [1, 1.26, 1.498, 1.888], bpm: 98, drums: 0.78, arp: 0.58, pad: 0.95, air: 0.25 },
  { t0: 423.1, t1: 510.9, root: 65.41, chord: [1, 1.26, 1.498, 2.0], bpm: 100, drums: 0.84, arp: 0.64, pad: 0.9, air: 0.22 },
  { t0: 510.9, t1: 620.0, root: 55.0, chord: [1, 1.26, 1.498, 2.0], bpm: 96, drums: 0.78, arp: 0.58, pad: 1.0, air: 0.35 },
  { t0: 620.0, t1: DURATION, root: 61.74, chord: [1, 1.189, 1.498, 2.0], bpm: 92, drums: 0.6, arp: 0.5, pad: 1.1, air: 0.5 },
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
  // pad chords: change every 2 bars, walking through I – IV – V – vi
  const bar = (60 / sc.bpm) * 4;
  const chordRoots = [1, 4 / 3, 2 / 3, 1.5];
  let ci = 0;
  for (let t = a; t < b - 0.2; t += bar * 2, ci++) {
    const dur = Math.min(bar * 2 + 1.2, b - t + 1.0);
    const cr = sc.root * chordRoots[ci % chordRoots.length];
    const freqs = sc.chord.map((r) => cr * r);
    mpad(t - 0.6, dur, [freqs[0] * 2, freqs[1] * 2, freqs[2] * 2, freqs[3] * 2], 0.085 * sc.pad);
  }
  // pulse grid
  const beat = 60 / sc.bpm;
  let step = 0;
  for (let t = a + 0.2; t < b - 0.05; t += beat / 2, step++) {
    const cr = sc.root * chordRoots[Math.floor((t - a) / (bar * 2)) % chordRoots.length];
    const onBeat = step % 4 === 0;
    const half = step % 4 === 2;
    if (sc.drums > 0) {
      if (onBeat) mkick(t, 0.2 * sc.drums);
      if (half) mrim(t, 0.05 * sc.drums, step % 8 === 2 ? 0.25 : -0.25);
      if (step % 8 === 0) mbass(t, beat * 1.6, cr, 0.14 * sc.drums + 0.04);
      if (step % 8 === 5) mbass(t, beat * 0.9, cr * 1.5, 0.08 * sc.drums);
    }
    if (sc.arp > 0) {
      const pattern = [1, 1.5, 2, 1.5, 1.26, 1.5, 2, 3];
      const note = cr * 4 * pattern[step % 8];
      mpluck(t, note, sc.arp * 0.055 * (step % 2 === 0 ? 1 : 0.62), step % 2 ? 0.3 : -0.3);
    }
  }
  // air / tension bed
  if (sc.air > 0) {
    mswell(a - 1.5, Math.min(14, b - a), 180, 900, 0.02 * sc.air);
    for (let t = a + 24; t < b - 6; t += 32) mswell(t - 4, 6, 220, 1400, 0.018 * sc.air);
  }
}
// sub-bed landings: a low impact + reverse swell into each new key
for (const sc of SCORE.slice(1)) {
  if (sc.t0 >= DUR) break;
  mswell(sc.t0 - 2.4, 2.4, 240, 2400, 0.05);
  mkick(sc.t0, 0.3);
  mpad(sc.t0, 3.2, [sc.root * 2, sc.root * 2 * 1.5, sc.root * 4], 0.09, 0.05, 2.4);
}

/* ───────────── balance SFX + score buses against active speech ───────────── */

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

let musicActive = 0;
let musicCount = 0;
for (let i = 0; i < N; i++) {
  const m = (ML[i] + MR[i]) * 0.5;
  if (Math.abs(m) > 0.004) {
    musicActive += m * m;
    musicCount++;
  }
}
const musicRms = Math.sqrt(musicActive / Math.max(1, musicCount));
const targetMusicRms = voRms * VO_GAIN * Math.pow(10, -MUSIC_DB_BELOW_VOICE / 20);
const musicGain = (musicRms > 1e-6 ? targetMusicRms / musicRms : 1) * MUSIC_GAIN;
console.log(`score RMS ${musicRms.toFixed(4)} → bus gain ${musicGain.toFixed(3)} (${MUSIC_DB_BELOW_VOICE} dB under speech, ducks to ${(1 - DUCK).toFixed(2)})`);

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
const fadeOut = (t) => (t > DUR - 0.25 ? Math.max(0, (DUR - t) / 0.25) : 1);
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
