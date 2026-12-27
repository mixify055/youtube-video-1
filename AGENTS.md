# AGENTS.md

Visuals for the "looks clean, bro" voiceover: a 17:29 talking-head with no
footage, so every frame is built. A shot table authors what appears and when;
the page is driven by a timestamp and screenshotted into ffmpeg.

## Run

```bash
npm run serve                    # static server on :12000
npm run mix                      # score + foley + narration -> assets/audio/v3-mix.m4a
node tools/snapshot.mjs 21.6     # one PNG -> /tmp/frames/
node tools/looks.mjs             # the three look variants -> out/looks/
npm run render:preview           # first 60s -> preview.mp4
npm run render                   # full v3 cut with the mix -> out/looks-clean-bro-v3.mp4
```

`http://localhost:12000/` is the **library**: every live visual, audio file and
rendered clip in the tree, playable in the browser without rendering a frame.
It is driven by `GET /api/library` (`tools/library.mjs`), which scans the
project on each request, so new voiceovers and samples appear on reload.
`npm run library` writes `library.json`, the fallback list the page reads when
it is hosted without the API — re-run it after adding or removing media.

Each visual plays from its own page: `/v3.html?cut=v3` (video 3),
`/v3.html?cut=v1` (the ten-part cut), `/samples/<name>/index.html` (the 3D
films). On those pages space = play, drag = scrub, and `?render=1` exposes
`window.__renderFrame(t)` and hides the controls. `/compare.html` shows three
treatments of the same moment, keys 1-2-3.

## Soundtrack

`npm run mix` builds the whole soundtrack in code (`tools/audio/`), no sample
packs and no licences: five score cues (one per part, each on its own tempo and
chord loop), foley read straight off the shot table, and the narration,
compressed and ducked over with `src/data/energy.json`.

| Output | What it is |
| --- | --- |
| `assets/audio/v3-mix.m4a` | Mastered mix: narration + score + foley. The player and `tools/render.mjs --cut v3` both play this file, so preview and export agree by construction. |
| `assets/audio/v3-music.m4a` | Score stem (bed + accent hits), already ducked. |
| `assets/audio/v3-sfx.m4a` | Foley stem, already placed. |

- **The shot table is the cue sheet.** Cuts, `pop` lines, stamp slams, typed
  prompts, inbox rows, counters, chips and ledgers all emit foley from
  `src/shots-v3.js`; hand-placed earcons (coins, hearts, the "Yes, I need
  this." chime) sit in the marked block at the bottom of `tools/audio/sfx.mjs`.
  Retime a shot or add a pop line, then run `npm run mix`.
- **Balance.** Narration sits around -16 LUFS. The bed runs ~12 LU under it
  (-28.7 LUFS) and ducks ~5 dB while the voice is active; foley sits ~10 LU
  under. A -3.5 dB low shelf at 85 Hz on the master keeps the kick/sub from
  crowding the narration. Chapter risers, braams, the cold open and the final
  landing go through a separate accent bus so slates hit hard without raising
  the bed. Target is -14.5 LUFS / true peak <= -1 dBFS.
- **Tuning.** `--music-gain`, `--hits-gain`, `--sfx-gain`, `--duck`,
  `--low-shelf`, `--target`, `--keep <dir>` (dumps WAVs per bus) and `--cues`
  (prints the cue sheet) are the knobs on `tools/audio/mix.mjs`.

## Three languages, one rule

| Language | Fires when | Kind |
| --- | --- | --- |
| Kinetic type | a claim, a turn, a punchline | `type` |
| Cinematic | an image *is* the evidence | `image` |
| Editorial | a beat has to be explained | `editorial` |

Statement -> kinetic. Proof -> cinematic. Explanation -> editorial.
No card sits longer than ~8s, and every cut lands on a stressed word.

## Layout

| Path | Role |
| --- | --- |
| `docs/parts.md` | The ten-part cut, the mix rule, and the image brief per part. |
| `src/shots.js` | The shot table. Single source of truth for what happens when. |
| `src/main.js` | Mounts the shot for `t`, drives captions, render mode. |
| `src/kinds/*.js` | One file per kind: `type`, `image`, `editorial`, `board`, `ui`, `slate`, `stamp`, `placeholder`. |
| `src/lib/captions.js` | Word-synced karaoke band from the transcript. |
| `src/lib/util.js` | Easing, `el`, `rich`, `fitStage`. |
| `tools/render.mjs` | Frames through ffmpeg's stdin. Defaults to the v3 cut + `assets/audio/v3-mix.m4a`. |
| `tools/audio/mix.mjs` | Builds the soundtrack: score, foley, ducking, master, encode. |
| `tools/audio/score.mjs` | Five-cue score. Automation keyframes are in absolute seconds. |
| `tools/audio/sfx.mjs` | Foley cue sheet derived from `src/shots-v3.js` + earcons. |
| `tools/audio/instruments.mjs` | Synth voices (drums, bass, pad, pluck, keys, braam, foley). |
| `tools/audio/dsp.mjs` | Buses, oscillators, SVF, FDN reverb, WAV writer. |
| `tools/plates.py` | Normalises `assets/img` -> `assets/plate` at 1920x1080. |

`archive/v1-visuals` (tag) holds the abandoned canvas-city build.

## Gotchas

- **Times come from the transcript, not the script.** `src/data/transcripts/*.json`
  has per-word timings; cut on a word, never on a round number.
- **The MP3s lie about their length** (VBR header). `full video audio.mp3` is
  1048.957s, measured by decoding. Trust that, not ffprobe.
- **Screenshot cost is the bottleneck**, not drawing: ~25ms/frame with
  `--disable-gpu --disable-accelerated-2d-canvas`. Frames never touch disk.
- **Light cards need the post-FX flipped.** `body.light-shot` dims the vignette,
  switches the grain to multiply and repaints the caption band dark-on-paper.
  A new light kind must set `light: true` or the band goes grey.
- **`rich()` uses single asterisks** for the accent span. `**bold**` renders
  its own asterisks.
- **Counters take `land`**, the absolute time the number should arrive, so it
  lands on the spoken word instead of drifting on a percentage of the shot.
- **Assets are `assets/img` (originals) and `assets/plate` (1920x1080)**, and
  only `assets/plate` is ever read at render time.
