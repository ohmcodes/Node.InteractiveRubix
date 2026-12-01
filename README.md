# Rubix Interactive

Rubix Interactive is a web app that teaches you to solve a 3x3 Rubik's cube.

**[▶ Play the demo on itch.io](https://ohmcodes.itch.io/interactive-rubix)**

![Learn: a step-by-step guide next to the 3D cube](itch/media/out/screenshot-1-learn.png)

You get a 3D cube that you can turn with the mouse or keyboard. You can pick a solving method and follow a step-by-step guide from any scrambled state. You can also enter your real cube and get a guide from it. The app has an algorithm library. You can build your own solve one named segment at a time, and people can share their solves and single algorithms and rate each other's posts.

## Features

- 3D cube you can drag, orbit and zoom
- Guides for Beginner, CFOP (2-look and full), Roux and ZZ
- Fewest-moves solution from a computer solver (for checking)
- Enter your own cube, check that it is a real position, and get a guide from it
- Free play with a timer, WCA-style inspection, Ao5 and Ao12
- Algorithm library with practice mode and a "learned" tracker
- Build tab: record your own solve one named segment at a time, then replay it or share it
- My algorithms: name and save your own moves, with practice and sharing
- Leaderboard: ranked times in Free play, Guided and Algorithm drills
- Sound effects for turns and solves, with a volume setting
- Guest names, or sign in with itch.io
- Community solves and single algorithms: share, sort, filter, search, rate and replay
- Light and dark themes, accent colors, cube color schemes
- Keyboard shortcuts for every move

See [FEATURES.md](FEATURES.md) for the full list.

## Screenshots

| | |
| --- | --- |
| ![Free play with timer](itch/media/out/screenshot-2-freeplay.png) | ![My Cube: enter your real cube](itch/media/out/screenshot-3-mycube.png) |
| Free play with timer | My Cube: enter your real cube |
| ![Algorithm library](itch/media/out/screenshot-4-algorithms.png) | ![Community solves](itch/media/out/screenshot-5-community.png) |
| Algorithm library | Community solves |
| ![Build your own solve](itch/media/out/screenshot-6-build.png) | ![Leaderboard](itch/media/out/screenshot-7-leaderboard.png) |
| Build your own solve | Leaderboard |

![Guided learning in action](itch/media/out/gif-1-guided-learning.gif)

## Requirements

- Node.js 22.13 or newer (the app uses the built-in `node:sqlite` module)
- npm

## Quick start

```bash
npm install
npm run dev
```

Open http://localhost:5173. The dev server runs Vite and the API in one process. Dev mode does not read `.env`. Set environment variables in your shell if you need them.

To run the production build:

```bash
npm run build
npm start
```

Open http://localhost:3000. `npm run build` writes the client to `public/`. `npm start` serves that folder and the API. Run the build first, or the page will not load.

To run the tests:

```bash
npm test
```

## Configuration

Copy `.env.example` to `.env` and change what you need. The main settings are:

| Variable | Default | What it does |
| --- | --- | --- |
| `PORT` | `3000` | Port for `npm start` |
| `DB_PATH` | `./data/rubix.db` | SQLite file |
| `ADMIN_TOKEN` | empty | Token for deleting solves. Empty turns deletes off |
| `RATE_LIMIT_PER_MINUTE` | `30` | Write requests per IP per minute |
| `TRUST_PROXY` | `false` | Set to `true` behind a reverse proxy |
| `CORS_ORIGINS` | empty | Other sites allowed to call the API from a browser, comma separated. `*` matches subdomains. `.env.example` sets `https://*.itch.zone` |
| `ITCH_CLIENT_ID` | empty | Client id of your itch.io OAuth app. Empty hides the itch.io sign-in button |
| `PUBLIC_URL` | empty | Public address of the site, with no trailing slash, for example `https://irubix.ohmcodes.com`. The itch.io callback is `<PUBLIC_URL>/api/auth/itch/callback` |
| `RUBIX_PORT` | `3000` | Host port for Docker only |

## Leaderboard and accounts

Everyone can play, and the Leaderboard tab works without signing in. A guest gets a random name like "Swift Otter 482". You can change it on the Leaderboard tab or in Settings.

To sign in with itch.io, create an OAuth app on itch.io and set the redirect URI to `<PUBLIC_URL>/api/auth/itch/callback`. Then set `ITCH_CLIENT_ID` and `PUBLIC_URL` in `.env`. The steps are in [itch/README.md](itch/README.md). The access token from itch.io is never stored. The server keeps only a hash of its own session token.

Ranked times are checked on the server. The server gives each ranked run a signed scramble ticket, and checks the solve and the time against it. This stops easy cheats. The time is still measured in the browser, so a determined person can fake one. See [docs/DEV_GUIDE.md](docs/DEV_GUIDE.md) for the details.

## Docker

```bash
docker compose -f deploy/docker-compose.yaml up -d --build
```

The app listens on port 3000 inside the container. The host port comes from `RUBIX_PORT`. Compose reads that value from the folder that holds the compose file (`deploy/`), so put `RUBIX_PORT` in `deploy/.env` or export it in your shell. Otherwise the host port stays at 3000.

The database lives in the named volume `rubixinteractive_data`, mounted at `/app/data`. Stop the stack with:

```bash
docker compose -f deploy/docker-compose.yaml down
```

The container name is `rubixinteractive-app`. The project name is `rubixinteractive`.

## itch.io version

The same client can run on itch.io. It talks to this server over HTTPS, so the server must be reachable at the address set in `itch/.env.itch`.

```bash
npm run build:itch
```

This writes `itch/build/` and `itch/rubix-interactive-itch.zip`. Upload the zip to itch.io. The folder `itch/` has its own README with the upload steps, the server settings it needs, and how to change the server address.

## Project layout

| Folder | What is inside |
| --- | --- |
| `assets/` | Static files copied as they are (favicon, icons) |
| `screens/` | Client screens: Learn, Free play, My cube, Algorithms, Community, dialogs, CSS, and `app.js` (the entry point) |
| `libs/cube/` | Cube model, moves, notation, validation and scrambles. Shared by the browser, the worker and the server. No DOM code |
| `libs/solver/` | Search engine, method planner, algorithm sets, and the web worker. No DOM code |
| `libs/render/` | Three.js cube view and drag-to-turn |
| `libs/ui/` | Client helpers: controller, player, hotkeys, theme, storage, API client |
| `routes/` | Express routers. `routes/index.js` builds the app without listening |
| `functions/` | Server logic: config, database, validation, rate limiting |
| `test/` | `node --test` suites |
| `deploy/` | Dockerfile and docker-compose file |
| `itch/` | itch.io build: settings, zip script and its README. Not part of the Docker image |
| `docs/` | Developer and user documentation |
| `public/` | Vite build output (git-ignored) |
| `data/` | SQLite database in development (git-ignored) |

`server.js` only loads the config, builds the app and starts listening.

## Documentation

- [FEATURES.md](FEATURES.md): feature list and what is not built yet
- [CHANGELOG.md](CHANGELOG.md): version history
- [docs/USER_GUIDE.md](docs/USER_GUIDE.md): how to use the app
- [docs/METHODS.md](docs/METHODS.md): each solving method and its stages
- [docs/API.md](docs/API.md): HTTP API
- [docs/DEV_GUIDE.md](docs/DEV_GUIDE.md): how the code works and why

## License

MIT.
