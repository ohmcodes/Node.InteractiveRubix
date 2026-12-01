# Rubix Interactive: project rules

Web app that teaches people to solve a 3x3 Rubik's cube: a 3D cube you can orbit and turn, step-by-step guides for several methods, entering your real cube's state, an algorithm library, and community solves that others rate and replay.

## Stack
- **Client:** Three.js + Vite, vanilla ES modules (no framework).
- **Server:** Node 24 + Express 5, ES modules (`"type": "module"`).
- **Database:** built-in `node:sqlite` (`DatabaseSync`), file at `DB_PATH` (default `./data/rubix.db`).
- **Solvers:** our own IDA* search + algorithm recognition (`libs/solver/`), `cubejs` (Kociemba) for the fewest-moves finish.
- **Tests:** `node --test` (no test framework).

## Commands
| Task | Command |
| --- | --- |
| Install | `npm install` |
| Dev (Vite + API in one process) | `npm run dev` → http://localhost:5173 |
| Build client into `public/` | `npm run build` |
| Run production server | `npm start` → http://localhost:3000 |
| Tests | `npm test` |
| Docker up | `docker compose -f deploy/docker-compose.yaml up -d --build` |
| Docker down | `docker compose -f deploy/docker-compose.yaml down` |

## Layout
No bulky `server.js`: it only wires things together. Everything else lives in these folders:

| Folder | What goes there |
| --- | --- |
| `assets/` | Static files copied as-is (icons, favicon). Vite `publicDir`. |
| `screens/` | Client UI screens (Learn, Play, My Cube, Algorithms, Community, Settings), `app.js` entry and CSS. |
| `libs/cube/` | **Shared** cube core (runs in browser and Node): geometry, moves, notation, validation. No DOM code here. |
| `libs/solver/` | Search engine, method definitions, algorithm sets, guide planner, web worker. No DOM code. |
| `libs/render/` | Three.js scene, cube view, drag-to-turn. |
| `libs/ui/` | Client helpers: player, hotkeys, theme, storage, API client, timer, DOM helpers. |
| `routes/` | Express routers (`index.js` builds the app without listening). |
| `functions/` | Server logic: db, validation, rate limiting, config. |
| `public/` | Vite build output (git-ignored). Express serves it. |
| `docs/` | `DEV_GUIDE.md`, `USER_GUIDE.md`, `API.md`, `METHODS.md`. |
| `test/` | `node --test` suites. |
| `deploy/` | `Dockerfile`, `docker-compose.yaml`. |

## Rules
- Keep these current with every change: `README.md`, `CHANGELOG.md`, `FEATURES.md`, `docs/DEV_GUIDE.md` (developer docs and the reasoning behind decisions), `docs/USER_GUIDE.md` (end-user docs), `docs/API.md`.
- For complex code, explain the *why* in `docs/DEV_GUIDE.md` so the next developer doesn't re-learn it.
- `.env.example`, `deploy/Dockerfile` and `deploy/docker-compose.yaml` must stay in sync with config in `functions/config.js`.
- Code in `libs/cube` and `libs/solver` must stay DOM-free: the server and tests import it.
- Every algorithm added to `libs/solver/algsets.js` must pass `test/algs.test.js` (it must preserve the pieces its stage promises to keep).
- Every method must pass the full-solve test in `test/methods.test.js` (random scrambles end solved).

## Cube conventions
- Axes: x → R, y → U, z → F. Solved scheme: U yellow, D white, F green, B blue, R orange, L red (white cross solved on the bottom).
- State: `Uint8Array(54)`, `state[position] = stickerId`; facelet order is Kociemba `URFDLB` (U1..U9, R1..R9, …). Sticker id / 9 = home face.
- Moves: `U D L R F B`, `'` and `2`, wide `Rw`/`r`, slices `M E S`, rotations `x y z`. `M` follows `L`, `E` follows `D`, `S` follows `F`.

## Docker
- Compose project name `rubixinteractive`; container `rubixinteractive-app`; named volume `rubixinteractive_data` → `/app/data`. Always prefix names with the project name so other stacks can't clash.

## Git
- Author: `ohmcodes <ohmcodes@gmail.com>` (set in local repo config). Local repo only, no remote yet.
- Commit trailer: `Co-authored-by: Mark-Oasan <markoasan@gmail.com>`. Do not add Claude as co-author.

## Model roles
- **Haiku:** read/scan files, search code, docs, git and merge conflicts.
- **Sonnet:** build features, write code, run tests.
- **Opus:** only when the user asks for an Opus review or test. Never run it on your own.
