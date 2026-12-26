/**
 * Small offline DSP toolkit for the soundtrack: stereo buses, seeded noise,
 * band-limited oscillators, an SVF, a feedback-delay-network reverb and a WAV
 * writer. No dependencies, 48 kHz float32 throughout.
 */

export const SR = 48000;
export const TAU = Math.PI * 2;
export const midiHz = (m) => 440 * Math.pow(2, (m - 69) / 12);
export const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
export const lerp = (a, b, k) => a + (b - a) * k;
export const dbToGain = (d) => Math.pow(10, d / 20);

export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let _rng = mulberry32(0x51ed270b);
export const seed = (s) => {
  _rng = mulberry32(s);
};
export const rand = () => _rng();
export const noise = () => _rng() * 2 - 1;
export const randRange = (a, b) => a + (b - a) * _rng();

export class Bus {
  constructor(seconds) {
    this.n = Math.ceil(seconds * SR);
    this.L = new Float32Array(this.n);
    this.R = new Float32Array(this.n);
  }
}

export function panTo(pan) {
  const a = (clamp(pan, -1, 1) + 1) * 0.25 * Math.PI;
  return [Math.cos(a), Math.sin(a)];
}

/* ----------------------------------------------------- oscillators --- */

export function blep(t, dt) {
  if (t < dt) {
    t /= dt;
    return t + t - t * t - 1;
  }
  if (t > 1 - dt) {
    t = (t - 1) / dt;
    return t * t + t + t + 1;
  }
  return 0;
}

export const sawAt = (ph, dt) => 2 * ph - 1 - blep(ph, dt);
export const squareAt = (ph, dt) => {
  let s = ph < 0.5 ? 1 : -1;
  s += blep(ph, dt);
  s -= blep((ph + 0.5) % 1, dt);
  return s;
};
export function triAt(ph) {
  const p = ph % 1;
  return p < 0.25 ? 4 * p : p < 0.75 ? 2 - 4 * p : 4 * p - 4;
}

/* State-variable filter (TPT). Coefficients are cheap enough to refresh
   every block or every sample. */
export function svfCoef(fc, q) {
  const f = Math.min(Math.max(fc, 20), SR * 0.45);
  const g = Math.tan(Math.PI * f / SR);
  const k = 1 / q;
  const a1 = 1 / (1 + g * (g + k));
  return { a1, a2: g * a1, a3: g * g * a1, k };
}

/* ---------------------------------------------------------- effects --- */

/**
 * Stereo feedback-delay-network reverb, run over a send bus and accumulated
 * into `out`. Two independent 4-line Householder FDNs (left / right) with
 * different delay lengths: the Householder matrix is orthogonal, so the loop
 * gain is exactly `decay * 0.985` and can never run away. Input is high-passed
 * and slightly cross-fed so the tail stays wide without smearing the low end.
 */
export function reverb(send, out, { decay = 0.88, damp = 0.32, hp = 190, gain = 1 } = {}) {
  const n = send.n;
  const lenL = [1931, 2221, 2557, 2903];
  const lenR = [2011, 2311, 2671, 3041];
  const maxLen = 3100;
  const lines = [...lenL, ...lenR].map((l) => ({ buf: new Float32Array(maxLen), len: l, i: 0, lp: 0 }));
  const g = clamp(decay, 0, 0.95) * 0.985;
  const pre = 158; // ~3.3ms of pre-delay so transients stay crisp
  const hpA = 1 - Math.exp(-TAU * hp / SR);
  const dampA = clamp(damp, 0.02, 1);
  const c = [0, 0, 0, 0];
  let hpL = 0;
  let hpR = 0;
  const xl = new Float32Array(n + pre);
  const xr = new Float32Array(n + pre);
  for (let i = 0; i < n; i++) {
    hpL += hpA * (send.L[i] - hpL);
    hpR += hpA * (send.R[i] - hpR);
    const l = send.L[i] - hpL;
    const r = send.R[i] - hpR;
    xl[i + pre] = l * 0.8 + r * 0.2;
    xr[i + pre] = r * 0.8 + l * 0.2;
  }
  for (let i = 0; i < n + pre; i++) {
    const il = xl[i];
    const ir = xr[i];

    for (let k = 0; k < 4; k++) c[k] = lines[k].buf[lines[k].i];
    const sl = c[0] + c[1] + c[2] + c[3];
    const tapL = c[0] - c[1] + c[2] - c[3];
    for (let k = 0; k < 4; k++) {
      const line = lines[k];
      const fb = (c[k] - 0.5 * sl) * g;
      line.lp += dampA * (fb - line.lp);
      line.buf[line.i] = (k === 0 ? il : k === 1 ? ir : 0) + line.lp;
      line.i = (line.i + 1) % line.len;
    }

    for (let k = 0; k < 4; k++) c[k] = lines[4 + k].buf[lines[4 + k].i];
    const sr = c[0] + c[1] + c[2] + c[3];
    const tapR = c[0] + c[1] - c[2] + c[3];
    for (let k = 0; k < 4; k++) {
      const line = lines[4 + k];
      const fb = (c[k] - 0.5 * sr) * g;
      line.lp += dampA * (fb - line.lp);
      line.buf[line.i] = (k === 0 ? ir : k === 1 ? il : 0) + line.lp;
      line.i = (line.i + 1) % line.len;
    }

    if (i >= pre) {
      const j = i - pre;
      out.L[j] += tapL * 0.3 * gain;
      out.R[j] += tapR * 0.3 * gain;
    }
  }
}

/** RBJ low shelf, applied in place: holds sub energy down so narration stays on top. */
export function lowShelfInPlace(L, R, { f = 85, gain = -3.5, q = 0.7 } = {}) {
  const A = Math.pow(10, gain / 40);
  const w0 = (2 * Math.PI * f) / SR;
  const alpha = Math.sin(w0) / (2 * q);
  const cos = Math.cos(w0);
  const sq = Math.sqrt(A);
  const a0 = A + 1 + (A - 1) * cos + 2 * sq * alpha;
  const b0 = (A * (A + 1 - (A - 1) * cos + 2 * sq * alpha)) / a0;
  const b1 = (2 * A * (A - 1 - (A + 1) * cos)) / a0;
  const b2 = (A * (A + 1 - (A - 1) * cos - 2 * sq * alpha)) / a0;
  const a1 = (-2 * (A - 1 + (A + 1) * cos)) / a0;
  const a2 = (A + 1 + (A - 1) * cos - 2 * sq * alpha) / a0;
  for (const buf of [L, R]) {
    let x1 = 0;
    let x2 = 0;
    let y1 = 0;
    let y2 = 0;
    for (let i = 0; i < buf.length; i++) {
      const x = buf[i];
      const y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
      x2 = x1;
      x1 = x;
      y2 = y1;
      y1 = y;
      buf[i] = y;
    }
  }
}

/* ------------------------------------------------------------- wav --- */

export function writeWav(file, L, R, n = L.length) {
  const bytesPerSample = 2;
  const dataSize = n * 2 * bytesPerSample;
  const buf = Buffer.alloc(44 + dataSize);
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + dataSize, 4);
  buf.write('WAVE', 8);
  buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(2, 22);
  buf.writeUInt32LE(SR, 24);
  buf.writeUInt32LE(SR * 2 * bytesPerSample, 28);
  buf.writeUInt16LE(2 * bytesPerSample, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(dataSize, 40);
  let o = 44;
  for (let i = 0; i < n; i++) {
    const l = clamp(L[i], -1, 1);
    const r = clamp(R[i], -1, 1);
    buf.writeInt16LE(Math.round(l * 32767), o);
    buf.writeInt16LE(Math.round(r * 32767), o + 2);
    o += 4;
  }
  return buf;
}
