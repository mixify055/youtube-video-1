/**
 * Build the video 5 review sheet from the rendered film.
 *
 *   node samples/vo5/sheet.mjs [film.mp4] [outDir]
 *
 * Pulls one frame per shot with ffmpeg and writes a small index.html gallery
 * (same review-sheet format as the video 3 sheet).
 */

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import ffmpegBin from '@ffmpeg-installer/ffmpeg';

const SRC = path.resolve(process.argv[2] || 'samples/vo5/out/vo5-full-1080p.mp4');
const OUT = path.resolve(process.argv[3] || '/vercel/share/artifacts/video-5-contact-sheet');
const FR = path.join(OUT, 'frames');
const FF = ffmpegBin.path;

const shots = [
  { act: 1, t: 1.8, shot: '2d · open', cap: '“Be honest with yourself for five seconds.” A countdown ring that flips into the 2:07 A.M. clock.' },
  { act: 1, t: 12.9, shot: '2d · devtool', cap: 'The AI coding tool at 2 a.m.: the prompt types itself in (“add a completely unnecessary animation to a button nobody has ever clicked”), sends, and the agent starts editing HeroButton.tsx.' },
  { act: 1, t: 19.2, shot: '2d · billion', cap: '“Yeah, this is definitely a billion-dollar company I’m building.” VALUATION rolls to $1,000,000,000 — CLICKS 0, USERS 0, REVENUE $0.' },
  { act: 1, t: 36.9, shot: '2d · drift', cap: 'Prompt → boom → dark mode → animated charts: the app window reshapes itself, FEATURES 24, USERS 0.' },
  { act: 1, t: 43.3, shot: '2d · drift', cap: 'Slick page transitions into a settings page: 17 toggles flip on, and 0 of 17 connect to anything yet. FEATURES 47.' },
  { act: 1, t: 59.6, shot: '2d · island', cap: '“One weekend away from buying a tropical island” — the postcard, just before the zoom-out.' },
  { act: 1, t: 68.6, shot: '2d · dump', cap: 'Zoom out: the five-star AI assembly line is dumping feature after feature straight into a solid brick wall.' },
  { act: 1, t: 73.6, shot: '2d · nobody', cap: '“Nobody ordered what you’re building, and nobody definitely knows it exists.”' },
  { act: 1, t: 82.4, shot: '2d · nobody', cap: 'CUSTOMERS: 0. On the other side: an empty street, a rope barrier and a credit card waiting for nobody.' },
  { act: 1, t: 89.6, shot: 'board · words', cap: '“You didn’t build a startup. You built the world’s prettiest, most over-engineered paperweight.”' },
  { act: 1, t: 96.0, shot: 'board · title', cap: 'Act one — The comfort trap.' },
  { act: 1, t: 107.5, shot: '3d · dome', cap: 'Inside the editor you are king of the universe: a glass dome over the factory, FEATURES 47, USERS 0.' },
  { act: 1, t: 131.5, shot: 'board · loop', cap: 'YES MAN — the loop where the AI only ever says “Certainly!”' },
  { act: 2, t: 169.0, shot: 'board · chips', cap: 'Getting customers is terrifying: real people can reject you, ignore you, or call your baby ugly.' },
  { act: 2, t: 197.0, shot: 'board · words', cap: '“It invents imaginary emergencies to protect your ego.”' },
  { act: 2, t: 242.0, shot: 'board · chips', cap: '“I can’t launch yet…” — a three-step progress bar, floating 3D cards, team permissions.' },
  { act: 2, t: 259.5, shot: 'board · bars', cap: 'Three weeks of polishing: buttons 100%, code refactored 96%, excuses left 6%.' },
  { act: 2, t: 276.0, shot: '3d · launch', cap: 'Hit post — the LEVER drops, spotlights and confetti fire: in your head, Stripe notifications blow up like a slot machine.' },
  { act: 2, t: 301.0, shot: '3d · monitor', cap: 'Instead, the loudest silence of your entire life: STRIPE · REVENUE flat-lined since launch, $0.00, VISITORS 0, REFRESHES 77×, OFFLINE.' },
  { act: 2, t: 317.5, shot: '3d · monitor', cap: 'Ten minutes later the phone finally buzzes — indie_hacker_42: “clean UI, bro” + 14 pity likes.' },
  { act: 2, t: 329.0, shot: 'board · stats', cap: '14 pity likes · 1 “clean UI, bro” · $0 revenue.' },
  { act: 2, t: 407.5, shot: 'board · loop', cap: 'HAMSTER WHEEL — polishing what nobody asked for, building in the wrong order.' },
  { act: 2, t: 416.0, shot: '3d · split', cap: 'Split view: the exhausted builder wrenching bolts vs. the sleek specialist drones.' },
  { act: 3, t: 447.0, shot: 'board · diagram', cap: 'atai.ink — not another code editor: an AI co-founder with front-end, back-end, database, operations and marketing agents.' },
  { act: 3, t: 461.0, shot: 'board · compare', cap: 'Compared to a standard editor: it reads your live site or codebase, understands the whole business, and stays with you after the code.' },
  { act: 3, t: 500.0, shot: 'board · diagram', cap: 'It reads your whole business: live site / codebase in → planning, building, operations and marketing agents.' },
  { act: 4, t: 519.2, shot: '3d · flip', cap: 'Flip the assembly line backwards: the glass dome shatters and the line reads PAIN → MVP → PAID.' },
  { act: 4, t: 540.0, shot: 'board · words', cap: '“Nobody cares about your tech stack. Zero humans wake up praying to test your state management.”' },
  { act: 4, t: 566.0, shot: 'board · compare', cap: 'The usual advice vs. reality — nobody pays $20/mo because you love dark mode gradients.' },
  { act: 4, t: 579.5, shot: '3d · city', cap: 'Start outside the editor — follow the duct tape to the real payout spots.' },
  { act: 4, t: 596.0, shot: 'board · stats', cap: 'Every workday: 17 tabs open · 3 Zapier automations · 1 sticky note.' },
  { act: 4, t: 611.5, shot: '3d · reverse', cap: 'Reverse the line: the red PAIN POINT block enters first.' },
  { act: 4, t: 619.0, shot: '3d · paid', cap: 'MVP — the smallest thing that fixes it — snapped around the pain block at the door.' },
  { act: 4, t: 649.0, shot: '3d · paid', cap: 'Storefront lights on: PAID $29/mo.' },
  { act: 4, t: 690.0, shot: '3d · flood', cap: 'Dozens of clean cubes flow into open doors, payment pulses lighting the city.' },
  { act: 5, t: 702.0, shot: 'board · steps', cap: '“Now comes trap number two”: “Center the button.” · “Certainly!” · Database deleted.' },
  { act: 5, t: 711.0, shot: 'board · brand', cap: 'End card: atai.ink — Next up: trap #2 — the 90% cliff.' },
];

const acts = {
  1: ['Hook + Act I', 'The comfort trap — the Feature Factory, the wall, the YES MAN'],
  2: ['Act II', 'Shipping in silence — the ghost launch and the hamster wheel'],
  3: ['Act III', 'atai.ink — specialist AI teams that read your whole business'],
  4: ['Act IV', 'Flip the assembly line — dome shatters, PAIN → MVP → PAID, the flood'],
  5: ['Outro', 'What comes next'],
};

const fmt = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;

fs.mkdirSync(FR, { recursive: true });
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const figs = [];
for (let i = 0; i < shots.length; i++) {
  const s = shots[i];
  const name = `f-${String(i + 1).padStart(2, '0')}.jpg`;
  execFileSync(FF, [
    '-hide_banner', '-loglevel', 'error', '-y',
    '-ss', String(s.t), '-i', SRC,
    '-frames:v', '1', '-vf', 'scale=800:-2', '-q:v', '3',
    path.join(FR, name),
  ]);
  figs.push(`  <section>
    <div class="sechead" data-act="${s.act}"><span class="secnum">${String(i + 1).padStart(2, '0')} / ${String(shots.length).padStart(2, '0')}</span><h2>${fmt(s.t)} · ${esc(s.shot)}</h2><span class="secnote">${esc(s.shot)}</span></div>
    <figure><img src="./frames/${name}" alt="${esc(s.cap)}" loading="lazy" /><figcaption><span class="tc">${fmt(s.t)}</span><span class="cap">${esc(s.cap)}</span></figcaption></figure>
  </section>`);
}

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Video 5 — The invisible wall · review sheet</title>
<style>
  :root { --ink: #05070d; --panel: #0b111e; --line: rgba(242,245,255,.12); --paper: #f2f5ff; --dim: rgba(242,245,255,.56); --blue: #5b8cff; --pink: #ff3b5c; --amber: #ffb547; --mono: "JetBrains Mono", ui-monospace, Menlo, monospace; --sans: "Geist", "Inter", system-ui, -apple-system, sans-serif; }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { background: var(--ink); color: var(--paper); font-family: var(--sans); line-height: 1.5; padding: 40px 24px 72px; }
  .wrap { max-width: 1360px; margin: 0 auto; }
  header { display: flex; flex-direction: column; gap: 14px; padding-bottom: 28px; border-bottom: 1px solid var(--line); margin-bottom: 36px; }
  .kicker { font-family: var(--mono); font-size: 12px; letter-spacing: .28em; text-transform: uppercase; color: var(--blue); }
  h1 { font-size: clamp(30px, 4.2vw, 52px); line-height: 1.04; letter-spacing: -.035em; font-weight: 800; text-wrap: balance; }
  .lede { max-width: 78ch; color: var(--dim); font-size: 16px; }
  .facts { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 6px; }
  .fact { font-family: var(--mono); font-size: 12px; letter-spacing: .06em; color: var(--dim); border: 1px solid var(--line); border-radius: 8px; padding: 6px 10px; }
  .fact b { color: var(--paper); font-weight: 600; }
  .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 14px; }
  section { display: contents; }
  .sechead { grid-column: 1 / -1; display: flex; align-items: baseline; gap: 14px; margin-top: 26px; }
  .secnum { font-family: var(--mono); font-size: 12px; letter-spacing: .24em; color: var(--blue); }
  h2 { font-size: 18px; letter-spacing: -.01em; font-weight: 700; }
  .secnote { font-family: var(--mono); font-size: 12px; color: var(--dim); margin-left: auto; white-space: nowrap; }
  figure { background: var(--panel); border: 1px solid var(--line); border-radius: 12px; overflow: hidden; display: flex; flex-direction: column; }
  figure img { display: block; width: 100%; aspect-ratio: 16 / 9; object-fit: cover; background: #04060b; }
  figcaption { padding: 10px 12px 12px; display: flex; flex-direction: column; gap: 4px; }
  .tc { font-family: var(--mono); font-size: 11px; letter-spacing: .12em; color: var(--amber); }
  .cap { font-size: 13.5px; line-height: 1.4; color: rgba(242,245,255,.82); }
  footer { border-top: 1px solid var(--line); padding-top: 18px; margin-top: 34px; font-family: var(--mono); font-size: 12px; color: var(--dim); }
  @media (max-width: 560px) { body { padding: 24px 14px 48px; } .secnote { display: none; } }
</style>
</head>
<body>
<div class="wrap">
  <header>
    <div class="kicker">video 5 · the invisible wall · review sheet</div>
    <h1>From Feature Factory to first dollar — every shot on the spoken word.</h1>
    <p class="lede">${shots.length} real frames pulled from the rendered 1080p film (11:55, built from <b>audio file 5 — part 1 + part 2</b>). 71 beats across five chapters: 17 three.js beats on the Feature Factory set and 54 editorial boards in the video 3 language, with the brand wordmark reading <b>atai.ink</b>. Cut points, captions and foley cues are word-timed from the transcripts.</p>
    <div class="facts">
      <span class="fact"><b>71</b> beats</span>
      <span class="fact"><b>17</b> 3d beats</span>
      <span class="fact"><b>54</b> board beats</span>
      <span class="fact"><b>11:55</b> runtime</span>
      <span class="fact"><b>1920×1080</b> · 30 fps</span>
      <span class="fact">brand: <b>atai.ink</b></span>
    </div>
  </header>
  <div class="grid">
${figs.join('\n')}
  </div>
  <footer>rendered from samples/vo5 — script.js beat sheet · world.js Feature Factory · boards.js editorial boards · audio/full-mix.m4a</footer>
</div>
</body>
</html>
`;

fs.writeFileSync(path.join(OUT, 'index.html'), html);
console.log(`sheet -> ${OUT}/index.html (${shots.length} frames)`);
