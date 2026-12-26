#!/usr/bin/env node
/**
 * Builds the soundtrack for video 3.
 *
 *   node tools/audio/mix.mjs              # full build -> assets/audio/v3-mix.m4a (+ stems)
 *   node tools/audio/mix.mjs --cues       # also print the foley cue sheet
 *
 * What it does:
 *   1. Renders the five-cue score and the reverb bus (score.mjs).
 *   2. Renders the foley cue sheet derived from src/shots-v3.js (sfx.mjs).
 *   3. Decodes the voiceover, lifts it with gentle compression, and ducks the
 *      music under speech using src/data/energy.json.
 *   4. Masters to a loudness target, writes stems + the full mix, then encodes
 *      AAC with ffmpeg.
 *
 * Everything is deterministic: same shot table + stems => same master.
 */

import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import ffmpegInstaller from '@ffmpeg-installer/ffmpeg';
import { SR, Bus, seed, reverb, lowShelfInPlace, writeWav, dbToGain, clamp } from './dsp.mjs';
import { renderScore } from './score.mjs';
import { buildCues, renderSfx } from './sfx.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../..');

/* ---------------------------------------------------------------- args --- */

const argv = process.argv.slice(2);
const flag = (name, fallback) => {
  const i = argv.indexOf(`--${name}`);
  return i === -1 ? fallback : argv[i + 1];
};
const has = (name) => argv.includes(`--${name}`);

const VOICE = path.resolve(ROOT, flag('voice', 'video 3 audio.mp3'));
const OUT_DIR = path.resolve(ROOT, flag('out-dir', 'assets/audio'));
const TARGET_LUFS = Number(flag('target', -14.5));
const SHOW_CUES = has('cues');
const NO_STEMS = has('no-stems');

const DURATION = 437.0808;
const N = Math.ceil(DURATION * SR);
const STEM_NAME = 'v3';

/* ------------------------------------------------------------- ffmpeg --- */

function resolveFfmpeg() {
  for (const candidate of ['/usr/local/bin/ffmpeg', '/usr/bin/ffmpeg', ffmpegInstaller?.path]) {
    if (!candidate) continue;
    const r = spawnSync(candidate, ['-hide_banner', '-version'], { encoding: 'utf8' });
    if (r.status === 0 && /ffmpeg version/.test(r.stdout + r.stderr)) return candidate;
  }
  throw new Error('ffmpeg not found');
}
const FFMPEG = resolveFfmpeg();

const run = (args, opts = {}) => {
  const r = spawnSync(FFMPEG, ['-hide_banner', '-nostats', ...args], { encoding: 'utf8', maxBuffer: 1024 * 1024 * 64, ...opts });
  if (r.status !== 0) throw new Error(`ffmpeg failed (${r.status}): ${String(r.stderr).slice(-800)}`);
  return r;
};

/* --------------------------------------------------------------- input --- */

function loadShots() {
  const src = fs.readFileSync(path.join(ROOT, 'src/shots-v3.js'), 'utf8');
  // The shot table is a plain ESM array literal; strip the export and evaluate.
  const body = src.replace(/export\s+const\s+SHOTS\s*=/, 'return');
  return new Function(body)();
}

// Speech chain: clear low build-up, even out dynamics a little, leave a dB of
// headroom for the limiter. Keeps the read natural, just broadcast-ready.
const VOICE_CHAIN =
  'highpass=f=65,acompressor=threshold=0.032:ratio=3:attack=10:release=160:makeup=9,alimiter=limit=0.9:level=false';

function decodeVoice() {
  const r = spawnSync(
    FFMPEG,
    ['-hide_banner', '-loglevel', 'error', '-i', VOICE, '-af', VOICE_CHAIN, '-ac', '2', '-ar', String(SR), '-f', 'f32le', '-'],
    { maxBuffer: 1024 * 1024 * 512 },
  );
  if (r.status !== 0) throw new Error(`voice decode failed: ${String(r.stderr).slice(0, 500)}`);
  const raw = r.stdout;
  const floats = new Float32Array(raw.buffer, raw.byteOffset, Math.floor(raw.length / 4));
  const L = new Float32Array(N);
  const R = new Float32Array(N);
  const m = Math.min(N, Math.floor(floats.length / 2));
  for (let i = 0; i < m; i++) {
    L[i] = floats[i * 2];
    R[i] = floats[i * 2 + 1];
  }
  return { L, R, seconds: floats.length / 2 / SR };
}

/* --------------------------------------------------- gates & envelopes --- */

/** Music ducking envelope from the 30 fps narration loudness curve. */
function duckCurve(energy) {
  const { fps = 30, v } = energy;
  const out = new Float32Array(N);
  const attack = Math.exp(-1 / (0.03 * SR));
  const release = Math.exp(-1 / (0.42 * SR));
  let env = 0;
  const last = v.length - 1;
  for (let i = 0; i < N; i++) {
    const f = (i / SR) * fps;
    const k = Math.min(last - 1, Math.floor(f));
    const a = v[k] ?? 0;
    const b = v[k + 1] ?? a;
    const e = a + (b - a) * (f - k);
    const target = clamp((e - 12) / 46, 0, 1);
    env = target > env ? attack * env + (1 - attack) * target : release * env + (1 - release) * target;
    out[i] = env;
  }
  return out;
}

/* ---------------------------------------------------------- statistics --- */

const dbfs = (x) => (x <= 1e-9 ? -120 : 20 * Math.log10(x));

function stats(L, R, a = 0, b = N) {
  let sum = 0;
  let peak = 0;
  const i0 = Math.max(0, Math.floor(a * SR));
  const i1 = Math.min(N, Math.floor(b * SR));
  for (let i = i0; i < i1; i++) {
    const l = L[i];
    const r = R[i];
    sum += l * l + r * r;
    const p = Math.max(Math.abs(l), Math.abs(r));
    if (p > peak) peak = p;
  }
  const rms = Math.sqrt(sum / Math.max(1, (i1 - i0) * 2));
  return { rms: dbfs(rms), peak: dbfs(peak) };
}

const PARTS = [
  { n: 1, short: 'Hook', t0: 0.0, t1: 65.2 },
  { n: 2, short: 'Dopamine', t0: 65.2, t1: 176.6 },
  { n: 3, short: 'Autopsy', t0: 176.6, t1: 293.34 },
  { n: 4, short: 'Reset', t0: 293.34, t1: 382.3 },
  { n: 5, short: 'Challenge', t0: 382.3, t1: 437.08 },
];

/* ------------------------------------------------------------- helpers --- */

function measureWav(L, R, tmpFile) {
  fs.writeFileSync(tmpFile, writeWav(tmpFile, L, R, N));
  const r = run(['-i', tmpFile, '-af', 'ebur128=peak=true', '-f', 'null', '-']);
  const text = `${r.stderr}\n${r.stdout}`;
  const I = Number(/Integrated loudness:\s*\n\s*I:\s*(-?[\d.]+)\s*LUFS/.exec(text)?.[1] ?? NaN);
  const TP = Number(/True peak:\s*\n\s*Peak:\s*(-?[\d.]+)\s*dBFS/.exec(text)?.[1] ?? NaN);
  const LRA = Number(/Loudness range:\s*\n\s*LRA:\s*(-?[\d.]+)\s*LU/.exec(text)?.[1] ?? NaN);
  return { I, TP, LRA };
}

function encode(wavFile, m4aFile, bitrate) {
  run(['-y', '-loglevel', 'error', '-i', wavFile, '-c:a', 'aac', '-b:a', bitrate, '-movflags', '+faststart', m4aFile]);
}

/* ---------------------------------------------------------------- main --- */

const t0 = Date.now();
const elapsed = () => `${((Date.now() - t0) / 1000).toFixed(1)}s`;

console.log(`[mix] ffmpeg: ${FFMPEG}`);
const shots = loadShots();
console.log(`[mix] ${shots.length} shots, ${DURATION.toFixed(2)}s @ ${SR} Hz`);

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'v3-mix-'));
fs.mkdirSync(OUT_DIR, { recursive: true });

/* 1 — score (bed + accent bus) */
seed(0x5a0f3a11);
const music = new Bus(DURATION + 2);
const musicRev = new Bus(DURATION + 2);
const hits = new Bus(DURATION + 2);
const hitsRev = new Bus(DURATION + 2);
renderScore({ bus: music, rev: musicRev }, { bus: hits, rev: hitsRev });
console.log(`[mix] score rendered ${elapsed()}`);
reverb(musicRev, music, { decay: 0.9, damp: 0.34, hp: 190, gain: 1.4 });
reverb(hitsRev, hits, { decay: 0.9, damp: 0.3, hp: 170, gain: 1.25 });
musicRev.L.fill(0);
musicRev.R.fill(0);
hitsRev.L.fill(0);
hitsRev.R.fill(0);

/* 2 — foley */
seed(0xf0e1e7);
const sfxCtx = { bus: new Bus(DURATION + 2), rev: new Bus(DURATION + 2) };
const cues = buildCues(shots);
renderSfx(sfxCtx, cues);
const sfx = sfxCtx.bus;
const sfxRev = sfxCtx.rev;
reverb(sfxRev, sfx, { decay: 0.86, damp: 0.34, hp: 260, gain: 1.15 });
console.log(`[mix] ${cues.length} foley cues rendered ${elapsed()}`);

/* 3 — voice + ducking */
const voice = decodeVoice();
const energy = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/energy.json'), 'utf8'));
const duck = duckCurve(energy);
console.log(`[mix] voice decoded ${voice.seconds.toFixed(2)}s, ducking curve built ${elapsed()}`);

/* Mix balance.
   Bed: sits ~10 dB RMS under the narration and ducks a further ~5 dB while
   the voice is active. Accent bus: chapter braams and the final landing are
   not ducked (bar a token 1 dB), so the slams still knock. Foley rides above
   the bed but below the voice peaks. */
const MUSIC_GAIN = Number(flag('music-gain', 0.13));
const HITS_GAIN = Number(flag('hits-gain', 0.16));
const SFX_GAIN = Number(flag('sfx-gain', 0.55));
const DUCK_DEPTH = Number(flag('duck', 0.44));
const HIT_DUCK = 0.1;

const preL = new Float32Array(N);
const preR = new Float32Array(N);
const musicBusL = new Float32Array(N);
const musicBusR = new Float32Array(N);
const hitBusL = new Float32Array(N);
const hitBusR = new Float32Array(N);
const sfxBusL = new Float32Array(N);
const sfxBusR = new Float32Array(N);
let peakBus = 0;
let peakSfx = 0;

for (let i = 0; i < N; i++) {
  const d = duck[i];
  const bedGain = MUSIC_GAIN * (1 - DUCK_DEPTH * Math.pow(d, 1.15));
  const hitGain = HITS_GAIN * (1 - HIT_DUCK * d);
  const bl = music.L[i] * bedGain;
  const br = music.R[i] * bedGain;
  const hl = hits.L[i] * hitGain;
  const hr = hits.R[i] * hitGain;
  const sl = sfx.L[i] * SFX_GAIN;
  const sr = sfx.R[i] * SFX_GAIN;
  musicBusL[i] = bl;
  musicBusR[i] = br;
  hitBusL[i] = hl;
  hitBusR[i] = hr;
  sfxBusL[i] = sl;
  sfxBusR[i] = sr;
  const ml = bl + hl;
  const mr = br + hr;
  peakBus = Math.max(peakBus, Math.abs(ml), Math.abs(mr));
  peakSfx = Math.max(peakSfx, Math.abs(sl), Math.abs(sr));
  preL[i] = voice.L[i] + ml + sl;
  preR[i] = voice.R[i] + mr + sr;
}
const LOW_SHELF = Number(flag('low-shelf', -3.5));
if (LOW_SHELF !== 0) lowShelfInPlace(preL, preR, { f: 85, gain: LOW_SHELF, q: 0.7 });
for (let i = 0; i < N; i++) {
  if (!Number.isFinite(preL[i]) || !Number.isFinite(preR[i])) {
    throw new Error(`non-finite mix sample at ${(i / SR).toFixed(3)}s (bed ${music.L[i]}, hits ${hits.L[i]}, sfx ${sfx.L[i]}, voice ${voice.L[i]})`);
  }
}
console.log(`[mix] buses mixed ${elapsed()}  (score pre-limit peak ${dbfs(peakBus).toFixed(1)} dBFS, sfx peak ${dbfs(peakSfx).toFixed(1)} dBFS)`);

/* 4 — master */
const KNEE = 0.72;
const CEIL = Number(flag('ceiling', 0.8));
const outL = new Float32Array(N);
const outR = new Float32Array(N);
const fadeIn = 0.008 * SR;
const fadeOutStart = N - Math.floor(0.9 * SR);

const softClip = (x) => {
  const a = x < 0 ? -x : x;
  if (a <= KNEE) return x;
  const y = KNEE + (CEIL - KNEE) * Math.tanh((a - KNEE) / (CEIL - KNEE));
  return x < 0 ? -y : y;
};

function renderMaster(g) {
  for (let i = 0; i < N; i++) {
    let w = 1;
    if (i < fadeIn) w = i / fadeIn;
    else if (i > fadeOutStart) w = Math.max(0, (N - i) / (N - fadeOutStart));
    outL[i] = softClip(preL[i] * g) * w;
    outR[i] = softClip(preR[i] * g) * w;
  }
}

const wavMaster = path.join(tmp, 'master.wav');
let gain = 1;
let measured = { I: -99, TP: 0, LRA: 0 };
for (let it = 0; it < 8; it++) {
  renderMaster(gain);
  measured = measureWav(outL, outR, wavMaster);
  const err = TARGET_LUFS - measured.I;
  console.log(`[mix] master pass ${it + 1}: gain ${dbfs(gain).toFixed(2)} dB -> ${measured.I.toFixed(2)} LUFS, TP ${measured.TP.toFixed(2)} dBFS, LRA ${measured.LRA.toFixed(1)} LU`);
  if (Math.abs(err) < 0.1) break;
  const next = gain * dbToGain(err) * (measured.TP > -0.95 && err > 0 ? dbToGain(-0.3) : 1);
  if (Math.abs(dbfs(next) - dbfs(gain)) < 0.02) break;
  gain = next;
}

/* 5 — report */
const row = (label, L, R) => {
  const cells = PARTS.map((p) => {
    const s = stats(L, R, p.t0, p.t1);
    return `${s.rms.toFixed(1).padStart(6)}/${s.peak.toFixed(1).padStart(5)}`;
  });
  console.log(`[mix] ${label.padEnd(10)} ${cells.join('  ')}`);
};
console.log(`[mix] RMS/peak dBFS per part:       ${PARTS.map((p) => `${p.short.padStart(12)}`).join('  ')}`);
row('raw bed', music.L, music.R);
row('raw hits', hits.L, hits.R);
row('raw sfx', sfx.L, sfx.R);
row('voice', voice.L, voice.R);
row('bed', musicBusL, musicBusR);
row('hits', hitBusL, hitBusR);
row('sfx', sfxBusL, sfxBusR);
row('master', outL, outR);

const byType = {};
for (const c of cues) byType[c.type] = (byType[c.type] || 0) + 1;
console.log(`[mix] cues: ${Object.entries(byType).map(([k, v]) => `${k}×${v}`).join(', ')}`);
if (SHOW_CUES) {
  for (const c of cues) console.log(`  ${c.t.toFixed(3).padStart(8)}  ${c.type.padEnd(8)} ${c.note ?? ''} ${(c.gain ?? '').toString()}`);
}
const late = cues.filter((c) => c.t < 0 || c.t > DURATION);
if (late.length) console.log(`[mix] WARNING: ${late.length} cues outside the timeline`);

// Debug aid: dump every bus as 16-bit WAV for offline level / spectrum checks.
const KEEP = flag('keep', '');
if (KEEP) {
  fs.mkdirSync(KEEP, { recursive: true });
  const dump = (name, L, R) => fs.writeFileSync(path.join(KEEP, `${name}.wav`), writeWav(path.join(KEEP, `${name}.wav`), L, R, N));
  dump('voice', voice.L, voice.R);
  dump('bed', musicBusL, musicBusR);
  dump('hits', hitBusL, hitBusR);
  dump('sfx', sfxBusL, sfxBusR);
  dump('master', outL, outR);
}

/* 6 — encode */
const stem = (L, R, name, bitrate) => {
  const wav = path.join(tmp, `${name}.wav`);
  fs.writeFileSync(wav, writeWav(wav, L, R, N));
  const file = path.join(OUT_DIR, `${STEM_NAME}-${name}.m4a`);
  encode(wav, file, bitrate);
  return file;
};

const mixFile = stem(outL, outR, 'mix', '256k');
const files = [{ file: mixFile, label: 'master', m: measured }];

if (!NO_STEMS) {
  const mFile = stem(musicBusL, musicBusR, 'music', '192k'); // hit + bed, already ducked
  const sFile = stem(sfxBusL, sfxBusR, 'sfx', '192k');
  files.push({ file: mFile, label: 'music stem' }, { file: sFile, label: 'sfx stem' });
}

for (const f of files) {
  const mb = (fs.statSync(f.file).size / 1e6).toFixed(1);
  console.log(`[mix] wrote ${path.relative(ROOT, f.file)} (${mb} MB)`);
}
// Verify the encoded master, not just the PCM: AAC can move true peak a hair.
const finalCheck = measureWav(outL, outR, wavMaster);
const m4aCheck = run(['-i', mixFile, '-af', 'ebur128=peak=true', '-f', 'null', '-']);
const m4text = `${m4aCheck.stderr}\n${m4aCheck.stdout}`;
const m4I = Number(/Integrated loudness:\s*\n\s*I:\s*(-?[\d.]+)\s*LUFS/.exec(m4text)?.[1] ?? NaN);
const m4TP = Number(/True peak:\s*\n\s*Peak:\s*(-?[\d.]+)\s*dBFS/.exec(m4text)?.[1] ?? NaN);
console.log(`[mix] encoded master: ${m4I.toFixed(2)} LUFS, true peak ${m4TP.toFixed(2)} dBFS  (pcm ${finalCheck.I.toFixed(2)} LUFS / ${finalCheck.TP.toFixed(2)} dBFS)`);
console.log(`[mix] done in ${elapsed()}`);

fs.rmSync(tmp, { recursive: true, force: true });
