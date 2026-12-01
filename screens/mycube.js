// My Cube: paint your real cube's colors (on the 3D cube or the flat net),
// check that it's a real position, then get guided from it.
import { h, clear, toast } from '../libs/ui/dom.js';
import { stateColors, FACES } from '../libs/cube/cube.js';
import { stateFromColors } from '../libs/cube/validate.js';
import { palette } from '../libs/ui/theme.js';
import { load, save } from '../libs/ui/storage.js';

const NAMES = { U: 'Yellow', D: 'White', F: 'Green', B: 'Blue', R: 'Orange', L: 'Red', X: 'Eraser' };
// Net layout rows (face or gap), 4 columns of 3x3 blocks.
const NET = [[null, 'U', null, null], ['L', 'F', 'R', 'B'], [null, 'D', null, null]];
const CENTERS = new Set([4, 13, 22, 31, 40, 49]);

export default {
  id: 'mycube',
  title: 'My cube',
  mount(ctx, side) {
    const { ctrl, player } = ctx;
    player.clear();
    let colors = load('paint', null) || blank();
    let brush = 'U';
    const errors = h('ul', { class: 'errors' });
    const pal = h('div', { class: 'palette', role: 'group', 'aria-label': 'Colors' });
    const net = h('div', { class: 'net', 'aria-label': 'Flat view of the cube' });
    // Saved cubes: named copies of the painted colors, kept in this browser.
    let presets = load('cubePresets', []);
    const presetName = h('input', { type: 'text', maxlength: 40, placeholder: 'Name, e.g. "My cube Monday"', 'aria-label': 'Name for this cube' });
    const presetList = h('div', { class: 'presets' });

    function blank() {
      const c = new Array(54).fill('X');
      FACES.forEach((f, i) => { c[i * 9 + 4] = f; });
      return c;
    }
    function drawPalette() {
      clear(pal);
      for (const f of [...FACES, 'X']) {
        pal.append(h('button', { title: NAMES[f], 'aria-label': NAMES[f], 'aria-pressed': String(brush === f), style: { background: palette()[f] }, onclick: () => { brush = f; drawPalette(); } }, f === 'X' ? '⌫' : ''));
      }
    }
    function drawNet() {
      clear(net);
      for (const row of NET) for (const face of row) {
        if (!face) { net.append(h('div', { class: 'gap' })); continue; }
        const fi = FACES.indexOf(face);
        const box = h('div', { class: 'face', 'aria-label': NAMES[face] + ' center face' });
        for (let k = 0; k < 9; k++) {
          const i = fi * 9 + k;
          box.append(h('button', { class: CENTERS.has(i) ? 'center' : '', style: { background: palette()[colors[i]] }, 'aria-label': `${face}${k + 1}: ${NAMES[colors[i]]}`, onclick: () => paint(i) }));
        }
        net.append(box);
      }
    }
    function paint(i) {
      if (CENTERS.has(i)) { toast('Centers are fixed. Hold your cube with yellow on top and green in front'); return; }
      colors[i] = brush;
      save('paint', colors);
      ctrl.updatePaint(colors);
      drawNet();
      clear(errors);
    }
    function setColors(c) {
      colors = c.slice();
      save('paint', colors);
      ctrl.updatePaint(colors);
      drawNet(); clear(errors);
    }
    function savePreset() {
      const name = presetName.value.trim() || `Cube ${presets.length + 1}`;
      const i = presets.findIndex((p) => p.name === name);
      if (i >= 0 && !confirm(`Replace the saved cube "${name}"?`)) return;
      const entry = { name, colors: colors.slice(), at: Date.now() };
      if (i >= 0) presets[i] = entry; else presets.unshift(entry);
      presets = presets.slice(0, 50);
      save('cubePresets', presets);
      presetName.value = '';
      drawPresets();
      toast(`Saved "${name}"`, 'good');
    }
    function drawPresets() {
      clear(presetList);
      if (!presets.length) { presetList.append(h('div', { class: 'muted small' }, 'No saved cubes yet. Paint one, name it and press Save.')); return; }
      for (const p of presets) {
        const swatch = h('span', { class: 'preset-swatch', 'aria-hidden': 'true' },
          [0, 1, 2, 3, 4, 5, 6, 7, 8].map((k) => h('i', { style: { background: palette()[p.colors[18 + k]] } })));
        presetList.append(h('div', { class: 'preset' },
          swatch,
          h('div', { class: 'grow' }, h('div', {}, p.name), h('div', { class: 'muted small' }, new Date(p.at).toLocaleString())),
          h('button', { class: 'btn small', onclick: () => { setColors(p.colors); toast(`Loaded "${p.name}"`); } }, 'Load'),
          h('button', { class: 'btn ghost small', 'aria-label': `Delete ${p.name}`, title: 'Delete', onclick: () => {
            if (!confirm(`Delete the saved cube "${p.name}"?`)) return;
            presets = presets.filter((q) => q !== p); save('cubePresets', presets); drawPresets();
          } }, '🗑')));
      }
    }
    function check() {
      const r = stateFromColors(colors);
      clear(errors);
      if (!r.ok) { r.errors.forEach((e) => errors.append(h('li', {}, e))); return null; }
      return r.state;
    }

    side.append(
      h('div', { class: 'section-title' }, h('h2', {}, 'Enter your cube')),
      h('p', { class: 'muted', style: { margin: 0 } }, 'Hold your cube with yellow on top and green facing you. Pick a color, then click stickers on the 3D cube or the flat map. Turn the 3D view to reach the back.'),
      pal, net,
      h('div', { class: 'row' },
        h('button', { class: 'btn', onclick: () => setColors(blank()) }, 'Clear'),
        h('button', { class: 'btn', onclick: () => setColors(stateColors(ctrl.state)) }, 'Copy the 3D cube')),
      h('div', { class: 'row' },
        h('button', { class: 'btn', onclick: () => { if (check()) toast('That is a real, solvable cube ✓', 'good'); } }, 'Check'),
        h('button', { class: 'btn primary', onclick: () => {
          const s = check();
          if (!s) return;
          ctrl.stopPaint(); ctrl.setState(s);
          toast('Loaded. Pick a method and press Guide me', 'good');
          ctx.go('learn');
        } }, 'Use this cube & guide me'),
        h('button', { class: 'btn', onclick: () => {
          const s = check();
          if (!s) return;
          ctrl.stopPaint();
          ctx.go('build', { state: s });
        } }, '🧩 Build my own solution')),
      errors,
      h('div', { class: 'card' },
        h('div', { class: 'section-title' }, h('h3', {}, 'Saved cubes'), h('span', { class: 'muted small' }, 'kept in this browser')),
        h('div', { class: 'row' }, h('div', { class: 'grow' }, presetName), h('button', { class: 'btn primary', onclick: () => savePreset() }, 'Save')),
        presetList),
    );
    ctrl.startPaint(colors, paint);
    drawPalette(); drawNet(); drawPresets();
    this.onKey = () => false;
    this.ownsKey = () => true; // letters don't turn the cube while painting
    this.cleanup = () => ctrl.stopPaint();
  },
  unmount() { this.cleanup?.(); },
};

