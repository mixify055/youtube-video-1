/**
 * Build the video 6 review sheet from the rendered film.
 *
 *   node samples/vo6/sheet.mjs [film.mp4] [outDir]
 *
 * Pulls one frame per shot with ffmpeg and writes a small index.html gallery
 * (same review-sheet format as the video 3 / video 5 sheets).
 */

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import ffmpegBin from '@ffmpeg-installer/ffmpeg';

const SRC = path.resolve(process.argv[2] || 'samples/vo6/out/vo6-full-1080p.mp4');
const OUT = path.resolve(process.argv[3] || '/vercel/share/artifacts/video-6-contact-sheet');
const FR = path.join(OUT, 'frames');
const FF = ffmpegBin.path;

const shots = [
  { act: 1, t: 2.6, shot: '3d · hook', cap: 'Cold open: one glowing app cube on a pedestal in the dark — a weekend build with USERS: 0.' },
  { act: 1, t: 12.2, shot: '3d · sunday night', cap: 'Lovable, Cursor, Claude Code pop in; a few prompts fly into the cube and it turns solid.' },
  { act: 1, t: 17.6, shot: '3d · shipped', cap: 'LOG IN · DATABASE · DASHBOARD · YOUR-APP.COM — deployed to a real domain by Sunday night.' },
  { act: 1, t: 21.5, shot: 'board · compare', cap: 'Three years ago: a team and two months. Now: you, a weekend.' },
  { act: 1, t: 30.9, shot: '3d · billboard', cap: 'LAUNCH DAY on the roadside billboard: 3 VIEWS · 2 BOTS · 0 SIGN-UPS — silence.' },
  { act: 1, t: 46.0, shot: '3d · loop', cap: 'Building in circles: every lap around the ring road stacks another feature on the tower.' },
  { act: 1, t: 48.8, shot: '3d · loop (pullback)', cap: 'Pull back: the feature tower in the middle, and THE BUSINESS still out there in the dark.' },
  { act: 1, t: 59.2, shot: 'board · promise', cap: '“The missing playbook” — between shipping code and your first paying users.' },
  { act: 1, t: 61.2, shot: 'board · title', cap: 'Part one — The dopamine trap.' },
  { act: 1, t: 82.6, shot: '3d · arcade', cap: 'The DOPAMINE meter: prompt → UI updates → fix a bug → the button works → 100% — FEELS LIKE FLYING.' },
  { act: 1, t: 91.5, shot: '3d · flatline', cap: 'MARKETING is the exact opposite: 4.0h writing posts, 0 REPLIES, NO DOPAMINE, NO PROGRESS BAR.' },
  { act: 1, t: 117.4, shot: '3d · graveyard', cap: 'A graveyard of finished features nobody asked for — dark mode, 17 toggles, custom cursor…' },
  { act: 1, t: 120.5, shot: 'board · title', cap: 'Part two — The five-platform spiral.' },
  { act: 1, t: 141.6, shot: 'board · checklist', cap: 'ChatGPT hands over the same generic checklist — stamped across the chat.' },
  { act: 2, t: 170.8, shot: '3d · spiral', cap: 'LinkedIn, X, Reddit, cold email, SEO blogs: five floating platforms spiralling around the pedestal.' },
  { act: 2, t: 177.6, shot: '3d · flip', cap: 'Flip the order: SMALL AGENCY OWNERS rises above the pedestal, spotlighted, complaints in tow.' },
  { act: 2, t: 191.8, shot: 'board · steps', cap: 'Once you know the exact pain: that goes on your landing page, that goes in your cold email.' },
  { act: 2, t: 205.0, shot: 'board · title', cap: 'Part three — Diagnose the funnel.' },
  { act: 2, t: 228.9, shot: '3d · funnel', cap: 'The glass funnel over the island: analytics chips on the rim, four leak pipes glowing red.' },
  { act: 3, t: 243.4, shot: 'board · leak 01', cap: 'LEAK 01 · Nobody is visiting · 15 visitors all week → a distribution problem. Don’t redesign the dashboard.' },
  { act: 3, t: 272.9, shot: 'board · leak 03', cap: 'LEAK 03 · They sign up, never use the core feature → watch where they drop off. Not a new feature.' },
  { act: 3, t: 276.9, shot: '3d · dropoff', cap: 'LEAK 03 up close: traffic pours out of the pipe while the NEW FEATURE crate bounces off the funnel.' },
  { act: 3, t: 315.8, shot: 'board · versus', cap: 'Every comparison video argues over the builder: Lovable vs Bolt, Cursor vs Replit, Claude Code vs everything else.' },
  { act: 4, t: 325.9, shot: '3d · live', cap: 'Once your app is live: CODE BASE, DATABASE and REAL USERS orbit it — the builders drift off into the night.' },
  { act: 4, t: 355.6, shot: '3d · console', cap: 'atai.ink — connect a live website or GitHub codebase built in Cursor, Replit, Lovable or Claude Code.' },
  { act: 4, t: 367.9, shot: '3d · workspace', cap: 'One workspace: honest assessment, analytics, customers + payments, AI marketing team, AI operations team.' },
  { act: 4, t: 373.9, shot: 'board · compare', cap: 'Locked to one coding tool vs. atai.ink — turn whatever you build into a business that lasts.' },
  { act: 5, t: 400.9, shot: '3d · fork', cap: 'Tomorrow morning: WHY ARE YOU CODING TODAY? A users need this · B it’s easier — ACTUAL PEOPLE glowing down the other road.' },
  { act: 5, t: 425.3, shot: 'board · outro', cap: 'Agentic Dev · subscribe · atai.ink — I’ll see you in the next one.' },
];


const ACTS = {
  1: ['Cold open + Part one', 'Built in a weekend → the dopamine trap'],
  2: ['Part two', 'The five-platform spiral → flip the order'],
  3: ['Part three', 'Diagnose the funnel — four leaks'],
  4: ['Part four', 'Run the business without rebuilding — atai.ink'],
  5: ['Outro', 'The one question, and subscribe'],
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
<title>Video 6 — The missing playbook · review sheet</title>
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
    <div class="kicker">video 6 · the missing playbook · review sheet</div>
    <h1>The missing playbook — every shot on the spoken word.</h1>
    <p class="lede">${shots.length} real frames pulled from the rendered 1080p film (07:06, built from <b>audio file 6 — ElevenLabs “Bella” VO</b>). 57 beats across six chapters: 14 three.js beats on the new <b>Loop District</b> set — the ring road, the roadside billboard, the DOPAMINE meter, the marketing desk, the graveyard, five floating platforms, a glass funnel with four leaks, the atai console and the fork — plus 43 editorial boards in the video 3/5 language, brand reading <b>atai.ink</b>. Cut points, captions and foley cues are word-timed from the transcript.</p>
    <div class="facts">
      <span class="fact"><b>57</b> beats</span>
      <span class="fact"><b>14</b> 3d beats</span>
      <span class="fact"><b>43</b> board beats</span>
      <span class="fact"><b>07:06</b> runtime</span>
      <span class="fact"><b>1920×1080</b> · 30 fps</span>
      <span class="fact">brand: <b>atai.ink</b></span>
    </div>
  </header>
  <div class="grid">
${figs.join('\n')}
  </div>
  <footer>rendered from samples/vo6 — script.js beat sheet · world.js The Loop District · boards.js editorial boards · audio/build.mjs full-mix.m4a</footer>
</div>
</body>
</html>
`;

fs.writeFileSync(path.join(OUT, 'index.html'), html);
console.log(`sheet -> ${OUT}/index.html (${shots.length} frames)`);
