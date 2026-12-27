/**
 * Shared headless browser launcher for the sample renderers and snapshotters.
 * Uses Playwright's bundled Chromium when it is installed and otherwise falls
 * back to a system Chrome/Chromium binary, so a fresh sandbox can render
 * without downloading browsers first.
 */

import fs from 'node:fs';
import { chromium } from 'playwright';

const SYSTEM_CHROME = [
  '/usr/bin/google-chrome',
  '/usr/bin/google-chrome-stable',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
].find((p) => fs.existsSync(p));

export function launchBrowser() {
  return chromium.launch({
    ...(SYSTEM_CHROME ? { executablePath: SYSTEM_CHROME } : {}),
    args: ['--force-color-profile=srgb', '--font-render-hinting=none'],
  });
}
