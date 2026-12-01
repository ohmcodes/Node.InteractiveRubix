# itch.io page media

This folder makes the art for the Rubix Interactive itch.io page: the cover, banner, page backgrounds, screenshots, five feature GIFs and a 60-second trailer. Every cube in these images is a real render from the app. Nothing is drawn by hand.

The colors to enter in itch's theme editor, and where each image goes, are in [COLORS.md](COLORS.md). The trailer's shot list is in [TRAILER.md](TRAILER.md).

**Sample data:** the community posts, the leaderboard players (such as "Swift Otter 482") and "Sample Player 1" in the screenshots, GIFs and trailer are sample data. The seed scripts post them to the throwaway media database.

## What you need

- Node 24 and `npm install` (it installs `playwright-core`).
- Google Chrome at `C:/Program Files/Google/Chrome/Application/chrome.exe`. To use another path, set `CHROME_PATH`. Playwright's own browsers are not needed.
- `ffmpeg` on the PATH, for clips and GIFs.

Chrome runs headless and draws WebGL in software (SwiftShader). No GPU is needed.

## How to make everything again

Run these from the project root.

**1. Build the client and start a media server.** The server runs on port 3100 with a throwaway database, so it never touches real data. Use PowerShell:

```powershell
npm run build
$env:PORT='3100'; $env:RATE_LIMIT_PER_MINUTE='200'; $env:DB_PATH="$env:TEMP/rubix-media.db"; node server.js
```

Leave it running in its own terminal.

**2. Add the sample data.** `seed-community.mjs` adds 6 community posts with ratings. `seed-leaderboard.mjs` adds 10 sample players to the Free play leaderboard. It takes about 45 s, because the server only accepts a time that is no longer than the real time since the scramble was issued. Both scripts skip what is already there.

```bash
node itch/media/scripts/seed-community.mjs
node itch/media/scripts/seed-leaderboard.mjs
```

**3. Make the images.**

```bash
node itch/media/scripts/images.mjs          # cube renders + cover, banner, backgrounds
node itch/media/scripts/falling-bg.mjs      # animated falling-cubes background GIF (no app server needed, ~15 s)
node itch/media/scripts/images.mjs renders  # only capture the cube renders again
node itch/media/scripts/images.mjs compose  # only rebuild the images from the templates (no server needed)
node itch/media/scripts/screenshots.mjs     # all screenshots
node itch/media/scripts/screenshots.mjs learn community   # only some screenshots
```

**4. Make the GIFs and the trailer.**

```bash
node itch/media/scripts/gifs.mjs            # all 5 GIFs (~35 s each to capture)
node itch/media/scripts/gifs.mjs 1 5        # only GIFs 1 and 5
node itch/media/scripts/trailer.mjs         # record every shot + assemble (~10 min)
node itch/media/scripts/trailer.mjs shot learn ranked   # re-record some shots only
node itch/media/scripts/trailer.mjs assemble            # re-join the shots + music
node itch/media/scripts/trailer.mjs music               # only the music (out/trailer-music.wav)
```

The ranked GIF and the trailer's leaderboard shot post a real ranked time as "Sample Player 1" to the media server. They use a fixed browser id, so that player keeps one best time.

**5. Stop the server** with Ctrl+C.

To use a server on another address, set `MEDIA_BASE_URL`, for example `http://localhost:3100/`.

## Output files (`out/`)

| File | Size | What it is for |
| --- | --- | --- |
| `cover-630x500.png` | 630x500, ~240 KB | itch cover image |
| `cover-1260x1000.png` | 1260x1000, ~760 KB | The same cover at 2x, for sharp high-DPI screens |
| `banner-960x300.png` | 960x300, ~260 KB | itch theme banner |
| `banner-1920x600.png` | 1920x600, ~820 KB | The same banner at 2x |
| `background-1920x1080.png` | 1920x1080, ~780 KB | itch page background. Dark, with details only at the sides of the 960px column |
| `background-tile-512.png` | 512x512, ~8 KB | A seamless repeating background, to use instead of the one above |
| `background-falling-640.gif` | 640x640, 8 s loop at 15 fps, ~2.2 MB | Animated background: falling, tumbling cubes. Seamless tile that loops in time too. `falling-bg.mjs 512 6 12` makes a smaller one |
| `background-falling-640-preview.png` | 640x640 | First frame of the GIF, for a quick look |
| `embed-bg-1280x720.png` | 1280x720, ~450 KB | A calm backdrop for loading screens, devlogs or social posts |
| `screenshot-1-learn.png` | 1920x1080, ~0.5 MB | Learn with a beginner guide loaded and playing |
| `screenshot-2-freeplay.png` | 1920x1080, ~0.5 MB | Free play with the timer running |
| `screenshot-3-mycube.png` | 1920x1080, ~0.5 MB | My cube: a real cube's colors, partly painted on the net and 3D cube |
| `screenshot-4-algorithms.png` | 1920x1080, ~0.5 MB | Algorithm library (full PLL) playing a case |
| `screenshot-5-community.png` | 1920x1080, ~0.5 MB | Community list with a post open for replay |
| `screenshot-6-build.png` | 1920x1080, ~0.5 MB | Build: recording a solve segment (optional extra) |
| `screenshot-7-leaderboard.png` | 1920x1080, ~0.5 MB | Leaderboard (Free play) with sample players |
| `gif-1-guided-learning.gif` | 720x405, 15 fps, ~9 s | Scramble, Beginner guide, playback with stage list and move card |
| `gif-2-turn-and-look.gif` | 720x405, 15 fps, ~11 s | Sticker drags turn layers, flip upside down, zoom, the 🖱 controls card |
| `gif-3-my-cube.gif` | 720x405, 15 fps, ~10 s | Paint the last stickers, Check, "Use this cube & guide me" |
| `gif-4-build-and-share.gif` | 720x405, 15 fps, ~12 s | Build: named segments (Cross, F2L 1, F2L 2) to a solved cube |
| `gif-5-leaderboard.gif` | 720x405, 15 fps, ~12 s | Ranked solve with timer, post dialog, rank toast, Leaderboard |
| `trailer-60s.mp4` | 1920x1080, 30 fps, 60 s, AAC | The trailer with music (git-ignored) |
| `trailer-60s-silent.mp4` | 1920x1080, 30 fps, 60 s | The same with no audio (git-ignored) |
| `renders/cube-*.png` | ~1120 px square, transparent | Cube renders the templates use: solved, scrambled (hero), and mid-turn |
| `frames/` | | Temporary recording frames and the trailer's per-shot clips and music (`frames/trailer/`). Git ignores them, and they are safe to delete. |

All PNGs and GIFs are small enough to commit.

## How it works

### `scripts/capture.mjs`: the library and CLI

- `openPage({ hash, width, height, scale, settings, storage, clean, transparent, css })` opens the app. It does this:
  - It writes `rubix:settings` before the page loads (dark mode, Ocean accent, speed 1.5, pause 150 ms) and any other `rubix:<key>` values you give in `storage`.
  - It hides the first-visit "How to use the cube" card.
  - `clean` hides all UI, so only the 3D stage shows. `transparent` also clears the backgrounds, so a screenshot keeps the alpha channel.
- `runActions(page, actions)` runs steps like `{ key: 'n' }`, `{ keys: "R U R' U'", gap: 400 }`, `{ clickText: 'Watch' }`, `{ waitFor: '.stage-card' }`, `{ wait: 500 }`, `{ drag: [x1, y1, x2, y2] }`, `{ eval: '...' }` and `{ hash: 'play' }`.
- `shot(page, file)` takes a screenshot. It removes the focus ring first.
- `record(page, { name, fps, seconds, actions })` records a clip in **virtual time**. Playwright's fake clock pauses the page's `Date`, timers, `requestAnimationFrame` and `performance.now`. For each frame, the recorder moves the clock forward exactly 1/fps and takes a screenshot. In the action list, `wait` and the key `gap` move time forward while recording. `waitFor` steps one frame at a time until the element shows.
- `encode(clip, { mp4, gif })` writes an MP4 (H.264, yuv420p, CRF 18, faststart). It also writes a GIF with ffmpeg's palettegen and paletteuse, 720 px wide at 15 fps. If the GIF is over 8 MB, it tries again with fewer colors or a smaller width.

Command-line examples:

```bash
node itch/media/scripts/capture.mjs shot --hash play --w 1920 --h 1080 --out itch/media/out/x.png --actions '[{"key":"n"},{"wait":2000}]'
node itch/media/scripts/capture.mjs record --hash learn --name learn-guide --seconds 10 --fps 30 --w 1280 --h 720 \
  --storage '{"method":"beginner"}' --actions '[{"key":"n"},{"wait":1200},{"key":"g"},{"waitFor":".stage-card"},{"key":"Space"}]'
```

`record` writes both `out/<name>.mp4` and `out/<name>.gif`. Add `--gif` or `--mp4` to write only one. `--realtime` uses the wall clock instead of virtual time. It is faster to capture but choppy, because each software-rendered screenshot takes about 0.3 s.

### Why virtual time

Software WebGL screenshots are slow. A real-time capture of a 1280x720 page got only about 3 different frames per second. With virtual time, every frame is a new frame and motion is smooth at any fps. The cost is capture time:

| Size | Time to capture 1 s of 30 fps clip |
| --- | --- |
| 1280x720 | about 4.3 s, so a 10 s clip takes about 45 s |
| 1920x1080 | about 7.3 s, so a 60 s trailer takes about 7 to 8 minutes |

### `scripts/images.mjs`

This script works in two steps:

1. It captures 3 transparent cube renders from the Free play screen at 1400x1400, with all UI hidden. It crops each one to the cube using the alpha channel and saves it to `out/renders/`.
2. It loads each HTML template in `templates/` at its exact size, with device scale 1 or 2, and takes a screenshot.

The templates share `templates/common.css`. It has the app's color tokens, a faint grid, an accent glow, film-grain noise (an SVG turbulence filter) and a vignette. It loads the fonts Space Grotesk and Inter from Google Fonts. This only happens on your machine while rendering.

### `scripts/scenes.mjs`, `gifs.mjs` and `trailer.mjs`

`scenes.mjs` holds the recorded scenes that the GIFs and the trailer share:

- `learnScene`, `lookScene`, `myCubeScene`, `buildScene`, `myAlgsScene`, `rankedScene`, `heroScene`.
- Each scene gives a screen, some localStorage values, settings and a timeline of actions.
- Points on the cube are fractions of the 3D viewport's height from its center, so the same scene works at 1280x720 (GIFs) and 1920x1080 (trailer).
- The Learn scene blocks `/api/compete/ticket`, so its scramble is not ranked and no "not ranked" toast shows.
- The ranked scene reads the ranked scramble from the side panel and types its inverse with hotkeys.

`gifs.mjs` records each scene at 1280x720 and 15 fps, then encodes a 720 px GIF.

`trailer.mjs` does four things:

1. It records each shot at 1920x1080 and 30 fps, with a caption injected into the page. To load the caption fonts, the capture context bypasses the app's CSP. This only happens locally.
2. It renders the title and end cards from `templates/title-card.html` and `end-card.html`, with a slow push-in.
3. It joins the shots with 0.5 s `xfade` crossfades.
4. It synthesizes the music with `aevalsrc` and normalizes it to -14 LUFS. Then it writes `trailer-60s.mp4` (H.264 + AAC) and `trailer-60s-silent.mp4`.

`moves.mjs` has the move helpers: `inverse()`, and `keysFor()` for hotkeys (`R'` is Shift+R, `R2` is `2` then R).

### `scripts/screenshots.mjs`

This script holds one scene per screen, set by `hash`, `storage` and `actions`. For example, the My cube scene paints a real scrambled cube with some stickers left blank. To change what a screenshot shows, edit `SCENES`.
