import { SHOTS as SHOTS_V1 } from './shots.js';
import { PARTS as PARTS_V1 } from './parts.js';
import { SHOTS as SHOTS_V3 } from './shots-v3.js';
import { PARTS as PARTS_V3 } from './parts-v3.js';
import { captions } from './lib/captions.js';
import { clamp, hash, easeOutExpo, timecode, fitStage } from './lib/util.js';
import { build as buildImage } from './kinds/image.js';
import { build as buildType } from './kinds/type.js';
import { build as buildBoard } from './kinds/board.js';
import { build as buildUI } from './kinds/ui.js';
import { build as buildSlate } from './kinds/slate.js';
import { build as buildStamp } from './kinds/stamp.js';
import { build as buildEditorial } from './kinds/editorial.js';
import { build as buildLogos } from './kinds/logos.js';
import { build as buildPlaceholder } from './kinds/placeholder.js';

const BUILDERS = {
  image: buildImage,
  type: buildType,
  board: buildBoard,
  ui: buildUI,
  slate: buildSlate,
  stamp: buildStamp,
  editorial: buildEditorial,
  logos: buildLogos,
  placeholder: buildPlaceholder,
};

const CUTS = {
  v3: {
    shots: SHOTS_V3,
    parts: PARTS_V3,
    duration: 437.0808,
    // Narration + original score + synced foley, mastered in tools/audio.
    audio: 'assets/audio/v3-mix.m4a',
    transcript: 'src/data/transcripts/video%203%20audio.json',
  },
  v1: {
    shots: SHOTS_V1,
    parts: PARTS_V1,
    duration: 1048.957,
    audio: 'audio/master.m4a',
    transcript: 'src/data/transcripts/full%20video%20audio.json',
  },
};

const QUERY = new URLSearchParams(location.search);
const RENDER = QUERY.has('render');
const CUT = CUTS[QUERY.get('cut') || 'v3'] || CUTS.v3;
const DURATION = CUT.duration;

const stage = document.getElementById('stage');
const scene = document.getElementById('scene');
const flash = document.getElementById('flash');
const grain = document.getElementById('grain');
const vignette = document.getElementById('vignette');
const impact = document.getElementById('impact');
const barsEl = [...document.querySelectorAll('#bars i')];
const tag = document.getElementById('tag');
const prog = document.getElementById('fill');
const ticks = document.getElementById('ticks');
const capsRoot = document.getElementById('cap-inner');
const capsBox = document.getElementById('caps');

/* ------------------------------------------------------------ shot list */

function withGaps(shots, end) {
  const out = [];
  let cursor = 0;
  for (const s of shots) {
    if (s.t0 > cursor + 0.04) out.push({ id: `gap-${cursor}`, t0: cursor, t1: s.t0, kind: 'placeholder' });
    out.push(s);
    cursor = Math.max(cursor, s.t1);
  }
  if (cursor < end) out.push({ id: `gap-${cursor}`, t0: cursor, t1: end, kind: 'placeholder' });
  return out.sort((a, b) => a.t0 - b.t0);
}

const TIMELINE = withGaps(CUT.shots, DURATION);

function shotAt(t) {
  let lo = 0;
  let hi = TIMELINE.length - 1;
  let hit = TIMELINE[0];
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (TIMELINE[mid].t0 <= t) {
      hit = TIMELINE[mid];
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  return hit;
}

/* ------------------------------------------------------------------ fx */

// How far the whole frame kicks in on a cut, by kind of picture on screen.
const PUNCH = {
  image: 0.055,
  slate: 0.085,
  stamp: 0.07,
  logos: 0.05,
  board: 0.03,
  ui: 0.03,
  type: 0.022,
  editorial: 0.025,
};

// Every moment the frame should flash: cuts into a picture, chapter cards, and
// the `pop` lines that land on a punch word.
const BURSTS = [];
for (const s of TIMELINE) {
  if (s.kind === 'image') BURSTS.push({ t: s.t0, power: s.id === 'h-open' ? 0.95 : 0.42 });
  if (s.kind === 'slate' || s.kind === 'logos') BURSTS.push({ t: s.t0, power: 0.85 });
  if (s.kind === 'stamp') BURSTS.push({ t: s.t0 + (s.delay ?? 0.18), power: 1 });
  for (const line of s.lines || []) {
    if (line.pop) BURSTS.push({ t: line.at ?? s.t0, power: 0.62 });
  }
}
BURSTS.sort((a, b) => a.t - b.t);
const BURST_LIFE = 0.5;

function burstAt(t) {
  let lo = 0;
  let hi = BURSTS.length - 1;
  let last = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (BURSTS[mid].t <= t) {
      last = mid;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  let power = 0;
  for (let i = last; i >= 0; i--) {
    const age = t - BURSTS[i].t;
    if (age > BURST_LIFE) break;
    power = Math.max(power, BURSTS[i].power * Math.pow(1 - age / BURST_LIFE, 2));
  }
  return power;
}

function cutFx(t, shot, age) {
  const punch = PUNCH[shot.kind] ?? 0;
  const settle = 1 - easeOutExpo(clamp(age / 0.5));
  // a sub-pixel float keeps stills from feeling frozen
  const wx = Math.sin(t * 1.7) * 0.6;
  const wy = Math.cos(t * 1.3) * 0.5;
  scene.style.transform = `translate3d(${wx.toFixed(3)}px, ${wy.toFixed(3)}px, 0) scale(${(1 + punch * settle).toFixed(4)})`;

  const burst = burstAt(t);
  impact.style.opacity = (burst * 0.6).toFixed(3);
  if (burst > 0.005) {
    impact.style.transform = `scale(${(1.32 - 0.24 * burst).toFixed(3)}) rotate(${((current?.rot ?? 0) + 6 * burst).toFixed(2)}deg)`;
  }
  vignette.style.setProperty('--vg', (1 - 0.45 * burst).toFixed(3));

  let bar = 0;
  if (shot.kind === 'slate') {
    bar = 76 * Math.min(easeOutExpo(clamp(age / 0.4)), 1 - clamp((t - (shot.t1 - 0.24)) / 0.24));
  }
  const h = `${Math.max(0, bar).toFixed(1)}px`;
  if (barsEl[0].style.height !== h) {
    barsEl[0].style.height = h;
    barsEl[1].style.height = h;
  }
}

/* --------------------------------------------------------------- grain */

function grainTile() {
  const c = document.createElement('canvas');
  c.width = c.height = 160;
  const g = c.getContext('2d');
  const img = g.createImageData(160, 160);
  let seed = 0x9e3779b9;
  for (let i = 0; i < img.data.length; i += 4) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const v = (seed >>> 24) & 255;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return c.toDataURL('image/png');
}

grain.style.backgroundImage = `url(${grainTile()})`;
grain.style.backgroundSize = '160px 160px';

/* ------------------------------------------------------------- mounting */

let current = null;

function mount(shot) {
  if (current) current.inst.root.remove();
  const inst = BUILDERS[shot.kind](shot);
  scene.appendChild(inst.root);
  current = { shot, inst, rot: (hash(shot.t0 * 3.1 + 0.5) - 0.5) * 34 };
}

function overlay(t, shot) {
  let op = 0;
  let color = '#fff';
  const tin = shot.trans?.in;
  const tout = shot.trans?.out;

  if (tin === 'flash') {
    const p = clamp((t - shot.t0) / 0.22);
    op = 0.92 * Math.pow(1 - p, 2);
  } else if (tin === 'dip') {
    color = '#000';
    op = 1 - clamp((t - shot.t0) / 0.32);
  }
  if (tout === 'dip') {
    color = '#000';
    op = Math.max(op, clamp((t - (shot.t1 - 0.32)) / 0.32));
  } else if (tout === 'flash') {
    op = Math.max(op, clamp((t - (shot.t1 - 0.18)) / 0.18));
  }

  flash.style.background = color;
  flash.style.opacity = op.toFixed(3);
}

function hud(t) {
  let part = null;
  for (const p of CUT.parts) {
    if (p.t0 <= t) part = p;
  }
  const label = part ? `${String(part.n).padStart(2, '0')} \u00b7 ${part.title}` : '';
  if (tag.dataset.label !== label) {
    tag.dataset.label = label;
    tag.textContent = label;
  }
  const p = easeOutExpo(clamp((t - (part?.t0 ?? 0)) / 0.5));
  tag.style.opacity = (0.3 + 0.7 * p).toFixed(3);
  tag.style.transform = `translateX(${((1 - p) * -18).toFixed(1)}px)`;
  prog.style.width = `${((t / DURATION) * 100).toFixed(2)}%`;
}

/* ---------------------------------------------------------------- clock */

let caps = null;

function setTime(t) {
  const time = clamp(t, 0, DURATION);
  const shot = shotAt(time);
  if (!current || current.shot.id !== shot.id) mount(shot);

  current.inst.update(time);
  cutFx(time, shot, time - shot.t0);
  overlay(time, shot);
  hud(time);

  if (caps) {
    // Big type and chapter slates already say the words; a caption under them
    // is pure duplication. Every other shot keeps the karaoke band.
    const capOn = shot.cap ?? !(shot.kind === 'type' || shot.kind === 'slate');
    document.body.classList.toggle('light-shot', Boolean(shot.light || shot.paper || shot.kind === 'editorial'));
    caps.setEnabled(capOn);
    caps.update(time);
  }

  const frame = Math.round(time * 30);
  grain.style.backgroundPosition = `${(frame * 37) % 160}px ${(frame * 61) % 160}px`;
}

/* ------------------------------------------------------------------ boot */

function fitPreview() {
  if (RENDER) return;
  const chrome = document.getElementById('chrome');
  fitStage(stage, (chrome?.offsetHeight ?? 96) + 26);
}

async function boot() {
  if (RENDER) document.body.classList.add('render');
  fitPreview();
  window.addEventListener('resize', fitPreview);

  const voice = document.getElementById('voice');
  if (voice.getAttribute('src') !== CUT.audio) {
    voice.src = CUT.audio;
    voice.load();
  }

  const data = await fetch(CUT.transcript).then((r) => r.json());
  caps = captions(data.segments, capsRoot);

  for (const part of CUT.parts) {
    const tick = document.createElement('i');
    tick.style.left = `${((part.t0 / DURATION) * 100).toFixed(2)}%`;
    ticks.appendChild(tick);
  }

  const sources = new Set();
  for (const s of CUT.shots) {
    if (s.src) sources.add(`assets/plate/${s.src}.jpg`);
    for (const item of s.items || []) if (item.src) sources.add(`assets/logo/${item.src}.png`);
  }
  await Promise.all(
    [...sources].map(
      (src) =>
        new Promise((resolve) => {
          const img = new Image();
          img.onload = () => (img.decode ? img.decode().then(resolve, resolve) : resolve());
          img.onerror = resolve;
          img.src = src;
        }),
    ),
  );
  await document.fonts.ready;

  setTime(RENDER ? 0 : Number(new URLSearchParams(location.search).get('t') || 0));
  window.__duration = DURATION;
  window.__ready = true;

  if (!RENDER) {
    startPlayer();
    fitPreview();
    // the chapter strip grows the chrome after first paint
    new ResizeObserver(fitPreview).observe(document.getElementById('chrome'));
  }
}

/* --------------------------------------------------------------- player */

function startPlayer() {
  const audio = document.getElementById('voice');
  const playBtn = document.getElementById('play');
  const mute = document.getElementById('mute');
  const scrub = document.getElementById('scrub');
  const clock = document.getElementById('clock');
  const startOverlay = document.getElementById('start');
  const chapters = document.getElementById('chapters');

  scrub.max = String(Math.round(DURATION * 10));

  let playing = false;
  let manual = Math.max(0, Number(new URLSearchParams(location.search).get('t') || 0));

  const buttons = CUT.parts.map((part) => {
    const b = document.createElement('button');
    b.textContent = `${part.n} \u00b7 ${part.short}`;
    b.title = `${timecode(part.t0)} \u2013 ${timecode(part.t1)}`;
    b.addEventListener('click', () => seek(part.t0));
    chapters.appendChild(b);
    return b;
  });

  const paint = () => {
    const t = playing ? audio.currentTime : manual;
    setTime(t);
    scrub.value = String(Math.round(t * 10));
    clock.textContent = `${timecode(t)} / ${timecode(DURATION)}`;
    const active = CUT.parts.findIndex((p) => t >= p.t0 && t < p.t1);
    buttons.forEach((b, i) => b.classList.toggle('on', i === active));
  };

  const seek = (t) => {
    manual = Math.max(0, Math.min(DURATION, t));
    if (audio.readyState > 0) audio.currentTime = manual;
    paint();
  };

  const toggle = () => {
    startOverlay.classList.add('off');
    if (playing) {
      audio.pause();
      playing = false;
      playBtn.textContent = '\u25b6';
      return;
    }
    if (audio.readyState > 0) audio.currentTime = manual;
    audio.play().catch(() => {});
    playing = true;
    playBtn.textContent = '\u275a\u275a';
    const loop = () => {
      paint();
      if (playing) requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  };

  playBtn.addEventListener('click', toggle);
  startOverlay.addEventListener('click', toggle);
  mute.addEventListener('click', () => {
    audio.muted = !audio.muted;
    mute.textContent = audio.muted ? 'MUTED' : 'AUDIO';
    mute.classList.toggle('on', audio.muted);
  });

  scrub.addEventListener('input', () => seek(Number(scrub.value) / 10));
  audio.addEventListener('timeupdate', () => {
    if (playing) manual = audio.currentTime;
  });
  audio.addEventListener('ended', () => {
    playing = false;
    playBtn.textContent = '\u25b6';
  });

  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space') {
      e.preventDefault();
      toggle();
    } else if (e.code === 'ArrowRight') {
      seek(manual + 5);
    } else if (e.code === 'ArrowLeft') {
      seek(manual - 5);
    } else if (e.key === ']' || e.key === '[') {
      const i = Math.max(0, CUT.parts.findIndex((p) => manual >= p.t0 && manual < p.t1));
      seek(CUT.parts[Math.max(0, Math.min(CUT.parts.length - 1, i + (e.key === ']' ? 1 : -1)))].t0);
    }
  });

  paint();
}

/* Resolves only once every image in the mounted shot has decoded, so a capture
   can never catch a chip or a plate half-painted. */
window.__renderFrame = async (t) => {
  setTime(t);
  await Promise.all([...document.images].map((img) => (img.decode ? img.decode().catch(() => {}) : null)));
  await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
};
boot();
