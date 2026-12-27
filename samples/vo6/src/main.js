/**
 * Video 6 player + frame capture engine.
 *
 * Two renderers share the clock: a WebGL "Loop District" world for 'world'
 * beats (src/world.js) and the 2D editorial board canvas for everything else
 * (src/film.js → src/boards.js). A frame is a pure function of t, so the page
 * is both the live player and the offline frame source for render.mjs.
 */

import * as THREE from 'three';
import * as K from './kit.js';
import { DURATION, beatAt } from './script.js';
import { Film } from './film.js';
import { createWorld } from './world.js';
import { VoOverlay } from './vooverlay.js';
import { VO_WORDS } from './vowords.js';
import { VO_ENV } from './voenv.js';

const { clamp } = K;
const QUERY = new URLSearchParams(location.search);
const RENDER = QUERY.has('render');
// WebGL frames render in software (SwiftShader), so the offline renderer can trade
// internal resolution for speed; capture always upscales to the full 1920x1080 frame.
const RES_SCALE = RENDER ? (Number(QUERY.get('res')) || 1) : 1;

const canvas = document.getElementById('view');
const stage = document.getElementById('stage');
const flashEl = document.getElementById('flash');
const grainEl = document.getElementById('grain');
grainEl.style.backgroundImage = `url(${K.grainTile()})`;
const boardEl = document.getElementById('board');
const film = new Film(boardEl, flashEl);
const voEl = document.getElementById('vo');
const voOverlay = new VoOverlay(voEl, VO_WORDS, VO_ENV);

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: true });
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.setPixelRatio(1);

const world = createWorld(renderer);
window.__three = { world, THREE };

/* ───────────────────────── sizing ───────────────────────── */

function resize() {
  let w;
  let h;
  if (RENDER) {
    w = 1920;
    h = 1080;
  } else {
    w = stage.clientWidth;
    h = stage.clientHeight;
  }
  const dpr = RENDER ? 1 : Math.min(window.devicePixelRatio || 1, 1.5);
  renderer.setPixelRatio(dpr);
  renderer.setSize(Math.round(w * RES_SCALE), Math.round(h * RES_SCALE), false);
  canvas.style.width = '100%';
  canvas.style.height = '100%';
  world.setAspect(w / h);
}

/* ───────────────────────── frame ───────────────────────── */

let lastBeat = null;

function worldFlash(t, beat) {
  const d = t - beat.t0;
  const amp = beat.shot === 'hook' ? 0.26 : beat.shot === 'billboard' || beat.shot === 'flatline' || beat.shot === 'dropoff' ? 0.14 : 0.2;
  if (d < 0 || d > 0.3) return 0;
  return amp * Math.exp(-d / 0.055);
}

function setTime(t) {
  const tt = clamp(t, 0, DURATION);
  const beat = beatAt(tt);
  lastBeat = beat;
  if (beat.kind === 'world') {
    boardEl.style.display = 'none';
    canvas.style.display = 'block';
    world.render(tt, beat);
    const f = worldFlash(tt, beat);
    flashEl.style.opacity = f.toFixed(3);
    flashEl.style.background = '#dfe6ff';
  } else {
    boardEl.style.display = 'block';
    canvas.style.display = 'none';
    film.draw(tt);
  }
  // stepped film grain
  const frame = Math.round(tt * 30);
  const gx = (frame * 53 + 17) % 192;
  const gy = (frame * 97 + 41) % 192;
  grainEl.style.backgroundPosition = `${-gx}px ${-gy}px`;
  voOverlay.draw(tt);
}

/* ───────────────────────── offline capture ───────────────────────── */

let capCv = null;
let capCtx = null;
let capGrain = null;
let capVig = null;

async function initCapture() {
  capCv = document.createElement('canvas');
  capCv.width = 1920;
  capCv.height = 1080;
  capCtx = capCv.getContext('2d');

  const img = new Image();
  img.src = K.grainTile();
  await img.decode();
  capGrain = capCtx.createPattern(img, 'repeat');

  capVig = document.createElement('canvas');
  capVig.width = 1920;
  capVig.height = 1080;
  const v = capVig.getContext('2d');
  v.save();
  v.translate(960, 1080 * 0.46);
  v.scale(1920 * 1.2, 1080 * 0.95);
  const rg = v.createRadialGradient(0, 0, 0, 0, 0, 1);
  rg.addColorStop(0.52, 'rgba(0,0,0,0)');
  rg.addColorStop(0.88, 'rgba(0,0,0,0.55)');
  rg.addColorStop(1, 'rgba(0,0,0,0.82)');
  v.fillStyle = rg;
  v.fillRect(-2, -2, 4, 4);
  v.restore();
  const lg = v.createLinearGradient(0, 0, 0, 1080);
  lg.addColorStop(0, 'rgba(4,6,14,0.25)');
  lg.addColorStop(0.22, 'rgba(0,0,0,0)');
  lg.addColorStop(0.8, 'rgba(0,0,0,0)');
  lg.addColorStop(1, 'rgba(0,0,0,0.35)');
  v.fillStyle = lg;
  v.fillRect(0, 0, 1920, 1080);
}

window.__captureFrame = (t, q = 0.9) => {
  setTime(t);
  const beat = beatAt(clamp(t, 0, DURATION));
  const src = beat.kind === 'world' ? canvas : boardEl;
  capCtx.globalAlpha = 1;
  capCtx.globalCompositeOperation = 'source-over';
  capCtx.drawImage(src, 0, 0, 1920, 1080);
  capCtx.globalCompositeOperation = 'overlay';
  capCtx.globalAlpha = 0.16;
  capCtx.fillStyle = capGrain;
  capCtx.fillRect(0, 0, 1920, 1080);
  capCtx.globalCompositeOperation = 'source-over';
  capCtx.globalAlpha = 1;
  capCtx.drawImage(capVig, 0, 0);
  capCtx.drawImage(voEl, 0, 0, 1920, 1080);
  const f = parseFloat(flashEl.style.opacity || '0');
  if (f > 0.002) {
    capCtx.globalCompositeOperation = 'screen';
    capCtx.globalAlpha = Math.min(1, f);
    capCtx.fillStyle = flashEl.style.background || '#dfe6ff';
    capCtx.fillRect(0, 0, 1920, 1080);
    capCtx.globalAlpha = 1;
    capCtx.globalCompositeOperation = 'source-over';
  }
  return capCv.toDataURL('image/jpeg', q).slice(23);
};

/* ───────────────────────── boot + player ───────────────────────── */

async function boot() {
  if (RENDER) document.body.classList.add('render');
  await Promise.all([
    document.fonts.load('900 100px Inter'),
    document.fonts.load('800 100px Inter'),
    document.fonts.load('750 100px Inter'),
    document.fonts.load('700 100px Inter'),
    document.fonts.load('600 100px Inter'),
    document.fonts.load('550 100px Inter'),
    document.fonts.load('500 100px Inter'),
    document.fonts.load('500 40px "JetBrains Mono"'),
    document.fonts.load('600 40px "JetBrains Mono"'),
    document.fonts.load('700 40px "JetBrains Mono"'),
  ]);
  await document.fonts.ready;

  resize();
  window.addEventListener('resize', () => {
    if (RENDER) return;
    resize();
    setTime(currentT);
  });

  setTime(0);
  await initCapture();

  window.__duration = DURATION;
  window.__renderFrame = (t) => {
    setTime(t);
    return true;
  };
  window.__ready = true;
  void lastBeat;

  if (RENDER) return;

  const audio = new Audio('./audio/full-mix.m4a');
  audio.preload = 'auto';
  const playBtn = document.getElementById('play');
  const playIcon = document.getElementById('playIcon');
  const track = document.getElementById('track');
  const fill = document.getElementById('fill');
  const head = document.getElementById('head');
  const timeEl = document.getElementById('time');
  let playing = false;

  const ICON_PLAY = 'M8 5v14l11-7z';
  const ICON_PAUSE = 'M6 5h4v14H6zM14 5h4v14h-4z';

  function setPlaying(v) {
    playing = v;
    playIcon.setAttribute('d', v ? ICON_PAUSE : ICON_PLAY);
    playBtn.setAttribute('aria-label', v ? 'Pause' : 'Play');
    if (v) {
      if (currentT >= DURATION - 0.1) {
        currentT = 0;
        audio.currentTime = 0;
      } else if (audio.currentTime > currentT + 0.2 || Math.abs(audio.currentTime - currentT) > 0.35) {
        audio.currentTime = currentT;
      }
      audio.play().catch((err) => console.warn('audio play rejected:', err && err.name));
    } else {
      audio.pause();
    }
  }

  playBtn.addEventListener('click', () => setPlaying(!playing));
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space') {
      e.preventDefault();
      setPlaying(!playing);
    }
  });
  function seek(clientX) {
    const r = track.getBoundingClientRect();
    const k = clamp((clientX - r.left) / r.width);
    currentT = k * DURATION;
    audio.currentTime = currentT;
    setTime(currentT);
  }
  track.addEventListener('pointerdown', (e) => {
    seek(e.clientX);
    const move = (ev) => seek(ev.clientX);
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  });
  // keyboard scrub on the slider
  track.addEventListener('keydown', (e) => {
    if (e.code === 'ArrowRight' || e.code === 'ArrowLeft') {
      e.preventDefault();
      currentT = clamp(currentT + (e.code === 'ArrowRight' ? 5 : -5), 0, DURATION);
      audio.currentTime = currentT;
      setTime(currentT);
    }
  });
  audio.addEventListener('ended', () => setPlaying(false));

  // Idle on the closing frame; the library links ask for the first frame instead.
  currentT = QUERY.get('start') === '0' ? 0 : DURATION - 0.05;
  setTime(currentT);
  audio.addEventListener('loadedmetadata', () => {
    setTime(currentT);
  });

  let last = performance.now();
  function loop(now) {
    last = now;
    if (playing) {
      currentT = audio.currentTime;
      if (currentT >= DURATION) {
        currentT = DURATION;
        setPlaying(false);
      }
    }
    const t = clamp(currentT, 0, DURATION);
    setTime(t);
    const pct = (t / DURATION) * 100;
    fill.style.width = `${pct}%`;
    head.style.left = `${pct}%`;
    track.setAttribute('aria-valuenow', t.toFixed(1));
    timeEl.textContent = `${t.toFixed(2)} / ${DURATION.toFixed(2)}`;
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
}

let currentT = 0;
boot().catch((err) => {
  console.error('v5 boot failed', err);
  window.__error = String(err && err.stack ? err.stack : err);
});
