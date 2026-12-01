// Leaderboard: fastest ranked times per mode, and who you are (guest or itch.io).
import { h, clear, toast } from '../libs/ui/dom.js';
import { api } from '../libs/ui/api.js';
import { account, onAccount, itchAvailable, signInWithItch, signOut, setGuestName } from '../libs/ui/account.js';
import { fmtTime } from '../libs/ui/ranked.js';
import { METHODS } from '../libs/solver/guide.js';
import { ALG_SETS } from '../libs/solver/algsets.js';
import { load, save } from '../libs/ui/storage.js';

const MODES = [
  ['speed', 'Free play', 'Fastest full solves. Press 🔀 Scramble on Free play while online (it shows 🏁 Ranked), solve it, then post your time.'],
  ['guided', 'Guided', 'Learn tab → "Do it myself" → 🔀 Scramble (🏁 Ranked) → press G for a guide, then make every move yourself. The guide must not move the cube for you.'],
  ['alg', 'Algorithm drills', 'Algorithms tab → pick a set → 🏁 Ranked drill. Solve the random case as fast as you can.'],
];

export default {
  id: 'leaderboard',
  title: 'Leaderboard',
  mount(ctx, side) {
    const f = { mode: 'speed', guided: '', alg: 'pll', period: 'all', ...load('boardFilters', {}) };
    let disposed = false, reqId = 0;

    const who = h('div', { class: 'card account-card' });
    const modeSeg = h('div', { class: 'seg', role: 'group', 'aria-label': 'Mode' });
    const variant = h('select', { 'aria-label': 'Method or set', onchange: () => { f[f.mode] = variant.value; refresh(); } });
    const period = h('select', { 'aria-label': 'Period', onchange: () => { f.period = period.value; refresh(); } },
      [['all', 'All time'], ['week', 'This week'], ['day', 'Today']].map(([v, n]) => h('option', { value: v, selected: f.period === v }, n)));
    const how = h('p', { class: 'muted small', style: { margin: 0 } });
    const table = h('div', { class: 'board', 'aria-live': 'polite' });

    side.append(
      h('div', { class: 'section-title' }, h('h2', {}, 'Leaderboard'), h('button', { class: 'btn ghost small', onclick: () => refresh() }, '↻ Refresh')),
      who, modeSeg,
      h('div', { class: 'row' }, h('div', { class: 'grow' }, variant), h('div', { class: 'grow' }, period)),
      how, table);

    async function drawWho() {
      const a = account();
      clear(who);
      if (a.type === 'itch') {
        who.append(
          a.user.avatar ? h('img', { class: 'avatar', src: a.user.avatar, alt: '', referrerpolicy: 'no-referrer',
            // Any load failure (blocked, removed, offline) falls back to the placeholder.
            onerror: (e) => e.target.replaceWith(h('span', { class: 'avatar' }, '👤')) }) : h('span', { class: 'avatar' }, '👤'),
          h('div', { class: 'grow' }, h('div', {}, h('b', {}, a.name)), h('div', { class: 'muted small' }, 'Signed in with itch.io')),
          h('button', { class: 'btn ghost small', onclick: async () => { await signOut(); toast('Signed out'); } }, 'Sign out'));
        return;
      }
      const name = h('input', { type: 'text', maxlength: 32, value: a.name, 'aria-label': 'Your guest name' });
      const saveName = () => { setGuestName(name.value); toast('Name saved'); };
      name.addEventListener('keydown', (e) => { if (e.key === 'Enter') saveName(); });
      const linkBox = h('div', { class: 'small' });
      const itchBtn = h('button', { class: 'btn itch', hidden: true, onclick: async () => {
        itchBtn.disabled = true;
        try {
          const acc = await signInWithItch({ onLink: (url) => clear(linkBox).append('Popup blocked: ', h('a', { href: url, target: '_blank', rel: 'noopener' }, 'open the itch.io sign-in'), ' and come back here.') });
          toast(`Signed in as ${acc.name}`, 'good');
        } catch (e) { toast(e.message, 'bad'); } finally { itchBtn.disabled = false; }
      } }, 'Sign in with itch.io');
      who.append(h('div', { class: 'grow' },
        h('div', { class: 'muted small' }, 'Playing as a guest. Your times use this name:'),
        h('div', { class: 'row' }, h('div', { class: 'grow' }, name), h('button', { class: 'btn small', onclick: saveName }, 'Save')),
        h('div', { class: 'row' }, itchBtn), linkBox));
      if (await itchAvailable() && !disposed) itchBtn.hidden = false;
    }

    function drawControls() {
      clear(modeSeg);
      for (const [id, label] of MODES) {
        modeSeg.append(h('button', { 'aria-pressed': String(f.mode === id), onclick: () => { f.mode = id; drawControls(); refresh(); } }, label));
      }
      const opts = f.mode === 'guided' ? [['', 'All methods'], ...Object.entries(METHODS).map(([id, m]) => [id, m.name])]
        : f.mode === 'alg' ? Object.entries(ALG_SETS).map(([id, s]) => [id, s.title]) : [];
      variant.hidden = !opts.length;
      clear(variant).append(...opts.map(([v, n]) => h('option', { value: v, selected: f[f.mode] === v }, n)));
      how.textContent = MODES.find(([id]) => id === f.mode)[2];
    }

    async function refresh() {
      const my = ++reqId;
      save('boardFilters', f);
      clear(table).append(h('div', { class: 'muted' }, h('span', { class: 'spinner' }), ' Loading…'));
      try {
        const v = f.mode === 'speed' ? '' : f[f.mode];
        const { items, total, me } = await api.leaderboard({ mode: f.mode, variant: v, period: f.period, limit: 50 });
        if (disposed || my !== reqId) return;
        clear(table);
        if (!items.length) { table.append(h('div', { class: 'card muted' }, 'No times yet. Be the first!')); return; }
        const row = (e, mine) => h('div', { class: 'board-row' + (mine ? ' me' : '') + (e.rank <= 3 ? ` top${e.rank}` : '') },
          h('span', { class: 'rank' }, e.rank <= 3 ? ['🥇', '🥈', '🥉'][e.rank - 1] : `#${e.rank}`),
          h('span', { class: 'who' }, e.name, e.account === 'itch' ? h('span', { class: 'badge', title: 'itch.io account' }, 'itch') : null,
            f.mode === 'guided' && !v && e.variant ? h('span', { class: 'muted small' }, ` · ${METHODS[e.variant]?.short || e.variant}`) : null),
          h('span', { class: 'time' }, fmtTime(e.ms)),
          h('span', { class: 'muted small' }, `${e.moveCount} moves · ${new Date(e.at).toLocaleDateString()}`));
        table.append(h('div', { class: 'board-head muted small' }, h('span', {}, 'Rank'), h('span', {}, 'Player'), h('span', {}, 'Time'), h('span', {}, '')));
        for (const e of items) table.append(row(e, me && e.userId === me.userId));
        if (me && !items.some((e) => e.userId === me.userId)) table.append(h('div', { class: 'muted small' }, 'Your best'), row(me, true));
        table.append(h('div', { class: 'muted small' }, `${total} player${total === 1 ? '' : 's'}`));
      } catch (e) {
        if (disposed) return;
        clear(table).append(h('div', { class: 'card' }, h('p', { class: 'errors', style: { padding: 0 } }, 'Could not load the leaderboard: ' + e.message)));
      }
    }

    const offAcc = onAccount(() => { drawWho(); refresh(); });
    this.onKey = () => false;
    this.cleanup = () => { disposed = true; offAcc(); };
    drawWho(); drawControls(); refresh();
  },
  unmount() { this.cleanup?.(); },
};
