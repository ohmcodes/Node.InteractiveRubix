// Static itch.io page art: renders the real 3D cube from the app (transparent PNGs),
// then composes HTML templates in ../templates into exact-size PNGs in ../out.
//   node itch/media/scripts/images.mjs            renders + compose (needs the media server)
//   node itch/media/scripts/images.mjs renders    only re-capture the cube renders
//   node itch/media/scripts/images.mjs compose    only re-compose (uses out/renders/*.png)
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { browser, closeBrowser, openPage, runActions, MEDIA, OUT } from './capture.mjs';

const RENDERS = path.join(OUT, 'renders');
const TEMPLATES = path.join(MEDIA, 'templates');

// Cube renders taken from the app itself (Free play screen, all UI hidden).
const RENDER_SHOTS = [
  { file: 'cube-solved.png', actions: [] },
  { file: 'cube-hero.png', actions: [{ keys: "R U' F", gap: 900 }, { wait: 900 }] },
  // Mid-turn: slow turn speed, press R, shoot while the layer is moving.
  { file: 'cube-turn.png', settings: { speed: 0.25 }, actions: [{ keys: "U' F", gap: 3200 }, { wait: 3200 }, { key: 'r' }, { wait: 650 }] },
];

// Output images: template, CSS size, scale factor.
export const IMAGES = [
  { out: 'cover-630x500.png', tpl: 'cover.html', w: 630, h: 500, scale: 1 },
  { out: 'cover-1260x1000.png', tpl: 'cover.html', w: 630, h: 500, scale: 2 },
  { out: 'banner-960x300.png', tpl: 'banner.html', w: 960, h: 300, scale: 1 },
  { out: 'banner-1920x600.png', tpl: 'banner.html', w: 960, h: 300, scale: 2 },
  { out: 'background-1920x1080.png', tpl: 'background.html', w: 1920, h: 1080, scale: 1 },
  { out: 'background-tile-512.png', tpl: 'tile.html', w: 512, h: 512, scale: 1 },
  { out: 'embed-bg-1280x720.png', tpl: 'embed-bg.html', w: 1280, h: 720, scale: 1 },
];

export async function captureRenders({ size = 1400 } = {}) {
  fs.mkdirSync(RENDERS, { recursive: true });
  for (const r of RENDER_SHOTS) {
    const s = await openPage({ hash: 'play', width: size, height: size, transparent: true, settings: r.settings, storage: { seenControls: true, lastScramble: [], inspection: false } });
    try {
      await runActions(s.page, r.actions);
      const buf = await s.page.screenshot({ omitBackground: true });
      // Find the cube's bounding box from the alpha channel, then shoot just that (+ margin).
      const box = await s.page.evaluate(async (b64) => {
        const img = new Image(); img.src = 'data:image/png;base64,' + b64; await img.decode();
        const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
        const g = c.getContext('2d'); g.drawImage(img, 0, 0);
        const d = g.getImageData(0, 0, c.width, c.height).data;
        let x0 = c.width, y0 = c.height, x1 = 0, y1 = 0;
        for (let y = 0; y < c.height; y += 2) for (let x = 0; x < c.width; x += 2) {
          if (d[(y * c.width + x) * 4 + 3] > 8) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
        }
        return { x0, y0, x1, y1, w: c.width, h: c.height };
      }, buf.toString('base64'));
      if (box.x1 <= box.x0) throw new Error('cube render is empty (WebGL not drawing?)');
      const m = 24;
      const clip = { x: Math.max(0, box.x0 - m), y: Math.max(0, box.y0 - m) };
      clip.width = Math.min(box.w, box.x1 + m) - clip.x; clip.height = Math.min(box.h, box.y1 + m) - clip.y;
      const file = path.join(RENDERS, r.file);
      // Re-shooting can land on a later animation frame; reuse the first buffer instead for the mid-turn shot.
      await s.page.evaluate(async ({ b64, clip }) => {
        const img = new Image(); img.src = 'data:image/png;base64,' + b64; await img.decode();
        const c = document.createElement('canvas'); c.width = clip.width; c.height = clip.height;
        c.getContext('2d').drawImage(img, -clip.x, -clip.y);
        window.__crop = c.toDataURL('image/png');
      }, { b64: buf.toString('base64'), clip });
      const url = await s.page.evaluate(() => window.__crop);
      fs.writeFileSync(file, Buffer.from(url.split(',')[1], 'base64'));
      console.log('render', r.file, `${clip.width}x${clip.height}`);
    } finally { await s.close(); }
  }
}

export async function compose(list = IMAGES) {
  const b = await browser();
  for (const im of list) {
    const ctx = await b.newContext({ viewport: { width: im.w, height: im.h }, deviceScaleFactor: im.scale });
    const page = await ctx.newPage();
    await page.goto(pathToFileURL(path.join(TEMPLATES, im.tpl)).href, { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(150);
    const file = path.resolve(OUT, im.out);
    await page.screenshot({ path: file });
    console.log('image', im.out);
    await ctx.close();
  }
}

if (import.meta.url.endsWith(path.basename(process.argv[1] || ''))) {
  const what = process.argv[2] || 'all';
  if (what === 'all' || what === 'renders') await captureRenders();
  if (what === 'all' || what === 'compose') await compose();
  await closeBrowser();
}
