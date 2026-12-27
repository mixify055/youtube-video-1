# Video 5 — “The invisible wall between your AI app and your first dollar” (11:55)

Built from the visual-direction brief (`data/visual-direction-2f8b99.docx`) and
the two-part voiceover (`assets/audio/v5-part1.mp3` + `v5-part2.mp3`, joined
into `assets/audio/v5-vo.mp3`, 715.4 s).

## How it is built

| Path | Role |
| --- | --- |
| `samples/vo5/src/script.js` | Beat sheet: 71 beats, 5 chapters. `world` beats are 3D shots, everything else is a 2D board. |
| `samples/vo5/src/world.js` | The Feature Factory — one continuous Three.js set (belt, arms, product cube, concrete wall, glass dome, city grid + buyer orbs, LAUNCH lever, revenue monitor, storefront doors, split-screen vignettes, dome shards, pain-point block + MVP shell, flood lanes). 14 camera shots. |
| `samples/vo5/src/worldui.js` | Canvas textures for the set: belt, concrete, city map, counter, monitor dashboard, neon signs, flip board, prompt chips. |
| `samples/vo5/src/boards.js` | The 2D editorial board drawers carried over from video 3 (words, chips, compare, steps, loop, stats, bars, diagram, title, brand) — brand wordmark now reads `atai.ink`. |
| `samples/vo5/src/main.js` | Player + frame capture. `world` beats render WebGL, board beats render the 2D canvas. |
| `samples/vo5/audio/build.mjs` | VO + hit-synced foley for both 2D boards and 3D shots → `audio/full-mix.m4a`. |
| `samples/vo5/render.mjs` | Frame-by-frame MP4 render (captures canvas → JPEG → x264, workers split the timeline). |
| `samples/vo3d-15s/src/data/transcripts/v5-part*.json` | Word-timed transcripts (`src/data/transcripts/`), the source of every cut time. |

```bash
node samples/vo5/serve.mjs 12020                # player at http://localhost:12020/samples/vo5/
SNAP_DIR=/tmp/frames5 node samples/vo5/snapshot.mjs 36 107 520 656.5
node samples/vo5/audio/build.mjs                # → samples/vo5/audio/full-mix.m4a
node samples/vo5/render.mjs --workers 4 --port 12020 --res 0.6 --sharpen 0.45 \
  --out samples/vo5/out/vo5-full-1080p.mp4
node samples/vo5/sheet.mjs       # review sheet -> artifacts/video-5-contact-sheet
```

The world beats render through software WebGL (SwiftShader) on the build box, so
`--res 0.6` renders the 3D canvas at 60% and the capture pass upscales it to
1920×1080 (with a light `unsharp` in x264). Board beats are always drawn at
full 1920×1080. Frames are piped straight into x264, four workers split the
timeline, then the segments are concatenated and the mix is muxed once.

## Direction → screen

| Brief | Where it lands | Shot |
| --- | --- | --- |
| Hook: conveyor belt rapidly assembling a glowing product box | 0:00 – 0:06 | `hook` |
| “A completely unnecessary animation to a button nobody has ever clicked” + “billion-dollar company” | 0:06 – 0:20.9 | `button` (3D button pedestal, CLICKS: 0, counter flips to VALUATION $1,000,000,000 / USERS: 0) |
| Scene 1 — The Feature Factory: arms bolt modules on every prompt, counter ticks FEATURES 47 / USERS 0 | 0:30.4 – 0:44.6 | `factory` |
| “Until you zoom out” → belt ends at a solid brick wall, cubes pile up, CUSTOMERS: 0 neon sign | 0:58.4 – 1:10.7, 1:10.7 – 1:24.1 | `pullback`, `wall` (camera cranes over the wall to an empty street, 0 buyers, tumbleweed) |
| Scene 2 — Comfort bubble vs. the wall: glowing glass dome, warm inside, dark city of buyer orbs outside | 1:45.1 – 1:52.1, 3:34.0 – 3:38.3 | `dome` (orbit), `dome` (inside, safe) |
| Scene 3 — The Ghost Launch: LAUNCH lever, spotlights, confetti → flatlined revenue monitor, one notification: “14 likes — clean UI, bro”, $0.00 | 4:28.4 – 4:49.5, 4:49.5 – 5:26.3 | `launch` (hype fantasy on the monitor: +$19 Pro plan, servers crash, Forbes calling), `monitor` (silence → the single message card) |
| Split view: exhausted builder wrenching bolts vs. sleek specialist drones on a clean cube | 6:50.2 – 7:03.1 | `split` (two scissor viewports, one set) |
| atai.ink section | 7:03.1 – 8:30.9 | 2D boards: brand collapse, specialist-team diagram, compare, chips, workspace diagram |
| Scene 4 — Flipping the assembly line: dome shatters, pathway opens, sign flips FEATURES→USERS to PAIN→MVP→PAID, belt reverses | 8:35.2 – 8:44.3 | `flip` |
| “Start outside the editor and follow the duct tape” | 9:34.6 – 9:42.8 | `city` (duct-tape trail, glowing payout spots) |
| Reverse motion: red PAIN POINT block enters first, MVP shell snaps around it, rolls to the door | 10:04.5 – 10:24.5, 10:39.6 – 11:00.9 | `reverse`, `paid` (storefront door, PAID $29/mo) |
| Final pull-back: dozens of clean cubes into open doors, green payment pulses lighting the city | 11:23.5 – 11:35.5 | `flood` |
| End card | 11:48.0 – 11:55.4 | 2D brand mini — `atai.ink` |
