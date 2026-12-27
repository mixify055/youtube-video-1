/**
 * The library index behind the landing page.
 *
 * Everything playable in this project is discovered on disk at request time, so
 * the page never carries a hand-maintained list: drop a voiceover or a render
 * anywhere in the tree and it shows up on the next reload.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = process.cwd();

const AUDIO_EXT = new Set(['.mp3', '.m4a', '.wav', '.aac', '.ogg', '.flac']);
const VIDEO_EXT = new Set(['.mp4', '.webm', '.mov']);

/* The two 2D cuts live in v3.html; labels and lengths mirror the CUTS table in
   src/main.js, so the index can show them before the player boots. */
const ROOT_CUTS = [
  {
    cut: 'v3',
    title: 'Video 3 — The $0 SaaS Graveyard',
    note: '2D cut · kinetic type, boards and UI cards',
    length: 437.0808,
  },
  {
    cut: 'v1',
    title: 'Video 1 — looks clean, bro',
    note: 'The original ten-part cut',
    length: 1048.957,
  },
];

const SAMPLE_NOTE = {
  'vo3d-15s': 'Voiceover-driven 3D · the film that set the look',
  vo5: 'Feature Factory 3D · 71 beats',
  vo6: 'The Loop District 3D · 57 beats',
};

const AUDIO_LABEL = {
  'full video audio.mp3': 'Video 1 — voiceover (original master)',
  'video 3 audio.mp3': 'Video 3 — voiceover',
  'video2-audio.mp3': 'Video 2 — voiceover',
  'part3 and4.mp3': 'Parts 3 & 4 — voiceover',
  'part5.mp3': 'Part 5 — voiceover',
  'audio/master.m4a': 'Video 1 — full mix',
  'assets/audio/sample-vo.mp3': '3D sample — voiceover',
  'assets/audio/v3-mix.m4a': 'Video 3 — full mix (voice + score + foley)',
  'assets/audio/v3-music.m4a': 'Video 3 — score stem',
  'assets/audio/v3-sfx.m4a': 'Video 3 — foley stem',
  'assets/audio/v5-part1.mp3': 'Video 5 — voiceover part one',
  'assets/audio/v5-part2.mp3': 'Video 5 — voiceover part two',
  'assets/audio/v5-vo.mp3': 'Video 5 — voiceover, full take',
  'assets/audio/v6-vo.mp3': 'Video 6 — voiceover',
  'samples/vo3d-15s/audio/full-mix.m4a': '3D film — full mix',
  'samples/vo3d-15s/audio/sample-mix.m4a': '3D sample — mix',
  'samples/vo5/audio/full-mix.m4a': 'Video 5 — full mix',
  'samples/vo6/audio/full-mix.m4a': 'Video 6 — full mix',
};

const clock = (seconds) => {
  if (!Number.isFinite(seconds) || seconds <= 0) return '';
  const s = Math.round(seconds);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

const url = (rel) => `/${rel.split('/').map(encodeURIComponent).join('/')}`;

const exists = (rel) => {
  try {
    return fs.statSync(path.join(ROOT, rel)).isFile();
  } catch {
    return false;
  }
};

const size = (rel) => {
  try {
    const { size: bytes } = fs.statSync(path.join(ROOT, rel));
    return `${(bytes / 1e6).toFixed(bytes > 1e8 ? 0 : 1)} MB`;
  } catch {
    return '';
  }
};

const stem = (rel) => path.basename(rel, path.extname(rel));

function readSampleDuration(dir) {
  for (const probe of ['src/script.js', 'src/main.js']) {
    try {
      const text = fs.readFileSync(path.join(ROOT, 'samples', dir, probe), 'utf8');
      const m = /(?:export const DURATION\s*=\s*|duration:\s*)([\d.]+)/.exec(text);
      if (m) return Number(m[1]);
    } catch {
      /* try the next probe */
    }
  }
  return null;
}

function readSampleTitle(dir) {
  try {
    const html = fs.readFileSync(path.join(ROOT, 'samples', dir, 'index.html'), 'utf8');
    const m = /<title>([^<]+)<\/title>/i.exec(html);
    if (m) return m[1].trim();
  } catch {
    /* fall through to the folder name */
  }
  return dir;
}

/* A live visual is a page that draws its own frames: nothing is rendered to
   disk, the browser plays it straight from the code. */
function liveVisuals() {
  const items = [];

  for (const cut of ROOT_CUTS) {
    if (!exists('v3.html')) continue;
    items.push({
      id: `live-${cut.cut}`,
      kind: 'iframe',
      title: cut.title,
      sub: cut.note,
      src: `/v3.html?cut=${cut.cut}`,
      meta: clock(cut.length),
    });
  }

  let dirs = [];
  try {
    dirs = fs.readdirSync(path.join(ROOT, 'samples'), { withFileTypes: true })
      .filter((d) => d.isDirectory())
      .map((d) => d.name)
      .sort();
  } catch {
    return items;
  }

  for (const dir of dirs) {
    if (!exists(`samples/${dir}/index.html`)) continue;
    items.push({
      id: `live-${dir}`,
      kind: 'iframe',
      title: readSampleTitle(dir),
      sub: SAMPLE_NOTE[dir] || `samples/${dir}`,
      src: `/samples/${dir}/index.html?start=0`,
      meta: clock(readSampleDuration(dir)),
    });
  }

  return items;
}

function listDir(rel, test) {
  try {
    return fs.readdirSync(path.join(ROOT, rel), { withFileTypes: true })
      .filter((d) => d.isFile() && test(d.name))
      .map((d) => (rel === '.' ? d.name : `${rel}/${d.name}`))
      .sort();
  } catch {
    return [];
  }
}

function audioItems() {
  const dirs = ['.', 'audio', 'assets/audio'];
  try {
    for (const d of fs.readdirSync(path.join(ROOT, 'samples'), { withFileTypes: true })) {
      if (d.isDirectory()) dirs.push(`samples/${d.name}/audio`);
    }
  } catch {
    /* no samples folder yet */
  }

  const items = [];
  for (const dir of dirs) {
    for (const rel of listDir(dir, (name) => AUDIO_EXT.has(path.extname(name).toLowerCase()))) {
      items.push({
        id: `audio-${rel}`,
        kind: 'audio',
        title: AUDIO_LABEL[rel] || stem(rel),
        sub: rel,
        src: url(rel),
        meta: size(rel),
      });
    }
  }
  return items;
}

function clipItems() {
  const dirs = ['.'];
  try {
    for (const d of fs.readdirSync(path.join(ROOT, 'samples'), { withFileTypes: true })) {
      if (d.isDirectory()) dirs.push(`samples/${d.name}/out`);
    }
  } catch {
    /* no samples folder yet */
  }

  const items = [];
  for (const dir of dirs) {
    for (const rel of listDir(dir, (name) => VIDEO_EXT.has(path.extname(name).toLowerCase()))) {
      items.push({
        id: `clip-${rel}`,
        kind: 'video',
        title: stem(rel),
        sub: rel,
        src: url(rel),
        meta: size(rel),
      });
    }
  }
  return items;
}

export function buildLibrary() {
  const live = liveVisuals();
  const clips = clipItems();
  const audio = audioItems();

  return {
    groups: [
      {
        id: 'live',
        label: 'Live visuals',
        note: 'Drawn by the page as you watch — no MP4, no render.',
        items: live,
      },
      {
        id: 'audio',
        label: 'Audio',
        note: 'Voiceovers, masters and stems.',
        items: audio,
      },
      {
        id: 'clips',
        label: 'Rendered clips',
        note: 'MP4s already sitting in the tree.',
        items: clips,
      },
    ].filter((g) => g.items.length),
  };
}

/* `node tools/library.mjs` writes library.json, which the landing page reads
   when it is served without the API (any plain static host). */
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const library = buildLibrary();
  fs.writeFileSync(path.join(ROOT, 'library.json'), `${JSON.stringify(library, null, 2)}\n`);
  console.log(library.groups.map((g) => `${g.label}: ${g.items.length}`).join('\n'));
}
