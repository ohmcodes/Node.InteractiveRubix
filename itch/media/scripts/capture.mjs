// Capture library + CLI for itch.io media: screenshots and recorded clips of the
// running app, using playwright-core with the system Chrome (no bundled browsers).
//
// Library use:
//   import { openPage, runActions, shot, record, encode } from './capture.mjs';
//   const s = await openPage({ url: 'http://localhost:3100/#play', width: 1280, height: 720 });
//   await runActions(s.page, [{ key: 'n' }, { wait: 800 }]);
//   await shot(s.page, 'out/x.png');
//   const clip = await record(s.page, { name: 'play', seconds: 10, fps: 30, actions: [...] });
//   await encode(clip, { mp4: 'out/play.mp4', gif: 'out/play.gif' });
//   await s.close();
//
// CLI:
//   node itch/media/scripts/capture.mjs shot   --hash play --out out/play.png [--w 1920 --h 1080 --scale 1] [--clean] [--actions '[...]']
//   common options: --settings '{"speed":1}' (merged into rubix:settings)  --storage '{"inspection":false}' (rubix:<key> values)
//   node itch/media/scripts/capture.mjs record --hash learn --name learn --seconds 10 [--fps 30] [--max 120] [--realtime] [--clean] [--actions '[...]'] [--gif] [--mp4]
//
// Actions (JSON array, run in order):
//   { "key": "N" }                 press a key (Shift+R etc. allowed)
//   { "keys": "R U R' U'" }         turn sequence typed as hotkeys (' = Shift), with { "gap": ms }
//   { "click": "css selector" }    click an element
//   { "clickText": "Guide me" }    click the first button whose text contains this
//   { "wait": 500 }                wait ms
//   { "waitFor": "css selector" }  wait for an element to appear
//   { "eval": "js expression" }    run JS in the page
//   { "css": "..." }               inject CSS
//   { "hash": "play" }             switch screen
//   { "drag": [x1,y1,x2,y2], "steps": 20 }  mouse drag (orbit the cube)
import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { keysFor } from './moves.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const MEDIA = path.resolve(HERE, '..');
export const OUT = path.join(MEDIA, 'out');
export const FRAMES = path.join(OUT, 'frames');

export const BASE_URL = process.env.MEDIA_BASE_URL || 'http://localhost:3100/';
export const CHROME = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe';

export const DEFAULT_SETTINGS = { mode: 'dark', accent: 'ocean', scheme: 'standard', speed: 1.5, pause: 150, hints: true, sound: false, rankedPost: 'ask', name: 'Sample Player 1' };

// Hides chrome around the cube so only the 3D stage is left.
export const CLEAN_CSS = `
  .topbar, .side, .playerbar, .now, .corner-hud, .movepad, .toast, .toasts, .controls-card, .controls-btn { display: none !important; }
  .layout { grid-template-columns: minmax(0, 1fr) !important; }
  #app { grid-template-rows: 1fr !important; }`;
// Same, plus a transparent stage so the cube can be shot with an alpha channel.
export const TRANSPARENT_CSS = CLEAN_CSS + `
  html, body, #app, .layout, .stage { background: transparent !important; }`;

let browserPromise = null;
export function browser({ headless = true } = {}) {
  browserPromise ??= chromium.launch({
    executablePath: CHROME,
    headless,
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--hide-scrollbars'],
  });
  return browserPromise;
}
export async function closeBrowser() {
  if (browserPromise) { const b = await browserPromise; browserPromise = null; await b.close(); }
}

/** Open the app at a size with fixed settings. Returns { page, context, close }. */
export async function openPage({ hash = 'learn', url, width = 1920, height = 1080, scale = 1, settings = {}, css, clean = false, transparent = false, storage = {}, clock = true } = {}) {
  const b = await browser();
  // bypassCSP: captions load Google Fonts into the page (local capture only).
  const context = await b.newContext({ viewport: { width, height }, deviceScaleFactor: scale, colorScheme: 'dark', reducedMotion: 'no-preference', bypassCSP: true });
  const s = { ...DEFAULT_SETTINGS, ...settings };
  await context.addInitScript(([s, extra]) => {
    try {
      localStorage.setItem('rubix:settings', JSON.stringify(s));
      for (const [k, v] of Object.entries(extra)) localStorage.setItem('rubix:' + k, JSON.stringify(v));
    } catch {}
  }, [s, { seenControls: true, ...storage }]);
  const page = await context.newPage();
  // Fake clock (flows normally until record() pauses it) so clips can step virtual time.
  if (clock) await page.clock.install();
  page.on('pageerror', (e) => console.warn('[page error]', e.message));
  await page.goto(url || BASE_URL + '#' + hash, { waitUntil: 'networkidle' });
  await page.waitForSelector('.viewport canvas');
  if (transparent) await page.addStyleTag({ content: TRANSPARENT_CSS });
  else if (clean) await page.addStyleTag({ content: CLEAN_CSS });
  // The first-visit "How to use the cube" card never belongs in media.
  await page.addStyleTag({ content: '.controls-card { display: none !important; }' });
  if (css) await page.addStyleTag({ content: css });
  await page.evaluate(() => window.dispatchEvent(new Event('resize')));
  await page.waitForTimeout(400);
  return { page, context, close: () => context.close() };
}

const keyFor = (tok) => keysFor(tok);

export async function runActions(page, actions = []) {
  for (const a of actions) {
    if (a.key) await page.keyboard.press(a.key);
    else if (a.keys) {
      for (const tok of a.keys.trim().split(/\s+/)) { for (const k of keyFor(tok)) await page.keyboard.press(k); await page.waitForTimeout(a.gap ?? 350); }
    } else if (a.click) await page.click(a.click);
    else if (a.clickText) await page.locator('button', { hasText: a.clickText }).first().click();
    else if (a.wait) await page.waitForTimeout(a.wait);
    else if (a.waitFor) await page.waitForSelector(a.waitFor, { timeout: a.timeout ?? 20000 });
    else if (a.eval) await page.evaluate(a.eval);
    else if (a.css) await page.addStyleTag({ content: a.css });
    else if (a.fill) await page.locator(a.fill).first().fill(a.value ?? '');
    else if (a.press) await page.locator(a.press).first().press(a.key2 ?? 'Enter');
    else if (a.hash) { await page.evaluate((h) => { location.hash = h; }, a.hash); await page.waitForTimeout(300); }
    else if (a.drag) {
      const [x1, y1, x2, y2] = a.drag;
      await page.mouse.move(x1, y1); await page.mouse.down();
      await page.mouse.move(x2, y2, { steps: a.steps ?? 20 }); await page.mouse.up();
    }
  }
}

/** Screenshot to a file. opts.selector shoots one element; opts.transparent keeps alpha. */
export async function shot(page, file, { selector, transparent = false } = {}) {
  await page.evaluate(() => document.activeElement?.blur?.()); // no focus rings in shots
  fs.mkdirSync(path.dirname(path.resolve(file)), { recursive: true });
  const target = selector ? page.locator(selector) : page;
  await target.screenshot({ path: file, omitBackground: transparent, animations: 'allow' });
  return file;
}

/**
 * Record a clip frame by frame in VIRTUAL time (default, mode 'virtual').
 * The page's clock (Date, timers, requestAnimationFrame, performance.now) is
 * paused and stepped exactly 1/fps per frame, then a screenshot is taken. So the
 * clip is perfectly smooth at any fps no matter how slow software WebGL is; it
 * just takes longer to capture than it lasts.
 * Actions run in order on the virtual timeline: { wait: ms } and key gaps advance
 * virtual time while recording; { waitFor } steps frames until the selector shows
 * (real time also passes, so the solver worker can finish). `seconds` pads the
 * clip to at least that length; `maxSeconds` stops it early.
 * mode 'realtime' takes screenshots as fast as possible against the wall clock
 * (frames are duplicated when screenshots are slower than 1/fps).
 */
export async function record(page, { name = 'clip', seconds = 0, maxSeconds = 120, fps = 30, actions = [], selector, mode = 'virtual', quality = 92 } = {}) {
  if (mode === 'realtime') return recordRealtime(page, { name, seconds: seconds || 10, fps, actions, selector, quality });
  const dir = path.join(FRAMES, name);
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  const target = selector ? page.locator(selector) : page;
  const maxFrames = Math.round(maxSeconds * fps);
  const t0 = Date.now();
  let frame = 0, vms = 0; // frames written, virtual ms elapsed
  const now = await page.evaluate(() => Date.now());
  await page.clock.pauseAt(now + 50);
  const snap = async () => {
    const buf = await target.screenshot({ type: 'jpeg', quality, animations: 'allow', caret: 'hide' });
    fs.writeFileSync(path.join(dir, `f${String(frame++).padStart(5, '0')}.jpg`), buf);
  };
  const tick = async () => {
    // Integer ms steps that add up exactly to frame/fps over time.
    const next = Math.round(((frame + 1) * 1000) / fps);
    await page.clock.runFor(Math.max(0, next - vms)); vms = next;
    await snap();
  };
  const advance = async (ms) => { const end = frame + Math.round((ms * fps) / 1000); while (frame < end && frame < maxFrames) await tick(); };
  const ctx = { page, fps, advance, tick, get ms() { return vms; }, typeMoves: async (str, gap = 300) => {
    for (const tok of String(str).trim().split(/\s+/).filter(Boolean)) { for (const k of keyFor(tok)) await page.keyboard.press(k); await advance(gap); }
  } };
  for (const a of actions) {
    if (frame >= maxFrames) break;
    if (typeof a === 'function') await a(ctx);
    else if (a.fn) await a.fn(ctx);
    else if (a.wait) await advance(a.wait);
    else if (a.keys) await ctx.typeMoves(a.keys, a.gap ?? 350);
    else if (a.waitFor) {
      const until = Date.now() + (a.timeout ?? 30000);
      while (!(await page.$(a.waitFor)) && Date.now() < until && frame < maxFrames) await tick();
    } else if (a.drag && a.ms) {
      // A drag spread over virtual time, so it is visible in the clip.
      const [x1, y1, x2, y2] = a.drag; const n = Math.max(1, Math.round((a.ms * fps) / 1000));
      await page.mouse.move(x1, y1); await page.mouse.down(); await tick();
      for (let i = 1; i <= n; i++) { const e = a.ease === false ? i / n : 0.5 - Math.cos((Math.PI * i) / n) / 2; await page.mouse.move(x1 + (x2 - x1) * e, y1 + (y2 - y1) * e); await tick(); }
      await page.mouse.up();
    } else if (a.wheel) {
      const n = Math.max(1, Math.round(((a.ms ?? 600) * fps) / 1000));
      if (a.at) await page.mouse.move(a.at[0], a.at[1]);
      for (let i = 0; i < n; i++) { await page.mouse.wheel(0, a.wheel / n); await tick(); }
    } else await runActions(page, [a]);
  }
  if (seconds) await advance(Math.max(0, seconds * 1000 - vms));
  await page.clock.resume();
  const wall = (Date.now() - t0) / 1000;
  console.log(`[record] ${name}: ${frame} frames @${fps}fps = ${(frame / fps).toFixed(1)} s clip, ${wall.toFixed(1)} s to capture`);
  return { dir, fps, frames: frame, wall };
}

async function recordRealtime(page, { name, seconds, fps, actions, selector, quality }) {
  const dir = path.join(FRAMES, name);
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  const total = Math.round(seconds * fps);
  const t0 = Date.now();
  let written = 0, taken = 0, done = false;
  const actionRun = runActions(page, actions).catch((e) => console.warn('[actions]', e.message)).finally(() => { done = true; });
  const target = selector ? page.locator(selector) : page;
  while (written < total) {
    const buf = await target.screenshot({ type: 'jpeg', quality, animations: 'allow' });
    taken++;
    const slot = Math.min(total, Math.max(written + 1, Math.floor(((Date.now() - t0) / 1000) * fps)));
    while (written < slot) fs.writeFileSync(path.join(dir, `f${String(written++).padStart(5, '0')}.jpg`), buf);
  }
  if (!done) await actionRun;
  const wall = (Date.now() - t0) / 1000;
  console.log(`[record] ${name}: ${total} frames @${fps}fps, ${taken} unique, ${wall.toFixed(1)} s wall`);
  return { dir, fps, frames: total, unique: taken, wall };
}

export function ffmpeg(args) {
  return new Promise((resolve, reject) => {
    const p = spawn('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args], { stdio: 'inherit' });
    p.on('exit', (c) => (c === 0 ? resolve() : reject(new Error('ffmpeg exit ' + c))));
  });
}

/** Encode a recorded clip to MP4 (H.264 yuv420p) and/or an optimized GIF. */
export async function encode(clip, { mp4, gif, gifWidth = 720, gifFps = 15, maxGifMB = 8, crf = 18 } = {}) {
  const input = ['-framerate', String(clip.fps), '-i', path.join(clip.dir, 'f%05d.jpg')];
  if (mp4) {
    fs.mkdirSync(path.dirname(mp4), { recursive: true });
    await ffmpeg([...input, '-c:v', 'libx264', '-preset', 'slow', '-crf', String(crf), '-pix_fmt', 'yuv420p',
      '-vf', 'scale=trunc(iw/2)*2:trunc(ih/2)*2:out_range=tv,format=yuv420p', '-color_range', 'tv', '-movflags', '+faststart', mp4]);
  }
  if (gif) {
    fs.mkdirSync(path.dirname(gif), { recursive: true });
    // Shrink width/colors until the GIF fits the size budget.
    const tries = [[gifWidth, 192], [gifWidth, 128], [Math.round(gifWidth * 0.85), 128], [Math.round(gifWidth * 0.7), 96]];
    for (const [w, colors] of tries) {
      const f = `fps=${gifFps},scale=${w}:-1:flags=lanczos`;
      await ffmpeg([...input, '-vf', `${f},split[a][b];[a]palettegen=max_colors=${colors}:stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle`, gif]);
      const mb = fs.statSync(gif).size / 1048576;
      console.log(`[gif] ${path.basename(gif)} ${w}px ${colors} colors -> ${mb.toFixed(2)} MB`);
      if (mb <= maxGifMB) break;
    }
  }
  return { mp4, gif };
}

// ------------------------------------------------------------------ CLI
function parseArgs(argv) {
  const o = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) { const k = a.slice(2); const v = argv[i + 1]; if (v === undefined || v.startsWith('--')) o[k] = true; else { o[k] = v; i++; } }
    else o._.push(a);
  }
  return o;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const o = parseArgs(process.argv.slice(2));
  const cmd = o._[0];
  const actions = o.actions ? JSON.parse(o.actions) : [];
  const storage = o.storage ? JSON.parse(o.storage) : {};
  const settings = o.settings ? JSON.parse(o.settings) : {};
  const s = await openPage({ storage, settings, hash: o.hash || 'learn', width: +(o.w || 1920), height: +(o.h || 1080), scale: +(o.scale || 1), clean: !!o.clean, transparent: !!o.transparent });
  try {
    if (cmd === 'shot') {
      await runActions(s.page, actions);
      console.log(await shot(s.page, path.resolve(o.out || path.join(OUT, 'shot.png')), { transparent: !!o.transparent }));
    } else if (cmd === 'record') {
      const name = o.name || 'clip';
      const clip = await record(s.page, { name, seconds: +(o.seconds || 0), maxSeconds: +(o.max || 120), fps: +(o.fps || 30), actions, mode: o.realtime ? 'realtime' : 'virtual' });
      await encode(clip, {
        mp4: o.gif && !o.mp4 ? undefined : path.join(OUT, name + '.mp4'),
        gif: o.mp4 && !o.gif ? undefined : path.join(OUT, name + '.gif'),
      });
    } else {
      console.log('usage: capture.mjs shot|record [--hash learn] [--out file] [--name n --seconds 10 --fps 20] [--clean] [--actions JSON]');
    }
  } finally { await s.close(); await closeBrowser(); }
}
