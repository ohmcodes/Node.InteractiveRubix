# Developer guide

This guide explains how the code works and why it is built this way. Read it before you change the cube model, the solver, or the server. The goal is that the next developer does not have to rediscover these decisions.

## Contents

1. Big picture
2. Cube model
3. Notation
4. Validating a painted cube
5. The solver: search
6. The solver: algorithm recognition
7. The method planner
8. The worker
9. Rendering
10. Controller, player and hotkeys
11. Server and API
12. Database
13. Configuration and environment
14. Docker
15. Tests
16. Known gaps
17. How to add an algorithm
18. How to add a method
19. The Build screen
20. Solves and algorithms in one table
21. CORS
22. The itch.io build
23. Ranked times and tickets
24. Sign in with itch.io
25. Algorithm drills
26. Sound

## 1. Big picture

Three layers, with one rule between them:

- `libs/cube` and `libs/solver` hold the logic. They have no DOM code. The browser, the web worker, the server (`functions/validate.js`) and the tests all import them.
- `libs/render`, `libs/ui` and `screens` are the browser side. They turn logic into pixels and clicks.
- `routes` and `functions` are the server. `routes/index.js` builds an Express app without listening, so the server entry point, the Vite dev server and the tests all use the same app.

The rule: **logic never depends on the DOM**. This is why the server can check a community solve with the same code the browser uses. It is also why the tests can run in plain Node.

`server.js` only loads the environment, builds the app, and starts listening. Keep it small.

## 2. Cube model

File: `libs/cube/cube.js`.

### The state

A cube state is a `Uint8Array(54)`. `state[position] = stickerId`.

- A **position** is a slot on the cube, numbered 0 to 53.
- A **sticker id** names a physical sticker by its home slot (its place on the solved cube).
- Both use the Kociemba facelet order: U1..U9, R1..R9, F1..F9, D1..D9, L1..L9, B1..B9. So positions 0 to 8 are the top face, 9 to 17 the right face, and so on.
- The home face of a sticker is `Math.floor(id / 9)`. So a sticker's color is its home face.
- The solved state is the identity: `state[i] = i`.

Why this design:

- **One array does both jobs.** The array says where each sticker is and what color it has. Nothing else is stored.
- **Moves are permutations.** A move is a table `dest[i]` that says where the sticker at position `i` goes. Applying a move is a copy with the table. Undo is the inverse move.
- **Copying is cheap.** 54 bytes, and no objects.
- **It matches cubejs.** The `faceletString` helper turns our state into the string that `cubejs` (Kociemba) reads. So we can check our moves against an independent implementation. `test/cube.test.js` does this with 20 random scrambles.

Centers are part of the state. A cube with its centers turned is a different state from the solved state, even if every face looks the same. That is why there are two checks:

- `isHome(state)`: every position matches. Exactly the solved state.
- `isSolved(state)`: every face shows one color. Any whole-cube orientation counts.

`orientationFix(state)` finds the whole-cube rotation (from the 24 orientations) that puts the centers home. The guides use it at the start, so that the rest of the plan can assume white down, green front.

### Moves come from geometry

Each facelet has a 3D grid position and a normal vector. `faceletPos` computes the position from the face and the index. `getMove(name)` then:

1. Picks the facelets on the turning layers (`BASE_MOVES`: axis, layer values, quarter turns).
2. Rotates each facelet's position and normal with `rotateVec`.
3. Looks up the facelet at the new position and normal with `faceletAt`.

So `R`, `M`, `r`, `Rw`, `x` and `U` all use one code path. Only the layer list and the axis change. Nobody writes permutation tables by hand. Hand-written tables are where cube code usually goes wrong, and the geometry version cannot disagree with itself.

The rotation direction is set by `q`, the number of 90° turns. `R` has `q: 3`, which is -90° about the x axis. That makes R clockwise as seen from the right. The convention is written down in `test/cube.test.js`: `r = R M'` and `x = R M' L'`.

Moves are cached per name (`MOVE_CACHE`), so the 54-entry table is built once.

## 3. Notation

File: `libs/cube/notation.js`.

- `parseMoves` accepts face, slice, wide, lowercase wide, and rotation tokens. It accepts `'`, `’`, `´` and the backtick as the prime. It accepts `2`, `2'` and `'2` as a half turn. Inside a group, `×` or `*` (or `x`) before a number is a repeat count.
- Parentheses repeat a group: `(R U R' U')3`. Square brackets and commas are separators. The repeat expansion runs innermost first and is capped at 12 copies.
- Glued text such as `RUR'U'` splits into moves. Anything left over is an error with the first 20 characters shown.
- Tokens are normalized to the base name plus a suffix of `''`, `'` or `2`.
- `simplifyMoves` merges neighboring turns of the same layer and drops cancellations. `R R` becomes `R2`. `R R'` disappears. `Rw` and `r` count as the same layer.
- `countMoves` counts everything except `x`, `y`, `z`. Rotations are not moves in the solver's counting.
- `describeMove` gives plain words and an arrow for each move. The Learn screen shows these.

Why parse and normalize on the server too: the server stores what the user meant, not the raw text. Two solves that look different but mean the same moves end up with the same stored text.

## 4. Validating a painted cube

File: `libs/cube/validate.js`. Used by the My cube screen.

Input: 54 face letters, one per sticker position, plus `X` for "not painted yet". The steps:

1. Count the stickers. Each color must appear 9 times. If any sticker is unpainted, skip the count check and report the unpainted count.
2. Find the whole-cube rotation from the six centers. The centers must be one of the 24 orientations of a real cube. If not, the message says so.
3. Undo that rotation, so the centers are home. Now each sticker's color should match its home face.
4. Identify each corner position. Look for the real corner whose three colors match the painted colors in some rotation. If found, record which corner it is and its twist (0, 1 or 2). If a real corner is used twice, that is an error. If no corner matches, that is an error.
5. Identify each edge position the same way, with two rotations and a flip count.
6. Check the three rules of a real cube:
   - Corner twists add up to a multiple of 3.
   - Edge flips add up to a multiple of 2.
   - The permutation parity of corners equals the parity of edges.

The errors say what to fix in plain words, for example "One corner is twisted in place."

Why check the rules this way: a random paint job can look right and still be impossible to reach by turns. The three parity rules are the exact condition for a position to be reachable from the solved cube (with the centers fixed). The color-to-piece matching gives each error a location the user can find.

The test `colors round-trip back to the same state` paints 50 random states and reads them back. The test `validation catches a twisted corner, a flipped edge and a swap` makes one error of each kind.

## 5. The solver: search

Files: `libs/solver/search.js`, used by `libs/solver/guide.js`.

### What is searched

The planner solves a group of pieces at a time: for example the cross, or one F2L pair. The search state is not the full cube. It tracks only the pieces that matter.

Each piece is tracked by one **reference sticker**, its first sticker in the table in `libs/cube/pieces.js`. A piece is solved when its reference sticker is at its home position. Because the reference sticker's id names its home, that one check also covers the piece's twist.

So a search state is an `Int16Array` of a few positions, not 54 values. Smaller states make the search much faster.

### IDA*

`boundedSearch` is depth-first search with a bound. It runs for bound 0, 1, 2, and so on (iterative deepening). The bound is checked against `depth + h`, where `h` is a lower bound on the moves still needed. Any branch where `depth + h > bound` is cut.

The search skips redundant moves. `redundant` says two turns on the same axis commute, so only one order is searched. Two turns of the same layer in a row are also skipped, because the merged turn is shorter and would have been found at a smaller bound.

### Pruning tables

The lower bound `h` comes from **pruning tables**. `pruneTable(stickers, moves)` runs a breadth-first search over the joint positions of a small group of reference stickers. The result is the exact number of moves needed to solve that group with those moves. Entries are stored in a `Uint8Array`, indexed by a mixed-radix number built from each sticker's reachable positions.

Why this is correct:

- **Exact for a small group.** Solving the whole problem needs at least as many moves as solving any subset of it. So the table value is a lower bound (admissible).
- **Max of several tables.** A bound from several groups is still a lower bound. `makeProblem` takes the largest value.
- **Unreachable means a large value.** If a sticker cannot reach its home under the allowed moves, `tableHeuristic` returns 40. That cuts the branch at once.
- **Tables are cached.** The key is the sticker list plus the move names. Each table is built once per process. There is a limit of 2 million entries per table.

### Edge orientation for ZZ

For the ZZ edge orientation stage, the search has a second kind of heuristic: `eoTable`. It is a breadth-first search over a 12-bit mask, one bit per edge ("this edge is bad"). Each move flips and permutes the bits in a known way. The table value is the exact number of moves to clear the mask.

The ZZ stages set `eo: true` in `searchGroups`. The goal then also requires the bad-edge mask to be zero.

### Choosing the easiest group

`searchGroups` in `guide.js` solves groups one at a time. At each step, it builds one problem per unsolved group, each with the groups already solved kept. It calls `solveEasiest(problems, maxDepth)`.

`solveEasiest` runs the iterative deepening over all candidate problems together. At each bound `d` it tries every problem before moving to `d + 1`. The first problem to succeed is the one with the shortest solution. Ties go to the earlier problem in the list.

This gives the user the quickest next step, not just the first one that can be solved. The F2L pairs, for example, come out as the easiest pair first, then the next.

### Limits

- A node budget of 30 million is shared across all candidates in one call. When it runs out, the search throws `search budget exceeded`. The Learn screen shows that text. The planner does not retry with a smaller maximum depth.
- Each stage has its own maximum depth (for example 8 for the beginner cross, 14 for F2L pairs, 24 for the Roux middle slice). If a stage cannot be solved within its maximum, the planner throws `Could not find a short way to solve`.

## 6. The solver: algorithm recognition

File: `libs/solver/guide.js`, function `solveByAlgs`. Algorithms are in `libs/solver/algsets.js`.

### What it does

For a stage that uses algorithms, the planner tries known algorithms in order until the goal holds:

- `pre` is a list of top-layer turns to try before the algorithm: none, U, U', U2. These are the four AUF positions.
- `algs` is the set to try.
- `post` is a list of top-layer turns to try after. It is only used when `postAUF` is on.
- `maxAlgs` is how many algorithms may be used in a row.

The function applies each candidate, checks the goal after each `post` turn, and returns the first sequence that works. For `maxAlgs` above 1 it keeps a frontier of partial sequences and extends them.

### Why brute force instead of case tables

A table that maps each case to its algorithm is long, easy to get wrong, and must be rebuilt when an algorithm changes. Brute force over the algorithm set has three advantages:

- **Adding an algorithm adds coverage.** No table needs an update.
- **It uses the goal, not the case name.** The stage says what must be true afterwards, and the search finds a way. For example, "the top edges are yellow and the first two layers are solved".
- **The cost is small.** The full OLL set (57 algorithms with 4 pre-turns) is 228 candidate applications for one algorithm. Two algorithms in a row is about 52,000. Each application is a 54-entry copy.

### Limits

- Full OLL and full PLL use `maxAlgs: 1`. If one algorithm does not finish the stage, the planner falls back to the 2-look algorithms. This is why the `cfop` method can show a mix of one-look steps and 2-look steps.
- The goal decides what counts as finished. A goal that is too loose lets the stage stop early. A goal that is too strict can make the stage impossible. Keep the goal in step with what the stage's explanation says.

### Why `compileAlg` adds a "fix"

Some algorithms rotate the whole cube. Wide moves such as `d'` (in the V perm) and slice-based algorithms shift the centers. After the algorithm, the cube is in a different orientation: white is not down.

`compileAlg` applies the algorithm to a solved cube, finds the rotation that restores the centers (`orientationFix`), and stores it as `fix`. The full move list is `tokens + fix`. Every step in a guide therefore ends with white down and green front, and the next step can assume that grip.

The algorithm card in the library shows the same `full` list, so practice and the guide agree.

### `yVariant`

`yVariant` turns an algorithm to the same case from another side. It maps each face letter: F to L, L to B, B to R, R to F, and leaves U and D as they are. The beginner algorithms use it for four positions.

Limit: it only maps the six face letters. It does not handle slices (M, E, S) or wide turns (r, l, f, b). The current sets never pass those to it. If you add an algorithm with a slice or wide turn and call `yVariant` on it, the result is wrong. Extend the map first.

## 7. The method planner

File: `libs/solver/guide.js`, function `planSolve(state, method)`.

Each method is a list of stages. Each stage is created with `plan.stage(id, name, explain)` and gets steps with `plan.step(title, moves, note)`. A step applies its moves to the planner's state at once. So every later stage starts from the real state after the earlier stages.

Two rules keep the stages honest:

- **Keep lists.** A stage must not break the pieces the earlier stages solved. Each search and each algorithm goal lists the pieces to keep. For example, the cross stage of the Roux method keeps the two blocks.
- **Empty stages vanish.** `planSolve` drops stages with no steps, so a half-solved cube gets a guide that starts where the user is. The test `guidance continues from a half-solved cube` checks this.

At the end, `planSolve` checks that the planned cube is solved. If not, it throws. It also simplifies each step's moves with `simplifyMoves`, so the chips the user sees are short.

### Repeated sequences

Some beginner steps are one trigger done several times: `(R U R' U') ×5` for a white corner, `(R' D' R D) ×2/×4` to twist a corner. The algorithm objects carry `unit` (the 4 moves) and `times`, and `algStage` passes `repeat: { start, len, times }` to `plan.step`: `start` is where the loop begins (after a top-layer turn, if any). The step's `moves` stay the full, expanded list, because the player and the "Do it myself" check walk through every real move.

Only the display changes: `renderStages` in `screens/learn.js` (`stepLayout`) shows the unit once with a ×N badge, maps each real move index to its chip (`start + (j - start) % len`), and shows "round k of N". Showing 20 chips made learners think they had 20 moves to memorize. If `simplifyMoves` ever merges moves in such a step, `planSolve` drops `repeat`, and the step falls back to plain chips.

The planner is pure: the same state and method always give the same plan. The `scramble.js` PRNG is seeded in the tests, so random tests are repeatable.

## 8. The worker

Files: `libs/solver/worker.js`, `libs/ui/solverClient.js`.

Planning can take a while, because it searches. Running it on the main thread would freeze the animation and the buttons. So the planner runs in a web worker.

- `solverClient.requestPlan` sends `{id, type: 'plan', state, method}` and returns a promise. Each request has an id, and the worker echoes it back.
- The worker runs `planSolve`, or for `fewest` the Kociemba solver from `cubejs`.
- If the worker fails, every pending promise rejects, and the client starts a new worker next time.
- The worker also accepts a `warm` message that loads the Kociemba tables early. Nothing in the app sends it yet. Use it if the first fewest-moves request feels slow.

The worker is built as an ES module (`worker: { format: 'es' }` in `vite.config.js`), so it can import the same modules as the page.

Why `fewest` is in the worker and not in `METHODS`: it is not a learning method. It returns the Kociemba solution as groups of five moves. It is useful for checking your work, so it has its own entry point.

## 9. Rendering

File: `libs/render/cubeView.js`. Controller: `libs/ui/cubeController.js`.

### The view shows colors. It does not decide anything.

`CubeView.setColors(colors)` takes the 54 face letters from `stateColors(state)` and sets the color of each sticker mesh. The view has no idea how the cube got into that state.

The 26 cubies around the hidden center are rounded boxes. Each has 0 to 3 sticker meshes attached as children. Each sticker is a rounded square with its own material. That is why a color change touches only the material, not the geometry.

### Animating a move

`animateMove(move, after)`:

1. Finds the cubies on the turning layers, and moves them into a `pivot` group with `attach`. `attach` keeps each cubie where it is in the world, so nothing jumps.
2. Rotates the pivot about the move's axis, by an angle that eases in and out (a cubic curve). A double turn takes 1.4 times as long.
3. When the time is up, `finishAnim`:
   - Moves each cubie back to the root group with `attach`.
   - Resets its position to its grid position (`userData.grid`) and its rotation to zero.
   - Recolors all 54 stickers from `after`, the new state.

Why this design:

- **No drift.** Floating point error from many rotations would build up if positions were updated by small steps. Snapping every cubie back to the grid after each move removes it.
- **The state is the truth.** The view is redrawn from the state after each move. If the view and the state ever disagree, the next move fixes the view.

### Dragging a sticker

`moveFromDrag(view, facelet, dx, dy)` works out which move a drag means:

1. For each axis that is not the sticker's own normal (a sticker cannot turn about its own normal), it projects two points to the screen: the sticker's center, and a point pushed along the tangent for a turn about that axis.
2. It measures how well the drag direction matches each tangent direction, using the cosine. It keeps the axis with the largest match.
3. If the best match is below 0.35 (about 70 degrees off), the drag is ignored.
4. The layer is the sticker's coordinate on that axis. A small table maps each axis and layer to a move name and the sign of a clockwise turn. If the drag direction has that sign, the move is the plain name. Otherwise it is the prime.

A drag must move the pointer at least 14 pixels before this runs. That keeps a tap from turning a layer.

**Who owns a press.** `bindPointer` listens for `pointerdown` on the viewport (the canvas's parent) in the capture phase, so it sees every press before the canvas and the camera controls do:

- A press on a sticker belongs to the cube. It is stopped right there, so `TrackballControls` never learns about it. One swipe makes one turn, and holding on after that does nothing until you lift.
- A press on the background, or any press while a guide plays, belongs to the camera.
- Extra fingers join the gesture that is already going. A second finger during a background rotate makes it a pinch, even if that finger lands on a sticker. Extra fingers during a sticker swipe are ignored.

**Phone layout.** On screens 860 px wide or less, the page never scrolls. The screen is split: the cube on top and the panel below in portrait, or side by side when a phone is held sideways. The panel scrolls on its own. A scrolling page doesn't work there, because the cube takes every touch on it, so the page could only be scrolled from a thin strip (or not at all in landscape). See the end of `screens/styles.css`.

An earlier version turned `controls.enabled` off and on instead. On touch screens (iPad and iPhone in particular) the controls could take the finger before that ran, so the view spun while the layer turned. Don't go back to toggling `enabled`.

### Camera controls and lights

- **Trackball, not orbit.** `OrbitControls` keeps the camera's "up" fixed and stops at the poles, so you can never turn the bottom (white) face to the top. `TrackballControls` turns freely about any axis. Its `keys` list is emptied because it would otherwise read A/S/D from the window, and D and S are cube hotkeys. `handleResize()` runs in `resize()` because trackball caches the canvas rect. `resetCamera()` also resets `camera.up`, since trackball changes it.
- **Lights ride with the camera.** The key and fill lights are children of the camera (and the camera is added to the scene so they render). With fixed world lights, whatever face you turned toward you could be in shadow; the bottom face was. An ambient and a light hemisphere fill keep side faces readable.

### Face names

`setFaceLabels(on)` builds six canvas-texture sprites once (lazily) and parks them 2.25 units out along each face normal. They live in the scene, not on the cubies: a move letter names a side of the cube relative to you, whatever pieces sit there, and the view snaps cubies back to the grid after each turn anyway. `depthTest` is off so all six always show; `tick` fades the ones whose normal points away from the camera (dot product < 0.5), so you can tell near from far. Sprites aren't in the sticker raycast, so they never block a drag. The `faceLabels` setting is toggled by the player-bar button and K.

### Recently moved pieces

`animateMove` passes the turned layer's cubies to `markRecent`: they swap to `recentBodyMat` (accent-tinted, seen in the grooves) and show an `EdgesGeometry` outline that is a child of the cubie, so it turns with it. It stays until the next turn. This is separate from the sticker `emissive` used by hints, so the two never undo each other. `setState` clears it (a jump is not a turn), and x/y/z rotations clear it (every piece moved). `setRecentStyle(on, color)` is driven by the `recent` setting and the accent.

### Pick and highlight

`pick(x, y)` raycasts against the sticker meshes only and returns the facelet index. The hint highlight sets an emissive color on the stickers of the next layer.

### The controller

`CubeController` owns the logical state and the animation queue.

- `move(tok, source)` pushes a move on a queue and returns a promise. `pump` runs the queue one move at a time.
- Each move's animation length is `400 ms / speed`. When more than three moves are queued, each one runs at half that length, so long guides catch up.
- Moves with `source: 'user'` go on the undo stack. Undo pushes the inverse move with `source: 'undo'`. Redo replays the move. Any new user move clears the redo stack.
- Moves from the player have `source: 'player'` and are not undo steps. The Free play timer ignores them. The Learn screen counts user moves against the plan.
- Paint mode (`startPaint`) shows arbitrary colors and sends clicks to a callback instead of turning layers.
- Each move emits a `turn` event at the start of its animation, not the end. The sound code uses it so the clack lines up with the start of the motion (section 26).

## 10. Controller, player and hotkeys

Files: `libs/ui/player.js`, `libs/ui/hotkeys.js`, `screens/app.js`.

### Player

`Player` plays a list of steps on the cube. It is used by guides, algorithm previews, and community solves. It keeps a flat list of `{tok, step}` and an index.

- `load` sets the start state and the move list.
- `play` runs moves one at a time through the controller. With loop on, it waits, then goes back to the start of `loopRange()`. `loopScope` (a setting: `step`, `stage` or `all`) picks the range: the current step, or the current guide stage (Learn tags each step with `stage` when it loads the player). Steps without `stage` (algorithm previews, community solves) loop as a whole. While a step or stage loops (`loopingPart`), `next`, `prev`, `nextStep` and `gotoStep` call `skipLoop`, which jumps to the neighbouring range and plays again, so the loop moves instead of stopping. `loopEnd` marks the end of the round: between rounds `index` already equals it (the next step's first move), so `currentStep` and `loopRange` read `index - 1` there. Without that, the side panel highlighted the next step for the 900 ms pause every round. A step card's 🔁 calls `loopStep(i)`, a one-off `step` scope; turning Loop off in the bar puts `loopScope` back to the setting. The range is fixed when play starts, so a learner who started in Middle layer keeps seeing Middle layer.
- `states[i]` is the cube before move `i`, built once in `load`. `offPlan` compares the controller's resting state with `states[index]`. `play`, `next`, `prev` and `nextStep` call `resync()` first, which snaps the cube back to `states[index]`; the play loop also stops if the state drifts between moves. Without this, a hand turn during playback let the guide run on from the wrong cube and still show "Done".
- The app sets `ctrl.lockTurns = () => player.playing`, so sticker drags turn the view during playback. Move keys, the move pad and undo call `player.pause()` first.
- `gap` (ms, from the `pause` setting) is a wait between moves during `play` and `nextStep`. Single steps (← →) don't wait. Turn speed alone can't make playback easy to follow: even a slow turn followed at once by the next one reads as one blur, so the pause is a separate setting.
- Static files: `index.html` is sent with `Cache-Control: no-cache` and hashed files under `public/assets` with a one-year `immutable` cache (`routes/index.js`). Caching `index.html` kept browsers on an old build after an update.
- `goto(i)` jumps without animation. It rebuilds the state from the start, applying moves up to `i`. Solves are at most 400 moves, so this is fast enough.
- `next`, `prev`, `nextStep` move one move, one step back, or the rest of the current step.

### Hotkeys

`bindHotkeys` listens on the window. It ignores keys in inputs and when a dialog is open. The screen can take a key first (`onKey`, `ownsKey`). For example, the My cube screen takes every letter so that painting is not interrupted.

The key list shown in the help dialog is the `HOTKEYS` array in `libs/ui/hotkeys.js`. Keep it in step with the handler.

Full screen (⛶, `screens/app.js`) uses the Fullscreen API on `document.documentElement`, with `webkit` prefixes for older Safari. It has no hotkey: F is a face turn, and F11 already does it. The button is hidden when `fullscreenEnabled` is false (iPhone Safari, or an iframe without `allowfullscreen`). For iPhone, `index.html` sets `apple-mobile-web-app-capable`, so Add to Home Screen opens without browser bars.

### The Learn check

The Learn screen does not use `Player.userMoved`. It compares the full cube state after each user move with the list of expected states from the plan. A match moves the plan forward. A match with an earlier state moves it back ("Back on track"). Anything else shows "Off the plan".

## 11. Server and API

Files: `routes/index.js`, `routes/solves.js`, `routes/health.js`, `routes/auth.js`, `routes/compete.js` (ranked times and the leaderboard), `functions/validate.js`, `functions/rateLimit.js`, `functions/config.js`, `functions/compete.js`, `functions/auth.js`.

`routes/index.js` mounts `/api/auth`, `/api/compete` and `/api/leaderboard` before the 404 for unknown `/api` paths. The `identify` middleware in `routes/auth.js` runs on every `/api` request. It sets `req.user` from a valid `Authorization: Bearer` token, and leaves it `null` otherwise.

- `createApp({ config, db, serveStatic })` builds the app. Tests pass an in-memory database and a test config. The Vite plugin passes `serveStatic: false`.
- Security headers go on every response. The content security policy is added only when the app serves static files (`serveStatic` is true). The Vite dev server runs the API with `serveStatic: false`, so it does not add that header.
- `express.json` has a 20 kB limit.
- `/api` routes are mounted before the static files. Any unknown `/api` path returns JSON 404. Any other path returns `public/index.html` if it exists, so the single-page app works on reload.
- Errors go through one handler. A `ValidationError` has status 400 and its message is shown to the user. Other errors with status 500 and up return a generic message, and the real error is logged.

### Validation

`validateSolve` in `functions/validate.js` checks a submitted solve with the same cube code the browser uses:

1. Parse the scramble and the solution.
2. Check the move counts (1 to 100 for the scramble, 1 to 400 for the solution).
3. Apply the scramble to a solved cube. It must not be solved already.
4. Apply the solution after the scramble. The cube must be solved.

Segments: a solve from the Build tab can send `segments` instead of `solution`. The server checks each segment (its moves must parse and not be empty), joins the moves in order, and then runs the same checks on the joined solution. One check covers the whole solve, so the segments cannot hide a bad move.

Algorithms: `validateAlg` checks one algorithm. It needs a title, 1 to 80 moves, and an effect on the cube. The stored scramble is the algorithm run backwards. Applying the setup and then the algorithm gives the solved cube, which is the same rule a solve follows. So the list and the card code treat both kinds alike.

Why the server checks: a shared solve is shown to other people as a real solve. A bad solution would waste their time. The check costs one cube simulation, which is cheap.

### Rate limiting

`rateLimit` keeps a count per IP in memory and clears all counts every 60 seconds. It is a fixed window, so a burst at the end of one window and the start of the next can go past the limit. For this app that is fine. A shared store such as Redis would be needed for several server instances.

Both write routes use one limiter instance, so they share the count.

## 12. Database

File: `functions/db.js`.

- SQLite through `node:sqlite` (`DatabaseSync`). No native build step, so the Docker image needs no compiler.
- `openDb` turns on WAL mode (readers do not block the writer) and foreign keys.
- Migrations are strings in the `MIGRATIONS` array. The `schema_version` table holds the number of migrations already applied. Each migration runs inside `BEGIN` and `COMMIT`. If it fails, it rolls back and the error stops startup.
- Migration 1 creates `users`, `solves`, `ratings`, and an index on `solves(method)`.
- Migration 2 adds `kind`, `title` and `steps` to `solves`, and an index on `kind`. See section 20.
- Migration 3 adds the accounts and ranked tables:
  - `users.itch_id` (a unique index, only where it is set) and `users.avatar_url`.
  - `sessions`: hashed session tokens.
  - `oauth_states`: sign-in states. The server prunes them after 15 minutes.
  - `times`: ranked times, with an index on `(mode, variant, ms)` for the leaderboard and on `user_id`.
  - `used_tickets`: hashes of spent tickets. The server prunes them after 3 hours.
  - `app_secrets`: the ticket signing key, made once.

### Tables

- `users`: `client_id` (unique: from the browser for guests, `itch:<id>` for itch.io users), `display_name`, `password_hash` (always null today), `itch_id`, `avatar_url`, `created_at`.
- `solves`: kind, title, method, scramble, solution, `steps` (JSON for named segments, empty otherwise), move count, notes, and two running totals, `rating_sum` and `rating_count`.
- `ratings`: one row per (solve, user) with the stars. The primary key enforces one rating per user per solve.

Why the running totals: the list sorts by rating in SQL. Keeping `rating_sum` and `rating_count` on the solve avoids a join and an aggregate for every row. `repo.rate` keeps them correct inside a transaction. A re-rate changes the sum by the difference and does not change the count.

The "top" sort uses a Bayesian average: `(rating_sum + 9) / (rating_count + 3)`. It acts as if every solve starts with 3 votes at 3 stars. So a solve with one 5-star vote does not beat a solve with many 4.8 votes. The numbers are a choice, not a standard. Change them in `listSolves` if you want a different feel.

### Accounts

Sign-in with itch.io is built. See section 24. Guests still work with a client id. Passwords are not built. If you add them later:

1. Use the `password_hash` column, which migration 1 created and nothing uses yet. Store a scrypt hash from Node's `crypto`, never the password.
2. Add the sign-in routes next to the itch ones. Keep sessions as hashed tokens.
3. Keep the client id path working for guests. If you need it, write a migration that links an old client id to a new account.

Do not edit an old migration. Always add a new one at the end of the array.

## 13. Configuration and environment

File: `functions/config.js`. Every setting comes from an environment variable. Defaults are in the file.

| Variable | Read in | Default |
| --- | --- | --- |
| `PORT` | `functions/config.js` | `3000` |
| `HOST` | `functions/config.js` | `0.0.0.0` |
| `DB_PATH` | `functions/config.js` | `./data/rubix.db` |
| `ADMIN_TOKEN` | `functions/config.js` | empty (deletes off) |
| `RATE_LIMIT_PER_MINUTE` | `functions/config.js` | `30` |
| `TRUST_PROXY` | `functions/config.js` | `false` |
| `CORS_ORIGINS` | `functions/config.js` | empty (only same-origin pages). `.env.example` and Compose set `https://*.itch.zone` |
| `ITCH_CLIENT_ID` | `functions/config.js` | empty (itch.io sign-in hidden) |
| `PUBLIC_URL` | `functions/config.js` | empty. The itch.io callback is `<PUBLIC_URL>/api/auth/itch/callback`. Compose sets it to the live site |
| `RUBIX_PORT` | Docker Compose only | `3000` |

`server.js` loads `.env` with `process.loadEnvFile` before it imports the config. The config module reads `process.env` when it is first imported. So the order matters: never import the config before loading `.env`.

Rule from `CLAUDE.md`: `.env.example`, `Dockerfile` and `docker-compose.yaml` must match `functions/config.js`. If you add a setting, add it to all of them.

## 14. Docker

Files: `Dockerfile`, `docker-compose.yaml`, both at the repo root. They live there (not in a `deploy/` folder) because the git-deploy automation runs `docker compose` from the repo root, so the build context is `.` and Compose reads the root `.env`.

- **Build stage** (`node:24-slim`): install with `npm ci`, copy the source, run `npm run build`, then `npm prune --omit=dev` so Vite is left out of the runtime.
- **Runtime stage** (`node:24-slim`): copies only what the server needs: `node_modules`, `public`, `package.json`, `server.js`, `routes`, `functions`, `libs`. It runs as the `node` user, not root. `/app/data` is owned by `node` so the volume can be written.
- **Health check**: calls `/api/health` with `fetch`, using the `PORT` environment variable.
- **Compose**: the project is named `rubixinteractive`. The container is `rubixinteractive-app`. The named volume is `rubixinteractive_data`, mounted at `/app/data`. The host port is `${RUBIX_PORT:-3017}`.

### Naming rule

Every Docker name starts with the project name, so this stack cannot clash with other stacks on the same machine. The compose file sets `name:` at the top and sets explicit names on the volume and container. Keep that pattern for new resources.

## 15. Tests

Run with `npm test`. That runs `node --test --test-concurrency=1` on `test/**/*.test.js`. Files run one at a time.

| File | What it checks |
| --- | --- |
| `test/cube.test.js` | Move identities (R U R' U' six times is the identity), the order of each face move, slice and wide identities, inverse moves, rotations and `orientationFix`, notation simplification, painting round trips, the three validation errors, and agreement with `cubejs` on 20 random scrambles |
| `test/algs.test.js` | Every algorithm in the OLL, 2-look OLL, PLL and 2-look PLL sets keeps the first two layers. PLL algorithms keep the top orientation. All 57 OLL algorithms solve different cases |
| `test/methods.test.js` | For every method in `METHODS`: 25 random scrambles (some with rotations) end solved. A solved cube needs no steps. A half-solved cube finishes with the beginner method |
| `test/api.test.js` | Health, submit, list, rate, re-rate (one rating per user), rejected solutions, rejected stars and moves and names, admin-only delete, solves built from segments (and segments that don't solve or are empty), sharing one algorithm and the `kind` filter, CORS only for listed origins |
| `test/player.test.js` | Playback ends solved; a hand turn during playback stops it and shows "off the guide"; `play` and `next` put the cube back on the guide first |
| `test/db.test.js` | A version 1 database (from 0.2) upgrades to the latest schema and keeps its solves as kind `solve` with no title or segments |
| `test/compete.test.js` | Tickets: a fair solve passes, and an edited ticket, another secret, wrong moves, an impossible time, a time longer than the real time, and an old ticket all fail. Guided runs need a method. Drills accept a final U turn, and every drill set's setup undo counts as done. The ranked API flow: no ticket reuse, and the leaderboard `me` row. Full itch.io sign-in against a fake itch.io: start URL, poll 202 then the token once, `/me`, posting as the itch account, and logout. A bad itch code is reported to the game |

Gaps are listed in section 16.

## 16. Known gaps

These are facts about the current code. Each one is either a bug or a decision that should be made on purpose.

1. **`test/algs.test.js` covers four sets, not six.** It tests `oll2`, `pll2`, `oll` and `pll`. It does not test `beginner` or `f2l`, although `CLAUDE.md` says every algorithm must pass it. Fix: add those set ids to the loop after checking that the goal makes sense for them.
2. **`yVariant` maps face letters only.** See section 6.
3. **Users can rate their own solves, and nothing stops duplicate submissions.** This is intended for now. Accounts exist now, so decide the rule.
4. **Search budget errors reach the user as text.** `search budget exceeded` appears in the Learn screen's toast. The planner does not retry. Consider a smaller maximum depth or a clearer message.
5. **The `warm` worker message is unused.** See section 8.
6. **The category and segment limits are written twice.** `ALG_CATEGORIES` in `screens/community.js` duplicates the list in `functions/validate.js`. `MAX_SEGMENTS` in `screens/build.js` duplicates the one in `functions/validate.js`. Keep each pair in sync by hand. If the server gets a category the client does not know, it stores `other` and the label is wrong without an error. A test that compares the two lists would catch this.

## 17. How to add an algorithm

Use this list each time.

1. **Add the entry.** In `libs/solver/algsets.js`, add `['Name', 'R U R\' U\'', 'Short note']` to the right set. Use standard notation. The name must be unique within the set.
2. **Do not write the fix.** `compileAlg` computes the whole-cube rotation for you.
3. **Check the learned tracker.** It keys on the move text, not the name. Two entries with the same moves share their learned state.
4. **Run `npm test`.**
   - For OLL or PLL sets, `test/algs.test.js` checks that the alg keeps the first two layers, and that PLL keeps the top orientation. For OLL, it checks that the new alg does not give the same top-face pattern as another alg in the set.
   - For beginner or F2L sets, no test checks the alg yet. Add the set to the loop in `test/algs.test.js` first.
5. **Wire it into a method, if needed.** Adding an alg to a set changes the library. It changes a method only where the code uses that set. For example, `algsOf('oll')` in the CFOP stage picks up a new OLL alg automatically. A new set needs code in `guide.js`.
6. **Check the card.** Open the Algorithms tab and check the diagram and the practice mode for the new alg.
7. **Update the docs.** Update `FEATURES.md` if the count changes. Update `docs/METHODS.md` if a method changed. Add a `CHANGELOG.md` line.

Keep the goal of each stage in mind. An alg is only useful in a stage whose goal it satisfies.

## 18. How to add a method

Use this list each time.

1. **Write the stages.** In `libs/solver/guide.js`, write a function that calls `plan.stage(id, name, explain)` for each stage and then either `searchGroups`, `f2lPairs`, or `algStage` (or `applySeq`). Each stage must keep what earlier stages solved. Name the keep list in the call.
2. **Add the method.** Add an entry to `METHODS` with `id`, `name` and `short`. The Learn dropdown and the Community filter read from it.
3. **Add it to the switch.** Add a `case` in `planSolve`.
4. **Allow it on the server.** Add the id to `METHOD_IDS` in `functions/validate.js`. If you skip this, community submissions of that method are stored as `other`.
5. **Run the tests.** `test/methods.test.js` loops over `METHODS` and checks 25 random scrambles per method. A method that fails there leaves the cube unsolved, or the planner throws.
6. **Check the stage names.** Each stage name shows in the Learn screen. Keep them short.
7. **Update the docs.** Add a section to `docs/METHODS.md`, add the method to `docs/USER_GUIDE.md` and `FEATURES.md`, and update the `README.md` feature list. Add a `CHANGELOG.md` line.

Keep the planner free of DOM code. It runs in the worker and in the tests.

## 19. The Build screen

File: `screens/build.js`. It shares the share forms with Community (`openSubmit` and `openShareAlg` in `screens/community.js`).

### The state

The build is one object: `{ scramble, method, segments: [{ title, note, moves }] }`. It is saved with `save('build', b)`. `storage.js` adds the `rubix:` prefix, so the browser key is `rubix:build`. Everything else is derived from it:

- `startState()` is the solved cube with the scramble applied.
- `endState()` is the start state with all segment moves applied. It is the truth for "solved" and for the status pill.

Because the build stores moves and not cube states, a reload or a replay can always rebuild the cube.

### Recording turns

The screen listens to the controller's `move` events:

- A `user` move is pushed onto the last segment.
- An `undo` move pops the last move from the last segment that has moves. Undo in the controller always reverses the most recent user move, and that move always sits in the last non-empty segment, so the two stacks stay in step.

Segments are added only with `+ Next segment`, and that needs moves in the current segment. The last segment in the list is always the one being recorded into.

### Turns during a replay

If a replay is loaded (`player.loaded`) when the user turns, the turn was made on the replay position. The screen clears the player, keeps recording every turn, and only when the controller is idle (`whenIdle`) sets the cube to `endState()` with `keepHistory: true`. Resetting on the first turn would drop turns still in the queue (`setState` empties it), and the recording and the cube would drift apart. Typed moves take the other route: the cube is reset to `endState()` *before* they are queued.

Actions that read the segments (next segment, clear/remove, replay, share) first `await ctrl.whenIdle()`, so moves still turning land in the segment they were made in.

`setState` also takes dropped moves back out of the undo history (newest first), so Ctrl+Z can never undo a move that was never applied. A saved build is checked on load (`loadBuild`): a bad shape or move falls back to an empty build instead of breaking the tab.

My cube's **Build my own solution** calls `go('build', { state })`. Build then asks before replacing an existing build and makes a scramble for that state, as **Use the cube as it is** does.

### Removing moves

`removeLast()` and "Start over" call `ctrl.setState(...)` without `keepHistory`. That clears the controller's undo and redo stacks. Without this, Ctrl+Z could undo a move the user had already removed from the build, and the build and the cube would disagree. The cost is that undo cannot bring back removed moves. The docs say so.

### Start from the cube as it is

`useCurrent()` waits for the controller to be idle, then asks the worker for the `fewest` plan from the current state. It flattens the plan's moves, inverts them, and uses that as the scramble. The inverse of a solution to the cube is a scramble from solved to the cube. The screen refuses a solved cube because it has nothing to scramble.

### Names and limits

`SEGMENT_NAMES` holds the suggested names per method. They are only suggestions. The text fields have a `datalist` with the same names, and the user can type anything (up to 40 characters). `MAX_SEGMENTS` is 30 on the client and on the server.

Share checks the cube, not the moves. `share()` refuses a build whose end state is not solved. The server checks the solve again.

## 20. Solves and algorithms in one table

Files: `functions/db.js` (migration 2), `routes/solves.js`, `functions/validate.js`.

### Why one table

An algorithm and a solve need the same things: a list, sort, search, rating, and delete. Both are "a case and the moves that solve it". Keeping them in two tables would mean two routers, two rating paths, and two lists to keep in step. So one table holds both, and a `kind` column says which it is.

### The migration

Migration 2 adds three columns and one index:

- `kind` defaults to `'solve'`, so every row from before migration 2 becomes a solve.
- `title` defaults to `''`.
- `steps` defaults to `''`. The segments are stored as JSON here. An empty `steps` means no segments, and `toSolve` returns `segments: null` for it.

Old rows keep working with no backfill. Do not edit migration 1 or 2. Add a new migration at the end of the array.

### What the columns hold

For a solve, `scramble` and `solution` have the same meaning as before. `solution` always holds the full joined move list, even when the solve has segments. The list view, `moveCount` and the `short` sort use `solution` and `move_count`, so they need no change.

For an algorithm, `scramble` holds the setup (the algorithm run backwards) and `solution` holds the algorithm. The same code shows the case and the moves. The rating and sort code does not know the difference.

### Why segments are JSON

Segments are never queried on their own. They are always read with their solve, and the only place that uses them is the solve card. A separate table would add a join to every list query. The cost of the JSON column is that each list row also carries its `steps` text. Segments are capped at 30 per solve, so that text stays small.

### Search and filters

`listSolves` takes an optional `kind` and an optional `method`. Both filter with `=`. `q` matches the display name, the notes, and the title with `LIKE`. The search text escapes `\`, `%` and `_`, so the user cannot write wildcards.

## 21. CORS

File: `functions/cors.js`. Mounted in `routes/index.js` on `/api`, before the routes.

### Why only listed origins

The itch.io build is a page on `*.itch.zone` that calls the API on the self-hosted server. Without CORS headers, the browser blocks those calls. The fix is to allow that origin. The fix is not `Access-Control-Allow-Origin: *`, because that would let any site call the API from a visitor's browser. The default is empty, so a normal deployment keeps the old same-origin behaviour.

### The pattern

`originMatcher` turns each pattern into a regex:

1. Escape every regex special character in the pattern, including the dots.
2. Replace each `*` with `[a-z0-9-]+(?:\.[a-z0-9-]+)*`, so `*` matches one or more subdomain labels.
3. Anchor the regex with `^` and `$`, and match case-insensitively.

The anchors matter. Without them, `https://*.itch.zone` would also match `https://itch.zone.evil.example`. The escape matters for the same reason: an unescaped `.` would match any character.

The check runs on the `Origin` header, which holds the scheme, host and port, with no path. A pattern with no port matches only the default port. So `https://*.itch.zone` does not match `https://abc.itch.zone:8443`. Add that port as its own pattern if you need it.

### Preflight

The `OPTIONS` request from a listed origin gets `204` straight away. The allowed methods are `GET, POST, OPTIONS`. `DELETE` is not listed, so the admin token header cannot be sent from another site. That is intended.

Tests: `test/api.test.js`, "CORS only for listed origins".

## 22. The itch.io build

Files: `vite.config.js`, `libs/ui/env.js`, `itch/.env.itch`, `itch/zip.mjs`, and `itch/README.md` for the user steps.

### The Vite mode

`npm run build:itch` runs `vite build --mode itch`, then `node itch/zip.mjs`. In `itch` mode, `vite.config.js` changes three things:

- `base: './'`. itch serves the game from a sub-folder, and the folder's path is not known in advance. Relative paths work from any folder. The normal build uses `/`.
- `envDir: 'itch'`. Vite reads `itch/.env.itch`, not the root `.env`. The values in that file end up in public JavaScript, so they must not hold secrets.
- `outDir: 'itch/build'`. The normal build still writes to `public/`.

The mode is also visible to code: `IS_ITCH` is `env.MODE === 'itch'`. Use it only if some behaviour must differ on itch. Most differences are in the settings, not in code.

### Settings in the client

`libs/ui/env.js` is the only place that reads the Vite settings:

- `API_BASE` (from `VITE_API_BASE`) is the server address. Empty means the page's own server, so the normal build needs no change. The API client adds it to every URL.
- `shareUrl(hash)` builds share links. It uses `VITE_SHARE_BASE` when set, and the current page otherwise. The itch page cannot open a screen from a link, because the game lives inside an itch frame. So share links point at the self-hosted site.
- `assetUrl(file)` joins a file name with `BASE_URL`. This keeps asset paths right when `base` is `./`.

### The zip

`itch/zip.mjs` writes the zip by hand with `node:zlib` (`deflateRawSync` and `crc32`). It does not call a zip tool, so it works the same on Windows, macOS, Linux and in Docker. Requires Node 22.2 or newer for `zlib.crc32`, which the project already requires.

Each file is deflated. A file that does not shrink is stored. Paths use forward slashes. `index.html` is at the root, because itch needs it there. The script stops with a message if `itch/build/index.html` is missing.

### Git and Docker

`itch/build/` and `itch/*.zip` are in `.gitignore`. The whole `itch/` folder is in `.dockerignore`, so the image does not contain it. `itch/.env.itch` is not ignored. It holds only public values.

## 23. Ranked times and tickets

Files: `functions/compete.js` (checks and tickets), `routes/compete.js` (routes and the leaderboard), `libs/ui/ranked.js` and the ranked code in `screens/learn.js`, `screens/algorithms.js` and `screens/play.js` (the browser side), `functions/db.js` (the `times` and `used_tickets` tables).

### Why tickets

A ranked time must start from a scramble the player did not choose. If the player picked the scramble, they could pick an easy one. So the server issues the scramble. It gives a ticket with the mode, the variant (method or drill set), the scramble, the issue time and a random nonce. The ticket is JSON in base64url, followed by an HMAC-SHA256 signature of that body.

The signing secret is made once and stored in `app_secrets`. Tickets stay valid across restarts. The signature is compared with `timingSafeEqual`.

The ticket is stateless, except for the used-ticket table. A ticket can be checked by any server instance that has the secret.

### What is checked

On `POST /api/compete/times` the server checks these, in order:

1. The signature. A changed scramble, mode or time limit does not match.
2. The age. A ticket older than 2 hours is refused. This stops a player from saving tickets and running them later.
3. Reuse. The server stores the SHA-256 hash of each spent ticket in `used_tickets`. One ticket is one ranked run. The rows are pruned after 3 hours, which is longer than the 2-hour limit, so a ticket cannot come back once it is pruned.
4. The solve. The server runs the moves on the scramble, with the same cube code as the browser. For drills, it checks the goal with `drillDone` (section 25).
5. The minimum time. The time must be at least the larger of 400 ms and 40 ms per move. That is a cap of 25 turns per second. It stops instant posts.
6. The maximum time. The time must not be longer than the real time since the ticket was issued, plus 2 seconds for network delay.

Guided runs also need a method that is in the allowed list. The server stores the method the player says they followed. It cannot check that the player did not use the guide, so the browser has to stop the clock. See section 23 "Limits".

### Limits

The time is measured by the browser. A player can change the code that runs in the browser. These checks stop the easy cheats: a made-up solve, a reused scramble, a time that is too fast or too slow for the real elapsed time.

They do not stop a player who writes their own client and sends a time they did not measure, within the limits above. The guided rule that the guide must not move the cube is also only enforced in the browser. Anyone who wants stronger proof needs per-move timestamps sent from the browser and checked on the server. Be honest about this in the docs and the UI. The app already says it in the README.

### Why the leaderboard is simple

`repo.leaderboard` keeps the best time per player for one board (mode and variant). The period filter uses `created_at`. Ties share a rank. The `me` row comes from the signed-in user, or from `clientId` for a guest. It is returned even when the player is outside the top 50.

The `times_board` index covers `(mode, variant, ms)`, which is the sort order of the board.

## 24. Sign in with itch.io

Files: `functions/auth.js` (the OAuth flow and sessions), `routes/auth.js` (the routes and `identify`), `libs/ui/account.js` (the client side), `screens/leaderboard.js` (the sign-in button), `functions/db.js` (migration 3 and the user and session queries).

### Why code plus PKCE, with no secret

The game runs in the browser. A browser app cannot keep a client secret. So the flow uses OAuth 2 authorization code with PKCE. The server makes the PKCE verifier and keeps it in `oauth_states`. The challenge goes to itch.io. The server then sends the verifier with the code. A stolen code is no use without the verifier, so no secret is needed.

The server does the code exchange, not the browser. It calls `https://api.itch.io/oauth/token`, then reads `https://api.itch.io/profile`. The itch.io access token is used for those two calls and then dropped. It is never stored, and the browser never sees it.

### Why polling and not postMessage

The first idea was for the callback page to post the token back to the game with `postMessage` or `window.opener`. That breaks in an iframe. The itch.io page is an iframe, and `window.opener` can be cut off, so the popup cannot reliably talk to the game.

So the game polls `GET /api/auth/itch/poll?state=`. The poll returns `202` while sign-in is pending, then the session token once. The popup only has to reach our own server. It does not need any link to the game page. The state is random and is the only link between the popup, the poll and the server row.

### Sessions

A session token is random. The server stores only its SHA-256 hash in `sessions`, through `hashToken`. A leaked database does not give anyone a token that works. `identify` hashes the bearer token on each request and looks up the user.

The game keeps the token in browser storage. On start it calls `GET /api/auth/me`. On `401` it drops the saved token. `POST /api/auth/logout` deletes the session row.

### Users

An itch.io user has `client_id` set to `itch:<id>` and `itch_id` set to the same id. The unique index on `itch_id` is partial, so guests (who have no `itch_id`) do not clash. The display name and avatar are updated on each sign-in. The avatar is itch's `cover_url`, hosted on `img.itch.zone`. That host is allowed in the CSP `img-src` (`routes/index.js`); without it the browser blocks the image. Only `https` URLs are stored. The `<img>` uses `referrerpolicy="no-referrer"` and swaps to the 👤 placeholder on error, so a removed or blocked avatar never shows a broken icon.

Why the `itch:` prefix: `client_id` is already unique for guests. A prefix lets itch users share the same column without a second key. Every other table (solves, ratings, times) keys on the user id, so the rest of the code does not care how a user signed in.

### Limits

The tests use a fake itch.io. They check the start URL, the poll states, `/me`, posting as the itch account and logout. They do not check the real itch.io. Sign-in from inside the itch.io frame, with the popup, is not tested on itch.io. Check it once the OAuth app is set up. See [itch/README.md](../itch/README.md).

## 25. Algorithm drills

Files: `libs/solver/drills.js` (the shared logic), `screens/algorithms.js` (the drill UI), `functions/compete.js` (the server check).

### Why one module

A drill is a random case from an algorithm set. The player solves it. "Solved" must mean the same thing on the page and on the server. If they disagree, a player could see "done" and be refused, or be refused for a case they solved. So `libs/solver/drills.js` holds the rules, and both sides import it.

- `setGoal(setId)` gives the goal for a set. For OLL sets, the top must be oriented and the first two layers must be solved. For other sets, the cube must be solved.
- `drillDone(setId, state)` is true when the goal holds. It is checked after any top-layer turn, so a final U is allowed. The test `drills accept a final U turn` covers this.
- `drillCase(setId, rand)` picks a random case and a random top turn. The `rand` argument is for tests. The server uses the same function to make the ticket's scramble.
- `caseState(setup)` gives the cube for a case.

The test `every drill set's setup undo counts as done` checks that undoing each set's setup gives a state that `drillDone` accepts. If a new set breaks this, the test fails.

### Why the server picks the case

If the client picked the case, a player could pick an easy one. The server makes the scramble in the ticket, so the case is fixed before the timer starts.

## 26. Sound

Files: `libs/ui/sound.js` (the synth and settings), `libs/ui/cubeController.js` (the `turn` event), `screens/app.js` (the top-bar button and the first-gesture unlock), `screens/dialogs.js` (the Settings controls).

### Why generated sounds

The sounds are made with Web Audio when the app runs. There are no sound files. This keeps the download small. It also means the sounds are easy to change in code. Any change to a sound is a code change, not a new asset to ship.

### Unlocking audio

Browsers block audio until the user has done something on the page. The module starts the audio context on the first click or key press. It does not start on load. A sound played before that is silent, and that is expected.

### When a sound plays

- A "clack" on every layer turn. The controller emits a `turn` event at the start of each animation. The sound lines up with the start of the motion. An end-of-turn event would sound late.
- Guide moves play softer, so long playback is not loud.
- A rising chime when your own turn solves the cube.

### Settings

- `sound` (default `true`): turns the sounds on or off. The Settings checkbox and the top-bar 🔊/🔇 button both change it.
- `volume` (default `0.5`): the master gain. The Settings slider changes it.

Both are saved with the other settings. A volume outside 0 to 1 is clamped.
