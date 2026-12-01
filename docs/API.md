# HTTP API

The API lives under `/api`. All bodies are JSON. The server accepts request bodies up to 20 kB.

Every response has these headers:

- `X-Content-Type-Options: nosniff`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `X-Frame-Options: SAMEORIGIN`

When the server also serves the built app, it adds a `Content-Security-Policy`. Images may load from the same origin, `data:`, `blob:` and `https://img.itch.zone` (itch.io avatars). Nothing else loads from another site.

Errors use one shape:

```json
{ "error": "Solve not found" }
```

Server errors (status 500 and up) return `"Something went wrong on the server"` and log the real error on the server.

## Endpoints

| Method | Path | What it does | Rate limited |
| --- | --- | --- | --- |
| GET | `/api/health` | Health check | No |
| GET | `/api/solves` | List community solves and algorithms | No |
| GET | `/api/solves/:id` | Read one solve | No |
| POST | `/api/solves` | Submit a solve | Yes |
| POST | `/api/solves/:id/rate` | Rate a solve | Yes |
| DELETE | `/api/solves/:id` | Delete a solve (admin) | No |
| GET | `/api/compete/ticket` | Get a ranked scramble (ticket) | No |
| POST | `/api/compete/times` | Post a ranked time | Yes |
| GET | `/api/leaderboard` | Read the ranked leaderboard | No |
| GET | `/api/auth/config` | Check whether itch.io sign-in is set up | No |
| POST | `/api/auth/itch/start` | Start an itch.io sign-in | Yes |
| GET | `/api/auth/itch/callback` | itch.io redirects here (HTML page) | No |
| GET | `/api/auth/itch/poll` | Get the session token after sign-in | No |
| GET | `/api/auth/me` | Read the signed-in user | No |
| POST | `/api/auth/logout` | Sign out | No |

Any other path under `/api` returns `404 {"error": "Not found"}`.

## Signing in and identity

Sessions use a bearer token. Send it in the header `Authorization: Bearer <token>`. The server stores only a SHA-256 hash of the token, in the `sessions` table.

- With a valid token, `POST /api/solves`, `POST /api/solves/:id/rate` and `POST /api/compete/times` use the signed-in user. `clientId` and `displayName` are then not needed.
- With no token, the request must carry `clientId` (and `displayName` for a new guest), as described below.
- A bad or unknown token is treated as no token. The API does not return an error for it on these routes.

## Auth endpoints

### GET /api/auth/config

Response `200`: `{ "itch": true }` when `ITCH_CLIENT_ID` is set, and `{ "itch": false }` otherwise. The app hides the sign-in button when it is `false`.

### POST /api/auth/itch/start

Starts a sign-in. Rate limited.

Response `200`: `{ "url": "https://itch.io/...", "state": "..." }`. The page opens `url` in a popup. The `state` is kept for the poll.

Each start creates a PKCE verifier and a random `state`. The server prunes old sign-in states after 15 minutes.

Errors:

| Status | Message | Cause |
| --- | --- | --- |
| 404 | `itch.io sign-in is not set up on this server` | `ITCH_CLIENT_ID` is empty |
| 429 | `Too many requests. Try again in a minute` | Rate limit reached |

### GET /api/auth/itch/callback

itch.io sends the browser here with `code` and `state`. The server exchanges the code at `https://api.itch.io/oauth/token`, reads `https://api.itch.io/profile`, creates or updates the user, and creates a session. The response is an HTML page that says "Signed in as ..." and closes itself. The page is not JSON.

The redirect URI must be `<PUBLIC_URL>/api/auth/itch/callback`. See [itch/README.md](../itch/README.md) for the itch.io steps.

If the code is bad or the state has expired, the page shows a message and the status is `400` or `502`.

### GET /api/auth/itch/poll?state=

The game calls this after it opens the popup.

| Status | Body | Meaning |
| --- | --- | --- |
| 202 | `{ "pending": true }` | Sign-in not finished yet. Keep polling |
| 200 | `{ "token": "...", "user": { ... } }` | Signed in. The token is returned once |
| 400 | `{ "error": "..." }` | itch.io returned an error |
| 404 | `{ "error": "Sign-in expired. Try again" }` | The state is unknown or expired |

The poll is what lets the game work in an iframe without `window.opener`.

### GET /api/auth/me

Response `200` with the user: `id`, `displayName`, `itchId` (or `null`), `avatar` (the itch.io avatar URL, or empty) and `account` (`itch` or `guest`). `401` with `{"error": "Not signed in"}` when there is no valid token. The app clears its saved session on `401`.

### POST /api/auth/logout

Deletes the session. Response `204` with no body.

The itch.io access token is used once, during the callback, and is never stored.

## Ranked times

Ranked runs use a ticket. The server gives a ticket when a run starts. The ticket is signed, and it can be used once.

### GET /api/compete/ticket

Query parameters:

| Name | Rule |
| --- | --- |
| `mode` | `speed`, `guided`, or `alg` |
| `variant` | For `guided`: a method id, other than `fewest`. For `alg`: a drill set id. Not used for `speed` |

Response `200`:

```json
{
  "ticket": "...",
  "mode": "alg",
  "variant": "oll2",
  "scramble": "R U R' U'",
  "caseName": "..."
}
```

- `scramble` is the scramble for the run. For drills, it is the random case and a random top turn.
- `caseName` is shown for drills. It is empty for the other modes.
- The ticket is signed with a server secret. The secret is made once and stored in `app_secrets`. A ticket expires after 2 hours.

Errors: `400` with `Unknown mode`, or `Pick an algorithm set` when the drill set is not one of the known sets.

### POST /api/compete/times

Posts a ranked time. Rate limited, and it shares the write counter.

Request body:

```json
{
  "ticket": "...",
  "solution": "R U R' U'",
  "ms": 12340,
  "method": "cfop",
  "clientId": "client-aaaa-1111",
  "displayName": "Alex"
}
```

| Field | Required | Rule |
| --- | --- | --- |
| `ticket` | Yes | The ticket from `GET /api/compete/ticket` |
| `solution` | Yes | Move text, at most 4000 characters. 1 to 1000 moves after parsing. Must solve the scramble (or meet the drill goal) |
| `ms` | Yes | The time in milliseconds, as measured by the browser |
| `method` | Guided only | The method the player followed. Must match the ticket's variant |
| `clientId`, `displayName` | Guests only | Same rules as `POST /api/solves` |

The server checks:

1. The ticket signature.
2. The ticket is not older than 2 hours.
3. The ticket was not used before.
4. The moves solve the scramble, or meet the drill goal.
5. The time is at least the larger of 400 ms and 40 ms per move. That is at most 25 turns per second.
6. The time is not longer than the real time since the ticket was issued, plus 2 seconds.

Response `201`:

```json
{
  "ms": 12340,
  "moveCount": 42,
  "mode": "speed",
  "variant": "",
  "best": { "rank": 3, "name": "Alex", "account": "guest", "ms": 12340, "moveCount": 42, "variant": "", "at": "2026-11-30T10:00:00Z", "userId": 5, "avatar": "" },
  "total": 17
}
```

- `best` is the player's best entry after the post, with its `rank` among all players.
- `total` is the number of ranked players for this board.

Errors:

| Status | Message | Cause |
| --- | --- | --- |
| 400 | `Missing ranked ticket` | No ticket sent |
| 400 | `That ranked ticket is not valid` | The signature does not match, or the ticket is damaged |
| 400 | `That scramble is too old to rank. Get a new one` | The ticket is over 2 hours old |
| 400 | `This scramble was already ranked. Get a new one` | The ticket was used before |
| 400 | `Those moves do not solve the scramble` | The moves do not solve the scramble, or do not meet the drill goal |
| 400 | `Solution must have 1 to 1000 moves` | Wrong number of moves |
| 400 | `Solution is too long` | The text is over 4000 characters |
| 400 | `Solution: ...` | The moves have text the parser cannot read |
| 400 | `Bad time` | `ms` is missing or not a positive number |
| 400 | `That time is faster than humanly possible` | Below the minimum time in rule 5 |
| 400 | `That time is longer than the time since the scramble was given` | Above the limit in rule 6 |
| 400 | `Pick the method you followed` | Guided run without `method` |
| 429 | `Too many requests. Try again in a minute` | Rate limit reached |

The time comes from the browser. These checks stop easy cheats, not all cheats. A player who writes their own client can still send a time they did not measure.

## GET /api/leaderboard

Lists the best time of each player for one board.

Query parameters:

| Name | Default | Rule |
| --- | --- | --- |
| `mode` | `speed` | `speed`, `guided`, or `alg` |
| `variant` | empty | For `guided`: a method id. For `alg`: a drill set id. Ignored for `speed` |
| `period` | `all` | `all`, `week` (last 7 days), or `day` (last 24 hours). Any other value is `all` |
| `limit` | `50` | 1 to 100. A missing or bad value is 50 |
| `clientId` | empty | Optional. Lets the server return your own row in `me` when you are not in the list |

Response `200`:

```json
{
  "items": [
    { "rank": 1, "name": "Alex", "account": "guest", "ms": 9870, "moveCount": 38, "variant": "", "at": "2026-11-30T10:00:00Z", "userId": 5, "avatar": "" }
  ],
  "total": 17,
  "me": null
}
```

- Each player appears once, with their best time. Ties share a rank.
- `me` is your entry, or `null`. It is set when you are signed in or you pass `clientId`.
- `account` is `guest` or `itch`. `avatar` is the itch.io avatar URL, or empty.


## GET /api/health

Checks that the database answers.

Response `200`:

```json
{ "ok": true, "version": "0.4.0", "uptime": 412 }
```

- `version` comes from `package.json`.
- `uptime` is the server process uptime in seconds.
- If the database does not answer, the status is `503` and `ok` is `false`.

## GET /api/solves

Lists solves.

Query parameters (all optional):

| Name | Default | Rule |
| --- | --- | --- |
| `sort` | `top` | `top`, `new`, or `short`. Any other value falls back to `top` |
| `kind` | empty (all) | `solve` or `alg`. Any other value lists both kinds |
| `method` | empty (all) | Exact match on the method id, or on the category for an algorithm. Only the first 20 characters are used. An unknown id returns an empty list |
| `q` | empty | Search text. Trimmed and cut to 50 characters. Matches part of the display name, the title or the notes |
| `limit` | `50` | Values from 1 to 100 are used as given. Larger values become 100. A missing or non-numeric value, or `0`, becomes 50 |
| `offset` | `0` | Not a number becomes 0. Negative values become 0 |

Sort order:

- `top`: weighted average rating. The formula is `(rating_sum + 9) / (rating_count + 3)`, so solves with few votes do not jump to the top. Ties go to more votes, then newer solves.
- `new`: newest first.
- `short`: fewest moves first, then newest.

Example request:

```
GET /api/solves?sort=short&method=cfop&limit=2
```

Response `200`:

```json
{
  "items": [
    {
      "id": 7,
      "kind": "solve",
      "title": "",
      "displayName": "Alex",
      "method": "cfop",
      "scramble": "R U R' U'",
      "solution": "U R U' R'",
      "moveCount": 4,
      "notes": "Easy one to start with.",
      "segments": null,
      "ratingCount": 3,
      "ratingAvg": 4.666666666666667,
      "createdAt": "2026-11-29T10:15:00Z"
    }
  ],
  "total": 1
}
```

- `total` is the number of posts that match the filters, before `limit` and `offset`.
- Every item has `kind` (`solve` or `alg`), `title` (may be an empty string), and `segments`. `segments` is an array for a solve built on the Build tab, and `null` otherwise. See POST below for the shape.
- `ratingAvg` is the plain average, not the weighted one used for sorting. It is `0` when nobody has rated the solve.

## GET /api/solves/:id

Returns one solve in the same shape as an item above.

- `200` with the solve.
- `404` with `{"error": "Solve not found"}` if the id does not exist.

## POST /api/solves

Submits a solve (`kind` `solve`, the default) or one algorithm (`kind` `alg`). The server checks each one before it stores it. For a solve, it checks that the solution really solves the scramble.

Request body for a solve:

```json
{
  "kind": "solve",
  "clientId": "client-aaaa-1111",
  "displayName": "Alex",
  "title": "Four-move trick",
  "method": "cfop",
  "scramble": "R U R' U'",
  "solution": "U R U' R'",
  "notes": "easy"
}
```

| Field | Required | Rule |
| --- | --- | --- |
| `clientId` | Yes, unless signed in | 8 to 64 characters: letters, digits and hyphens only |
| `displayName` | Yes, unless signed in | Control characters removed, spaces collapsed, trimmed, cut to 32 characters. Must not be empty |
| `kind` | No | `solve` (default) or `alg`. Any other value is treated as `solve` |
| `title` | Algorithm: yes. Solve: no | Control characters removed, spaces collapsed, trimmed, cut to 60 characters. An algorithm needs a non-empty title |
| `method` | No | For a solve: one of `beginner`, `cfop2`, `cfop`, `roux`, `zz`, `other`. For an algorithm: a category, one of `f2l`, `oll`, `pll`, `cmll`, `coll`, `zbll`, `lse`, `trigger`, `other`. Any other value is stored as `other` |
| `scramble` | Solve: yes. Algorithm: ignored | Move text, at most 600 characters before parsing. 1 to 100 moves. Must not leave the cube solved |
| `solution` | Solve: yes, unless `segments` is sent. Algorithm: yes | Move text. For a solve, at most 2000 characters and 1 to 400 moves, and it must solve the scramble. For an algorithm, at most 400 characters and 1 to 80 moves. Ignored for a solve that sends `segments` |
| `segments` | No | Solve only. A list of 1 to 30 named segments, in order. See below. When sent, the solution is all the segment moves joined in order |
| `notes` | No | Control characters removed, cut to 500 characters. Line breaks are kept |

Each item in `segments` is an object:

| Field | Required | Rule |
| --- | --- | --- |
| `title` | No | Cut to 40 characters. Defaults to `Segment N`, where N is the position |
| `moves` | Yes | Move text, at most 600 characters before parsing. At least one move |
| `note` | No | Cut to 200 characters |

A solve with `segments` is checked the same way as a solve with `solution`. The joined moves must solve the scramble.

Request body for an algorithm:

```json
{
  "kind": "alg",
  "clientId": "client-aaaa-1111",
  "displayName": "Alex",
  "title": "Sune",
  "method": "oll",
  "solution": "R U R' U R U2 R'"
}
```

For an algorithm, the server does not need a scramble. It stores the setup, which is the algorithm run backwards from solved. The setup followed by the algorithm is solved, so the stored pair follows the same rule as a solve. The response's `scramble` is that setup, and `solution` is the algorithm.

Move text uses the notation in [USER_GUIDE.md](USER_GUIDE.md). Parentheses and repeats such as `(R U R' U')3` are accepted. The server stores the normalized form: repeats are expanded, each move is a letter with an optional `2` or `'`, and moves are separated by one space.

`moveCount` counts the moves in the solution. Whole-cube rotations (`x`, `y`, `z`) are not counted.

Response `201`:

```json
{
  "id": 8,
  "kind": "solve",
  "title": "Four-move trick",
  "displayName": "Alex",
  "method": "cfop",
  "scramble": "R U R' U'",
  "solution": "U R U' R'",
  "moveCount": 4,
  "notes": "easy",
  "segments": null,
  "ratingCount": 0,
  "ratingAvg": 0,
  "createdAt": "2026-11-29T10:20:00Z"
}
```

Errors:

| Status | Message | Cause |
| --- | --- | --- |
| 400 | `Missing or bad client id` | `clientId` does not match the rule |
| 400 | `Please enter a name` | `displayName` is empty after cleaning |
| 400 | `Scramble: ...` | The scramble has text the move parser cannot read |
| 400 | `Scramble must have 1 to 100 moves` | Wrong number of scramble moves |
| 400 | `That scramble leaves the cube solved` | The scramble has no effect |
| 400 | `Solution: ...` | The solution has text the move parser cannot read |
| 400 | `Solution must have 1 to 400 moves` | Wrong number of solution moves |
| 400 | `Scramble is too long` or `Solution is too long` | The text is over 600 or 2000 characters before parsing |
| 400 | `A solve needs 1 to 30 segments` | `segments` is empty or has more than 30 items |
| 400 | `Segment "<title>" is too long` | A segment's moves are over 600 characters |
| 400 | `Segment "<title>": ...` | A segment's moves have text the move parser cannot read |
| 400 | `Segment "<title>" has no moves` | A segment has no moves |
| 400 | `Give your algorithm a name` | An algorithm's `title` is empty |
| 400 | `Algorithm is too long` | An algorithm's `solution` is over 400 characters |
| 400 | `Algorithm: ...` | The algorithm has text the move parser cannot read |
| 400 | `An algorithm must have 1 to 80 moves` | Wrong number of algorithm moves |
| 400 | `That algorithm does not change the cube` | The algorithm's effect cancels out, so the cube is solved after it |
| 400 | `That solution does not solve the scramble. Check the moves` | Applying the solution after the scramble does not solve the cube |
| 400 | Invalid JSON message | The body is not valid JSON |
| 413 | Request entity too large | The body is over 20 kB |
| 429 | `Too many requests. Try again in a minute` | Rate limit reached |

"Solved" means every face shows one color. Any whole-cube orientation counts, so a scramble that only rotates the cube is rejected as "solved".

## POST /api/solves/:id/rate

Rates a solve. Each client gets one rating per solve. Rating again replaces the old stars.

Request body:

```json
{ "clientId": "client-bbbb-2222", "stars": 5 }
```

| Field | Required | Rule |
| --- | --- | --- |
| `clientId` | Yes | Same rule as above |
| `stars` | Yes | Integer from 1 to 5. A string such as `"4"` is also accepted |

Response `200`: the updated solve, in the same shape as the submit response. Use `ratingAvg` and `ratingCount` to update the view.

Example: after a rating of 5 and then a re-rate of 3 by the same client, `ratingCount` is 1 and `ratingAvg` is 3.

Errors:

| Status | Message | Cause |
| --- | --- | --- |
| 400 | `Missing or bad client id` | `clientId` does not match the rule |
| 400 | `Stars must be 1 to 5` | `stars` is not an integer from 1 to 5 |
| 404 | `Solve not found` | The solve id does not exist. Checked before `stars` |
| 429 | `Too many requests. Try again in a minute` | Rate limit reached |

If the client id is new, the server creates a user with the name `Anonymous`. Guests get a name from the display name the app sends. A signed-in user keeps the name from itch.io.

## DELETE /api/solves/:id

Deletes a solve and its ratings. Admin only.

Send the admin token in the `x-admin-token` header:

```
DELETE /api/solves/8
x-admin-token: <the ADMIN_TOKEN value>
```

- `204` with no body if the solve was deleted.
- `403` with `{"error": "Admin token required"}` if the header is missing or wrong. If `ADMIN_TOKEN` is empty on the server, every request gets `403`, so deletes are off.
- `404` with `{"error": "Solve not found"}` if the id does not exist.

## CORS

Browsers only let other sites call the API when the server allows it. Only the origins listed in `CORS_ORIGINS` get the headers. Every other site stays same-origin, as before.

- Set `CORS_ORIGINS` to a comma separated list, for example `https://*.itch.zone`. The default in code is empty.
- `*` matches one or more subdomain labels. `https://*.itch.zone` matches `https://abc.itch.zone` and `https://abc.def.itch.zone`. It does not match `https://itch.zone` or `https://itch.zone.example.com`.
- A listed origin gets `Access-Control-Allow-Origin` (its own origin, not `*`), `Access-Control-Allow-Methods: GET, POST, OPTIONS`, `Access-Control-Allow-Headers: Content-Type, Authorization` (the `Authorization` header carries the sign-in token), and `Access-Control-Max-Age: 600`.
- An `OPTIONS` preflight from a listed origin returns `204` with no body.
- `DELETE` is not in the allowed methods, so the admin token cannot be sent from another site.
- Responses have `Vary: Origin`, so caches keep answers for different origins apart.

## Rate limiting

- Limit: `RATE_LIMIT_PER_MINUTE` requests per IP per minute. The default is 30.
- The write routes share one counter per IP. They are `POST /api/solves`, `POST /api/solves/:id/rate`, `POST /api/compete/times` and `POST /api/auth/itch/start`.
- The counter resets every 60 seconds, counted from server start. It is a fixed window, not a sliding one.
- Counters are kept in memory. They reset when the server restarts, and they are not shared between server instances.
- The client IP is the connecting address. Set `TRUST_PROXY=true` behind a reverse proxy so Express reads the forwarded client address.
- Reads are not rate limited.

## Not checked by the server

- A user can rate their own solve.
- The same person can submit the same solve many times.
- Client ids are not secret or signed. Anyone can make a new one.

These are open items. See [DEV_GUIDE.md](DEV_GUIDE.md) for the plan.
