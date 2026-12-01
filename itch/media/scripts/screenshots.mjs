// Real 1920x1080 screenshots of the app's screens for the itch.io screenshots section.
// Needs the media server running (see ../README.md). Run seed-community.mjs first.
//   node itch/media/scripts/screenshots.mjs [learn play mycube algorithms community build]
import path from 'node:path';
import { openPage, runActions, shot, closeBrowser, OUT } from './capture.mjs';
import { applyMoves, solvedState, stateColors } from '../../../libs/cube/cube.js';

const W = 1920, H = 1080;
// Hide the first-visit help card; keep everything else as the user sees it.
const BASE_CSS = '.controls-card { display: none !important; }';
const STORAGE = { seenControls: true, inspection: false, method: 'beginner', learnMode: 'watch' };

export const SCENES = {
  learn: {
    file: 'screenshot-1-learn.png', hash: 'learn',
    block: ['**/api/compete/ticket**'], // unranked scramble, so no "not ranked" toast
    actions: [{ key: 'n' }, { wait: 1800 }, { key: 'g' }, { waitFor: '.stage-card', timeout: 30000 }, { wait: 600 },
      { key: 'ArrowDown' }, { wait: 9000 }, { key: 'ArrowRight' }, { wait: 700 }, { key: 'ArrowRight' }, { wait: 1200 }],
  },
  play: {
    file: 'screenshot-2-freeplay.png', hash: 'play',
    actions: [{ key: 'n' }, { wait: 2200 }, { keys: "R U R' U' F", gap: 450 }, { wait: 2600 }],
  },
  mycube: {
    // A real cube's colors, mostly painted in (the last D/L/B stickers still blank).
    file: 'screenshot-3-mycube.png', hash: 'mycube',
    storage: { paint: paintedCube() },
    actions: [{ wait: 1000 }, { drag: [1500, 300, 1380, 340], steps: 15 }, { wait: 800 }],
  },
  algorithms: {
    file: 'screenshot-4-algorithms.png', hash: 'algorithms',
    storage: { algSet: 'pll', learned: [] },
    actions: [{ wait: 1200 }, { clickText: 'Watch' }, { wait: 4200 }, { key: 'Space' }, { wait: 600 }],
  },
  community: {
    file: 'screenshot-5-community.png', hash: 'community',
    actions: [{ waitFor: '.side button', timeout: 10000 }, { wait: 1500 },
      { eval: "[...document.querySelectorAll('.side *')].find(e => /^T-perm/.test(e.textContent?.trim()) && e.children.length < 4)?.click()" },
      { wait: 4000 }],
  },
  leaderboard: {
    // Board seeded by seed-leaderboard.mjs (sample players) + the GIF 5 run as "Sample Player 1".
    file: 'screenshot-7-leaderboard.png', hash: 'leaderboard',
    storage: { clientId: 'media-sample-player-0001' },
    actions: [{ waitFor: '.board', timeout: 10000 }, { wait: 1500 }],
  },
  build: {
    file: 'screenshot-6-build.png', hash: 'build',
    actions: [{ wait: 1000 }, { clickText: 'Random scramble' }, { wait: 2500 }, { keys: "F R U R' U' F'", gap: 500 }, { wait: 1500 }],
  },
};

function paintedCube() {
  const s = applyMoves(solvedState(), "R U F' L2 D B R' U2 F L' D2 B'".split(' '));
  const c = stateColors(s);
  // Leave a few stickers unpainted so it reads as "in progress".
  for (const i of [16, 17, 25, 26, 28, 29, 32, 34, 35, 37, 38, 41, 43, 44, 47, 50, 51, 52, 53]) c[i] = 'X';
  return c;
}

export async function takeScreenshots(names = Object.keys(SCENES)) {
  for (const n of names) {
    const sc = SCENES[n];
    const s = await openPage({ hash: sc.hash, width: W, height: H, css: BASE_CSS, storage: { ...STORAGE, ...(sc.storage || {}) } });
    try {
      for (const pat of sc.block || []) await s.page.route(pat, (r) => r.abort());
      await runActions(s.page, sc.actions);
      const file = path.join(OUT, sc.file);
      await shot(s.page, file);
      console.log('wrote', file);
    } finally { await s.close(); }
  }
}

if (import.meta.url.endsWith(path.basename(process.argv[1] || ''))) {
  const names = process.argv.slice(2);
  await takeScreenshots(names.length ? names : undefined);
  await closeBrowser();
}
