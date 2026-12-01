# Trailer shot list (`out/trailer-60s.mp4`)

The trailer is 1920x1080 at 30 fps, and 60 s long. Each shot is recorded from the real app at that size. Shots are joined with 0.5 s crossfades, so the start times below overlap by 0.5 s. The source of truth is `SHOTS` in `scripts/trailer.mjs`. Keep this file in sync with it.

| # | Start | Length | Shot | What happens | Caption (title / subtitle) |
| --- | --- | --- | --- | --- | --- |
| 1 | 0:00.0 | 4 s | Title card | `templates/title-card.html`: the cube render, the name and the tagline. A slow push-in. | "Rubix Interactive" / "Learn to solve the Rubik's cube, step by step" (part of the card) |
| 2 | 0:03.5 | 4 s | Hero | The cube alone with the UI hidden, doing slow turns: R U R' U' F2 L D' B. | none |
| 3 | 0:07.0 | 11 s | Learn | Scramble, then press G for a CFOP guide and play it. The stage list and the plain-words move card update as it plays. | Learn step by step / Guides for Beginner, CFOP, Roux and ZZ |
| 4 | 0:17.5 | 8 s | Turn and look | Drag a sticker to turn U. Drag one to turn R. Drag empty space to flip the cube upside down, then orbit, zoom in and out, and reset the view (V). | Turn it any way you like / Drag to look around · drag stickers to turn |
| 5 | 0:25.0 | 8 s | My cube | Paint the last 4 stickers of a real scrambled cube, press Check, which confirms the cube is solvable, then "Use this cube & guide me" and G. | Enter your real cube / Paint its colors, then get a guide from there |
| 6 | 0:32.5 | 9 s | Build | Enter a scramble, then record named segments Cross, F2L 1 and F2L 2 by turning. It ends with the cube solved. | Build and share your own solutions / Record named segments, then post them |
| 7 | 0:41.0 | 6 s | My algorithms | The ★ My algorithms set: type "My right trigger" with R U R' U', save it, then Watch. | Name your own algorithms / Save them, watch them, drill them |
| 8 | 0:46.5 | 9 s | Leaderboard | A ranked Free play scramble solved with the timer running. Then the "Post this time" dialog, Post, the rank toast, and the Leaderboard tab. | Race the leaderboard / Ranked scrambles · post your time |
| 9 | 0:55.0 | 5 s | End card | `templates/end-card.html`: the logo, "Play free in your browser", irubix.ohmcodes.com, and "Sign in with itch.io to rank". | (part of the card) |

The total is 64 s of shots minus 8 crossfades of 0.5 s, which makes 60 s.

**Captions** are a lower third centered over the 3D stage. They use the itch palette: a `#0e1015` panel at 84%, a `#2a2f3c` border, and an Ocean accent bar. The title is in Space Grotesk 48 px and the subtitle in Inter 24 px.

**Music** is original and synthesized by ffmpeg in `makeMusic()`. It has these parts:

- A C, Am, F, G pad at 120 bpm, with one chord every 2 bars.
- A sine bass on each bar.
- A soft kick on every beat and off-beat noise hats, from 0:04 and from 0:08.
- A light echo, and fades in and out.

It is normalized to about −14 LUFS (measured: −13.7). There are no turn click sounds.

**Sample data:** the leaderboard players (Swift Otter 482 and the others), the community posts, and "Sample Player 1" are all sample data from the seed scripts, posted to a throwaway database.
