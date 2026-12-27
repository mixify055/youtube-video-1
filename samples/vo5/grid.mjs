/**
 * Contact sheet for review: node samples/vo5/grid.mjs out.png 3 a.png b.png …
 * Tiles stills left → right, top → bottom in the order given.
 */

import { execFileSync } from 'node:child_process';

const [out, colsArg, ...files] = process.argv.slice(2);
const cols = Math.max(1, Number(colsArg) || 3);
const TW = 640;
const TH = 360;
const rows = Math.ceil(files.length / cols);
const parts = [];
files.forEach((_, i) => parts.push(`[${i}:v]scale=${TW}:${TH}:force_original_aspect_ratio=decrease,pad=${TW}:${TH}:(ow-iw)/2:(oh-ih)/2[s${i}]`));
const lines = [];
for (let r = 0; r < rows; r++) {
  const cells = [];
  for (let c = 0; c < cols; c++) {
    const i = r * cols + c;
    if (i < files.length) {
      cells.push(`[s${i}]`);
    } else {
      parts.push(`color=c=black:s=${TW}x${TH}:d=1[b${i}]`);
      cells.push(`[b${i}]`);
    }
  }
  lines.push(`${cells.join('')}hstack=inputs=${cols}[r${r}]`);
}
if (rows > 1) lines.push(`${Array.from({ length: rows }, (_, r) => `[r${r}]`).join('')}vstack=inputs=${rows}[out]`);
else lines.push('[r0]copy[out]');

const args = ['-v', 'error', '-y'];
for (const f of files) args.push('-i', f);
args.push('-filter_complex', parts.concat(lines).join(';'), '-map', '[out]', '-frames:v', '1', out);
execFileSync('ffmpeg', args, { stdio: 'inherit' });
console.log(out);
