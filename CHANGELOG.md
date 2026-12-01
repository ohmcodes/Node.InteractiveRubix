# Changelog

All notable changes to this project are listed here.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

### Fixed

- The itch.io avatar on the Leaderboard showed as a broken image: the Content-Security-Policy blocked `img.itch.zone`. It is now allowed, and the server keeps only `https` avatar URLs. If an avatar still fails to load, the 👤 placeholder shows instead.

### Changed

- `Dockerfile` and `docker-compose.yaml` moved from `deploy/` to the repo root for git-deploy. The compose file now builds from `.` and reads the root `.env`, so `RUBIX_PORT` in `.env` works.

### Added

- Full screen button (⛶) in the top bar, on desktop and mobile. On iPhone, Add to Home Screen opens the app without browser bars.
- Hide the side panel for a bigger cube: the ◧ button in the top bar, or the P key. The app remembers the choice, and picking a tab shows the panel again.
- README: link to the playable demo on itch.io, screenshots and a feature GIF.

- Settings: "Outline the pieces that just moved". After each turn, that layer's pieces get an accent-colored outline and grooves. On by default.
- Loop in a guide can repeat just the current step, the current stage (default, e.g. Middle layer) or the whole solve: Settings → "Loop (🔁) in a guide repeats".
- Hover the Loop button (or tap it on a touch screen) to pick what it repeats: This step, This stage or Whole solve. Each has its own icon (1, stacked bars, ∞), and the button shows the icon of the mode in use.
- 🔁 on each guide step: loops just that step, e.g. `(F U F' U') ×4`, over and over until you turn Loop off.

- Face names on the cube: the F button in the player bar (or K) shows Top U, Down D, Front F, Back B, Left L and Right R beside each side. Sides facing away show faded. Remembered between visits.

### Changed

- Guide steps that repeat a short sequence, like `(R U R' U') ×5` in the beginner corners, now show the 4 moves once with a ×5 badge instead of all 20. Stepping with → loops the highlight through those 4 moves and shows "round 2 of 5", so there are only 4 moves to remember.

### Fixed

- Looping a step: ⏭, ⏩ and ⏮ (and the arrow keys) now move the loop to the next or previous step and keep looping, instead of stopping it. Clicking another step while looping loops that step.
- Looping a step: the side panel no longer flicks to the next step and back at the end of every round.

- Player bar: the move counter ("0 / 0") no longer overlaps the Turn speed label on narrow screens.

- Phones and small tablets: the side panel is always on screen. Before, the page had to be scrolled to reach it, and almost every touch landed on the cube instead. Now the cube sits on top with the panel below it in portrait, or side by side in landscape. The panel scrolls on its own.
- Touch screens: swiping a sticker no longer also spins the view. A touch that starts on the cube only turns a layer, and a touch on the background only turns the view. Pinch to zoom no longer turns a layer when a finger lands on the cube.

## [0.4.0] - 2026-11-30

### Added

- Sound effects. A clack on every turn, and a rising chime when your own turn solves the cube. The sounds are made in the browser, so there are no files. Guide moves play softer. Settings has a checkbox and a Volume slider, and the top bar has a 🔊/🔇 button.
- "How to use the cube" card over the 3D view. It shows on the first visit. Reopen it with the 🖱 button.
- My algorithms: name your own moves in the Algorithms tab. Each card can be watched, practiced, edited, shared to Community, deleted, or marked learned. Up to 200. Build segments can be saved as an algorithm too.
- Leaderboard tab with three ranked modes: Free play (speed), Guided (one method), and Algorithm drills. The server checks each time against a signed scramble ticket. Posting is optional, with an "Ask each time / Always post / Never post" setting.
- Guest names such as "Swift Otter 482", and sign in with itch.io (OAuth 2 with PKCE, no client secret).
- Settings `ITCH_CLIENT_ID` and `PUBLIC_URL` for itch.io sign-in. See [itch/README.md](itch/README.md).
- `test/compete.test.js`: ticket checks, drills, the ranked API, and a full itch.io sign-in against a fake itch.io. The suite now has 41 tests.
- Database migration 3: sessions, sign-in state, ranked times, used tickets and app secrets.

### Changed

- Algorithm drills on the Algorithms screen and on the server share one module, `libs/solver/drills.js`, so both agree on "solved".
- CORS also allows the `Authorization` header, so the itch.io build can send a sign-in token.

### Fixed

- Buttons with their own `display` style showed even when they had the `hidden` attribute. A global rule now hides them.

## [0.3.0] - 2026-11-30

### Added

- Build tab, between Free play and My cube. Record your own solve one named segment at a time, from a scramble to solved. Replay it, share the whole solve, or share one segment as an algorithm. The build is saved in the browser.
- Share one algorithm from Community. Pick a category (F2L, OLL, PLL, CMLL, COLL, ZBLL, LSE, Trigger, Other). The case shown to others is the algorithm run backwards from solved.
- Community filters for solves, algorithms, or both, and a method or category filter. Search also matches titles.
- Optional title on shared solves. Solves from Build show their segments as a step list that follows playback.
- itch.io build: `npm run build:itch` writes `itch/build/` and a zip with `index.html` at the root. See [itch/README.md](itch/README.md).
- `CORS_ORIGINS` setting, so the itch.io build can call the self-hosted API. The default in code is empty, so only same-origin pages can call the API.
- API: `kind` (`solve` or `alg`), `title` and `segments` on every post, and a `kind` filter on `GET /api/solves`. Database migration 2 adds the columns.
- Tests for segments, shared algorithms and CORS in `test/api.test.js`, and an upgrade test for old databases in `test/db.test.js`.
- My cube: **Build my own solution** opens Build with the painted cube.

### Changed

- Community has separate buttons for sharing a solve and sharing an algorithm, and a button that opens Build.
- In the itch.io build, "Copy link" buttons point at the self-hosted site (`VITE_SHARE_BASE`), since an itch page cannot open a screen by link.

### Fixed

- Undo history no longer keeps moves that were dropped from the queue (for example by a reset while moves were still turning), so a later Ctrl+Z can't undo a move that never happened.
- CORS headers are set before the JSON body parser, so a bad or too-large request from the itch.io build shows the real error instead of "could not reach the server".
- A link to a Community post that was removed shows a message instead of hiding the whole list.

## [0.2.1] - 2026-11-29

### Fixed

- A guide could finish showing "Done" on a cube that was not solved. Dragging the cube to look around during playback turned a layer when the drag started on a sticker, and the guide kept playing from the wrong position. Now:
  - While a guide plays, every drag turns the view; layers do not turn.
  - A move key, the move pad, or undo pauses the guide first.
  - If the cube is turned off the guide, the card says so instead of "Done". ▶ or → puts the cube back where the guide is and goes on; G plans again from the new position.

### Added

- `test/player.test.js`: playback ends solved, and a hand turn during playback stops it instead of letting it reach "Done"

## [0.2.0] - 2026-11-29

### Added

- Saved cubes on the My cube screen: name and save any number of painted cubes, then load or delete them later
- Pause between moves setting (none to 2 s), in the player bar and in Settings
- Turn speed slider in Settings
- Reset view button (⌖) and the V key

### Changed

- The view now turns freely in every direction (trackball instead of orbit), so you can turn the white bottom face up to the top
- Lights move with the camera, so the face you look at is always lit (the bottom face used to be dark)
- Turns are slower by default (400 ms per quarter turn at 1x, was 260 ms), and the speed range is 0.25x to 3x
- `index.html` is no longer cached, so a new build shows up on the next reload; hashed files under `/assets` are cached for a year

## [0.1.0] - 2026-11-29

### Added

- 3D cube view with orbit, zoom, and drag-to-turn on stickers
- Keyboard moves for faces, slices, wide turns, and whole-cube rotations
- Learn screen with guides for Beginner, CFOP (2-look and full), Roux, ZZ, and a computer fewest-moves solution
- Watch mode and "Do it myself" mode, with off-plan detection and re-planning
- My cube screen: paint your cube on a flat map or the 3D cube, check it is a real position, then guide from it
- Free play screen with scrambles, custom scrambles, undo and redo, a timer with WCA-style inspection, and Best, Ao5 and Ao12 stats
- Shareable links for free-play solves (`#play&s=...&m=...`)
- Algorithm library: OLL, PLL, 2-look sets, beginner and F2L basics, with preview, practice mode, and a learned tracker
- Community screen: browse, sort, search, replay, 1 to 5 star ratings, and share your own solve
- Server-side check that a shared solution really solves its scramble
- Player bar with play, pause, step, loop, scrub, and speed control; move pad for touch screens
- Light and dark themes, six accent colors, four cube color schemes
- Settings dialog and keyboard help dialog
- REST API for community solves (`/api/solves`) and a health check (`/api/health`)
- SQLite storage with a migration list and a `users` table ready for accounts
- Per-IP rate limit on write requests
- Dockerfile and docker-compose file with a named volume for data
- Test suites for the cube model, the algorithm sets, every guide method, and the API
