// App shell: top bar, side panel, 3D stage, player bar, dialogs and hotkeys.
// Each screen (learn, play, mycube, algorithms, community) renders into the side panel.
import './styles.css';
import { h, clear, toast } from '../libs/ui/dom.js';
import { CubeController } from '../libs/ui/cubeController.js';
import { Player } from '../libs/ui/player.js';
import { loopIcon } from '../libs/ui/icons.js';
import { apply as applyTheme, getSettings, setSettings, onSettings, palette, resolvedMode, ACCENTS } from '../libs/ui/theme.js';
import { describeMove, parseMoves } from '../libs/cube/notation.js';
import { solvedState, applyMoves } from '../libs/cube/cube.js';
import { bindHotkeys } from '../libs/ui/hotkeys.js';
import { initSound, setSound, playTurn, playSolved } from '../libs/ui/sound.js';
import { isSolved } from '../libs/cube/cube.js';
import { load as loadPref, save as savePref } from '../libs/ui/storage.js';
import { openSettings, openHelp } from './dialogs.js';
import learn from './learn.js';
import play from './play.js';
import mycube from './mycube.js';
import algorithms from './algorithms.js';
import community from './community.js';
import build from './build.js';
import leaderboard from './leaderboard.js';
import { refreshAccount } from '../libs/ui/account.js';
import { assetUrl } from '../libs/ui/env.js';

const SCREENS = [learn, play, build, mycube, algorithms, community, leaderboard];

applyTheme();
const app = document.getElementById('app');
const tabs = h('nav', { class: 'tabs', role: 'tablist', 'aria-label': 'Screens' });
const themeBtn = h('button', { class: 'btn ghost icon', title: 'Toggle dark / light (T)', 'aria-label': 'Toggle dark or light mode', onclick: () => toggleTheme() });
const soundBtn = h('button', { class: 'btn ghost icon', title: 'Sound on / off', 'aria-label': 'Sound on or off', onclick: () => setSettings({ sound: !getSettings().sound }) });
// Hide the side panel for a bigger cube (P). Remembered between visits.
const panelBtn = h('button', { class: 'btn ghost icon', title: 'Hide / show the panel (P)', 'aria-label': 'Hide or show the panel', onclick: () => togglePanel() });
// Full screen for the whole app. No hotkey: F is a face turn, and F11 already
// does this in the browser. Hidden where full screen isn't allowed (e.g. an
// iframe without allowfullscreen).
const fsEnabled = document.fullscreenEnabled || document.webkitFullscreenEnabled;
const fsBtn = h('button', { class: 'btn ghost icon', title: 'Full screen', 'aria-label': 'Full screen', 'aria-pressed': 'false', hidden: !fsEnabled, onclick: () => toggleFullscreen() }, '⛶');
function toggleFullscreen() {
  const d = document;
  const on = d.fullscreenElement || d.webkitFullscreenElement;
  const p = on ? (d.exitFullscreen || d.webkitExitFullscreen).call(d)
    : (d.documentElement.requestFullscreen || d.documentElement.webkitRequestFullscreen).call(d.documentElement);
  Promise.resolve(p).catch(() => toast('Full screen is not available here', 'bad'));
}
for (const ev of ['fullscreenchange', 'webkitfullscreenchange']) {
  document.addEventListener(ev, () => {
    const on = !!(document.fullscreenElement || document.webkitFullscreenElement);
    fsBtn.setAttribute('aria-pressed', String(on));
    fsBtn.title = on ? 'Exit full screen (Esc)' : 'Full screen';
  });
}
const top = h('header', { class: 'topbar' },
  h('div', { class: 'brand' }, h('img', { src: assetUrl('favicon.svg'), alt: '' }), h('span', {}, 'Rubix Interactive')),
  tabs,
  h('div', { class: 'top-actions' },
    panelBtn,
    fsBtn,
    soundBtn,
    themeBtn,
    h('button', { class: 'btn ghost icon', title: 'Settings', 'aria-label': 'Settings', onclick: () => openSettings() }, '⚙'),
    h('button', { class: 'btn ghost icon', title: 'Keys & help (?)', 'aria-label': 'Help', onclick: () => openHelp() }, '?'),
  ));
const side = h('aside', { class: 'side', 'aria-label': 'Panel' });
const viewport = h('div', { class: 'viewport' });
const nowCard = h('div', { class: 'now', hidden: true, 'aria-live': 'polite' });
const hud = h('div', { class: 'corner-hud' });
const movepad = h('div', { class: 'movepad', hidden: true });
// How to get around the 3D view. Shown on the first visit, then from the 🖱 button.
const coarse = window.matchMedia?.('(pointer: coarse)').matches;
const controlsCard = h('div', { class: 'controls-card', role: 'dialog', 'aria-label': 'How to use the cube', hidden: true },
  h('div', { class: 'section-title' }, h('h3', {}, 'How to use the cube'), h('button', { class: 'btn ghost icon small', 'aria-label': 'Close', onclick: () => showControls(false) }, '✕')),
  h('ul', {},
    h('li', {}, h('b', {}, 'Look around: '), coarse ? 'drag the empty space around the cube with one finger.' : 'drag the empty space around the cube. It turns freely, even upside down.'),
    h('li', {}, h('b', {}, 'Turn a layer: '), coarse ? 'put your finger on a sticker and swipe the way the layer should go.' : 'press on a sticker and drag the way the layer should go.'),
    h('li', {}, h('b', {}, 'Zoom: '), coarse ? 'pinch with two fingers.' : 'scroll the mouse wheel (or pinch on a trackpad).'),
    h('li', {}, h('b', {}, 'Reset the view: '), 'the ⌖ button below, or the V key.'),
    h('li', {}, h('b', {}, 'Keys: '), h('kbd', {}, 'U'), ' ', h('kbd', {}, 'D'), ' ', h('kbd', {}, 'L'), ' ', h('kbd', {}, 'R'), ' ', h('kbd', {}, 'F'), ' ', h('kbd', {}, 'B'), ' turn a face, ', h('kbd', {}, 'Shift'), ' the other way, ', h('kbd', {}, '2'), ' first for a half turn, ', h('kbd', {}, 'X'), ' ', h('kbd', {}, 'Y'), ' ', h('kbd', {}, 'Z'), ' turn the whole cube.'),
    h('li', {}, h('b', {}, 'Buttons instead: '), 'the ⌨ button below shows a move pad.'),
    h('li', {}, h('b', {}, 'While a guide plays, '), 'dragging only looks around, so you can\'t knock it off track.')),
  h('button', { class: 'btn primary small', onclick: () => showControls(false) }, 'Got it'));
const controlsBtn = h('button', { class: 'btn icon controls-btn', title: 'How to use the cube', 'aria-label': 'How to use the cube', onclick: () => showControls(controlsCard.hidden) }, '🖱');
function showControls(on) { controlsCard.hidden = !on; savePref('seenControls', true); }
const playerbar = h('div', { class: 'playerbar' });
const stage = h('section', { class: 'stage' }, h('div', { style: { position: 'relative', minHeight: 0 } }, viewport, nowCard, hud, movepad, controlsCard, controlsBtn), playerbar);
if (!loadPref('seenControls', false)) controlsCard.hidden = false;
stage.firstChild.style.display = 'grid';
viewport.style.position = 'absolute'; viewport.style.inset = '0';
const layout = h('main', { class: 'layout' }, side, stage);
app.append(top, layout);
function togglePanel(show = layout.classList.contains('panel-hidden')) {
  layout.classList.toggle('panel-hidden', !show);
  panelBtn.textContent = show ? '◧' : '▣';
  panelBtn.setAttribute('aria-pressed', String(!show));
  savePref('panelHidden', !show);
}
togglePanel(!loadPref('panelHidden', false));

const ctrl = new CubeController(viewport);
const player = new Player(ctrl);
ctrl.lockTurns = () => player.playing;
ctrl.view.setPalette(palette());
ctrl.speed = getSettings().speed;
player.gap = getSettings().pause;
initSound();
setSound({ on: getSettings().sound, vol: getSettings().volume });
const updateSoundBtn = () => { soundBtn.textContent = getSettings().sound ? '🔊' : '🔇'; };
updateSoundBtn();
// Pieces that just moved get an outline in the accent color; Loop can repeat one stage.
const applyLearnPrefs = (s) => {
  ctrl.view.setRecentStyle(s.recent, (ACCENTS[s.accent] || ACCENTS.ocean).color);
  player.loopScope = s.loopScope;
  drawLoop();
};
onSettings((s) => { applyLearnPrefs(s); setSound({ on: s.sound, vol: s.volume }); updateSoundBtn(); ctrl.view.setPalette(palette()); ctrl.speed = s.speed; player.gap = s.pause; speedInput.value = s.speed; speedLabel.textContent = s.speed + '×'; pauseSel.value = String(s.pause); updateThemeBtn(); });

function toggleTheme() { setSettings({ mode: resolvedMode() === 'dark' ? 'light' : 'dark' }); }
function updateThemeBtn() { themeBtn.textContent = resolvedMode() === 'dark' ? '☀' : '☾'; }
updateThemeBtn();

// ---------------------------------------------------------------- player bar
const btn = (label, title, onclick, cls = 'btn icon') => h('button', { class: cls, title, 'aria-label': title, onclick }, label);
const playBtn = btn('▶', 'Play / pause (Space)', () => player.toggle(), 'btn primary icon');
// Loop: the button turns it on/off; hovering it (or focusing it on touch) opens
// a small menu of what it repeats, each with its own icon. The button shows the
// icon of the mode in use, so you can tell at a glance what is looping.
const LOOP_MODES = [
  ['step', 'step', 'This step', 'Repeat just the step you are on'],
  ['stage', 'stage', 'This stage', 'Repeat the stage you are on, e.g. Middle layer'],
  ['all', 'all', 'Whole solve', 'Repeat everything from the start'],
];
const loopBtn = btn('🔁', 'Loop', () => {
  player.loop = !player.loop;
  if (!player.loop) player.loopScope = getSettings().loopScope; // undo a step card's one-off "loop this step"
  player.emit(); // the guide panel shows which step is looping
});
const loopItems = LOOP_MODES.map(([id, icon, name, tip]) => h('button', {
  class: 'loop-item', role: 'menuitemradio', title: tip,
  onclick: () => { setSettings({ loopScope: id }); player.loopScope = id; player.loop = true; player.emit(); loopBtn.focus(); },
}, loopIcon(icon), h('span', {}, name)));
const loopWrap = h('div', { class: 'loop-wrap' }, loopBtn, h('div', { class: 'loop-menu', role: 'menu', 'aria-label': 'What Loop repeats' }, h('div', { class: 'loop-head muted small' }, 'Loop repeats'), loopItems));
function drawLoop() {
  const m = LOOP_MODES.find((x) => x[0] === player.loopScope) || LOOP_MODES[1];
  loopBtn.replaceChildren(loopIcon(m[1]));
  loopBtn.title = loopBtn.ariaLabel = `Loop: ${m[2].toLowerCase()} (${player.loop ? 'on' : 'off'})`;
  loopBtn.classList.toggle('active', player.loop);
  loopItems.forEach((b, i) => { const on = LOOP_MODES[i][0] === m[0]; b.classList.toggle('active', on); b.setAttribute('aria-checked', String(on)); });
}
player.on(drawLoop);
applyLearnPrefs(getSettings());
const scrub = h('input', { type: 'range', min: 0, max: 0, value: 0, 'aria-label': 'Position in solve', oninput: () => player.goto(+scrub.value) });
const countEl = h('span', { class: 'count' }, '0 / 0');
const speedInput = h('input', { type: 'range', min: 0.25, max: 3, step: 0.25, value: getSettings().speed, 'aria-label': 'Speed', oninput: () => setSettings({ speed: +speedInput.value }) });
const speedLabel = h('span', {}, getSettings().speed + '×');
const PAUSES = [[0, 'none'], [150, '0.15 s'], [300, '0.3 s'], [600, '0.6 s'], [1000, '1 s'], [2000, '2 s']];
const pauseSel = h('select', { 'aria-label': 'Pause between moves', title: 'Pause between moves', onchange: () => setSettings({ pause: +pauseSel.value }) },
  PAUSES.map(([v, l]) => h('option', { value: v, selected: v === getSettings().pause }, l)));
// Face names on the cube (Front F, Back B, ...): saved, and K toggles them too.
const labelsBtn = btn('', 'Show face names: Front, Back, Left, Right, Top, Down (K)', () => setSettings({ faceLabels: !getSettings().faceLabels }));
labelsBtn.append(h('span', { class: 'labels-icon' }, 'F'));
const drawLabels = (s) => { ctrl.view.setFaceLabels(s.faceLabels); labelsBtn.classList.toggle('active', s.faceLabels); labelsBtn.setAttribute('aria-pressed', String(s.faceLabels)); };
drawLabels(getSettings());
onSettings(drawLabels);
const padBtn = btn('⌨', 'Show move buttons (for touch)', () => { movepad.hidden = !movepad.hidden; padBtn.classList.toggle('active', !movepad.hidden); });
playerbar.append(
  btn('⟲', 'Restart (Home)', () => player.goto(0)),
  btn('⏮', 'Previous move (←)', () => player.prev()),
  playBtn,
  btn('⏭', 'Next move (→)', () => player.next()),
  btn('⏩', 'Play this step (↓)', () => player.nextStep()),
  loopWrap,
  h('div', { class: 'progress' }, scrub, countEl),
  h('label', { class: 'speed', title: 'How fast each turn animates ([ and ])' }, 'Turn', speedInput, speedLabel),
  h('label', { class: 'speed' }, 'Pause', pauseSel),
  btn('⌖', 'Reset view (V)', () => ctrl.view.resetCamera()),
  labelsBtn,
  padBtn,
);
player.on(() => {
  playBtn.textContent = player.playing ? '❚❚' : '▶';
  scrub.max = player.moves.length; scrub.value = player.index;
  countEl.textContent = `${player.index} / ${player.moves.length}`;
  updateNow();
});

// Hand turns can take the cube off the guide: refresh the card once the
// controller is at rest (it is still "running" while it emits the move).
ctrl.on((ev) => { if (ev.type === 'move' || ev.type === 'set') setTimeout(updateNow, 0); });

// Sound: a click for every turn (softer for the guide), a chime when your own turn solves the cube.
let wasSolved = true;
ctrl.on((ev) => {
  if (ev.type === 'turn') playTurn({ half: ev.tok.endsWith('2'), soft: ev.source === 'player' });
  else if (ev.type === 'set') wasSolved = isSolved(ev.state);
  else if (ev.type === 'move') {
    const now = isSolved(ev.state);
    if (now && !wasSolved && (ev.source === 'user' || player.done)) playSolved();
    wasSolved = now;
  }
});

// Current move card: the next move in plain words.
function updateNow() {
  if (player.loaded && !player.playing && player.offPlan) {
    nowCard.hidden = false; ctrl.view.highlight([]);
    clear(nowCard).append(h('div', { class: 'big' }, '!'), h('div', {},
      h('div', { class: 'what' }, 'The cube was turned off the guide'),
      h('div', { class: 'where' }, 'Press ▶ or → to put it back and continue, or G to plan again from here')));
    return;
  }
  if (!player.loaded || player.done) {
    nowCard.hidden = true; ctrl.view.highlight([]);
    if (player.loaded && player.done) { nowCard.hidden = false; clear(nowCard).append(h('div', { class: 'big' }, '✓'), h('div', {}, h('div', { class: 'what' }, 'Done'), h('div', { class: 'where' }, player.title || ''))); }
    return;
  }
  const { tok, step } = player.moves[player.index];
  const d = describeMove(tok);
  nowCard.hidden = false;
  clear(nowCard).append(
    h('div', { class: 'big' }, tok),
    h('div', { class: 'arrow', 'aria-hidden': 'true' }, d.arrow),
    h('div', {}, h('div', { class: 'what' }, d.title), h('div', { class: 'where' }, player.steps[step]?.title || '')),
  );
  if (getSettings().hints && !player.playing) ctrl.view.highlight(ctrl.view.layerFacelets(tok)); else ctrl.view.highlight([]);
}

// Move pad for touch screens.
for (const f of ['U', 'D', 'L', 'R', 'F', 'B', "U'", "D'", "L'", "R'", "F'", "B'", 'M', "M'", 'x', 'y', 'z', '⟲']) {
  movepad.append(h('button', { onclick: () => { player.pause(); f === '⟲' ? ctrl.undo() : ctrl.move(f, 'user'); }, title: f === '⟲' ? 'Undo' : describeMove(f).title }, f === '⟲' ? '↶' : f));
}

// ---------------------------------------------------------------- screens
let current = null;
const ctx = { ctrl, player, side, hud, toast, go, nowCard };
function go(id, arg) {
  const next = SCREENS.find((s) => s.id === id) || SCREENS[0];
  if (current?.unmount) current.unmount();
  current = next;
  clear(side); clear(hud);
  for (const b of tabs.children) b.setAttribute('aria-selected', String(b.dataset.id === next.id));
  if (arg?.fromTab) togglePanel(true); // picking a tab means you want to see it
  if (history.replaceState) history.replaceState(null, '', '#' + next.id + (arg?.hash ? '&' + arg.hash : ''));
  next.mount(ctx, side, arg);
}
for (const s of SCREENS) {
  tabs.append(h('button', { role: 'tab', 'data-id': s.id, onclick: () => go(s.id, { fromTab: true }) }, s.title));
}

window.addEventListener("hashchange", () => {
  const id = (location.hash.slice(1).match(/^\w+/) || [])[0];
  if (id && id !== current?.id && SCREENS.some((s) => s.id === id)) go(id, { id: new URLSearchParams(location.hash.slice(1).replace(/^(\w+)&?/, '')).get('id') });
});

bindHotkeys({ ctrl, player, toggleTheme, togglePanel: () => togglePanel(), openHelp, screen: () => current });
refreshAccount(); // drop a saved itch.io session the server no longer knows

// Deep links: #play&s=<scramble>&m=<moves>  or  #community&id=12
const hash = new URLSearchParams(location.hash.slice(1).replace(/^(\w+)&?/, ''));
const first = (location.hash.slice(1).match(/^\w+/) || ['learn'])[0];
if (hash.get('s') || hash.get('m')) {
  try {
    const scramble = parseMoves(hash.get('s') || '');
    const moves = parseMoves(hash.get('m') || '');
    go('play');
    player.load({ start: applyMoves(solvedState(), scramble), steps: [{ title: 'Shared solve', moves }], title: 'Shared solve' });
  } catch (e) { toast('That link has moves I could not read', 'bad'); go('learn'); }
} else {
  go(first, { id: hash.get('id') });
}
