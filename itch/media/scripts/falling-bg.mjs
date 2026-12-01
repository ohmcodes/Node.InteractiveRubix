// Animated itch.io page background: Rubik's cubes falling and tumbling.
// It is a seamless tile that loops in time too: every cube falls a whole number
// of tile heights and turns a whole number of turns per loop, and anything that
// leaves one edge comes back in on the opposite edge. So itch can repeat it
// across the page with no seams and no jump when the GIF restarts.
//   node itch/media/scripts/falling-bg.mjs            -> out/background-falling-640.gif (+ preview PNG)
//   node itch/media/scripts/falling-bg.mjs 512 8 15   -> tile size, seconds, fps
// No app server needed: it draws with a 2D canvas in headless Chrome.
import fs from 'node:fs';
import path from 'node:path';
import { browser, closeBrowser, ffmpeg, OUT, FRAMES } from './capture.mjs';

const SIZE = Number(process.argv[2]) || 640;
const SECONDS = Number(process.argv[3]) || 8;
const FPS = Number(process.argv[4]) || 15;
const FRAMES_N = SECONDS * FPS;
const NAME = `background-falling-${SIZE}`;
const DIR = path.join(FRAMES, NAME);

// Runs in the page. Draws frame i of n onto a size x size canvas.
function setup({ size, seed }) {
  let s = seed >>> 0;
  const rand = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
  const pick = (a) => a[Math.floor(rand() * a.length)];
  const BG = '#0e1015';
  const COLORS = ['#ffd500', '#ffffff', '#009b48', '#0046ad', '#ff5800', '#b71234'];

  // Depth layers: far cubes are small, dim and slow; near ones are big and quick.
  // (No canvas blur: it is very slow in headless Chrome's software renderer.)
  const LAYERS = [
    { count: 7, size: [22, 34], alpha: 0.2, fall: [1, 1], spin: [0, 1] },
    { count: 5, size: [44, 60], alpha: 0.36, fall: [1, 2], spin: [1, 1] },
    { count: 3, size: [78, 100], alpha: 0.55, fall: [2, 2], spin: [1, 1] },
  ];
  const cubes = [];
  for (const L of LAYERS) for (let i = 0; i < L.count; i++) {
    cubes.push({
      ...L,
      s: L.size[0] + rand() * (L.size[1] - L.size[0]),
      // Spread each layer evenly down the tile (with a little jitter), so no band is empty.
      x: ((i * 0.618 + rand() * 0.3) % 1) * size, y: ((i + 0.2 + rand() * 0.6) / L.count) * size,
      fall: L.fall[0] + Math.floor(rand() * (L.fall[1] - L.fall[0] + 1)), // tile heights per loop
      spin: (rand() < 0.5 ? -1 : 1) * (L.spin[0] + Math.floor(rand() * (L.spin[1] - L.spin[0] + 1))), // turns per loop
      a0: rand() * Math.PI * 2,
      sway: 4 + rand() * 10, swayK: 1 + Math.floor(rand() * 2), phase: rand() * Math.PI * 2,
      faces: [0, 1, 2].map(() => Array.from({ length: 9 }, () => pick(COLORS))),
    });
  }

  const c = document.createElement('canvas'); c.width = c.height = size;
  document.body.style.margin = '0'; document.body.append(c);
  const g = c.getContext('2d');

  // Isometric cube centered on 0,0 with edge length e: top, left and right faces.
  const shade = (hex, k) => {
    const n = parseInt(hex.slice(1), 16);
    const f = (v) => Math.round(v * k);
    return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
  };
  function drawCube(e, faces) {
    const cx = Math.cos(Math.PI / 6) * e, sy = 0.5 * e;
    // Corner points: top center T, then the hexagon.
    const P = { top: [0, -e], tr: [cx, -sy], br: [cx, sy], bot: [0, e], bl: [-cx, sy], tl: [-cx, -sy], c: [0, 0] };
    const quads = [
      { o: P.tl, u: [cx, -sy], v: [cx, sy], k: 1.0, f: faces[0] },   // top face: from tl, toward top and toward center
      { o: P.tl, u: [cx, sy], v: [0, e], k: 0.62, f: faces[1] },     // left face
      { o: P.c, u: [cx, -sy], v: [0, e], k: 0.8, f: faces[2] },      // right face
    ];
    // Dark plastic body.
    g.fillStyle = '#111318';
    g.beginPath(); g.moveTo(...P.top); g.lineTo(...P.tr); g.lineTo(...P.br); g.lineTo(...P.bot); g.lineTo(...P.bl); g.lineTo(...P.tl); g.closePath(); g.fill();
    const gap = 0.09;
    for (const q of quads) for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
      const a = (i + gap) / 3, b = (i + 1 - gap) / 3, m = (j + gap) / 3, n = (j + 1 - gap) / 3;
      const pt = (p, r) => [q.o[0] + q.u[0] * p + q.v[0] * r, q.o[1] + q.u[1] * p + q.v[1] * r];
      g.fillStyle = shade(q.f[i * 3 + j], q.k);
      g.beginPath(); g.moveTo(...pt(a, m)); g.lineTo(...pt(b, m)); g.lineTo(...pt(b, n)); g.lineTo(...pt(a, n)); g.closePath(); g.fill();
    }
  }

  window.drawFrame = (i, n) => {
    const t = i / n;
    g.globalAlpha = 1;
    // Soft vertical gradient so the tile is not flat black (identical top and bottom, so it tiles).
    const grd = g.createLinearGradient(0, 0, 0, size);
    grd.addColorStop(0, BG); grd.addColorStop(0.5, '#11141b'); grd.addColorStop(1, BG);
    g.fillStyle = grd; g.fillRect(0, 0, size, size);
    for (const q of cubes) {
      const y = (((q.y + q.fall * size * t) % size) + size) % size;
      const x = q.x + q.sway * Math.sin(2 * Math.PI * q.swayK * t + q.phase);
      const ang = q.a0 + q.spin * 2 * Math.PI * t;
      const r = q.s * 1.1; // reach of the cube from its center
      g.globalAlpha = q.alpha;
      // Draw the copies that touch the tile, so cubes wrap around the edges.
      for (const dx of [-size, 0, size]) for (const dy of [-size, 0, size]) {
        const px = x + dx, py = y + dy;
        if (px < -r || px > size + r || py < -r || py > size + r) continue;
        g.save(); g.translate(px, py); g.rotate(ang); drawCube(q.s / 2, q.faces); g.restore();
      }
    }
    return c.toDataURL('image/png');
  };
}

const b = await browser();
const page = await b.newPage({ viewport: { width: SIZE, height: SIZE } });
await page.setContent('<!doctype html><html><body></body></html>');
await page.evaluate(setup, { size: SIZE, seed: 20261130 });
fs.rmSync(DIR, { recursive: true, force: true });
fs.mkdirSync(DIR, { recursive: true });
for (let i = 0; i < FRAMES_N; i++) {
  const url = await page.evaluate(([i, n]) => window.drawFrame(i, n), [i, FRAMES_N]);
  fs.writeFileSync(path.join(DIR, `f${String(i).padStart(4, '0')}.png`), Buffer.from(url.split(',')[1], 'base64'));
}
await closeBrowser();

const gif = path.join(OUT, `${NAME}.gif`);
const pal = path.join(DIR, 'palette.png');
const input = ['-framerate', String(FPS), '-i', path.join(DIR, 'f%04d.png')];
await ffmpeg([...input, '-vf', 'palettegen=max_colors=96:stats_mode=full', pal]);
await ffmpeg([...input, '-i', pal, '-lavfi', 'paletteuse=dither=none', '-loop', '0', gif]);
fs.copyFileSync(path.join(DIR, 'f0000.png'), path.join(OUT, `${NAME}-preview.png`));
console.log(`${path.relative(process.cwd(), gif)}  ${(fs.statSync(gif).size / 1048576).toFixed(2)} MB, ${SIZE}x${SIZE}, ${FRAMES_N} frames @ ${FPS} fps`);
