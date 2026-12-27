/** PNG stills for review: node samples/vo5/snapshot.mjs 3 12 30.5 */

import fs from 'node:fs';
import { chromium } from 'playwright';

const times = process.argv.slice(2).map(Number).filter((n) => !Number.isNaN(n));
const outDir = process.env.SNAP_DIR || '/tmp/frames';
const port = process.env.SNAP_PORT || 12020;
fs.mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch({ args: ['--force-color-profile=srgb', '--font-render-hinting=none'] });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
page.setDefaultTimeout(0);

const errors = [];
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
page.on('pageerror', (e) => errors.push(String(e)));

await page.goto(`http://localhost:${port}/samples/vo5/?render=1`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__ready === true || window.__error, { timeout: 120000 });
const bootErr = await page.evaluate(() => window.__error || null);
if (bootErr) {
  console.log('BOOT ERROR:', bootErr);
  await browser.close();
  process.exit(1);
}

for (const t of times) {
  await page.evaluate((tt) => window.__renderFrame(tt), t);
  const name = `t${t.toFixed(2).padStart(8, '0')}.png`;
  await page.screenshot({ path: `${outDir}/${name}` });
  console.log(`${outDir}/${name}`);
}

if (errors.length) {
  console.log('--- PAGE ERRORS ---');
  console.log([...new Set(errors)].slice(0, 12).join('\n'));
}
await browser.close();
