# Video 6 — “The missing playbook” (07:06)

Voiceover: `assets/audio/v6-vo.mp3` (ElevenLabs “Bella — Professional, Bright, Warm”,
single take, 426 s). Word-timed transcript: `src/data/transcripts/v6-vo.json`.
Beat sheet: `samples/vo6/src/script.js`. Contact sheet:
`artifacts/video-6-contact-sheet/index.html`.

Rendered film: `samples/vo6/out/vo6-full-1080p.mp4` (gitignored, 1920×1080 · 30 fps ·
h264 + AAC). Review copy: `artifacts/video-6/vo6-review-720p.mp4`.

## The script, in six chapters

| # | Time | Chapter | What the VO says |
| --- | --- | --- | --- |
| 00 | 0:00–0:59 | Cold open · Built in a weekend | Built an app in a weekend → 3 views, 2 bots, silence → the trap: assume the app isn’t good enough → three months building in circles → **the missing playbook between shipping code and your first paying users**. |
| 01 | 0:59–1:58 | Part one · The dopamine trap | Coding is feedback loops (prompt → UI updates); marketing is the opposite (4 hours → 0 replies); building faster isn’t getting closer to a business — it’s a graveyard of finished features nobody asked for. |
| 02 | 1:58–3:22 | Part two · The five-platform spiral | ChatGPT’s generic checklist → five platforms → deleted / 4 likes / spam → copying actions without knowing who you’re reaching → flip the order: find the room where small agency owners complain → their pain goes on the page and in the email. |
| 03 | 3:22–4:57 | Part three · Diagnose the funnel | Four specific leaks: nobody visits · they visit, nobody signs up · they sign up, never use the core feature · they use it, nobody pays. Spot it in 10 minutes; let behaviour pick the roadmap. |
| 04 | 4:57–6:16 | Part four · Run the business | Comparisons argue over the builder; once live you need a way to run the business → **atai.ink**: connect a site or GitHub codebase, honest assessment, analytics, customers + payments, AI marketing & ops teams in one workspace. |
| 05 | 6:16–7:06 | Outro · The one question | Don’t confuse shipping software with building a business → “Am I writing code today because users need this, or because it’s easier?” → comment where you’re stuck → subscribe to Agentic Dev. |

## The direction — “The Loop District”

One continuous Three.js set (`samples/vo6/src/world.js`), 14 shots, same palette as
videos 3 and 5 (navy void, cobalt, gold, mint, red) and the same mono pill labels, but
a brand-new place: a roundabout island in a night void.

- **The ring road** — the loop you keep driving around. Chevrons and lane dashes move on their own.
- **The pedestal + app cube** — the thing you built, glowing gold in the middle.
- **The feature tower** — every lap around the ring drops another cube on the stack.
- **The roadside billboard** — LAUNCH DAY scoreboard (3 views · 2 bots · 0 sign-ups → silence) and, at the end, the question card (A users need this · B it’s easier).
- **The DOPAMINE meter** — a 10-segment pylon that spikes with every prompt/fix and pins at 100% when “you feel like flying”.
- **The marketing desk** — a monitor that counts 4.0h of posting to 0 replies: no dopamine, no progress bar.
- **The graveyard** — monoliths labelled dark mode, animated charts, 17 toggles, page transitions, custom cursor, command palette, glassmorphism, streak counter…
- **The five platforms** — LINKEDIN · X · REDDIT · COLD EMAIL · SEO BLOGS on a rising spiral around the pedestal; when the order flips they sink and **SMALL AGENCY OWNERS** rises into a gold spotlight with the complaints floating above.
- **The funnel** — a glass funnel hanging over the island: pellets stream in, four leak pipes light up red, a scan ring finds them in ten minutes; in the dropoff shot LEAK 03 pours traffic out while a **NEW FEATURE** crate bounces off the rim.
- **atai.ink console** — rises out of the pedestal: wordmark, two ports (LIVE WEBSITE / GITHUB CODEBASE), CURSOR · REPLIT · LOVABLE · CLAUDE CODE plugging in, then five workspace panels orbit it (honest assessment, analytics, customers + payments, AI marketing, AI ops).
- **The fork** — closing shot: the ring road on one side, a golden strip toward ACTUAL PEOPLE on the other, the billboard asking why you’re coding today.

### Shot list (3D)

| Beat | Time | Shot | Camera idea |
| --- | --- | --- | --- |
| 1 | 0:00–0:05 | `hook` | Low push on the lone app cube, USERS: 0 flickers on |
| 2 | 0:07–0:19 | `sunday` | Orbit: LOVABLE / CURSOR / CLAUDE CODE pop, prompts fly in, tagged LOG IN · DATABASE · DASHBOARD · YOUR-APP.COM |
| 3 | 0:25–0:32 | `billboard` | Side push to the launch-day board; 3 / 2 / 0 tick, screen dims to “silence” |
| 4 | 0:39–0:50 | `loop` | Crane up over the ring; each lap drops a cube; pull back to THE BUSINESS far off |
| 5 | 1:11–1:23 | `arcade` | Meter pylon: pulses on every action, 100% + FEELS LIKE FLYING |
| 6 | 1:23–1:36 | `flatline` | Marketing monitor and an empty DOPAMINE pylon |
| 7 | 1:53–1:59 | `graveyard` | Crane over the monoliths and the sign FINISHED FEATURES |
| 8 | 2:50–3:00 | `flip` | Five platforms rotate, sink; SMALL AGENCY OWNERS rises |
| 9 | 3:38–3:52 | `funnel` | Orbit the glass funnel; chips attach, leaks glow, scan ring descends |
| 10 | 4:34–4:38 | `dropoff` | Tight on LEAK 03 and the rejected crate |
| 11 | 5:20–5:27 | `live` | Cube lifts, satellites orbit, builders drift away |
| 12 | 5:43–5:56 | `console` | Push-in on the atai.ink holo-screen, ports and builder chips |
| 13 | 5:56–6:09 | `workspace` | Rising orbit around the five workspace panels, ONE WORKSPACE |
| 14 | 6:35–6:42 | `fork` | Push toward the billboard question and the road to ACTUAL PEOPLE |

### Boards (2D)

The v3/v5 editorial language (`samples/vo6/src/boards.js`): `title`, `words`, `chips`,
`steps`, `compare` — plus new v6 pieces:

- `promise` — “The missing playbook” with the route shipping code → your first paying users (0:50).
- `panel checklist` — a chat window; the generic checklist lands one line at a time and a red THE SAME GENERIC CHECKLIST stamp slams across it (2:07).
- `panel leak` — four diagnostic cards: LEAK 0n, the leak named, the one number that gives it away + bar chart, what the data says, a diagnosis box and a green fix bar (3:52 → 4:53).
- `panel versus` — the comparison-video bracket: Lovable vs Bolt, Cursor vs Replit, Claude Code vs everything else (5:06).
- `outro` — Agentic Dev subscribe card, atai.ink chip, “I’ll see you in the next one.” (6:56).

## Soundtrack

`node samples/vo6/audio/build.mjs` → `samples/vo6/audio/full-mix.m4a`.

- VO (compressed, 0.92) + a synthesized score: one harmonic bed per chapter (pad chords
  changing every two bars, pulse bass, kick, rim, triangle arp, air swells) and a low
  impact + reverse swell into every chapter.
- SFX bus derived from the beat sheet: every `cues` entry on a world beat (riser, whoosh,
  item, spark, clank, sign, pulse, chime, drop, buzz, thump, lever, tick, click, powerdown)
  and board cues (title slams, line reveals, chip pings, stamp slams, leak point pings,
  diagnosis thumps, fix chimes, versus thunks).
- Bus balance: SFX RMS −9 dB under active speech, music −13 dB, sidechain duck of 42% on
  music and ~23% on SFX while the voice is active. Master: tanh soft clip, peak norm.

## Reproduce

```bash
node samples/vo6/audio/build.mjs                      # full-mix.m4a
node samples/vo6/serve.mjs 12030                      # static server (repo root + /samples/vo6/)
node samples/vo6/snapshot.mjs 45.6 355.6              # PNG stills → /tmp/frames
node samples/vo6/render.mjs --workers 4 --port 12030 --res 0.6 --sharpen 0.45
node samples/vo6/sheet.mjs                            # contact sheet from the film
```

`--res` scales only the WebGL canvas (boards stay full-res); software WebGL renders the
3D shots at ~1 fps per worker and the boards far faster, so 4 workers finish the 07:06
film in roughly twenty minutes.
