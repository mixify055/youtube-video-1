/**
 * Every sound in the mix is rendered here from oscillators and noise.
 * Each voice writes into ctx.bus (dry) and ctx.rev (reverb send).
 */

import {
  SR,
  TAU,
  midiHz,
  clamp,
  rand,
  randRange,
  noise,
  panTo,
  sawAt,
  squareAt,
  triAt,
  svfCoef,
} from './dsp.mjs';

/* ------------------------------------------------------------ helpers --- */

function room(ctx, idx, l, r, send) {
  const b = ctx.bus;
  if (idx < 0 || idx >= b.n) return;
  b.L[idx] += l;
  b.R[idx] += r;
  if (send > 0 && ctx.rev) {
    ctx.rev.L[idx] += l * send;
    ctx.rev.R[idx] += r * send;
  }
}

/** Write a rendered mono buffer at time t, with optional ping-pong echoes. */
function scatter(ctx, t, buf, gain, pan, { delay = 0, fb = 0.35, send = 0.2, echoes = 3 } = {}) {
  const b = ctx.bus;
  const rv = ctx.rev;
  const base = Math.round(t * SR);
  let p = pan;
  let g = gain;
  let snd = send;
  for (let e = 0; e <= echoes; e++) {
    if (e > 0) {
      if (!delay) break;
      p = e % 2 ? 0.52 : -0.52;
      g *= fb;
      snd *= 0.85;
      if (g < 0.003) break;
    }
    const [gl, gr] = panTo(p);
    const start = base + Math.round(e * delay * SR);
    for (let i = 0; i < buf.length; i++) {
      const idx = start + i;
      if (idx >= b.n) break;
      if (idx < 0) continue;
      const s = buf[i] * g;
      b.L[idx] += s * gl;
      b.R[idx] += s * gr;
      if (rv && snd > 0) {
        rv.L[idx] += s * gl * snd;
        rv.R[idx] += s * gr * snd;
      }
    }
  }
}

/* ------------------------------------------------------------- drums --- */

export function kick(ctx, t, o = {}) {
  const { gain = 1, decay = 0.3, f0 = 165, f1 = 47, click = 0.6, drive = 1.9, pan = 0, send = 0.02 } = o;
  const [gl, gr] = panTo(pan);
  const i0 = Math.round(t * SR);
  const n = Math.floor((decay * 6 + 0.06) * SR);
  let ph = 0;
  const b = ctx.bus;
  for (let i = 0; i < n; i++) {
    const tt = i / SR;
    const f = f1 + (f0 - f1) * Math.exp(-tt * 40);
    ph += f / SR;
    let s = Math.sin(ph * TAU) * 0.8 * Math.exp(-tt / decay);
    // Second harmonic knock so the hit still reads on laptop speakers.
    s += Math.sin(ph * TAU * 2) * 0.3 * Math.exp(-tt / 0.045);
    if (tt < 0.006) s += noise() * click * (1 - tt / 0.006);
    s = Math.tanh(s * drive) / Math.tanh(drive);
    const idx = i0 + i;
    if (idx >= b.n) break;
    room(ctx, idx, s * gain * gl, s * gain * gr, send);
  }
}

export function subDrop(ctx, t, o = {}) {
  const { gain = 0.8, from = 86, to = 32, dur = 1.2, drive = 1.6, pan = 0, send = 0.08 } = o;
  const [gl, gr] = panTo(pan);
  const i0 = Math.round(t * SR);
  const n = Math.floor(dur * SR);
  let ph = 0;
  const b = ctx.bus;
  for (let i = 0; i < n; i++) {
    const tt = i / SR;
    const k = Math.min(1, tt / dur);
    const f = from * Math.pow(to / from, Math.pow(k, 0.6));
    ph += f / SR;
    const a = Math.min(1, tt / 0.006) * Math.pow(1 - k, 1.7);
    const s = Math.tanh(Math.sin(ph * TAU) * drive) / Math.tanh(drive);
    const idx = i0 + i;
    if (idx >= b.n) break;
    room(ctx, idx, s * a * gain * gl, s * a * gain * gr, send);
  }
}

export function snare(ctx, t, o = {}) {
  const { gain = 1, decay = 0.13, tune = 1, snap = 0.9, pan = 0, send = 0.13, body = 0.6 } = o;
  const [gl, gr] = panTo(pan);
  const i0 = Math.round(t * SR);
  const n = Math.floor((decay * 5 + 0.05) * SR);
  let co = svfCoef(1900 * tune, 0.8);
  let ic1 = 0;
  let ic2 = 0;
  let hp = 0;
  const hpA = 1 - Math.exp(-TAU * 420 / SR);
  let ph = 0;
  const b = ctx.bus;
  for (let i = 0; i < n; i++) {
    const tt = i / SR;
    if ((i & 15) === 0) co = svfCoef(1900 * tune, 0.8);
    const x = noise();
    hp += hpA * (x - hp);
    const dry = x - hp;
    const v3 = dry - ic2;
    const v1 = co.a1 * ic1 + co.a2 * v3;
    const v2 = ic2 + co.a2 * ic1 + co.a3 * v3;
    ic1 = 2 * v1 - ic1;
    ic2 = 2 * v2 - ic2;
    const nEnv = Math.exp(-tt / decay);
    const f = (150 + 95 * Math.exp(-tt * 60)) * tune;
    ph += f / SR;
    const tone = Math.sin(ph * TAU) * Math.exp(-tt / 0.07) * body;
    const s = Math.tanh((v1 * snap * 1.4 + tone + dry * 0.25) * 1.4) * nEnv * 1.25;
    const idx = i0 + i;
    if (idx >= b.n) break;
    room(ctx, idx, s * gain * gl, s * gain * gr, send);
  }
}

export function clap(ctx, t, o = {}) {
  const { gain = 1, decay = 0.11, spread = 0.011, tone = 1250, pan = 0, send = 0.18 } = o;
  const [gl, gr] = panTo(pan);
  const i0 = Math.round(t * SR);
  const n = Math.floor((0.036 + decay * 5 + 0.04) * SR);
  let co = svfCoef(tone, 1.0);
  let ic1 = 0;
  let ic2 = 0;
  let hp = 0;
  const hpA = 1 - Math.exp(-TAU * 600 / SR);
  const b = ctx.bus;
  const bursts = [0, spread, spread * 2, spread * 3 + 0.006];
  for (let i = 0; i < n; i++) {
    const tt = i / SR;
    if ((i & 15) === 0) co = svfCoef(tone, 1.0);
    let amp = 0;
    for (let k = 0; k < bursts.length; k++) {
      const tb = tt - bursts[k];
      if (tb < 0) continue;
      amp = Math.max(amp, k < 3 ? Math.exp(-tb / 0.0065) : Math.exp(-tb / decay) * 0.9);
    }
    if (amp <= 0.0001) continue;
    const x = noise();
    hp += hpA * (x - hp);
    const d = x - hp;
    const v3 = d - ic2;
    const v1 = co.a1 * ic1 + co.a2 * v3;
    const v2 = ic2 + co.a2 * ic1 + co.a3 * v3;
    ic1 = 2 * v1 - ic1;
    ic2 = 2 * v2 - ic2;
    const s = Math.tanh(v1 * 1.7) * amp * 1.5;
    const idx = i0 + i;
    if (idx >= b.n) break;
    room(ctx, idx, s * gain * gl, s * gain * gr, send);
  }
}

export function hat(ctx, t, o = {}) {
  const { gain = 0.4, decay = 0.032, open = false, tone = 1, pan = 0, send = 0.06 } = o;
  const d = open ? Math.max(decay, 0.15) : decay;
  const [gl, gr] = panTo(pan);
  const i0 = Math.round(t * SR);
  const n = Math.floor((d * 6 + 0.01) * SR);
  let co = svfCoef(8600 * tone, 1.1);
  let ic1 = 0;
  let ic2 = 0;
  let lp1 = 0;
  let lp2 = 0;
  const a = 1 - Math.exp(-TAU * 6500 / SR);
  const b = ctx.bus;
  for (let i = 0; i < n; i++) {
    const tt = i / SR;
    if ((i & 31) === 0) co = svfCoef(8600 * tone, 1.1);
    const x = noise();
    lp1 += a * (x - lp1);
    const h1 = x - lp1;
    lp2 += a * (h1 - lp2);
    const h2 = h1 - lp2;
    const v3 = h2 - ic2;
    const v1 = co.a1 * ic1 + co.a2 * v3;
    const v2 = ic2 + co.a2 * ic1 + co.a3 * v3;
    ic1 = 2 * v1 - ic1;
    ic2 = 2 * v2 - ic2;
    const env = Math.min(1, tt / 0.0012) * Math.exp(-tt / d);
    const s = (v1 * 0.9 + h2 * 0.25) * env * 9;
    const idx = i0 + i;
    if (idx >= b.n) break;
    room(ctx, idx, s * gain * gl, s * gain * gr, send);
  }
}

/** Noise swell that rises into a cut and stops dead (reverse-cymbal feel). */
export function swell(ctx, t, o = {}) {
  const { dur = 0.6, gain = 0.3, f0 = 1200, f1 = 7500, pan = 0, send = 0.15 } = o;
  const [gl, gr] = panTo(pan);
  const i0 = Math.round(t * SR);
  const n = Math.floor(dur * SR);
  let co = svfCoef(f0, 0.9);
  let ic1 = 0;
  let ic2 = 0;
  const b = ctx.bus;
  for (let i = 0; i < n; i++) {
    const k = i / n;
    if ((i & 31) === 0) co = svfCoef(f0 * Math.pow(f1 / f0, k * k), 0.9);
    const x = noise();
    const v3 = x - ic2;
    const v1 = co.a1 * ic1 + co.a2 * v3;
    const v2 = ic2 + co.a2 * ic1 + co.a3 * v3;
    ic1 = 2 * v1 - ic1;
    ic2 = 2 * v2 - ic2;
    const env = Math.pow(k, 2.6) * (k > 0.97 ? (1 - k) / 0.03 : 1);
    const s = v1 * env * 0.8;
    const idx = i0 + i;
    if (idx >= b.n) break;
    room(ctx, idx, s * gain * gl, s * gain * gr, send);
  }
}

/* ------------------------------------------------------------- tonal --- */

export function bass(ctx, t, o = {}) {
  const {
    note,
    dur = 0.28,
    gain = 1,
    cutoff = 760,
    envAmt = 2.4,
    drive = 1.7,
    sub = 0.58,
    saw = 0.9,
    send = 0,
  } = o;
  const i0 = Math.round(t * SR);
  const rel = 0.055;
  const n = Math.floor((dur + rel) * SR);
  const f = midiHz(note);
  const dt = f / SR;
  const dt2 = (f * Math.pow(2, 7 / 1200)) / SR;
  let ph1 = rand();
  let ph2 = rand();
  let phs = 0;
  let ic1 = 0;
  let ic2 = 0;
  let co = svfCoef(cutoff * (1 + envAmt), 0.9);
  const b = ctx.bus;
  for (let i = 0; i < n; i++) {
    const tt = i / SR;
    ph1 += dt;
    if (ph1 >= 1) ph1 -= 1;
    ph2 += dt2;
    if (ph2 >= 1) ph2 -= 1;
    phs += dt;
    if (phs >= 1) phs -= 1;
    if ((i & 15) === 0) co = svfCoef(cutoff * (1 + envAmt * Math.exp(-tt / 0.085)), 0.9);
    const x = (sawAt(ph1, dt) + sawAt(ph2, dt2)) * 0.42 * saw;
    const v3 = x - ic2;
    const v1 = co.a1 * ic1 + co.a2 * v3;
    const v2 = ic2 + co.a2 * ic1 + co.a3 * v3;
    ic1 = 2 * v1 - ic1;
    ic2 = 2 * v2 - ic2;
    let s = v2 + Math.sin(phs * TAU) * sub;
    s = Math.tanh(s * drive) / Math.tanh(drive);
    const relP = tt < dur ? 1 : Math.max(0, 1 - (tt - dur) / rel);
    s *= Math.min(1, tt / 0.005) * (0.76 + 0.24 * Math.exp(-tt / 0.14)) * relP * gain * 0.6;
    const idx = i0 + i;
    if (idx >= b.n) break;
    room(ctx, idx, s, s, send);
  }
}

export function sub(ctx, t, o = {}) {
  const { note, dur = 2, gain = 0.5, attack = 0.25, release = 0.6, drive = 1.3, send = 0.05 } = o;
  const i0 = Math.round(t * SR);
  const n = Math.floor((dur + release) * SR);
  const dt = midiHz(note) / SR;
  let ph = 0;
  const b = ctx.bus;
  for (let i = 0; i < n; i++) {
    const tt = i / SR;
    let a = tt < attack ? 0.5 - 0.5 * Math.cos((Math.PI * tt) / attack) : 1;
    if (tt > dur) a *= Math.max(0, 1 - (tt - dur) / release) ** 1.5;
    ph += dt;
    if (ph >= 1) ph -= 1;
    const s = (Math.tanh(Math.sin(ph * TAU) * drive) / Math.tanh(drive)) * a * gain;
    const idx = i0 + i;
    if (idx >= b.n) break;
    room(ctx, idx, s, s, send);
  }
}

export function pad(ctx, t, o = {}) {
  const {
    notes,
    dur,
    gain = 0.2,
    cutoff = 900,
    attack = 0.7,
    release = 1.3,
    detune = 7,
    send = 0.3,
    lfo = 0.16,
    drive = 0.9,
  } = o;
  const i0 = Math.round(t * SR);
  const n = Math.floor((dur + release) * SR);
  const base = 0.34 / Math.sqrt(notes.length);
  const votes = notes.map((m) => {
    const f = midiHz(m);
    return {
      dt: f / SR,
      dtl: (f * Math.pow(2, -detune / 1200)) / SR,
      dth: (f * Math.pow(2, detune / 1200)) / SR,
      dt5: (f * 0.5) / SR,
    };
  });
  const ph = notes.map(() => [rand(), rand(), rand(), rand()]);
  const lfoPh = rand() * TAU;
  let icL1 = 0;
  let icL2 = 0;
  let icR1 = 0;
  let icR2 = 0;
  let coL = svfCoef(cutoff, 0.85);
  let coR = coL;
  const b = ctx.bus;
  for (let i = 0; i < n; i++) {
    const tt = i / SR;
    let a = tt < attack ? 0.5 - 0.5 * Math.cos((Math.PI * tt) / attack) : 1;
    if (tt > dur) a *= Math.max(0, 1 - (tt - dur) / release) ** 1.6;
    let xl = 0;
    let xr = 0;
    for (let k = 0; k < votes.length; k++) {
      const v = votes[k];
      const p = ph[k];
      p[0] += v.dtl;
      if (p[0] >= 1) p[0] -= 1;
      p[1] += v.dt;
      if (p[1] >= 1) p[1] -= 1;
      p[2] += v.dth;
      if (p[2] >= 1) p[2] -= 1;
      p[3] += v.dt5;
      if (p[3] >= 1) p[3] -= 1;
      const sC = sawAt(p[1], v.dt);
      const tC = triAt(p[3]);
      xl += sawAt(p[0], v.dtl) + sC * 0.55 + tC * 0.4;
      xr += sawAt(p[2], v.dth) + sC * 0.55 + tC * 0.4;
    }
    xl *= base;
    xr *= base;
    if ((i & 63) === 0) {
      const fc = cutoff * (1 + lfo * Math.sin(lfoPh + tt * 0.5)) * (0.7 + 0.3 * Math.min(1, tt / 1.4));
      coL = svfCoef(fc, 0.85);
      coR = svfCoef(fc * 1.04, 0.85);
    }
    let v3 = xl - icL2;
    let v1 = coL.a1 * icL1 + coL.a2 * v3;
    let v2 = icL2 + coL.a2 * icL1 + coL.a3 * v3;
    icL1 = 2 * v1 - icL1;
    icL2 = 2 * v2 - icL2;
    let v3r = xr - icR2;
    let v1r = coR.a1 * icR1 + coR.a2 * v3r;
    let v2r = icR2 + coR.a2 * icR1 + coR.a3 * v3r;
    icR1 = 2 * v1r - icR1;
    icR2 = 2 * v2r - icR2;
    const g = gain * a;
    const idx = i0 + i;
    if (idx >= b.n) break;
    room(ctx, idx, (Math.tanh(v2 * drive) / drive) * g, (Math.tanh(v2r * drive) / drive) * g, send);
  }
}

export function keys(ctx, t, o = {}) {
  const {
    note,
    dur = 1.4,
    gain = 0.3,
    decay = 1.5,
    index = 2.3,
    pan = 0,
    send = 0.26,
    trem = 0.1,
  } = o;
  const [gl, gr] = panTo(pan);
  const f = midiHz(note);
  const i0 = Math.round(t * SR);
  const release = 0.35;
  const n = Math.floor(Math.min(dur + release, decay * 6) * SR);
  const b = ctx.bus;
  for (let i = 0; i < n; i++) {
    const tt = i / SR;
    const relP = tt < dur ? 1 : Math.max(0, 1 - (tt - dur) / release);
    const env = Math.min(1, tt / 0.005) * Math.exp(-tt / decay) * relP;
    const idxFm = index * Math.exp(-tt / 0.14) + 0.05;
    const mod = Math.sin(TAU * f * tt) * idxFm + 0.3 * Math.sin(TAU * 2 * f * tt) * idxFm * Math.exp(-tt / 0.1);
    let s = Math.sin(TAU * f * tt + mod) * 0.82;
    s += Math.sin(TAU * 2 * f * tt + 0.5 * Math.sin(TAU * f * tt)) * 0.1 * Math.exp(-tt / 0.3);
    s *= env * (1 + trem * Math.sin(TAU * 4.6 * tt + 0.4));
    s = Math.tanh(s * 1.1) * gain;
    const idx = i0 + i;
    if (idx >= b.n) break;
    room(ctx, idx, s * gl, s * gr, send);
  }
}

export function pluck(ctx, t, o = {}) {
  const {
    note,
    gain = 0.25,
    decay = 0.22,
    cutoff = 2600,
    env = 0.1,
    detune = 5,
    shape = 0.45,
    pan = 0,
    delay = 0,
    fb = 0.34,
    send = 0.2,
    echoes = 3,
  } = o;
  const f = midiHz(note);
  const n = Math.ceil(Math.min(decay * 7, 3) * SR);
  const buf = new Float32Array(n);
  const dt = f / SR;
  const dt2 = (f * Math.pow(2, detune / 1200)) / SR;
  const dt3 = (f * Math.pow(2, -detune / 1200)) / SR;
  let p1 = rand();
  let p2 = rand();
  let p3 = rand();
  let ic1 = 0;
  let ic2 = 0;
  let co = svfCoef(cutoff * 2, 0.95);
  for (let i = 0; i < n; i++) {
    const tt = i / SR;
    p1 += dt;
    if (p1 >= 1) p1 -= 1;
    p2 += dt2;
    if (p2 >= 1) p2 -= 1;
    p3 += dt3;
    if (p3 >= 1) p3 -= 1;
    const x = (sawAt(p1, dt) * (1 - shape * 0.5) + squareAt(p2, dt2) * shape + sawAt(p3, dt3) * 0.5) * 0.42;
    if ((i & 15) === 0) co = svfCoef(cutoff * (0.34 + 1.66 * Math.exp(-tt / env)), 1.05);
    const v3 = x - ic2;
    const v1 = co.a1 * ic1 + co.a2 * v3;
    const v2 = ic2 + co.a2 * ic1 + co.a3 * v3;
    ic1 = 2 * v1 - ic1;
    ic2 = 2 * v2 - ic2;
    const a = Math.min(1, tt / 0.002) * Math.exp(-tt / decay);
    buf[i] = Math.tanh(v2 * 1.25) * a;
  }
  scatter(ctx, t, buf, gain, pan, { delay, fb, send, echoes });
}

export function bell(ctx, t, o = {}) {
  const {
    note,
    gain = 0.2,
    decay = 0.9,
    ratio = 3.5,
    index = 2.0,
    pan = 0,
    send = 0.32,
    delay = 0,
    fb = 0.3,
    echoes = 3,
  } = o;
  const f = midiHz(note);
  const n = Math.ceil(Math.min(decay * 6, 5) * SR);
  const buf = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const tt = i / SR;
    const ix = index * Math.exp(-tt / (decay * 0.3));
    const s = Math.sin(TAU * f * tt + ix * Math.sin(TAU * f * ratio * tt)) * 0.8;
    const s2 = Math.sin(TAU * f * 2.01 * tt) * 0.14 * Math.exp(-tt / (decay * 0.4));
    const a = Math.min(1, tt / 0.003) * Math.exp(-tt / decay);
    buf[i] = Math.tanh((s + s2) * 1.1) * a;
  }
  scatter(ctx, t, buf, gain, pan, { delay, fb, send, echoes });
}

export function lead(ctx, t, o = {}) {
  const {
    note,
    dur = 0.8,
    gain = 0.3,
    cutoff = 2400,
    pan = 0,
    delay = 0.5625,
    fb = 0.32,
    send = 0.28,
    vib = 0.0035,
    attack = 0.018,
    release = 0.16,
    echoes = 3,
  } = o;
  const f0 = midiHz(note);
  const n = Math.ceil((dur + release + 0.02) * SR);
  const buf = new Float32Array(n);
  const dts = [-7, 0, 7].map((c) => (f0 * Math.pow(2, c / 1200)) / SR);
  const p = [rand(), rand(), rand()];
  const dtSub = (f0 * 0.5) / SR;
  let ps = rand();
  let ic1 = 0;
  let ic2 = 0;
  let co = svfCoef(cutoff, 1.0);
  let phVib = 0;
  for (let i = 0; i < n; i++) {
    const tt = i / SR;
    const vibAmt = 1 + vib * clamp((tt - 0.14) / 0.2, 0, 1) * Math.sin(TAU * 5.4 * tt);
    let x = 0;
    for (let k = 0; k < 3; k++) {
      p[k] += dts[k] * vibAmt;
      if (p[k] >= 1) p[k] -= 1;
      x += sawAt(p[k], dts[k]);
    }
    ps += dtSub * vibAmt;
    if (ps >= 1) ps -= 1;
    x = x * 0.3 + squareAt(ps, dtSub) * 0.16;
    if ((i & 15) === 0) co = svfCoef(cutoff * (0.58 + 0.42 * Math.exp(-tt / 0.14)), 1.0);
    const v3 = x - ic2;
    const v1 = co.a1 * ic1 + co.a2 * v3;
    const v2 = ic2 + co.a2 * ic1 + co.a3 * v3;
    ic1 = 2 * v1 - ic1;
    ic2 = 2 * v2 - ic2;
    let a = tt < attack ? 0.5 - 0.5 * Math.cos((Math.PI * tt) / attack) : 1;
    if (tt > dur) a *= Math.max(0, 1 - (tt - dur) / release) ** 1.4;
    buf[i] = Math.tanh(v2 * 1.3) * a;
  }
  void phVib;
  scatter(ctx, t, buf, gain, pan, { delay, fb, send, echoes });
}

export function braam(ctx, t, o = {}) {
  const {
    note = 38,
    gain = 0.9,
    dur = 2.2,
    cutoff = 1500,
    drive = 2.4,
    send = 0.4,
    chord = [0, 0, 12, 7, 12, 19, 24],
    attack = 0.02,
  } = o;
  const i0 = Math.round(t * SR);
  const n = Math.floor((dur + 0.6) * SR);
  const dets = [-11, 0, 9, -4, 6, -8, 13];
  const votes = chord.map((semi, k) => {
    const f = midiHz(note + semi);
    return {
      dt: (f * Math.pow(2, dets[k % dets.length] / 1200)) / SR,
      f,
      pan: k % 2 ? 0.55 : -0.55,
      w: k === 0 || k === 1 ? 0.8 : 0.55,
    };
  });
  const ph = votes.map(() => rand());
  const fSub = midiHz(note);
  let phS = 0;
  const dtS = fSub / SR;
  let icL1 = 0;
  let icL2 = 0;
  let icR1 = 0;
  let icR2 = 0;
  let coL = svfCoef(cutoff, 1.1);
  let coR = coL;
  const b = ctx.bus;
  for (let i = 0; i < n; i++) {
    const tt = i / SR;
    let xl = 0;
    let xr = 0;
    for (let k = 0; k < votes.length; k++) {
      const v = votes[k];
      ph[k] += v.dt;
      if (ph[k] >= 1) ph[k] -= 1;
      const s = sawAt(ph[k], v.dt) * v.w;
      const a = (v.pan + 1) * 0.5;
      xl += s * (1 - a * 0.85);
      xr += s * (a * 0.85 + 0.15);
    }
    xl *= 0.24;
    xr *= 0.24;
    if ((i & 31) === 0) {
      const open = tt < 0.22 ? tt / 0.22 : Math.exp(-(tt - 0.22) / 0.85);
      const fc = 160 + (cutoff - 160) * (0.25 + 0.75 * open);
      coL = svfCoef(fc, 1.1);
      coR = svfCoef(fc * 1.05, 1.1);
    }
    let v3 = xl - icL2;
    let v1 = coL.a1 * icL1 + coL.a2 * v3;
    let v2 = icL2 + coL.a2 * icL1 + coL.a3 * v3;
    icL1 = 2 * v1 - icL1;
    icL2 = 2 * v2 - icL2;
    let v3r = xr - icR2;
    let v1r = coR.a1 * icR1 + coR.a2 * v3r;
    let v2r = icR2 + coR.a2 * icR1 + coR.a3 * v3r;
    icR1 = 2 * v1r - icR1;
    icR2 = 2 * v2r - icR2;
    phS += dtS;
    if (phS >= 1) phS -= 1;
    const subS = Math.sin(phS * TAU) * 0.5;
    const env = Math.min(1, tt / attack) * Math.exp(-Math.max(0, tt - 0.12) / (dur * 0.52));
    const tail = tt > dur ? Math.max(0, 1 - (tt - dur) / 0.6) : 1;
    const g = gain * env * tail;
    const l = Math.tanh((v2 + subS) * drive) / Math.tanh(drive);
    const r = Math.tanh((v2r + subS) * drive) / Math.tanh(drive);
    const idx = i0 + i;
    if (idx >= b.n) break;
    room(ctx, idx, l * g, r * g, send);
  }
}

export function riser(ctx, t, o = {}) {
  const { dur = 1.6, gain = 0.7, f0 = 260, f1 = 6400, tone = 0, send = 0.22 } = o;
  const i0 = Math.round(t * SR);
  const n = Math.floor(dur * SR);
  let coL = svfCoef(f0, 1.5);
  let coR = coL;
  let icL1 = 0;
  let icL2 = 0;
  let icR1 = 0;
  let icR2 = 0;
  let ph = 0;
  const b = ctx.bus;
  for (let i = 0; i < n; i++) {
    const k = i / n;
    if ((i & 31) === 0) {
      const fc = f0 * Math.pow(f1 / f0, k * k);
      coL = svfCoef(fc, 1.5);
      coR = svfCoef(fc * 1.07, 1.5);
    }
    const env = Math.pow(k, 2.4) * (k > 0.975 ? (1 - k) / 0.025 : 1);
    const xl = noise();
    const xr = noise();
    let v3 = xl - icL2;
    let v1 = coL.a1 * icL1 + coL.a2 * v3;
    let v2 = icL2 + coL.a2 * icL1 + coL.a3 * v3;
    icL1 = 2 * v1 - icL1;
    icL2 = 2 * v2 - icL2;
    let v3r = xr - icR2;
    let v1r = coR.a1 * icR1 + coR.a2 * v3r;
    let v2r = icR2 + coR.a2 * icR1 + coR.a3 * v3r;
    icR1 = 2 * v1r - icR1;
    icR2 = 2 * v2r - icR2;
    let l = v1 * 0.9;
    let r = v1r * 0.9;
    if (tone > 0) {
      const f = 110 * Math.pow(8, k);
      ph += f / SR;
      const ts = Math.sin(ph * TAU) * tone;
      l += ts;
      r += ts;
    }
    const g = env * gain;
    const idx = i0 + i;
    if (idx >= b.n) break;
    room(ctx, idx, l * g, r * g, send);
  }
}

/** A moving band-passed noise whoosh. */
export function sweep(ctx, t, o = {}) {
  const {
    dur = 0.34,
    gain = 0.35,
    f0 = 5200,
    f1 = 420,
    q = 1.15,
    pan0 = -0.55,
    pan1 = 0.55,
    shape = 1.25,
    send = 0.14,
  } = o;
  const i0 = Math.round(t * SR);
  const n = Math.floor(dur * SR);
  let co = svfCoef(f0, q);
  let ic1 = 0;
  let ic2 = 0;
  const b = ctx.bus;
  for (let i = 0; i < n; i++) {
    const k = i / n;
    if ((i & 15) === 0) co = svfCoef(f0 * Math.pow(f1 / f0, k), q);
    const x = noise();
    const v3 = x - ic2;
    const v1 = co.a1 * ic1 + co.a2 * v3;
    const v2 = ic2 + co.a2 * ic1 + co.a3 * v3;
    ic1 = 2 * v1 - ic1;
    ic2 = 2 * v2 - ic2;
    const env = Math.pow(k, 0.55) * Math.pow(1 - k, shape);
    const [gl, gr] = panTo(pan0 + (pan1 - pan0) * k);
    const s = v1 * env * 1.15;
    const idx = i0 + i;
    if (idx >= b.n) break;
    room(ctx, idx, s * gain * gl, s * gain * gr, send);
  }
}

export function impact(ctx, t, o = {}) {
  const { gain = 1, f0 = 120, f1 = 38, decay = 0.5, noiseK = 0.5, drive = 2.0, send = 0.3 } = o;
  const i0 = Math.round(t * SR);
  const n = Math.floor((decay * 5 + 0.2) * SR);
  let ph = 0;
  let lpL = 0;
  let lpR = 0;
  const a = 1 - Math.exp(-TAU * 900 / SR);
  const b = ctx.bus;
  for (let i = 0; i < n; i++) {
    const tt = i / SR;
    const f = f1 + (f0 - f1) * Math.exp(-tt * 26);
    ph += f / SR;
    const sub = Math.sin(ph * TAU) * Math.exp(-tt / decay);
    const thr = Math.exp(-tt / 0.075) * noiseK;
    const nl = noise();
    const nr = noise();
    lpL += a * (nl - lpL);
    lpR += a * (nr - lpR);
    const l = Math.tanh((sub + lpL * thr * 1.6) * drive) / Math.tanh(drive);
    const r = Math.tanh((sub + lpR * thr * 1.6) * drive) / Math.tanh(drive);
    const g = gain * Math.min(1, tt / 0.003);
    const idx = i0 + i;
    if (idx >= b.n) break;
    room(ctx, idx, l * g, r * g, send);
  }
}

export function sparkle(ctx, t, o = {}) {
  const { notes = [86, 89, 93, 96], gain = 0.14, spread = 0.05, decay = 0.5, send = 0.4 } = o;
  for (let k = 0; k < notes.length; k++) {
    bell(ctx, t + k * spread, {
      note: notes[k],
      gain: gain * (1 - k * 0.1),
      decay,
      ratio: 3.5,
      index: 1.3,
      pan: k % 2 ? 0.45 : -0.45,
      send,
      echoes: 1,
      delay: 0.3,
      fb: 0.25,
    });
  }
}

/** 8-bit blip for arcade / coin moments. */
export function chip(ctx, t, o = {}) {
  const { note = 83, dur = 0.07, gain = 0.2, pan = 0, send = 0.12, wave = 'square' } = o;
  const f = midiHz(note);
  const dt = f / SR;
  const i0 = Math.round(t * SR);
  const n = Math.floor((dur + 0.02) * SR);
  let ph = 0;
  let lp = 0;
  const a = 1 - Math.exp(-TAU * 5200 / SR);
  const b = ctx.bus;
  for (let i = 0; i < n; i++) {
    const tt = i / SR;
    ph += dt;
    if (ph >= 1) ph -= 1;
    const x = wave === 'square' ? squareAt(ph, dt) * 0.6 : triAt(ph) * 0.9;
    lp += a * (x - lp);
    const env = Math.min(1, tt / 0.002) * (tt < dur ? 1 : Math.max(0, 1 - (tt - dur) / 0.02)) * Math.exp(-tt / (dur * 0.9));
    const s = lp * env * gain;
    const [gl, gr] = panTo(pan);
    const idx = i0 + i;
    if (idx >= b.n) break;
    room(ctx, idx, s * gl, s * gr, send);
  }
}

/* ------------------------------------------------------------- foley --- */

/** Mechanical keyboard thock. */
export function key(ctx, t, o = {}) {
  const { gain = 0.2, pan = 0, pitch = 1, send = 0.03 } = o;
  const i0 = Math.round(t * SR);
  const n = Math.floor(0.075 * SR);
  const [gl, gr] = panTo(pan);
  let co1 = svfCoef(2300 * pitch, 1.3);
  let ic1 = 0;
  let ic2 = 0;
  let co2 = svfCoef(900 * pitch, 1.0);
  let jc1 = 0;
  let jc2 = 0;
  let ph = 0;
  const body = 165 * pitch;
  const b = ctx.bus;
  for (let i = 0; i < n; i++) {
    const tt = i / SR;
    if ((i & 15) === 0) {
      co1 = svfCoef(2300 * pitch, 1.3);
      co2 = svfCoef(900 * pitch, 1.0);
    }
    const x = noise();
    let v3 = x - ic2;
    let v1 = co1.a1 * ic1 + co1.a2 * v3;
    const v2 = ic2 + co1.a2 * ic1 + co1.a3 * v3;
    ic1 = 2 * v1 - ic1;
    ic2 = 2 * v2 - ic2;
    const hi = v1 * Math.exp(-tt / 0.0055);
    v3 = x - jc2;
    v1 = co2.a1 * jc1 + co2.a2 * v3;
    const jv2 = jc2 + co2.a2 * jc1 + co2.a3 * v3;
    jc1 = 2 * v1 - jc1;
    jc2 = 2 * jv2 - jc2;
    const mid = v1 * Math.exp(-tt / 0.011) * 0.55;
    const f = body * (1 + 0.5 * Math.exp(-tt * 90));
    ph += f / SR;
    const thock = Math.sin(ph * TAU) * Math.exp(-tt / 0.02) * 0.7;
    const s = (hi * 0.9 + mid + thock) * gain * Math.min(1, tt / 0.0008);
    const idx = i0 + i;
    if (idx >= b.n) break;
    room(ctx, idx, s * gl, s * gr, send);
  }
}

/** Mouse click (down + up tick). */
export function mouseClick(ctx, t, o = {}) {
  const { gain = 0.16, pan = 0, send = 0.03, double = false } = o;
  const [gl, gr] = panTo(pan);
  const i0 = Math.round(t * SR);
  const n = Math.floor((double ? 0.11 : 0.06) * SR);
  let lp = 0;
  const a = 1 - Math.exp(-TAU * 2800 / SR);
  let ph = 0;
  const b = ctx.bus;
  for (let i = 0; i < n; i++) {
    const tt = i / SR;
    const tb = double && tt > 0.055 ? tt - 0.055 : tt;
    const env = Math.exp(-tb / 0.004) * (double && tt > 0.03 && tt < 0.055 ? 0 : 1);
    const x = noise();
    lp += a * (x - lp);
    const hp = x - lp;
    ph += 1900 / SR;
    const s = (hp * 0.8 + Math.sin(ph * TAU) * 0.3) * env * gain;
    const idx = i0 + i;
    if (idx >= b.n) break;
    room(ctx, idx, s * gl, s * gr, send);
  }
}

/** Tuned accent for pop lines: marimba-like FM note + low thump + tick. */
export function popHit(ctx, t, o = {}) {
  const { note = 74, gain = 0.34, pan = 0, send = 0.22, thump = 0.55, bright = 1 } = o;
  const [gl, gr] = panTo(pan);
  const f = midiHz(note);
  const i0 = Math.round(t * SR);
  const n = Math.floor(0.5 * SR);
  let ph = 0;
  const b = ctx.bus;
  for (let i = 0; i < n; i++) {
    const tt = i / SR;
    const ix = 1.6 * bright * Math.exp(-tt / 0.05);
    const fm = Math.sin(TAU * f * tt + ix * Math.sin(TAU * f * 3.5 * tt)) * Math.exp(-tt / 0.16);
    const fT = 44 + 80 * Math.exp(-tt * 48);
    ph += fT / SR;
    const th = Math.sin(ph * TAU) * Math.exp(-tt / 0.085) * thump;
    const tick = noise() * Math.exp(-tt / 0.0035) * 0.35;
    const s = Math.tanh((fm * 0.8 + th + tick) * 1.3) * Math.min(1, tt / 0.0015) * gain;
    const idx = i0 + i;
    if (idx >= b.n) break;
    room(ctx, idx, s * gl, s * gr, send);
  }
}

/** Heavy rubber-stamp slam with metallic ring. */
export function stampSlam(ctx, t, o = {}) {
  const { gain = 0.85, pan = 0, send = 0.36, pitch = 1 } = o;
  const i0 = Math.round(t * SR);
  const n = Math.floor(1.1 * SR);
  const partials = [271, 433, 719, 1093].map((f) => ({ f: f * pitch, p: rand() * TAU, d: randRange(0.16, 0.34), a: randRange(0.1, 0.2) }));
  let ph = 0;
  let lp = 0;
  let ic1 = 0;
  let ic2 = 0;
  let co = svfCoef(700, 0.8);
  const la = 1 - Math.exp(-TAU * 2200 / SR);
  const b = ctx.bus;
  for (let i = 0; i < n; i++) {
    const tt = i / SR;
    const f = 40 + 95 * Math.exp(-tt * 34);
    ph += f / SR;
    const sub = Math.sin(ph * TAU) * Math.exp(-tt / 0.24);
    const x = noise();
    lp += la * (x - lp);
    const hp = x - lp;
    const v3 = hp - ic2;
    const v1 = co.a1 * ic1 + co.a2 * v3;
    const v2 = ic2 + co.a2 * ic1 + co.a3 * v3;
    ic1 = 2 * v1 - ic1;
    ic2 = 2 * v2 - ic2;
    const smack = v1 * Math.exp(-tt / 0.055) * 1.5;
    const crack = hp * Math.exp(-tt / 0.012) * 0.7;
    let ring = 0;
    for (let k = 0; k < partials.length; k++) {
      const p = partials[k];
      ring += Math.sin(TAU * p.f * tt + p.p) * Math.exp(-tt / p.d) * p.a;
    }
    const s = Math.tanh((sub * 0.95 + smack + crack + ring * 0.8) * 1.5) * gain * Math.min(1, tt / 0.0015);
    const idx = i0 + i;
    if (idx >= b.n) break;
    room(ctx, idx, s, s, send);
  }
}

/** Clean FM chime (notifications, arrivals). */
export function chime(ctx, t, o = {}) {
  const { note = 76, gain = 0.22, decay = 0.55, pan = 0, send = 0.34, bright = 1.4, delay = 0, fb = 0.3 } = o;
  bell(ctx, t, { note, gain, decay, ratio: 3.5, index: bright, pan, send, delay, fb, echoes: delay ? 2 : 0 });
}

/** Two-note upward coin blip. */
export function coin(ctx, t, o = {}) {
  const { gain = 0.2, pan = 0, send = 0.16, root = 83 } = o;
  chip(ctx, t, { note: root, dur: 0.065, gain: gain * 0.85, pan, send, wave: 'square' });
  chip(ctx, t + 0.07, { note: root + 5, dur: 0.2, gain, pan, send, wave: 'square' });
}

/** Soft two-tone "nope" buzzer. */
export function buzz(ctx, t, o = {}) {
  const { gain = 0.3, pan = 0, send = 0.1, base = 46 } = o;
  const i0 = Math.round(t * SR);
  const n = Math.floor(0.34 * SR);
  const segs = [
    { at: 0, len: 0.1, note: base + 4 },
    { at: 0.115, len: 0.2, note: base },
  ];
  const [gl, gr] = panTo(pan);
  let lp = 0;
  const a = 1 - Math.exp(-TAU * 1400 / SR);
  const b = ctx.bus;
  for (let i = 0; i < n; i++) {
    const tt = i / SR;
    let s = 0;
    for (const seg of segs) {
      const tb = tt - seg.at;
      if (tb < 0 || tb > seg.len) continue;
      const dt = midiHz(seg.note + (tb > seg.len - 0.03 ? -0.6 : 0)) / SR;
      const ph = (tb * dt * SR) % 1;
      const env = Math.min(1, tb / 0.004) * Math.min(1, (seg.len - tb) / 0.02);
      s += squareAt(ph, dt) * env;
    }
    lp += a * (s - lp);
    const v = Math.tanh(lp * 1.4) * gain * 0.7;
    const idx = i0 + i;
    if (idx >= b.n) break;
    room(ctx, idx, v * gl, v * gr, send);
  }
}

/** Rising send-whoosh with a small chime at the end. */
export function sendWhoosh(ctx, t, o = {}) {
  const { gain = 0.28, pan = 0, dur = 0.24, note = 79, chimeGain = 0.14 } = o;
  sweep(ctx, t, {
    dur,
    gain: gain * 0.9,
    f0: 600,
    f1: 3800,
    q: 1.4,
    pan0: pan - 0.2,
    pan1: pan + 0.25,
    shape: 0.55,
    send: 0.18,
  });
  if (chimeGain > 0) chime(ctx, t + dur * 0.86, { note, gain: chimeGain, decay: 0.4, pan, send: 0.35, bright: 1.1 });
}

/** Soft low thud. */
export function thud(ctx, t, o = {}) {
  const { gain = 0.4, pan = 0, decay = 0.15, f0 = 95, f1 = 46, send = 0.08 } = o;
  const [gl, gr] = panTo(pan);
  const i0 = Math.round(t * SR);
  const n = Math.floor(decay * 6 * SR);
  let ph = 0;
  let lp = 0;
  const a = 1 - Math.exp(-TAU * 500 / SR);
  const b = ctx.bus;
  for (let i = 0; i < n; i++) {
    const tt = i / SR;
    const f = f1 + (f0 - f1) * Math.exp(-tt * 40);
    ph += f / SR;
    lp += a * (noise() - lp);
    const s = (Math.sin(ph * TAU) + lp * 1.4) * Math.exp(-tt / decay) * Math.min(1, tt / 0.002) * gain;
    const idx = i0 + i;
    if (idx >= b.n) break;
    room(ctx, idx, s * gl, s * gr, send);
  }
}

/** Little downward "sad" glide. */
export function slide(ctx, t, o = {}) {
  const { gain = 0.16, dur = 0.5, from = 392, to = 185, pan = 0, send = 0.14, vib = 0.012 } = o;
  const [gl, gr] = panTo(pan);
  const i0 = Math.round(t * SR);
  const n = Math.floor((dur + 0.1) * SR);
  let ph = 0;
  const b = ctx.bus;
  for (let i = 0; i < n; i++) {
    const tt = i / SR;
    const k = Math.min(1, tt / dur);
    const f = from * Math.pow(to / from, Math.pow(k, 0.85)) * (1 + vib * Math.sin(TAU * 6 * tt));
    ph += f / SR;
    const s = (Math.sin(ph * TAU) + 0.25 * Math.sin(ph * TAU * 2)) * Math.exp(-tt / (dur * 0.9)) * Math.min(1, tt / 0.02) * gain;
    const idx = i0 + i;
    if (idx >= b.n) break;
    room(ctx, idx, s * gl, s * gr, send);
  }
}

/** Tiny UI / tally tick. */
export function tick(ctx, t, o = {}) {
  const { gain = 0.1, pan = 0, freq = 1150, send = 0.08, decay = 0.006 } = o;
  const [gl, gr] = panTo(pan);
  const i0 = Math.round(t * SR);
  const n = Math.floor(0.04 * SR);
  let ph = 0;
  const b = ctx.bus;
  for (let i = 0; i < n; i++) {
    const tt = i / SR;
    ph += freq / SR;
    const s = (Math.sin(ph * TAU) * 0.7 + noise() * Math.exp(-tt / 0.0025) * 0.7) * Math.exp(-tt / decay) * gain;
    const idx = i0 + i;
    if (idx >= b.n) break;
    room(ctx, idx, s * gl, s * gr, send);
  }
}

/** Lub-dub heart thump pair. */
export function heart(ctx, t, o = {}) {
  const { gain = 0.32, pan = 0, gap = 0.17, send = 0.06 } = o;
  thud(ctx, t, { gain, pan, decay: 0.085, f0: 72, f1: 42, send });
  thud(ctx, t + gap, { gain: gain * 0.72, pan, decay: 0.08, f0: 66, f1: 40, send });
}

/** Flatline monitor blip. */
export function flatline(ctx, t, o = {}) {
  const { gain = 0.07, dur = 1.25, freq = 880, pan = 0, send = 0.2 } = o;
  const [gl, gr] = panTo(pan);
  const i0 = Math.round(t * SR);
  const n = Math.floor(dur * SR);
  let ph = 0;
  const b = ctx.bus;
  for (let i = 0; i < n; i++) {
    const tt = i / SR;
    ph += freq / SR;
    const s = Math.sin(ph * TAU) * Math.min(1, tt / 0.008) * Math.min(1, (dur - tt) / 0.04) * gain;
    const idx = i0 + i;
    if (idx >= b.n) break;
    room(ctx, idx, s * gl, s * gr, send);
  }
}
