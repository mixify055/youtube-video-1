/**
 * Grab still frames for look-dev:  node samples/vo3d-15s/snapshot.mjs 1.0 4.6 7.6
 * Writes JPEGs to samples/vo3d-15s/out/snap/t<seconds>.jpg and prints errors.
 */

import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, 'out', 'snap');
const PORT = Number(process.env.SAMPLE_PORT || 12010);
const times = process.argv.slice(2).map(Number).filter((n) => !Number.isNaN(n));
if (!times.length) times.push(0.9, 4.6, 7.7, 9.2, 10.7, 14.8, 16.1);

fs.mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ args: ['--force-color-profile=srgb', '--font-render-hinting=none'] });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
page.setDefaultTimeout(0);
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));

await page.goto(`http://localhost:${PORT}/samples/vo3d-15s/?render=1`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__ready === true || window.__error, { timeout: 120000 });
const err = await page.evaluate(() => window.__error || null);
if (err) {
  console.log('BOOT ERROR:', err);
  await browser.close();
  process.exit(1);
}

for (const t of times) {
  const started = Date.now();
  await page.evaluate((tt) => window.__renderFrame(tt), t);
  const t1 = Date.now();
  const buf = await page.screenshot({ type: 'jpeg', quality: 92 });
  const file = path.join(OUT, `${process.env.SNAP_TAG || 't'}${t.toFixed(2)}.jpg`);
  fs.writeFileSync(file, buf);
  const info = await page.evaluate(() => window.__renderInfo && window.__renderInfo.render);
  console.log(`t=${t.toFixed(2)}  js+gl ${t1 - started}ms  shot ${Date.now() - t1}ms  calls ${info ? info.calls : '?'}  tris ${info ? info.triangles : '?'} -> ${path.relative(HERE, file)}`);
}

if (errors.length) {
  console.log('--- PAGE ERRORS ---');
  console.log([...new Set(errors)].slice(0, 12).join('\n'));
}
await browser.close();
