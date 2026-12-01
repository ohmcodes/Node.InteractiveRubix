# itch.io theme for Rubix Interactive

These colors match the app's dark theme (`screens/styles.css`, `:root[data-theme="dark"]`) and its default **Ocean** accent.

## Theme colors

Enter these in itch.io under **Edit game → Edit theme**.

| itch theme field | Hex | Where it comes from in the app |
| --- | --- | --- |
| Background | `#0e1015` | `--bg` (page background) |
| Background 2 (inner column) | `#171a22` | `--bg-elev` (side panel, cards) |
| Text | `#e8eaf0` | `--text` |
| Link | `#60a5fa` | A lighter Ocean accent, so links are easy to read on the dark column |
| Button (background) | `#3b82f6` | `--accent` (Ocean), used for primary buttons |
| Button text | `#ffffff` | Primary button text |
| Embed BG | `#0d0f14` | The darkest point of the 3D stage gradient (`--bg-canvas`) |
| Border | `#2a2f3c` | `--border` |

Extra app colors, in case you need them for devlog images or text highlights:

| Use | Hex |
| --- | --- |
| Muted text | `#9aa1b2` |
| Sunken panels | `#0b0d11` |
| Good / success | `#16a34a` |
| Bad / error | `#dc2626` |
| Cube: U yellow, D white, F green | `#ffd500`, `#ffffff`, `#009b48` |
| Cube: B blue, R orange, L red | `#0046ad`, `#ff5800`, `#b71234` |

## Fonts

- **Title font:** Space Grotesk, the font on the banner and cover. If itch's font list does not have it, pick **Montserrat** or another geometric sans-serif.
- **Body font:** Inter. If the list does not have it, pick **Lato** or **Open Sans**. The app itself uses the system UI font, so any clean sans-serif matches.
- **Font size:** the default. Keep title sizes large: the banner already carries the name.

## Where each image goes

All files are in `itch/media/out/`.

| File | Where in itch.io | Settings |
| --- | --- | --- |
| `cover-630x500.png` (or `cover-1260x1000.png`) | **Edit game → Cover image** | itch shows this on browse pages and on the click-to-play screen. Upload the 1260x1000 file for sharp results on high-DPI screens. Both have the same 315:250 shape. |
| `banner-960x300.png` (or `banner-1920x600.png`) | **Edit theme → Banner** | Shown at the top of the inner column. Turn off the page's text title if the banner shows the name, so it is not shown twice. |
| `background-1920x1080.png` | **Edit theme → Background image** | **Repeat: Don't repeat**. **Position: Center top**. Set the Background color to `#0e1015` so the page stays dark below the image. The details sit at the sides, outside the 960px column. |
| `background-tile-512.png` | **Edit theme → Background image** (use instead of the one above) | **Repeat: Repeat**. A quiet, seamless grid that works at any page height. |
| `background-falling-640.gif` | **Edit theme → Background image** (animated, use instead of the ones above) | **Repeat: Repeat**. Rubik's cubes falling and tumbling. It tiles seamlessly and loops every 8 seconds with no jump. Set the Background color to `#0e1015`. |
| `embed-bg-1280x720.png` | No itch upload slot (itch's **Embed BG** setting is a color only) | Use it for the game's own loading backdrop, a devlog header, or a social post. It matches the Embed BG color. |
| `screenshot-*.png` | **Edit game → Screenshots** | Upload 4 or 5. The suggested order is Learn, Free play, My cube, Algorithms, Community. Build is an optional extra. |

## Embed settings

Set these under **Edit game → Embed options**:

- **Viewport size:** 1280 x 720. The layout has a 380px side panel and the 3D cube, so 1280 wide leaves room for both. At 960 x 540 the cube becomes small.
- **Fullscreen button:** on.
- **Mobile friendly:** on, with **Orientation: Default**. At 860px wide or less, the app moves the panel under the cube.
- **Automatically start on page load:** off is fine. Players then see the cover image with a Run button.
- **SharedArrayBuffer support:** off. The app does not need it.
- **Scrollbars:** off. The app scrolls inside its own panel.
