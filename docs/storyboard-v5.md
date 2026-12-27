# Video 5 — “The invisible wall between your AI app and your first dollar” (11:55)

Built from the visual-direction brief (`data/visual-direction-2f8b99.docx`) and
the two-part voiceover (`assets/audio/v5-part1.mp3` + `v5-part2.mp3`, joined
into `assets/audio/v5-vo.mp3`, 715.4 s).

## How it is built

| Path | Role |
| --- | --- |
| `samples/vo5/src/script.js` | Beat sheet: 73 beats, 5 chapters. `world` beats are 3D shots, everything else is a 2D board. |
| `samples/vo5/src/world.js` | The Feature Factory — one continuous Three.js set (belt, arms, product cube, concrete wall, glass dome, city grid + buyer orbs, LAUNCH lever, revenue monitor, storefront doors, split-screen vignettes, dome shards, pain-point block + MVP shell, flood lanes). 10 camera shots; every shot names the world boxes the viewer must see and `frameFit()` dollies the camera back along its own view axis until they all sit inside the safe rect (clear of the frame edges, top chrome and bottom player bar). |
| `samples/vo5/src/boards-open.js` | The 2D cold open (0:00 – 1:32): countdown → 2:07 clock, the AI coding tool window, the “billion dollar company” whisper, four prompts of feature drift over a live app UI, the tropical-island postcard, the zoom-out to the assembly line and its brick wall, and the empty street on the other side. |
| `samples/vo5/src/worldui.js` | Canvas textures for the set: belt, concrete, city map, counter, monitor dashboard, neon signs, flip board, prompt chips. |
| `samples/vo5/src/boards.js` | The 2D editorial board drawers carried over from video 3 (words, chips, compare, steps, loop, stats, bars, diagram, title, brand) — brand wordmark now reads `atai.ink`. Registers the cold-open drawers from `boards-open.js`. |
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
| Cold open (2D, hard cuts) — “Be honest with yourself for five seconds… two in the morning” | 0:00 – 0:06 | `open`: five-second countdown ring that flips into the 2:07 A.M. clock |
| “opened your AI coding tool, added a completely unnecessary animation…” | 0:06 – 0:13.4 | `devtool`: fake `atai-code` window; the prompt types itself in, sends, agent edits `HeroButton.tsx` (+84 −0) |
| “…this is definitely a billion dollar company I’m building” | 0:13.4 – 0:20.9 | `billion`: the whisper, plus a VALUATION card rolling to $1,000,000,000 with CLICKS 0 / USERS 0 / REVENUE $0 |
| Feature drift: prompt → boom → dark mode → animated charts → page transitions → 17 toggles | 0:30.4 – 0:44.6 | `drift`: live app window (Browser chrome, FEATURES 12→47, USERS 0) flipping light→dark, drawing charts, sliding to a Settings page where 17 toggles flip on and “0 of 17 connect to anything yet” |
| “buying a tropical island, until you zoom out” | 0:58.4 – 1:03 | `island`: postcard island that shrinks to a tiny “your app” tile on the city grid |
| “…dumping you straight into a solid brick wall” | 1:03 – 1:10.7 | `dump`: 2D assembly line, feature cubes piling up against the wall under a CUSTOMERS: 0 sign |
| “…nobody knows it exists / not a single human being… with a credit card” | 1:10.7 – 1:24.1 | `nobody`: the wall side, then the empty street on the other side — rope barrier, hovering card, 0 buyers |
| Scene 2 — Comfort bubble vs. the wall: glowing glass dome, warm inside, dark city of buyer orbs outside | 1:45.1 – 1:52.1, 3:34.0 – 3:38.3 | `dome` (orbit), `dome` (inside, safe) |
| Scene 3 — The Ghost Launch: LAUNCH lever, spotlights, confetti → flatlined revenue monitor, one notification: “14 likes — clean UI, bro”, $0.00 | 4:28.4 – 4:49.5, 4:49.5 – 5:26.3 | `launch` (hype fantasy on the monitor: +$19 Pro plan, servers crash, Forbes calling), `monitor` (silence → the single message card) |
| Split view: exhausted builder wrenching bolts vs. sleek specialist drones on a clean cube | 6:50.2 – 7:03.1 | `split` (two scissor viewports, one set) |
| atai.ink section | 7:03.1 – 8:30.9 | 2D boards: brand collapse, specialist-team diagram, compare, chips, workspace diagram |
| Scene 4 — Flipping the assembly line: dome shatters, pathway opens, sign flips FEATURES→USERS to PAIN→MVP→PAID, belt reverses | 8:35.2 – 8:44.3 | `flip` |
| “Start outside the editor and follow the duct tape” | 9:34.6 – 9:42.8 | `city` (duct-tape trail, glowing payout spots) |
| Reverse motion: red PAIN POINT block enters first, MVP shell snaps around it, rolls to the door | 10:04.5 – 10:24.5, 10:39.6 – 11:00.9 | `reverse`, `paid` (storefront door, PAID $29/mo) |
| Final pull-back: dozens of clean cubes into open doors, green payment pulses lighting the city | 11:23.5 – 11:35.5 | `flood` |
| End card | 11:48.0 – 11:55.4 | 2D brand mini — `atai.ink` |
