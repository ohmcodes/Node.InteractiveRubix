// Settings and help dialogs.
import { h, clear } from '../libs/ui/dom.js';
import { getSettings, setSettings, ACCENTS, CUBE_SCHEMES } from '../libs/ui/theme.js';
import { HOTKEYS } from '../libs/ui/hotkeys.js';

function dialog(title, body) {
  const dlg = h('dialog', { 'aria-label': title },
    h('div', { class: 'dlg-head' }, h('h2', {}, title), h('button', { class: 'btn ghost icon', 'aria-label': 'Close', onclick: () => dlg.close() }, '✕')),
    h('div', { class: 'dlg-body' }, body));
  dlg.addEventListener('close', () => dlg.remove());
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
  document.body.append(dlg);
  dlg.showModal();
  return dlg;
}

const seg = (options, value, onPick) => {
  const el = h('div', { class: 'seg', role: 'group' });
  const draw = (v) => { clear(el); for (const [id, label] of options) el.append(h('button', { 'aria-pressed': String(id === v), onclick: () => { onPick(id); draw(id); } }, label)); };
  draw(value);
  return el;
};

export function openSettings() {
  const s = getSettings();
  const swatches = h('div', { class: 'swatches' });
  const drawSw = () => {
    clear(swatches);
    for (const [id, a] of Object.entries(ACCENTS)) {
      swatches.append(h('button', { title: a.name, 'aria-label': a.name, 'aria-pressed': String(getSettings().accent === id), style: { background: a.color }, onclick: () => { setSettings({ accent: id }); drawSw(); } }));
    }
  };
  drawSw();
  const scheme = h('select', { onchange: () => setSettings({ scheme: scheme.value }) },
    Object.entries(CUBE_SCHEMES).map(([id, c]) => h('option', { value: id, selected: s.scheme === id }, c.name)));
  const name = h('input', { type: 'text', maxlength: 32, value: s.name, placeholder: 'Shown on community solves', oninput: () => setSettings({ name: name.value.trim() }) });
  const hints = h('input', { type: 'checkbox', checked: s.hints, onchange: () => setSettings({ hints: hints.checked }) });
  const ranked = h('select', { onchange: () => setSettings({ rankedPost: ranked.value }) },
    [['ask', 'Ask each time'], ['always', 'Always post'], ['never', 'Never post']].map(([v, n]) => h('option', { value: v, selected: (s.rankedPost || 'ask') === v }, n)));
  const recent = h('input', { type: 'checkbox', checked: s.recent, onchange: () => setSettings({ recent: recent.checked }) });
  const loopScope = h('select', { onchange: () => setSettings({ loopScope: loopScope.value }) },
    [['step', 'The current step'], ['stage', 'The current stage'], ['all', 'The whole solve']].map(([v, n]) => h('option', { value: v, selected: (s.loopScope || 'stage') === v }, n)));
  const sound = h('input', { type: 'checkbox', checked: s.sound, onchange: () => setSettings({ sound: sound.checked }) });
  const volOut = h('span', { class: 'muted small' }, Math.round(s.volume * 100) + '%');
  const vol = h('input', { type: 'range', style: { width: '100%' }, min: 0, max: 1, step: 0.05, value: s.volume, oninput: () => { setSettings({ volume: +vol.value }); volOut.textContent = Math.round(vol.value * 100) + '%'; } });
  const speedOut = h('span', { class: 'muted small' }, s.speed + '×');
  const speed = h('input', { type: 'range', style: { width: '100%' }, min: 0.25, max: 3, step: 0.25, value: s.speed, oninput: () => { setSettings({ speed: +speed.value }); speedOut.textContent = speed.value + '×'; } });
  const pauseOut = h('span', { class: 'muted small' }, (s.pause / 1000).toFixed(2) + ' s');
  const pause = h('input', { type: 'range', style: { width: '100%' }, min: 0, max: 2000, step: 50, value: s.pause, oninput: () => { setSettings({ pause: +pause.value }); pauseOut.textContent = (pause.value / 1000).toFixed(2) + ' s'; } });
  dialog('Settings', [
    h('div', { class: 'field' }, h('span', {}, 'Theme'), seg([['system', 'System'], ['dark', 'Dark'], ['light', 'Light']], s.mode, (mode) => setSettings({ mode }))),
    h('div', { class: 'field' }, h('span', {}, 'Accent'), swatches),
    h('label', { class: 'field' }, h('span', {}, 'Cube colors'), scheme),
    h('label', { class: 'field' }, h('span', {}, 'Your display name (guest)'), name),
    h('label', { class: 'field' }, h('span', {}, 'Post ranked times to the leaderboard'), ranked),
    h('label', { class: 'field' }, h('span', {}, 'Turn speed (lower is slower)'), h('div', { class: 'row' }, h('div', { class: 'grow' }, speed), speedOut)),
    h('label', { class: 'field' }, h('span', {}, 'Pause between moves when playing'), h('div', { class: 'row' }, h('div', { class: 'grow' }, pause), pauseOut)),
    h('label', { class: 'row' }, hints, 'Highlight the layer for the next move'),
    h('label', { class: 'row' }, recent, 'Outline the pieces that just moved'),
    h('label', { class: 'field' }, h('span', {}, 'Loop (🔁) in a guide repeats'), loopScope),
    h('label', { class: 'row' }, sound, 'Sound effects for turns and solves'),
    h('label', { class: 'field' }, h('span', {}, 'Volume'), h('div', { class: 'row' }, h('div', { class: 'grow' }, vol), volOut)),
  ]);
}

export function openHelp() {
  dialog('Keys & help', [
    h('p', { class: 'muted' }, 'Drag a sticker to turn its layer. Drag the background (or one finger on a phone) to look around; pinch or scroll to zoom. The 🖱 button over the cube shows these controls again.'),
    h('div', { class: 'keys' }, HOTKEYS.flatMap(([k, d]) => [h('div', {}, ...k.split(' / ').flatMap((x, i) => [i ? ' / ' : '', h('kbd', {}, x)])), h('div', {}, d)])),
    h('p', { class: 'muted small' }, 'Notation: R = right face clockwise as you look at it. A \' (prime) means counter-clockwise, 2 means a half turn. M follows L, E follows D, S follows F. x, y, z turn the whole cube like R, U, F.'),
  ]);
}
