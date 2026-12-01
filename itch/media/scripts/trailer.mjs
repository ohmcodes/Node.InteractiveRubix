// 60-second 1920x1080 trailer: title card -> hero cube -> six captioned feature
// sections recorded from the real app -> end card, joined with 0.5 s crossfades,
// with original music synthesized by ffmpeg (no samples).
// Needs the media server with sample data (seed-community.mjs, seed-leaderboard.mjs).
//   node itch/media/scripts/trailer.mjs            record everything + assemble
//   node itch/media/scripts/trailer.mjs assemble   only re-assemble from out/frames/trailer/*.mp4
//   node itch/media/scripts/trailer.mjs music      only rebuild the music
import fs from 'node:fs';
import path from 'node:path';
import { openPage, record, encode, ffmpeg, closeBrowser, OUT, FRAMES } from './capture.mjs';
import { compose } from './images.mjs';
import { learnScene, lookScene, myCubeScene, buildScene, myAlgsScene, rankedScene, heroScene } from './scenes.mjs';

const W = 1920, H = 1080, FPS = 30, XF = 0.5; // crossfade length
const PARTS = path.join(FRAMES, 'trailer'); // intermediate clips (git-ignored)

// Shot list (keep TRAILER.md in sync). Lengths include the crossfade overlap:
// total = sum(len) - XF * (parts - 1) = 64 - 4 = 60 s.
export const SHOTS = [
  { id: 'title', len: 4, card: 'title-card.html' },
  { id: 'hero', len: 4, scene: heroScene },
  { id: 'learn', len: 11, scene: () => learnScene({ method: 'cfop', length: 12000 }), caption: ['Learn step by step', 'Guides for Beginner, CFOP, Roux and ZZ'] },
  { id: 'look', len: 8, scene: () => lookScene({ showCard: false }), caption: ['Turn it any way you like', 'Drag to look around · drag stickers to turn'] },
  { id: 'mycube', len: 8, scene: () => myCubeScene({ tail: 3000 }), caption: ['Enter your real cube', 'Paint its colors, then get a guide from there'] },
  { id: 'build', len: 9, scene: () => buildScene({ gap: 270, tail: 1500 }), caption: ['Build and share your own solutions', 'Record named segments, then post them'] },
  { id: 'algs', len: 6, scene: () => myAlgsScene({ tail: 3000 }), caption: ['Name your own algorithms', 'Save them, watch them, drill them'] },
  { id: 'ranked', len: 9, scene: () => rankedScene({ gap: 140, tail: 2500 }), caption: ['Race the leaderboard', 'Ranked scrambles · post your time'] },
  { id: 'end', len: 5, card: 'end-card.html' },
];

// Caption: a lower third centered over the 3D stage, in the itch palette and fonts.
const CAPTION_CSS = `
@import url('https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@600;700&family=Inter:wght@500&display=block');
#media-caption { position: fixed; z-index: 9999; left: calc(380px + (100vw - 380px) / 2); bottom: 104px; transform: translateX(-50%);
  display: flex; align-items: stretch; gap: 22px; padding: 22px 34px 22px 26px; border-radius: 20px;
  background: rgb(14 16 21 / .84); border: 1px solid #2a2f3c; box-shadow: 0 20px 60px rgb(0 0 0 / .55); backdrop-filter: blur(8px); white-space: nowrap; pointer-events: none; }
#media-caption .bar { width: 6px; border-radius: 3px; background: linear-gradient(#60a5fa, #3b82f6); }
#media-caption h2 { margin: 0; font: 700 48px/1.05 'Space Grotesk', 'Segoe UI', sans-serif; letter-spacing: -.01em; color: #fff; }
#media-caption p { margin: 8px 0 0; font: 500 24px/1.2 Inter, 'Segoe UI', sans-serif; color: #9aa1b2; }`;

async function addCaption(page, [title, sub]) {
  await page.addStyleTag({ content: CAPTION_CSS });
  await page.evaluate(([t, s]) => {
    const d = document.createElement('div'); d.id = 'media-caption';
    d.innerHTML = `<div class="bar"></div><div><h2></h2><p></p></div>`;
    d.querySelector('h2').textContent = t; d.querySelector('p').textContent = s;
    document.body.append(d);
  }, [title, sub]);
  await page.evaluate(() => document.fonts.ready);
}

async function recordShot(shot) {
  const file = path.join(PARTS, shot.id + '.mp4');
  fs.mkdirSync(PARTS, { recursive: true });
  if (shot.card) {
    const png = path.join(PARTS, shot.id + '.png');
    await compose([{ out: png, tpl: shot.card, w: W, h: H, scale: 1 }]);
    // A slow push-in on the still card (scale up ~3% over the shot).
    const frames = shot.len * FPS;
    await ffmpeg(['-loop', '1', '-framerate', String(FPS), '-t', String(shot.len), '-i', png,
      '-vf', `scale=${W * 2}:${H * 2},zoompan=z='1+0.03*on/${frames}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=1:s=${W}x${H}:fps=${FPS},format=yuv420p`,
      '-c:v', 'libx264', '-preset', 'slow', '-crf', '16', '-pix_fmt', 'yuv420p', file]);
    return file;
  }
  const sc = shot.scene();
  const s = await openPage({ hash: sc.hash, width: W, height: H, storage: sc.storage, settings: sc.settings, clean: sc.clean });
  try {
    for (const pat of sc.block || []) await s.page.route(pat, (r) => r.abort());
    if (shot.caption) await addCaption(s.page, shot.caption);
    const clip = await record(s.page, { name: 'trailer-' + shot.id, fps: FPS, seconds: shot.len, maxSeconds: shot.len, actions: sc.actions });
    await encode(clip, { mp4: file, crf: 16 });
    fs.rmSync(clip.dir, { recursive: true, force: true });
  } finally { await s.close(); }
  return file;
}

/** Original music: a C–Am–F–G pad, soft kick, off-beat hats and bass, 120 bpm. */
export async function makeMusic(file, seconds = 60) {
  const chord = (a, b, c, d) => `if(eq(ld(0),0),${a},if(eq(ld(0),1),${b},if(eq(ld(0),2),${c},${d})))`;
  const expr = [
    'st(0,floor(mod(t,16)/4))',
    `st(1,${chord(261.63, 220, 174.61, 196)})`,
    `st(2,${chord(329.63, 261.63, 220, 246.94)})`,
    `st(3,${chord(392, 329.63, 261.63, 293.66)})`,
    'st(4,pow(sin(PI*mod(t,4)/4),0.7))',
    'st(5,mod(t,0.5))',
    'st(6,mod(t+0.25,0.5))',
    'st(7,gte(t,4)*lt(t,56))',
    // pad (slightly detuned root) + bass + kick + hats
    'ld(4)*0.055*(sin(2*PI*ld(1)*t)+sin(2*PI*ld(1)*1.004*t)+0.8*sin(2*PI*ld(2)*t)+0.8*sin(2*PI*ld(3)*t)+0.4*sin(2*PI*ld(2)*2*t))'
      + '+ld(7)*0.16*sin(2*PI*ld(1)/4*t)*exp(-2.2*mod(t,1))'
      + '+ld(7)*0.42*sin(2*PI*(45*ld(5)+(110/30)*(1-exp(-30*ld(5)))))*exp(-9*ld(5))'
      + '+gte(t,8)*lt(t,56)*0.045*(random(1)*2-1)*exp(-80*ld(6))',
  ].join(';');
  await ffmpeg(['-f', 'lavfi', '-i', `aevalsrc=exprs='${expr}':s=48000:d=${seconds}`,
    '-af', `lowpass=f=7000,aecho=0.8:0.5:240:0.18,pan=stereo|c0=c0|c1=c0,afade=t=in:st=0:d=1.5,afade=t=out:st=${seconds - 3.5}:d=3.5,loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000`,
    '-c:a', 'pcm_s16le', file]);
  return file;
}

export async function assemble() {
  const files = SHOTS.map((s) => path.join(PARTS, s.id + '.mp4'));
  const total = SHOTS.reduce((n, s) => n + s.len, 0) - XF * (SHOTS.length - 1);
  const music = await makeMusic(path.join(PARTS, 'music.wav'), total);
  const inputs = files.flatMap((f) => ['-i', f]);
  const chains = files.map((_, i) => `[${i}:v]fps=${FPS},scale=${W}:${H},setsar=1,format=yuv420p,trim=duration=${SHOTS[i].len},setpts=PTS-STARTPTS[v${i}]`);
  let last = 'v0', len = SHOTS[0].len;
  for (let i = 1; i < files.length; i++) {
    const out = i === files.length - 1 ? 'vout' : `x${i}`;
    chains.push(`[${last}][v${i}]xfade=transition=fade:duration=${XF}:offset=${(len - XF).toFixed(3)}[${out}]`);
    len += SHOTS[i].len - XF; last = out;
  }
  const silent = path.join(OUT, 'trailer-60s-silent.mp4');
  const withAudio = path.join(OUT, 'trailer-60s.mp4');
  await ffmpeg([...inputs, '-filter_complex', chains.join(';'), '-map', '[vout]', '-c:v', 'libx264', '-preset', 'slow', '-crf', '18',
    '-pix_fmt', 'yuv420p', '-r', String(FPS), '-movflags', '+faststart', silent]);
  await ffmpeg(['-i', silent, '-i', music, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', withAudio]);
  console.log('trailer', withAudio, `${len.toFixed(1)} s`);
}

if (import.meta.url.endsWith(path.basename(process.argv[1] || ''))) {
  const what = process.argv[2] || 'all';
  if (what === 'music') await makeMusic(path.join(OUT, 'trailer-music.wav'));
  else {
    if (what === 'all') for (const s of SHOTS) { console.log('shot', s.id); await recordShot(s); }
    else if (what === 'shot') for (const id of process.argv.slice(3)) await recordShot(SHOTS.find((s) => s.id === id));
    if (what !== 'shot') await assemble();
  }
  await closeBrowser();
}
