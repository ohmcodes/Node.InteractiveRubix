// Community: browse, replay and rate what other people shared, and share your own.
// Two kinds of post: a solve (scramble + solution, optionally in named
// segments from the Build tab) and a single algorithm.
import { h, clear, toast } from '../libs/ui/dom.js';
import { api } from '../libs/ui/api.js';
import { shareUrl } from '../libs/ui/env.js';
import { solvedState, applyMoves, isSolved } from '../libs/cube/cube.js';
import { parseMoves, checkMoves, invertMoves, countMoves } from '../libs/cube/notation.js';
import { METHODS } from '../libs/solver/guide.js';
import { getSettings, setSettings } from '../libs/ui/theme.js';
import { load, save } from '../libs/ui/storage.js';
import { renderStages } from './learn.js';
import { account } from '../libs/ui/account.js';

export const METHOD_NAMES = { ...Object.fromEntries(Object.entries(METHODS).map(([id, m]) => [id, m.short])), other: 'Other' };
// Keep the ids in sync with ALG_CATEGORIES in functions/validate.js.
export const ALG_CATEGORIES = { f2l: 'F2L', oll: 'OLL', pll: 'PLL', cmll: 'CMLL', coll: 'COLL', zbll: 'ZBLL', lse: 'LSE', trigger: 'Trigger', other: 'Other' };
const stars = (avg) => '★★★★★'.slice(0, Math.round(avg)) + '☆☆☆☆☆'.slice(0, 5 - Math.round(avg));
const label = (s) => (s.kind === 'alg' ? `Alg · ${ALG_CATEGORIES[s.method] || s.method}` : METHOD_NAMES[s.method] || s.method);

let reloadList = null;

function modal(title, form) {
  const dlg = h('dialog', { 'aria-label': title },
    h('div', { class: 'dlg-head' }, h('h2', {}, title), h('button', { class: 'btn ghost icon', type: 'button', 'aria-label': 'Close', onclick: () => dlg.close() }, '✕')),
    form);
  dlg.addEventListener('close', () => dlg.remove());
  document.body.append(dlg);
  dlg.showModal();
  return dlg;
}

/**
 * Share a solve. Used by Community, Free play and the Build tab.
 * prefill: { scramble, solution } or { scramble, segments: [{title, moves, note}], method, title }
 */
/** The name field: your guest name, or your itch.io name (fixed) when signed in. */
function nameField() {
  const a = account();
  return a.type === 'itch'
    ? h('input', { type: 'text', value: `${a.name} (itch.io)`, disabled: true })
    : h('input', { type: 'text', maxlength: 32, required: true, value: a.name, placeholder: 'Your name' });
}

export function openSubmit(prefill = {}) {
  const segs = prefill.segments || null;
  const name = nameField();
  const method = h('select', {}, Object.entries(METHOD_NAMES).map(([id, n]) => h('option', { value: id, selected: id === prefill.method }, n)));
  const title = h('input', { type: 'text', maxlength: 60, value: prefill.title || '', placeholder: 'e.g. "My first sub-60 move solve" (optional)' });
  const scramble = h('textarea', { rows: 2, required: true, placeholder: "Scramble, e.g. R U2 F' …" }, prefill.scramble || '');
  const solution = h('textarea', { rows: 4, required: true, placeholder: 'Your solution moves' }, prefill.solution || '');
  const notes = h('textarea', { rows: 2, maxlength: 500, placeholder: 'Tips for learners (optional)' });
  const err = h('div', { class: 'errors' });
  const submit = h('button', { class: 'btn primary', type: 'submit' }, 'Share solve');
  const segList = segs && h('ol', { class: 'seg-summary' }, segs.map((s) => h('li', {}, h('b', {}, s.title), h('span', { class: 'mono small muted' }, ` ${s.moves}`))));
  const form = h('form', { class: 'dlg-body', onsubmit: async (e) => {
    e.preventDefault();
    err.textContent = checkMoves(scramble.value) || (segs ? '' : checkMoves(solution.value)) || '';
    if (err.textContent) return;
    submit.disabled = true;
    try {
      if (!name.disabled) setSettings({ name: name.value.trim() });
      const body = { displayName: name.value.trim(), method: method.value, title: title.value, scramble: scramble.value, notes: notes.value };
      const res = await api.submitSolve(segs ? { ...body, segments: segs } : { ...body, solution: solution.value });
      dlg.close();
      toast('Thanks! Your solve is live', 'good');
      prefill.onDone?.(res);
      reloadList?.(res.id);
    } catch (ex) { err.textContent = ex.message; } finally { submit.disabled = false; }
  } },
  h('label', { class: 'field' }, h('span', {}, 'Name'), name),
  h('label', { class: 'field' }, h('span', {}, 'Method'), method),
  h('label', { class: 'field' }, h('span', {}, 'Title'), title),
  h('label', { class: 'field' }, h('span', {}, 'Scramble'), scramble),
  segs ? h('div', { class: 'field' }, h('span', {}, `Your ${segs.length} segments`), segList)
    : h('label', { class: 'field' }, h('span', {}, 'Solution'), solution),
  h('label', { class: 'field' }, h('span', {}, 'Notes'), notes),
  h('p', { class: 'muted small', style: { margin: 0 } }, 'We check that the solution really solves the scramble before it is posted.'),
  err, h('div', { class: 'row' }, submit));
  const dlg = modal('Share a solve', form);
}

/** Share one algorithm. prefill: { title, moves, method, notes } */
export function openShareAlg(prefill = {}) {
  const name = nameField();
  const title = h('input', { type: 'text', maxlength: 60, required: true, value: prefill.title || '', placeholder: 'e.g. "Sune", "My F2L trick"' });
  const cat = h('select', {}, Object.entries(ALG_CATEGORIES).map(([id, n]) => h('option', { value: id, selected: id === (prefill.method || 'other') }, n)));
  const moves = h('textarea', { rows: 2, required: true, placeholder: "R U R' U R U2 R'" }, prefill.moves || '');
  const notes = h('textarea', { rows: 2, maxlength: 500, placeholder: 'When to use it, finger tricks… (optional)' }, prefill.notes || '');
  const preview = h('div', { class: 'muted small' });
  const err = h('div', { class: 'errors' });
  const submit = h('button', { class: 'btn primary', type: 'submit' }, 'Share algorithm');
  const showPreview = () => {
    try {
      const m = parseMoves(moves.value);
      preview.textContent = m.length ? `${countMoves(m)} moves. The case people will see is your algorithm run backwards: ${invertMoves(m).join(' ')}` : '';
      if (m.length && isSolved(applyMoves(solvedState(), m))) preview.textContent = 'This algorithm does not change the cube.';
    } catch (e) { preview.textContent = e.message; }
  };
  moves.addEventListener('input', showPreview);
  showPreview();
  const form = h('form', { class: 'dlg-body', onsubmit: async (e) => {
    e.preventDefault();
    err.textContent = checkMoves(moves.value) || '';
    if (err.textContent) return;
    submit.disabled = true;
    try {
      if (!name.disabled) setSettings({ name: name.value.trim() });
      const res = await api.submitAlg({ displayName: name.value.trim(), title: title.value, method: cat.value, solution: moves.value, notes: notes.value });
      dlg.close();
      toast('Thanks! Your algorithm is live', 'good');
      reloadList?.(res.id);
    } catch (ex) { err.textContent = ex.message; } finally { submit.disabled = false; }
  } },
  h('label', { class: 'field' }, h('span', {}, 'Name'), name),
  h('label', { class: 'field' }, h('span', {}, 'Algorithm name'), title),
  h('label', { class: 'field' }, h('span', {}, 'Category'), cat),
  h('label', { class: 'field' }, h('span', {}, 'Moves'), moves),
  preview,
  h('label', { class: 'field' }, h('span', {}, 'Notes'), notes),
  err, h('div', { class: 'row' }, submit));
  const dlg = modal('Share an algorithm', form);
}

export default {
  id: 'community',
  title: 'Community',
  mount(ctx, side, arg) {
    const { player } = ctx;
    const filters = { sort: 'top', kind: '', method: '', q: '', ...load('communityFilters', {}) };
    const sort = h('select', { 'aria-label': 'Sort', onchange: () => { filters.sort = sort.value; refresh(); } },
      [['top', 'Top rated'], ['new', 'Newest'], ['short', 'Fewest moves']].map(([v, n]) => h('option', { value: v, selected: filters.sort === v }, n)));
    const kind = h('select', { 'aria-label': 'Show', onchange: () => { filters.kind = kind.value; filters.method = ''; drawMethods(); refresh(); } },
      [['', 'Solves & algorithms'], ['solve', 'Solves'], ['alg', 'Algorithms']].map(([v, n]) => h('option', { value: v, selected: filters.kind === v }, n)));
    const method = h('select', { 'aria-label': 'Method or category', onchange: () => { filters.method = method.value; refresh(); } });
    function drawMethods() {
      const opts = filters.kind === 'alg' ? ALG_CATEGORIES : filters.kind === 'solve' ? METHOD_NAMES : { ...METHOD_NAMES, ...ALG_CATEGORIES };
      clear(method).append(h('option', { value: '' }, filters.kind === 'alg' ? 'All categories' : 'All methods'),
        ...Object.entries(opts).map(([id, n]) => h('option', { value: id, selected: filters.method === id }, n)));
    }
    drawMethods();
    const q = h('input', { type: 'search', placeholder: 'Search name, title or notes', value: filters.q, 'aria-label': 'Search' });
    let qTimer = null, disposed = false, listReq = 0;
    q.addEventListener('input', () => { clearTimeout(qTimer); qTimer = setTimeout(() => { filters.q = q.value; refresh(); }, 300); });
    const list = h('div', { class: 'solve-list', 'aria-live': 'polite' });
    const detail = h('div');
    side.append(
      h('div', { class: 'section-title' }, h('h2', {}, 'Community')),
      h('div', { class: 'row' },
        h('button', { class: 'btn primary', onclick: () => openSubmit() }, '⬆ Share a solve'),
        h('button', { class: 'btn', onclick: () => openShareAlg() }, '⬆ Share an algorithm'),
        h('button', { class: 'btn', onclick: () => ctx.go('build') }, '🧩 Build a solve')),
      h('div', { class: 'row' }, h('div', { class: 'grow' }, kind), h('div', { class: 'grow' }, method), h('div', { class: 'grow' }, sort)),
      q, detail, list);

    let selected = null, offSeg = null;
    async function refresh(selectId) {
      const my = ++listReq;
      save('communityFilters', filters);
      clear(list).append(h('div', { class: 'muted' }, h('span', { class: 'spinner' }), ' Loading…'));
      try {
        const { items, total } = await api.listSolves({ sort: filters.sort, kind: filters.kind, method: filters.method, q: filters.q, limit: 50 });
        if (disposed || my !== listReq) return;
        clear(list);
        if (!items.length) list.append(h('div', { class: 'card muted' }, 'Nothing here yet. Be the first to share!'));
        for (const s of items) {
          list.append(h('div', { class: 'solve-item' + (selected?.id === s.id ? ' current' : ''), tabindex: 0, role: 'button', onclick: () => open(s), onkeydown: (e) => { if (e.key === 'Enter') open(s); } },
            h('span', { class: 'who' }, s.title ? `${s.title} · ${s.displayName}` : s.displayName), h('span', { class: 'badge' + (s.kind === 'alg' ? ' alg' : '') }, label(s)),
            h('span', { class: 'meta' }, h('span', { class: 'stars', 'aria-label': `${s.ratingAvg.toFixed(1)} stars` }, stars(s.ratingAvg)),
              ` ${s.ratingAvg.toFixed(1)} (${s.ratingCount}) · ${s.moveCount} moves${s.segments ? ` · ${s.segments.length} segments` : ''} · ${new Date(s.createdAt).toLocaleDateString()}`)));
        }
        if (total > items.length) list.append(h('div', { class: 'muted small' }, `Showing ${items.length} of ${total}`));
        if (selectId) {
          let s = items.find((x) => x.id === selectId);
          if (!s) { try { s = await api.getSolve(selectId); } catch { toast('That post was not found. It may have been removed', 'bad'); } }
          if (s && !disposed) open(s);
        }
      } catch (e) {
        if (disposed) return;
        clear(list).append(h('div', { class: 'card' }, h('p', { class: 'errors', style: { padding: 0 } }, 'Could not load the community: ' + e.message)));
      }
    }
    reloadList = refresh;

    function open(s) {
      selected = s;
      let start, steps;
      try {
        start = applyMoves(solvedState(), parseMoves(s.scramble));
        steps = s.segments
          ? s.segments.map((seg) => ({ title: seg.title, note: seg.note, moves: parseMoves(seg.moves) }))
          : [{ title: s.kind === 'alg' ? s.title : `${s.displayName}'s solve`, moves: parseMoves(s.solution) }];
      } catch { return toast('This post has unreadable moves', 'bad'); }
      const heading = s.kind === 'alg' ? `${s.title} · ${label(s)}` : `${s.title || s.displayName} · ${label(s)}`;
      player.load({ start, steps, title: heading });
      const rate = h('div', { class: 'stars', role: 'group', 'aria-label': 'Rate this' });
      for (let i = 1; i <= 5; i++) {
        rate.append(h('button', { class: i <= Math.round(s.ratingAvg) ? 'on' : '', 'aria-label': `${i} star${i > 1 ? 's' : ''}`, onclick: async () => {
          try { const r = await api.rate(s.id, i); if (disposed) return; s.ratingAvg = r.ratingAvg; s.ratingCount = r.ratingCount; toast('Thanks for rating!', 'good'); open(s); refresh(); } catch (e) { toast(e.message, 'bad'); }
        } }, '★'));
      }
      const segBox = h('div', { class: 'stages' });
      const card = h('div', { class: 'card' },
        h('div', { class: 'section-title' }, h('h3', {}, heading), h('span', { class: 'muted small' }, `${s.moveCount} moves`)),
        s.kind === 'alg' || s.title ? h('div', { class: 'muted small' }, `by ${s.displayName}`) : null,
        s.kind === 'alg'
          ? [h('div', { class: 'mono', style: { margin: '6px 0', wordBreak: 'break-word' } }, s.solution),
             h('div', { class: 'mono small muted' }, 'Case setup (from solved): ', s.scramble)]
          : [h('div', { class: 'mono small muted', style: { margin: '6px 0' } }, 'Scramble: ', s.scramble),
             s.segments ? segBox : h('div', { class: 'mono small', style: { wordBreak: 'break-word' } }, s.solution)],
        s.notes ? h('p', { class: 'small' }, s.notes) : null,
        h('div', { class: 'row', style: { marginTop: '8px' } }, rate, h('span', { class: 'muted small' }, `${s.ratingAvg.toFixed(1)} from ${s.ratingCount}`)),
        h('div', { class: 'row', style: { marginTop: '8px' } },
          h('button', { class: 'btn primary', onclick: () => player.play() }, '▶ Play'),
          h('button', { class: 'btn', onclick: () => { player.loop = !player.loop; toast(player.loop ? 'Looping on' : 'Looping off'); } }, '🔁 Loop'),
          h('button', { class: 'btn', onclick: () => {
            const url = shareUrl(`community&id=${s.id}`);
            navigator.clipboard?.writeText(url).then(() => toast('Link copied'), () => prompt('Copy this link', url));
          } }, '🔗 Link')),
        h('p', { class: 'muted small', style: { marginBottom: 0 } }, 'Use the bar below to play slowly, faster, or move by move.'));
      clear(detail).append(card);
      offSeg?.(); offSeg = null;
      if (s.segments) offSeg = player.on(renderStages(segBox, steps, [{ name: 'Segments', explain: '', steps }], player));
      for (const el of list.children) el.classList.remove('current');
    }

    this.onKey = () => false;
    this.cleanup = () => { disposed = true; offSeg?.(); clearTimeout(qTimer); reloadList = null; };
    refresh(arg?.id ? Number(arg.id) : undefined);
  },
  unmount() { this.cleanup?.(); },
};
