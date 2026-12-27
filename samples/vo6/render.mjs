/**
 * Frame-by-frame MP4 render for the full voiceover-driven film (07:06).
 *
 * The page is a pure function of time: seek → capture frame → ffmpeg. Frames
 * are captured inside the page (canvas → JPEG) and piped straight into x264,
 * which is far faster than screenshotting the browser. The timeline is split
 * across worker processes, then segments are concatenated and the soundtrack
 * is muxed once.
 *
 *   node samples/vo3d-15s/render.mjs                          # full film, 1080p30
 *   node samples/vo3d-15s/render.mjs --workers 3
 *   node samples/vo3d-15s/render.mjs --from 160 --to 190 --out samples/vo3d-15s/out/clip.mp4
 *   node samples/vo3d-15s/render.mjs --shot                   # fallback: playwright screenshots
 */

import path from 'node:path';
import fs from 'node:fs';
import { spawn, execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import ffmpegBin from '@ffmpeg-installer/ffmpeg';
import { DURATION as FULL_DURATION } from './src/script.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const FF = ffmpegBin.path;
const argv = process.argv.slice(2);
const flag = (name, fallback) => {
  const i = argv.indexOf(`--${name}`);
  return i === -1 ? fallback : argv[i + 1];
};
const num = (name, fallback) => Number(flag(name, fallback));

const FPS = num('fps', 30);
const DURATION = num('duration', FULL_DURATION);
const CRF = num('crf', 21);
const PRESET = flag('preset', 'medium');
const PORT = num('port', 12030);
const QUALITY = num('quality', 0.9);
const RES = num('res', 1);
const SHARPEN = num('sharpen', 0);
const SHOT = argv.includes('--shot');
const outArg = flag('out', null);
const OUT = outArg ? path.resolve(process.cwd(), outArg) : path.join(HERE, 'out/vo6-full-1080p.mp4');
const AUDIO = path.resolve(HERE, flag('audio', 'audio/full-mix.m4a'));
const WORKERS = Math.max(1, num('workers', 3));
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
    ...(SHARPEN > 0 ? ['-vf', `unsharp=5:5:${SHARPEN}:5:5:0`] : []),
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

  await page.goto(`http://localhost:${PORT}/samples/vo6/?render=1&res=${RES}`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__ready === true || window.__error, { timeout: 180000 });
  const bootErr = await page.evaluate(() => window.__error || null);
  if (bootErr) throw new Error(`page failed to boot: ${bootErr}`);
  const hasCap = await page.evaluate(() => typeof window.__captureFrame === 'function');
  const useCap = hasCap && !SHOT;

  const ff = spawn(FF, ffmpegArgs(outFile, videoOnly), { stdio: ['pipe', 'inherit', 'inherit'] });
  const done = new Promise((resolve, reject) => {
    ff.on('close', (code) => (code === 0 ? resolve() : reject(new Error(`ffmpeg exited ${code}`))));
  });
  ff.stdin.on('error', () => {});
  const write = (buf) => (ff.stdin.write(buf) ? Promise.resolve() : new Promise((r) => ff.stdin.once('drain', r)));

  const total = f1 - f0;
  const started = Date.now();
  for (let f = f0; f < f1; f++) {
    let buf;
    if (useCap) {
      const b64 = await page.evaluate(([t, q]) => window.__captureFrame(t, q), [f / FPS, QUALITY]);
      buf = Buffer.from(b64, 'base64');
    } else {
      await page.evaluate((t) => window.__renderFrame(t), f / FPS);
      buf = await page.screenshot({ type: 'jpeg', quality: 95 });
    }
    await write(buf);
    if (SEG && (f - f0) % 160 === 0) {
      const elapsed = (Date.now() - started) / 1000;
      const rate = (f - f0 + 1) / Math.max(0.001, elapsed);
      const eta = (total - (f - f0 + 1)) / Math.max(0.001, rate);
      console.log(`[seg ${SEG_INDEX}] ${f - f0 + 1}/${total}  ${rate.toFixed(2)} fps  eta ${Math.round(eta)}s  (${(f / FPS).toFixed(0)}s of film)`);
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
  if (f1 > f0) await renderRange(f0, f1, out, true);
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
    const args = [self, '--segment', String(i), '--segments', String(WORKERS), '--fps', String(FPS), '--port', String(PORT), '--from', String(FROM), '--to', String(TO), '--quality', String(QUALITY), '--res', String(RES), '--sharpen', String(SHARPEN), ...(SHOT ? ['--shot'] : [])];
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
  const dur = to - ss;
  // workers may have produced empty segments if the range is shorter than the worker count
  const existing = lines.filter((_, i) => fs.existsSync(path.join(TMP, `seg-${String(i).padStart(2, '0')}.mp4`)) && fs.statSync(path.join(TMP, `seg-${String(i).padStart(2, '0')}.mp4`)).size > 0);
  fs.writeFileSync(list, existing.join('\n'));

  execFileSync(FF, [
    '-hide_banner', '-loglevel', 'error', '-y',
    '-f', 'concat', '-safe', '0', '-i', list,
    '-ss', String(ss), '-t', String(dur), '-i', AUDIO,
    '-map', '0:v:0', '-map', '1:a:0',
    '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k',
    '-t', String(dur),
    '-movflags', '+faststart',
    OUT,
  ], { stdio: 'inherit' });

  for (const f of fs.readdirSync(TMP)) fs.rmSync(path.join(TMP, f));
  const mins = ((Date.now() - started) / 60000).toFixed(1);
  const mb = (fs.statSync(OUT).size / 1e6).toFixed(1);
  console.log(`done in ${mins} min -> ${path.relative(HERE, OUT)} (${mb} MB, ${dur.toFixed(1)} s)`);
}
