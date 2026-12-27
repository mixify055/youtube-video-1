/**
 * Frame-by-frame MP4 render for the voiceover-driven 3D sample.
 *
 * The page is a pure function of time: seek -> screenshot -> ffmpeg.
 * The timeline is split across worker processes, then the segments are
 * concatenated and the soundtrack is muxed once.
 *
 *   node samples/vo3d-15s/render.mjs                 # full 16.3 s, 1080p30
 *   node samples/vo3d-15s/render.mjs --workers 4
 *   node samples/vo3d-15s/render.mjs --from 6 --to 12 --out samples/vo3d-15s/out/test.mp4
 */

import path from 'node:path';
import fs from 'node:fs';
import { spawn, execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import ffmpegBin from '@ffmpeg-installer/ffmpeg';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const FF = ffmpegBin.path;
const argv = process.argv.slice(2);
const flag = (name, fallback) => {
  const i = argv.indexOf(`--${name}`);
  return i === -1 ? fallback : argv[i + 1];
};
const num = (name, fallback) => Number(flag(name, fallback));

const FPS = num('fps', 30);
const DURATION = 16.3;
const CRF = num('crf', 17);
const PRESET = flag('preset', 'medium');
const PORT = num('port', 12010);
const outArg = flag('out', null);
const OUT = outArg ? path.resolve(process.cwd(), outArg) : path.join(HERE, 'out/vo3d-sample-16s.mp4');
const AUDIO = path.join(HERE, 'audio/sample-mix.m4a');
const WORKERS = Math.max(1, num('workers', 4));
const SEG = argv.includes('--segment');
const SEG_INDEX = num('segment', 0);
const SEG_COUNT = num('segments', 1);
const FROM = num('from', 0);
const TO = num('to', DURATION);
const TMP = path.join(HERE, 'out', '.segments');

fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.mkdirSync(TMP, { recursive: true });

const firstFrame = Math.round(FROM * FPS);
const lastFrame = Math.min(Math.round(DURATION * FPS), Math.round(TO * FPS));

function ffmpegArgs(outFile, videoOnly) {
  return [
    '-hide_banner', '-loglevel', 'error', '-y',
    '-f', 'image2pipe', '-framerate', String(FPS), '-i', '-',
    ...(videoOnly ? [] : ['-i', AUDIO]),
    '-map', '0:v:0', ...(videoOnly ? [] : ['-map', '1:a:0']),
    '-c:v', 'libx264', '-preset', PRESET, '-crf', String(CRF),
    '-pix_fmt', 'yuv420p', '-profile:v', 'high', '-level', '4.2',
    '-g', String(FPS * 2), '-keyint_min', String(FPS),
    ...(videoOnly ? ['-an'] : ['-c:a', 'aac', '-b:a', '192k', '-shortest']),
    '-movflags', '+faststart',
    outFile,
  ];
}

async function renderRange(f0, f1, outFile, videoOnly) {
  const browser = await chromium.launch({ args: ['--force-color-profile=srgb', '--font-render-hinting=none'] });
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
  page.setDefaultTimeout(0);
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));

  await page.goto(`http://localhost:${PORT}/samples/vo3d-15s/?render=1`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__ready === true || window.__error, { timeout: 180000 });
  const bootErr = await page.evaluate(() => window.__error || null);
  if (bootErr) throw new Error(`page failed to boot: ${bootErr}`);

  const ff = spawn(FF, ffmpegArgs(outFile, videoOnly), { stdio: ['pipe', 'inherit', 'inherit'] });
  const done = new Promise((resolve, reject) => {
    ff.on('close', (code) => (code === 0 ? resolve() : reject(new Error(`ffmpeg exited ${code}`))));
  });
  ff.stdin.on('error', () => {});
  const write = (buf) => (ff.stdin.write(buf) ? Promise.resolve() : new Promise((r) => ff.stdin.once('drain', r)));

  const total = f1 - f0;
  const started = Date.now();
  for (let f = f0; f < f1; f++) {
    await page.evaluate((t) => window.__renderFrame(t), f / FPS);
    const buf = await page.screenshot({ type: 'jpeg', quality: 95 });
    await write(buf);
    if (SEG && (f - f0) % 20 === 0) {
      const rate = (f - f0 + 1) / ((Date.now() - started) / 1000);
      console.log(`[seg ${SEG_INDEX}] ${f - f0 + 1}/${total}  ${rate.toFixed(2)} fps`);
    }
  }
  ff.stdin.end();
  await done;
  await browser.close();
  if (errors.length) console.log(`[seg ${SEG_INDEX}] page errors:\n${[...new Set(errors)].slice(0, 8).join('\n')}`);
}

if (SEG) {
  // worker: fixed slice of the global frame range
  const total = lastFrame - firstFrame;
  const per = Math.ceil(total / SEG_COUNT);
  const f0 = firstFrame + SEG_INDEX * per;
  const f1 = Math.min(lastFrame, f0 + per);
  const out = path.join(TMP, `seg-${String(SEG_INDEX).padStart(2, '0')}.mp4`);
  await renderRange(f0, f1, out, true);
  console.log(`[seg ${SEG_INDEX}] done frames ${f0}..${f1 - 1}`);
  process.exit(0);
}

/* orchestrator */
if (WORKERS === 1) {
  await renderRange(firstFrame, lastFrame, OUT, false);
  console.log(`done -> ${path.relative(HERE, OUT)}`);
} else {
  const self = fileURLToPath(import.meta.url);
  const started = Date.now();
  const kids = [];
  for (let i = 0; i < WORKERS; i++) {
    const args = [self, '--segment', String(i), '--segments', String(WORKERS), '--fps', String(FPS), '--port', String(PORT), '--from', String(FROM), '--to', String(TO), '--segment'];
    kids.push(new Promise((resolve, reject) => {
      const p = spawn(process.execPath, args, { stdio: ['ignore', 'pipe', 'inherit'] });
      p.stdout.on('data', (d) => process.stdout.write(d));
      p.on('close', (code) => (code === 0 ? resolve() : reject(new Error(`worker ${i} exited ${code}`))));
    }));
  }
  await Promise.all(kids);

  const list = path.join(TMP, 'list.txt');
  const lines = [];
  for (let i = 0; i < WORKERS; i++) lines.push(`file '${path.join(TMP, `seg-${String(i).padStart(2, '0')}.mp4`)}'`);
  fs.writeFileSync(list, lines.join('\n'));

  const ss = firstFrame / FPS;
  const to = lastFrame / FPS;
  execFileSync(FF, [
    '-hide_banner', '-loglevel', 'error', '-y',
    '-f', 'concat', '-safe', '0', '-i', list,
    '-ss', String(ss), '-t', String(to - ss), '-i', AUDIO,
    '-map', '0:v:0', '-map', '1:a:0',
    '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k',
    '-t', String(to - ss),
    '-movflags', '+faststart',
    OUT,
  ], { stdio: 'inherit' });

  for (const f of fs.readdirSync(TMP)) fs.rmSync(path.join(TMP, f));
  const mins = ((Date.now() - started) / 60000).toFixed(1);
  const mb = (fs.statSync(OUT).size / 1e6).toFixed(1);
  console.log(`done in ${mins} min -> ${path.relative(HERE, OUT)} (${mb} MB)`);
}
