// Recorded scenes shared by the feature GIFs (gifs.mjs) and the trailer (trailer.mjs).
// Each scene is a function of options returning { hash, storage, settings, css, actions }.
// Actions run on record()'s virtual timeline (see capture.mjs); function actions get
// ctx = { page, advance(ms), tick(), typeMoves(str, gap) }.
// Positions on the cube are fractions of the 3D viewport's height from its center,
// measured on the default camera, so they work at any window size.
import { inverse } from './moves.mjs';
import { applyMoves, solvedState, stateColors } from '../../../libs/cube/cube.js';

/** Viewport geometry: p(fx, fy) -> page pixel at center + (fx, fy) * height. */
export async function geo(page) {
  const r = await page.locator('.viewport').boundingBox();
  const cx = r.x + r.width / 2, cy = r.y + r.height / 2, H = r.height;
  return { cx, cy, H, p: (fx, fy) => [cx + fx * H, cy + fy * H] };
}

// Sticker spots on the default view (solved orientation: U top, F front-left, R front-right).
const SPOT = {
  frontCenter: [-0.169, 0.103], frontTopMid: [-0.165, -0.045], frontRightCol: [-0.04, 0.12],
  topCenter: [0, -0.257], rightCenter: [0.226, 0.062], empty: [-0.62, 0.0], emptyR: [0.62, 0.3],
};

const sleepTicks = (ms) => ({ wait: ms });
const clickBtn = (name, exact = true) => async ({ page }) => { await page.getByRole('button', { name, exact }).first().click(); };

// ---------------------------------------------------------------- scenes

/** Learn: scramble, get a guide, play it back with the stage list and the move card. */
export function learnScene({ method = 'beginner', length = 10000 } = {}) {
  return {
    hash: 'learn',
    block: ['**/api/compete/ticket**'], // plain (unranked) scramble: no "not ranked" toast
    storage: { method, learnMode: 'watch' },
    settings: { speed: 2, pause: 150 },
    actions: [sleepTicks(400), { key: 'n' }, sleepTicks(1300), { key: 'g' }, { waitFor: '.stage-card', timeout: 40000 }, sleepTicks(500),
      { key: 'Space' }, sleepTicks(length)],
  };
}

/** Turn and look: sticker drags turn layers, drag empty space to flip the view, zoom, then the controls card. */
export function lookScene({ showCard = true } = {}) {
  return {
    hash: 'play',
    storage: { inspection: false, lastScramble: [] },
    settings: { speed: 1.25 },
    actions: [
      sleepTicks(500),
      async (c) => { const g = await geo(c.page); const a = g.p(...SPOT.frontTopMid); const b = g.p(SPOT.frontTopMid[0] - 0.22, SPOT.frontTopMid[1] + 0.07); c.drag = g; await dragOver(c, a, b, 450); await c.advance(550); },
      async (c) => { const g = c.drag; const a = g.p(...SPOT.frontRightCol); const b = g.p(SPOT.frontRightCol[0] + 0.01, SPOT.frontRightCol[1] - 0.25); await dragOver(c, a, b, 450); await c.advance(550); },
      async (c) => { const g = c.drag; await dragOver(c, g.p(...SPOT.empty), g.p(SPOT.empty[0] + 0.05, SPOT.empty[1] + 0.85), 1300); await c.advance(400); },
      async (c) => { const g = c.drag; await dragOver(c, g.p(...SPOT.emptyR), g.p(SPOT.emptyR[0] - 0.5, SPOT.emptyR[1]), 1000); await c.advance(300); },
      async (c) => { const g = c.drag; await c.page.mouse.move(g.cx, g.cy); await zoom(c, -300, 700); await c.advance(300); await zoom(c, 300, 700); },
      { key: 'v' }, sleepTicks(700),
      ...(showCard ? [async (c) => { await c.page.addStyleTag({ content: '.controls-card { display: block !important; } .controls-card[hidden] { display: none !important; }' }); await c.page.locator('.controls-btn').click(); await c.advance(2600); }] : []),
    ],
  };
}

async function dragOver(c, [x1, y1], [x2, y2], ms) {
  const { page } = c; const n = Math.max(2, Math.round((ms * c.fps) / 1000));
  await page.mouse.move(x1, y1); await page.mouse.down(); await c.tick();
  for (let i = 1; i <= n; i++) {
    const e = 0.5 - Math.cos((Math.PI * i) / n) / 2;
    await page.mouse.move(x1 + (x2 - x1) * e, y1 + (y2 - y1) * e, { steps: 2 }); await c.tick();
  }
  await page.mouse.up(); await c.tick();
}

async function zoom(c, delta, ms) {
  const n = Math.max(1, Math.round((ms * c.fps) / 1000));
  for (let i = 0; i < n; i++) { await c.page.mouse.wheel(0, delta / n); await c.tick(); }
}

// A real scrambled cube for My cube: all painted except a few front stickers.
const MYCUBE_SCRAMBLE = "R U F' L2 D B R' U2 F L' D2 B'";
const MISSING = [18, 20, 24, 11]; // F1 F3 F7 R3
const NAMES = { U: 'Yellow', D: 'White', F: 'Green', B: 'Blue', R: 'Orange', L: 'Red' };
const LABEL = (i) => `${'URFDLB'[Math.floor(i / 9)]}${(i % 9) + 1}:`;

/** My cube: paint the last few stickers, check, then get guided from it. */
export function myCubeScene({ tail = 3500 } = {}) {
  const colors = stateColors(applyMoves(solvedState(), MYCUBE_SCRAMBLE.split(' ')));
  const paint = colors.slice(); for (const i of MISSING) paint[i] = 'X';
  const paintOne = (i) => async (c) => {
    await c.page.locator(`.palette button[aria-label="${NAMES[colors[i]]}"]`).click(); await c.advance(450);
    await c.page.locator(`.net button[aria-label^="${LABEL(i)}"]`).click(); await c.advance(650);
  };
  return {
    hash: 'mycube',
    storage: { paint, method: 'beginner', learnMode: 'watch' },
    settings: { speed: 2, pause: 150 },
    actions: [sleepTicks(600), ...MISSING.map(paintOne), clickBtn('Check'), sleepTicks(900),
      clickBtn('Use this cube & guide me', false), sleepTicks(900), { key: 'g' }, { waitFor: '.stage-card', timeout: 40000 }, sleepTicks(400), { key: 'Space' }, sleepTicks(tail)],
  };
}

// Build: a short real solve split into named segments. The scramble is its inverse.
export const BUILD_SEGMENTS = [["D R' D' F2"], ["U R U' R'"], ["R U R' U R U2 R'"]];
export function buildScene({ gap = 330, tail = 2500 } = {}) {
  const solution = BUILD_SEGMENTS.map((s) => s[0]).join(' ');
  return {
    hash: 'build',
    storage: { build: null },
    settings: { speed: 2.5, pause: 100 },
    actions: [sleepTicks(500),
      { fill: 'input[aria-label="Scramble"]', value: inverse(solution) }, sleepTicks(500), clickBtn('Use'), sleepTicks(1200),
      ...BUILD_SEGMENTS.flatMap(([m], i) => [
        ...(i ? [clickBtn('+ Next segment'), sleepTicks(500)] : []),
        async (c) => { await c.typeMoves(m, gap); await c.advance(450); },
      ]),
      sleepTicks(tail)],
  };
}

/** Algorithms: name your own moves, save, watch it. */
export function myAlgsScene({ tail = 2500 } = {}) {
  const now = Date.now();
  return {
    hash: 'algorithms',
    storage: { algSet: 'mine', myAlgs: [
      { id: 'a-sample-1', name: 'Sune', moves: "R U R' U R U2 R'", note: 'Yellow fish', category: 'oll', at: now - 86400000 },
      { id: 'a-sample-2', name: 'Sledgehammer', moves: "R' F R F'", note: '', category: 'other', at: now - 172800000 },
    ] },
    settings: { speed: 2, pause: 120 },
    actions: [sleepTicks(500),
      async (c) => { await typeText(c, 'input[aria-label="Algorithm name"]', 'My right trigger'); await typeText(c, 'input[aria-label="Moves"]', "R U R' U'"); await c.advance(300); await c.page.keyboard.press('Enter'); await c.advance(900); },
      async ({ page }) => { await page.getByRole('button', { name: /Watch/ }).first().click(); }, sleepTicks(tail)],
  };
}

async function typeText(c, sel, text) {
  const loc = c.page.locator(sel).first(); await loc.click();
  for (const ch of text) { await c.page.keyboard.type(ch); await c.tick(); }
}

/** Ranked Free play solve, post the time, then the Leaderboard tab. */
export function rankedScene({ gap = 210, tail = 3000 } = {}) {
  return {
    hash: 'play',
    storage: { inspection: false, lastScramble: [], clientId: 'media-sample-player-0001' },
    settings: { speed: 3, pause: 0, rankedPost: 'ask' },
    actions: [sleepTicks(500), clickBtn('🔀 Scramble', false),
      { waitFor: '.side .mono:has-text("Ranked")', timeout: 15000 }, sleepTicks(1200),
      async (c) => {
        const text = await c.page.locator('.side .mono', { hasText: 'Ranked' }).first().innerText();
        const scramble = text.split('Scramble:')[1].trim();
        await c.typeMoves(inverse(scramble), gap);
      },
      { waitFor: 'dialog[open]', timeout: 15000 }, sleepTicks(1300),
      async ({ page }) => { await page.locator('dialog[open]').getByRole('button', { name: 'Post', exact: true }).click(); },
      sleepTicks(1800),
      async ({ page }) => { await page.locator('.tabs button[data-id="leaderboard"]').click(); },
      { waitFor: '.board', timeout: 10000 }, sleepTicks(tail)],
  };
}

/** Hero: the cube alone, turning (UI hidden). */
export function heroScene() {
  return {
    hash: 'play', clean: true,
    storage: { inspection: false, lastScramble: [] },
    settings: { speed: 1.1, pause: 0 },
    actions: [sleepTicks(300), { keys: "R U R' U' F2 L D' B", gap: 560 }],
  };
}
