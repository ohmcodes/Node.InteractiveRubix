# Features

This list describes what the app does today (version 0.4.0).

## 3D cube and controls

- While a guide plays, drags only turn the view, and hand turns pause it and show "off the guide" with a one-press way back.
- Turn the view freely in any direction with the mouse or one finger, including flipping the cube upside down. Zoom with the scroll wheel or pinch. Reset the view with ⌖ or V.
- Lighting follows the camera, so every face is lit when you look at it.
- Drag a sticker to turn its layer. A short drag is ignored.
- Turn faces, slices, wide layers, and whole-cube rotations from the keyboard or the move pad.
- Undo and redo your own moves (Ctrl+Z, Ctrl+Y).
- Highlight the layer for the next move (can be turned off in Settings).
- Face names on the cube (Top U, Down D, Front F, Back B, Left L, Right R), toggled with the F button or K. Far sides show faded.
- Outline the pieces that just moved, in the accent color (Settings, on by default).
- Loop (🔁) repeats the current guide step, stage (default) or the whole solve (Settings). Each step also has its own 🔁 to drill just that set of moves. Hovering the Loop button pops up the three modes, each with its own icon.
- Six accent colors and four cube color schemes, including a color-blind friendly one.
- Light, dark, or system theme.
- Hide the side panel (◧ or P) to give the cube the whole screen.
- Full screen button (⛶) in the top bar, on desktop and mobile. It is hidden where the browser can't do full screen (iPhone Safari: use Add to Home Screen instead).

## Controls help

- A "How to use the cube" card shows over the 3D view on the first visit. Reopen it with the 🖱 button at the bottom left of the view.
- It explains looking around, turning a layer, zoom, resetting the view, the keys, the move pad, and that dragging during guide playback only looks around.
- Its text adapts to touch screens.

## Learn: guides per method

- Pick a method and press "Guide me from here". The guide starts from the cube's current state.
- Repeated triggers show once with a ×N badge and a "round k of N" counter, e.g. `(R U R' U') ×5` is 4 chips, not 20.
- Methods: Beginner (layer by layer), CFOP 2-look, CFOP (full OLL and PLL), Roux, ZZ, and Fewest moves (computer).
- The guide is split into stages. Each stage has short steps. Each step lists its moves and a note.
- Each move has a plain-words description and an arrow.
- Watch mode plays the guide for you. Step by step, or the whole way.
- "Do it myself" mode waits for your move. It checks each move against the plan.
- Off-plan moves are flagged. Undo (Ctrl+Z) to get back, or press G to plan again from where you are.
- A hint (H) highlights the next layer to turn.
- Stages that are already done are skipped, so the guide works from half-solved cubes too.
- Details for each method are in [docs/METHODS.md](docs/METHODS.md).

## My cube: input and validation

- Paint the six faces on a flat net or on the 3D cube. Choose a color from the palette, then click stickers.
- Centers are fixed. Hold the cube with yellow up and green in front.
- "Copy the 3D cube" fills the paint from the current cube.
- "Check" lists the problems in plain words: wrong sticker counts, a twisted corner, a flipped edge, a swapped pair, and impossible corner or edge combinations.
- "Use this cube & guide me" loads the painted cube and opens the Learn screen.
- Saved cubes: name and save as many painted cubes as you like, then load or delete them. They are kept in this browser.

## Free play and timer

- New scramble (N) or a custom scramble from your own text.
- The scramble is saved in your browser, so it is still there after a reload.
- Timer starts on your first move, or on Enter.
- WCA-style 15-second inspection (can be turned off).
- Stops automatically when the cube is solved in any orientation.
- Times, Best, Ao5 and Ao12 (best and worst dropped), and the last 12 times.
- Times are stored in your browser only. Clear them with the Clear button.
- Copy a link that replays your scramble and moves.
- Send a free-play solve to the community.

## Build: your own solve

- A Build tab, between Free play and My cube, records a solve you make yourself, one named segment at a time.
- Start from a random scramble, your own scramble, or the cube as it is now (for example a cube you entered on My cube). For the last case the app works out a scramble by running the computer's fewest-moves solution backwards, since sharing needs a scramble.
- Every turn goes into the current (last) segment: drags, U D L R F B keys, the move pad, or typed moves.
- Segment names are suggested from the method (CFOP, Beginner, Roux, ZZ). Each name can be edited, and each segment can have a note. Up to 30 segments.
- Play one segment, replay the whole solve, or undo with Ctrl+Z.
- Share the whole solve to the community once the cube ends solved, or share one segment as an algorithm.
- The build is saved in your browser and survives a reload.

## Algorithm library

- Sets: Beginner, F2L basics, 2-look OLL, 2-look PLL, full OLL (57), full PLL (21).
- Each algorithm card shows a top-view diagram of the case and the algorithm text.
- Watch loops the case and its algorithm.
- Practice scrambles the case with a random top turn. The case counts as solved when the goal is reached after any top turn.
- Mark an algorithm as learned. Progress is shown per set and kept in your browser.

## My algorithms

- The "★ My algorithms" set in the Algorithms tab holds moves you name yourself. Up to 200.
- Each one has a name, the moves, a category, and an optional note.
- Each card can be watched, practiced, edited, shared to Community as an algorithm, or deleted. The learned checkbox works too.
- Build segments have a "★ Save as my algorithm" button.
- Moves that do not change the cube are refused.
- Kept in your browser.

## Community

- Browse solves shared by other people.
- Sort by top rated, newest, or fewest moves.
- Show solves, algorithms, or both. Filter by method or by algorithm category.
- Search by name, title or notes.
- Play a solve, loop it, or play it slowly, faster, or move by move.
- Rate a solve from 1 to 5 stars. Rating again changes your rating.
- Top rated uses a weighted average, so one 5-star vote does not beat many 4.8 averages.
- Share your own solve, with an optional title. The server checks that the solution solves the scramble.
- Solves from Build show their named segments as a step list that follows playback.
- Copy a link to a community solve.

## Sharing one algorithm

- Share an algorithm from Community with a name, a category (F2L, OLL, PLL, CMLL, COLL, ZBLL, LSE, Trigger, Other), the moves, and notes.
- The case shown to others is the algorithm run backwards from solved. A preview shows it while you type.
- The server rejects an empty name, moves it cannot read, more than 80 moves, and an algorithm that does not change the cube.
- Algorithms can be shared from the Build tab too, one segment at a time.

## Sound

- Web Audio makes the sounds while the app runs. There are no sound files.
- A clack on every layer turn. Guide moves play softer.
- A rising chime when your own turn solves the cube.
- Sound starts after your first click or key press, because browsers block audio until then.
- Turn sound off in Settings or with the 🔊/🔇 button in the top bar. Volume is also in Settings.

## Leaderboard and accounts

- A Leaderboard tab, the last tab, lists the best time per player.
- Three ranked modes:
  - **Free play:** press 🔀 Scramble on Free play while the server is reachable. Solve, and you are offered to post the time.
  - **Guided:** use "Do it myself" on a method guide, press 🔀 Scramble, and make every move yourself. The clock starts on your first turn. If the guide moves the cube, the run is no longer ranked.
  - **Algorithm drills:** pick a set in the Algorithms tab and press "🏁 Ranked drill". The server picks the case. The clock starts on your first turn.
- Custom scrambles, Reset and shared links are not ranked.
- Posting follows a setting: Ask each time, Always post, or Never post. After a post, a toast shows your rank.
- Filter by method (guided) or set (drills), and by All time, This week or Today. Ties share a rank.
- Guests get a random name that you can change. You can also sign in with itch.io and sign out.
- Ranked times are checked on the server. The browser still measures the time, so this stops easy cheats, not all cheats.

## Themes and settings

- Theme: system, dark, or light.
- Accent: Ocean, Ember, Forest, Neon, Gold, Mono.
- Cube colors: Standard, Bright, Pastel, Color-blind friendly.
- Display name for community solves.
- Turn speed (0.25x to 3x) and pause between moves (0 to 2 s).
- Sound effects on or off, and volume.
- Settings are saved in your browser.

## Hotkeys

These are the keys shown in the help dialog (press ?).

| Key | Action |
| --- | --- |
| U D L R F B | Turn a face clockwise |
| Shift + letter | Turn counter-clockwise (prime) |
| 2 then letter | Half turn (e.g. 2 R = R2) |
| M E S | Middle slices |
| X Y Z | Rotate the whole cube |
| Space | Play / pause |
| ← → | Previous / next move |
| ↓ | Play the current step |
| Home | Restart |
| [ ] | Slower / faster |
| Ctrl+Z / Ctrl+Y | Undo / redo your moves |
| N | New scramble |
| G | Guide me from here |
| H | Hint: show the next move |
| Enter | Start / stop the timer (Free play) |
| T | Dark / light theme |
| P | Hide / show the side panel |
| ? | This help |

## Server and data

- Community solves are stored in SQLite (`node:sqlite`, no native build step).
- Server checks each submitted solve against its scramble, and each shared algorithm for its moves and effect.
- CORS: only the origins listed in `CORS_ORIGINS` can call the API from another site's page. The itch.io build uses this.
- Solves are stored in normalized notation.
- Guests get a random id that the browser keeps. No sign-in is needed to post or rate.
- Sign in with itch.io (optional). The server keeps only a hash of its session token.
- Ranked times and their scramble tickets are stored in SQLite.
- Health check at `/api/health`.
- Write requests (submit and rate) are limited per IP. The default is 30 per minute.
- Deleting a solve needs the admin token (`x-admin-token` header).
- Security headers on every response: no sniffing, a referrer policy, frame limits, and a content security policy for the app.
- Schema changes are kept in a migration list. Each migration runs once, inside a transaction.
- Docker image and compose file with a named volume for the database.
- API reference: [docs/API.md](docs/API.md).

## itch.io build

- `npm run build:itch` makes a build for itch.io and a zip with `index.html` at the root. See [itch/README.md](itch/README.md).
- The itch build runs in the browser and talks to your self-hosted server for community features only. Learn, Play, Build, My cube and Algorithms work without the server.
- "Copy link" buttons in the itch build point at the self-hosted site.

## Not yet

- **Passwords and other sign-in methods.** Only itch.io sign-in exists. The `password_hash` column is still unused.
- **Testing sign-in on real itch.io.** The tests use a fake itch.io. Sign-in from inside the itch.io frame is not tested yet.
- **Playwright UI tests.** The tests use `node --test` and cover the cube model, the algorithm sets, the guide methods, and the API. Nothing tests the screens in a browser.
- **Camera scanning of a real cube.** Enter your cube by painting it.
