// Five feature GIFs for the itch.io page (720 px wide, 15 fps, each under 8 MB).
// Needs the media server with sample data (seed-community.mjs, seed-leaderboard.mjs).
//   node itch/media/scripts/gifs.mjs              all five
//   node itch/media/scripts/gifs.mjs 1 5          only some (by number)
import path from 'node:path';
import { openPage, record, encode, closeBrowser, OUT } from './capture.mjs';
import { learnScene, lookScene, myCubeScene, buildScene, rankedScene } from './scenes.mjs';

export const GIFS = [
  { n: 1, name: 'gif-1-guided-learning', scene: () => learnScene({ length: 6500 }), max: 11 },
  { n: 2, name: 'gif-2-turn-and-look', scene: () => lookScene(), max: 12 },
  { n: 3, name: 'gif-3-my-cube', scene: () => myCubeScene({ tail: 2500 }), max: 12 },
  { n: 4, name: 'gif-4-build-and-share', scene: () => buildScene({ tail: 1800 }), max: 12 },
  { n: 5, name: 'gif-5-leaderboard', scene: () => rankedScene({ tail: 2500 }), max: 12 },
];

const W = 1280, H = 720, FPS = 15;

export async function makeGif(g) {
  const sc = g.scene();
  const s = await openPage({ hash: sc.hash, width: W, height: H, storage: sc.storage, settings: sc.settings, clean: sc.clean });
  try {
    for (const pat of sc.block || []) await s.page.route(pat, (r) => r.abort());
    const clip = await record(s.page, { name: g.name, fps: FPS, maxSeconds: g.max, actions: sc.actions });
    await encode(clip, { gif: path.join(OUT, g.name + '.gif'), gifWidth: 720, gifFps: FPS });
  } finally { await s.close(); }
}

if (import.meta.url.endsWith(path.basename(process.argv[1] || ''))) {
  const pick = process.argv.slice(2).map(Number);
  for (const g of GIFS) if (!pick.length || pick.includes(g.n)) await makeGif(g);
  await closeBrowser();
}
