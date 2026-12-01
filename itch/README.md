# itch.io build

This folder makes the version of Rubix Interactive that runs on itch.io.

It holds:

- `.env.itch`: the settings for this build (the address of the self-hosted server).
- `zip.mjs`: the script that packs the build into a zip for itch.io.
- `build/`: the build output. Git ignores it, and it is made again each time.
- `rubix-interactive-itch.zip`: the upload file. Git ignores it too.

The folder is not part of the Docker image.

Most of the game runs in the player's browser. Learn, Free play, Build, My cube and Algorithms do not need the server. Community and the Leaderboard do. They need your self-hosted server, because the itch page cannot store solves, ratings or ranked times.

## How to build

From the project root:

```bash
npm install
npm run build:itch
```

The command runs Vite in `itch` mode, which writes `itch/build/`. Then it writes `itch/rubix-interactive-itch.zip`. The zip has `index.html` at its root, which itch.io needs.

## How to upload to itch.io

1. On itch.io, create a new project.
2. Set **Kind of project** to **HTML**.
3. Upload `itch/rubix-interactive-itch.zip`.
4. Tick **This file will be played in the browser**.
5. Set the viewport size. 1280x720 works well.
6. Turn on the fullscreen button.
7. Tick **Mobile friendly**.

The game does not need SharedArrayBuffer. Leave its option off.

## What the server must do

The community features call your self-hosted server, so the server must meet these rules.

- **HTTPS.** The server must be reachable over HTTPS at the address in `itch/.env.itch`.
- **CORS.** `CORS_ORIGINS` must include `https://*.itch.zone`. `.env.example` and the Docker Compose file already set this. If it is missing, the browser blocks community calls, and the Community tab shows "Could not reach the community server".
- **Real client addresses.** If the server runs behind a reverse proxy, set `TRUST_PROXY=true`. Otherwise the rate limit sees the proxy's address for every visitor.

See the main [README.md](../README.md) for the full list of settings.

## How to change the server address

1. Open `itch/.env.itch`.
2. Set `VITE_API_BASE` to the server's address, with HTTPS and no trailing slash.
3. Set `VITE_SHARE_BASE` to the address the "Copy link" buttons should use. It normally matches the server's website address, with a trailing slash.
4. Run `npm run build:itch` again.
5. Upload the new zip to itch.io.

These values end up in the public JavaScript. Do not put secrets in this file.

## Leaderboard and itch.io sign-in

Players can sign in with their itch.io account, so their ranked times and posts use their itch.io name. The sign-in needs an OAuth app on itch.io and some settings on your server. It uses no client secret, so only the client id goes on the server.

### Create the OAuth app

1. Sign in to itch.io and open https://itch.io/user/settings/oauth-apps.
2. Create a new OAuth app.
3. Set the redirect URI to your server's address with this path: `https://irubix.ohmcodes.com/api/auth/itch/callback`. Use your own server address.
4. Copy the client id.

### Set the server

1. In the server's `.env`, set `ITCH_CLIENT_ID` to the client id.
2. Set `PUBLIC_URL` to the server's address, with HTTPS and no trailing slash, for example `https://irubix.ohmcodes.com`.
3. Restart the server. Docker Compose already passes both values to the container.
4. Check that `https://irubix.ohmcodes.com/api/auth/config` returns `{"itch":true}`.

With `ITCH_CLIENT_ID` empty, the sign-in button is hidden and the rest of the app works as before.

The redirect URI must match `PUBLIC_URL` exactly, or itch.io refuses the sign-in.

### Sign-in from the itch.io page

The itch.io build opens the sign-in in a popup. It is opened by the click, so browsers do not block it. If the popup is blocked, the app shows a link to open it yourself.

Sign-in from inside the itch.io frame is not tested yet. The tests use a fake itch.io, not the real one. Check it on the live itch.io page after you set it up.

## Notes

- The zip is written by `zip.mjs` with Node's built-in zlib. You do not need a zip tool.
- Share links in the itch build point at the self-hosted site, because a link cannot open a screen inside the itch page.
- The normal build, `npm run build`, is not affected. It still writes to `public/`.
