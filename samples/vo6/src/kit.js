import * as THREE from 'three';

export const TAU = Math.PI * 2;

export const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const sat = (x) => clamp(x, 0, 1);
export const lerp = (a, b, k) => a + (b - a) * k;
export const invLerp = (a, b, x) => clamp((x - a) / (b - a));
/** Progress of `t` across [a,b], clamped 0..1. */
export const span = (t, a, b) => sat((t - a) / (b - a));

export const smooth = (a, b, x) => {
  const k = invLerp(a, b, x);
  return k * k * (3 - 2 * k);
};

export const ease = {
  inCubic: (k) => k * k * k,
  outCubic: (k) => 1 - Math.pow(1 - k, 3),
  inOutCubic: (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2),
  outQuint: (k) => 1 - Math.pow(1 - k, 5),
  outExpo: (k) => (k >= 1 ? 1 : 1 - Math.pow(2, -10 * k)),
  inExpo: (k) => (k <= 0 ? 0 : Math.pow(2, 10 * k - 10)),
  inOutQuint: (k) => (k < 0.5 ? 16 * k ** 5 : 1 - Math.pow(-2 * k + 2, 5) / 2),
  outBack: (k, s = 1.7) => 1 + (s + 1) * Math.pow(k - 1, 3) + s * Math.pow(k - 1, 2),
  inBack: (k, s = 1.7) => (s + 1) * k * k * k - s * k * k,
};

/** 0 → 1 → 0 bump over the normalized window. */
export const pulse = (k) => Math.sin(sat(k) * Math.PI);

/** Damped spring settle, 0 → 1 with overshoot. */
export function spring(t, freq = 18, damp = 7) {
  if (t <= 0) return 0;
  return 1 - Math.exp(-damp * t) * Math.cos(freq * t);
}

/** Seeded PRNG so every render of the timeline is identical. */
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let x = Math.imul(a ^ (a >>> 15), 1 | a);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

export const FONT_SANS = "'Inter', system-ui, sans-serif";
export const FONT_MONO = "'JetBrains Mono', ui-monospace, monospace";

/** Crisp UI surface: a 2D canvas bound to a texture that can redraw on demand. */
export function surface(width, height, draw, { transparent = true } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  texture.generateMipmaps = true;
  const redraw = (arg) => {
    ctx.save();
    ctx.clearRect(0, 0, width, height);
    if (!transparent) {
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, width, height);
    }
    draw(ctx, width, height, arg);
    ctx.restore();
    texture.needsUpdate = true;
  };
  redraw();
  return { canvas, ctx, texture, redraw, width, height };
}

export function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

export function font(ctx, weight, size, family = FONT_SANS) {
  ctx.font = `${weight} ${size}px ${family}`;
}

/** Soft radial falloff used for additive glows and particle dots. */
export function glowTexture(size = 256, stops = [[0, 1], [0.35, 0.55], [0.7, 0.12], [1, 0]]) {
  return surface(size, size, (ctx) => {
    const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    for (const [o, a] of stops) g.addColorStop(o, `rgba(255,255,255,${a})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  }).texture;
}

/** Hard-ish ring used for click ripples and impact waves. */
export function ringTexture(size = 512) {
  return surface(size, size, (ctx) => {
    const c = size / 2;
    const g = ctx.createRadialGradient(c, c, size * 0.30, c, c, size * 0.5);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.62, 'rgba(255,255,255,0.05)');
    g.addColorStop(0.82, 'rgba(255,255,255,0.95)');
    g.addColorStop(0.93, 'rgba(255,255,255,0.35)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  }).texture;
}

/** Tileable film grain, used as a CSS overlay so it costs nothing in WebGL. */
export function grainTile(size = 192) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(size, size);
  const r = rng(1337);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = 96 + Math.floor(r() * 96);
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return c.toDataURL('image/png');
}

export const color = (hex) => new THREE.Color(hex);
