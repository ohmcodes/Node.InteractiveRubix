// Algorithm library: every set with a top-view diagram, preview playback,
// practice mode and a "learned" tracker per algorithm.
import { h, clear, toast } from '../libs/ui/dom.js';
import { ALG_SETS, compileAlg } from '../libs/solver/algsets.js';
import { solvedState, applyMoves, isSolved } from '../libs/cube/cube.js';
import { invertMoves } from '../libs/cube/notation.js';
import { palette } from '../libs/ui/theme.js';
import { load, save } from '../libs/ui/storage.js';
import { listMyAlgs, saveMyAlg, deleteMyAlg } from '../libs/ui/myAlgs.js';
import { drillDone } from '../libs/solver/drills.js';
import { parseMoves, formatMoves } from '../libs/cube/notation.js';
import { getTicket, offerRanked, fmtTime } from '../libs/ui/ranked.js';
import { openShareAlg, ALG_CATEGORIES } from './community.js';

const MINE = 'mine';

const NS = 'http://www.w3.org/2000/svg';
const svg = (tag, attrs) => { const el = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v); return el; };

/** Top view of the last layer: U face plus the top row of each side. */
export function caseDiagram(state, { orientationOnly = false } = {}) {
  const pal = palette();
  const color = (i) => {
    const f = 'URFDLB'[Math.floor(state[i] / 9)];
    if (orientationOnly) return f === 'U' ? pal.U : '#4b5060';
    return pal[f];
  };
  const root = svg('svg', { viewBox: '0 0 110 110', role: 'img', 'aria-label': 'Top layer diagram' });
  const cell = 26, off = 16;
  const U = [[0, 1, 2], [3, 4, 5], [6, 7, 8]];
  U.forEach((row, r) => row.forEach((i, c) => root.append(svg('rect', { x: off + c * cell + 1, y: off + r * cell + 1, width: cell - 2, height: cell - 2, rx: 4, fill: color(i), stroke: '#0008' }))));
  const strip = (ids, horizontal, fixed) => ids.forEach((i, k) => {
    const a = off + k * cell + 3;
    root.append(svg('rect', horizontal ? { x: a, y: fixed, width: cell - 6, height: 10, rx: 2, fill: color(i) } : { x: fixed, y: a, width: 10, height: cell - 6, rx: 2, fill: color(i) }));
  });
  strip([47, 46, 45], true, 3);       // back
  strip([18, 19, 20], true, 97);      // front
  strip([36, 37, 38], false, 3);      // left
  strip([11, 10, 9], false, 97);      // right
  return root;
}


export default {
  id: 'algorithms',
  title: 'Algorithms',
  mount(ctx, side) {
    const { ctrl, player, hud } = ctx;
    let setId = load('algSet', 'beginner');
    let learned = new Set(load('learned', []));
    let practice = null;
    const status = h('div', { class: 'status-pill', hidden: true });
    hud.append(status);
    const select = h('select', { 'aria-label': 'Algorithm set', onchange: () => { setId = select.value; save('algSet', setId); editing = null; drawForm(); draw(); } },
      [h('option', { value: MINE, selected: setId === MINE }, '★ My algorithms'),
       ...Object.entries(ALG_SETS).map(([id, s]) => h('option', { value: id, selected: id === setId }, s.title))]);
    if (setId !== MINE && !ALG_SETS[setId]) setId = 'beginner';
    const form = h('div');
    let editing = null; // id of the algorithm in the form, or null for a new one
    const desc = h('p', { class: 'muted', style: { margin: 0 } });
    const prog = h('div', { class: 'progressbar' }, h('div'));
    const progText = h('span', { class: 'muted small' });
    const grid = h('div', { class: 'alg-grid' });
    const drillBtn = h('button', { class: 'btn primary', onclick: () => rankedDrill() }, '🏁 Ranked drill');
    let drillReq = 0, clockRaf = 0;
    side.append(
      h('div', { class: 'section-title' }, h('h2', {}, 'Algorithm library'), progText),
      h('label', { class: 'field' }, h('span', {}, 'Set'), select), desc,
      h('div', { class: 'row' }, drillBtn, h('span', { class: 'muted small' }, 'A random case from this set, timed for the leaderboard.')),
      form, prog, grid);

    // The form for naming your own moves (My algorithms set only).
    function drawForm(prefill = {}) {
      clear(form);
      if (setId !== MINE) return;
      const name = h('input', { type: 'text', maxlength: 60, value: prefill.name || '', placeholder: 'Name, e.g. "Right trigger", "My T-perm"', 'aria-label': 'Algorithm name' });
      const moves = h('input', { type: 'text', value: prefill.moves || '', placeholder: "Moves, e.g. R U R' U'", 'aria-label': 'Moves' });
      const cat = h('select', { 'aria-label': 'Category' }, Object.entries(ALG_CATEGORIES).map(([id, n]) => h('option', { value: id, selected: id === (prefill.category || 'other') }, n)));
      const note = h('input', { type: 'text', maxlength: 200, value: prefill.note || '', placeholder: 'Note (optional)', 'aria-label': 'Note' });
      const submit = () => {
        try {
          const a = saveMyAlg({ name: name.value, moves: moves.value, category: cat.value, note: note.value }, editing);
          toast(`Saved "${a.name}"`, 'good');
          editing = null; drawForm(); draw();
        } catch (e) { toast(e.message, 'bad'); }
      };
      for (const el of [name, moves, note]) el.addEventListener('keydown', (e) => { if (e.key === 'Enter') submit(); });
      form.append(h('div', { class: 'card' },
        h('div', { class: 'section-title' }, h('h3', {}, editing ? 'Edit your algorithm' : 'Name your own moves'),
          editing ? h('button', { class: 'btn ghost small', onclick: () => { editing = null; drawForm(); } }, 'Cancel') : null),
        h('div', { class: 'field' }, name), h('div', { class: 'field' }, moves),
        h('div', { class: 'row' }, h('div', { class: 'grow' }, cat), h('div', { class: 'grow' }, note)),
        h('div', { class: 'row', style: { marginTop: '8px' } },
          h('button', { class: 'btn primary', onclick: submit }, editing ? 'Save changes' : '+ Save algorithm'),
          h('span', { class: 'muted small' }, 'Kept in this browser. Build segments can be saved here too.'))));
    }

    function draw() {
      const mine = setId === MINE;
      drillBtn.parentElement && (drillBtn.parentElement.hidden = mine);
      const set = mine
        ? { description: 'Your own named move sequences. The case shown is your moves run backwards from solved.', algs: listMyAlgs() }
        : ALG_SETS[setId];
      desc.textContent = set.description;
      clear(grid);
      if (mine && !set.algs.length) {
        grid.append(h('div', { class: 'card muted' }, 'No algorithms yet. Name some moves above, or use "Save as my algorithm" on a Build segment.'));
        prog.firstChild.style.width = '0%'; progText.textContent = '';
        return;
      }
      const algs = set.algs.map(compileAlg);
      const done = algs.filter((a) => learned.has(a.moves)).length;
      prog.firstChild.style.width = `${(done / algs.length) * 100}%`;
      progText.textContent = `${done} / ${algs.length} learned`;
      for (const a of algs) {
        const caseState = applyMoves(solvedState(), invertMoves(a.full));
        const box = h('input', { type: 'checkbox', checked: learned.has(a.moves), 'aria-label': 'Learned', title: 'Mark as learned', onchange: () => {
          box.checked ? learned.add(a.moves) : learned.delete(a.moves);
          save('learned', [...learned]); draw();
        } });
        grid.append(h('div', { class: 'alg-card' + (learned.has(a.moves) ? ' learned' : '') },
          caseDiagram(caseState, { orientationOnly: setId.startsWith('oll') }),
          h('div', { class: 'name' }, h('span', {}, a.name), box),
          h('div', { class: 'alg' }, a.moves),
          a.note ? h('div', { class: 'muted small' }, a.note) : null,
          h('div', { class: 'row' },
            h('button', { class: 'btn', onclick: () => preview(a, caseState) }, '▶ Watch'),
            h('button', { class: 'btn', onclick: () => startPractice(a, caseState) }, 'Practice')),
          mine ? h('div', { class: 'row' },
            h('button', { class: 'btn ghost small', onclick: () => { editing = a.id; drawForm(a); form.scrollIntoView({ block: 'nearest' }); } }, '✎ Edit'),
            h('button', { class: 'btn ghost small', onclick: () => openShareAlg({ title: a.name, moves: a.moves, method: a.category, notes: a.note }) }, '⬆ Share'),
            h('button', { class: 'btn ghost small', 'aria-label': `Delete ${a.name}`, onclick: () => { if (confirm(`Delete "${a.name}"?`)) { deleteMyAlg(a.id); draw(); } } }, '🗑')) : null,
        ));
      }
    }

    function preview(a, caseState) {
      practice = null; status.hidden = true;
      player.load({ start: caseState, steps: [{ title: a.name, moves: [...a.tokens, ...a.fix] }], title: a.name });
      player.loop = true;
      player.play();
    }
    // Ranked drill: the server picks the case (so it can check the finish).
    async function rankedDrill() {
      if (setId === MINE) return;
      const my = ++drillReq;
      drillBtn.disabled = true;
      const t = await getTicket('alg', setId);
      drillBtn.disabled = false;
      if (my !== drillReq || disposed) return;
      if (!t) return toast('Ranked drills need the server. Check your connection', 'bad');
      player.clear();
      ctrl.setState(applyMoves(solvedState(), parseMoves(t.scramble)));
      practice = { a: { name: t.caseName }, set: setId, ranked: { ticket: t.ticket, moves: [], start: 0 } };
      status.hidden = false; status.className = 'status-pill'; status.textContent = `🏁 Ranked drill · ${ALG_SETS[setId].title}`;
      toast('Solve the case. The clock starts on your first turn.');
    }
    function tick() {
      const r = practice?.ranked;
      if (!r?.start) return;
      status.textContent = `🏁 ${fmtTime(performance.now() - r.start)}`;
      clockRaf = requestAnimationFrame(tick);
    }

    function startPractice(a, caseState) {
      player.clear();
      const auf = [[], ['U'], ["U'"], ['U2']][Math.floor(Math.random() * 4)];
      ctrl.setState(applyMoves(caseState, auf));
      practice = { a, set: setId };
      status.hidden = false; status.className = 'status-pill'; status.textContent = `Practice: ${a.name}`;
      toast(`Solve it with ${a.name}. Turn U first if needed.`);
    }
    const off = ctrl.on((ev) => {
      if (!practice) return;
      const r = practice.ranked;
      if (r && ev.type === 'turn' && ev.source === 'user' && !r.start) { r.start = performance.now(); tick(); }
      if (ev.type !== 'move') return;
      if (ev.source === 'player' || ev.source === 'system') { if (r) { practice.ranked = null; cancelAnimationFrame(clockRaf); status.textContent = 'Not ranked: the cube was moved for you'; } return; }
      if (r) { if (ev.source === 'user') r.moves.push(ev.tok); else if (ev.source === 'undo') r.moves.pop(); }
      // Same rule as the server: the set's goal, allowing a last top-layer turn.
      if (drillDone(practice.set, ctrl.state)) {
        cancelAnimationFrame(clockRaf);
        status.className = 'status-pill good'; status.textContent = 'Case solved ✓';
        toast('Nailed it! 🎉', 'good');
        if (r?.moves.length) offerRanked({ mode: 'alg', ticket: r.ticket, solution: formatMoves(r.moves), ms: performance.now() - r.start, label: `Drills · ${ALG_SETS[practice.set].title}` });
        practice = null;
      }
    });
    let disposed = false;
    this.cleanup = () => { disposed = true; drillReq++; cancelAnimationFrame(clockRaf); off(); player.loop = false; };
    this.onKey = () => false;
    drawForm(); draw();
  },
  unmount() { this.cleanup?.(); },
};
