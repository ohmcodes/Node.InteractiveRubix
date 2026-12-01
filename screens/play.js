// Free play: scramble, turn freely, time yourself (with WCA-style inspection),
// keep stats, share a link or send your solve to the community.
import { h, clear, toast } from '../libs/ui/dom.js';
import { solvedState, applyMoves, isSolved } from '../libs/cube/cube.js';
import { parseMoves, formatMoves, simplifyMoves, countMoves } from '../libs/cube/notation.js';
import { randomScramble } from '../libs/cube/scramble.js';
import { load, save } from '../libs/ui/storage.js';
import { openSubmit } from './community.js';
import { shareUrl } from '../libs/ui/env.js';
import { getTicket, offerRanked } from '../libs/ui/ranked.js';

const fmt = (ms) => (ms == null ? '–' : ms === Infinity ? 'DNF' : (ms / 1000).toFixed(2));
function average(times, n) {
  if (times.length < n) return null;
  const last = times.slice(-n).map((t) => t.ms).sort((a, b) => a - b);
  const mid = last.slice(1, -1); // drop best and worst (WCA style)
  if (mid.includes(Infinity)) return Infinity;
  return mid.reduce((a, b) => a + b, 0) / mid.length;
}

export default {
  id: 'play',
  title: 'Free play',
  mount(ctx, side) {
    const { ctrl, player, hud } = ctx;
    let scramble = load('lastScramble', []);
    let moves = [];
    let times = load('times', []);
    let timer = { phase: 'idle', start: 0, raf: 0, inspection: load('inspection', true) };
    // Ranked run: the server's scramble ticket. Cleared by anything that
    // changes the scramble (custom scramble, reset, shared link).
    let ticket = null, scrambleReq = 0;
    const timerEl = h('div', { class: 'timer' }, '0.00');
    hud.append(timerEl);

    const scrambleText = h('div', { class: 'mono small' });
    const custom = h('input', { type: 'text', placeholder: "Your own scramble, e.g. R U R' F2 …", 'aria-label': 'Custom scramble' });
    const movesEl = h('div', { class: 'mono small muted', style: { wordBreak: 'break-word' } });
    const stats = h('div', { class: 'card' });
    const inspect = h('input', { type: 'checkbox', checked: timer.inspection, onchange: () => { timer.inspection = inspect.checked; save('inspection', inspect.checked); } });

    side.append(
      h('div', { class: 'section-title' }, h('h2', {}, 'Free play'), h('span', { class: 'muted small' }, 'N = scramble · Enter = timer')),
      h('div', { class: 'row' },
        h('button', { class: 'btn primary', onclick: () => newScramble() }, '🔀 Scramble'),
        h('button', { class: 'btn', onclick: () => ctrl.undo(), title: 'Ctrl+Z' }, '↶ Undo'),
        h('button', { class: 'btn', onclick: () => ctrl.redo(), title: 'Ctrl+Y' }, '↷ Redo'),
        h('button', { class: 'btn', onclick: () => reset() }, 'Reset')),
      scrambleText,
      h('div', { class: 'row' }, h('div', { class: 'grow' }, custom), h('button', { class: 'btn', onclick: () => applyCustom() }, 'Apply')),
      h('label', { class: 'row small' }, inspect, '15-second inspection before the timer starts'),
      h('div', { class: 'card' },
        h('div', { class: 'section-title' }, h('h3', {}, 'Your moves'), h('span', { class: 'muted small', id: 'mcount' }, '0')),
        movesEl,
        h('div', { class: 'row', style: { marginTop: '8px' } },
          h('button', { class: 'btn', onclick: () => share() }, '🔗 Copy link'),
          h('button', { class: 'btn', onclick: () => openSubmit({ scramble: formatMoves(scramble), solution: formatMoves(simplifyMoves(moves)) }) }, '⬆ Share to community'),
          h('button', { class: 'btn', onclick: () => ctx.go('learn') }, '💡 Guide me'))),
      stats,
    );

    function drawMoves() {
      movesEl.textContent = moves.length ? formatMoves(moves) : 'Turn the cube: drag stickers, press U D L R F B, or use the move pad.';
      side.querySelector('#mcount').textContent = String(countMoves(moves));
      scrambleText.textContent = scramble.length ? (ticket ? '🏁 Ranked · ' : '') + 'Scramble: ' + formatMoves(scramble) : '';
      scrambleText.title = ticket ? 'Ranked: solve it and your time can go on the leaderboard' : '';
    }
    function drawStats() {
      const best = times.length ? Math.min(...times.map((t) => t.ms)) : null;
      clear(stats).append(
        h('div', { class: 'section-title' }, h('h3', {}, 'Your times'), times.length ? h('button', { class: 'btn ghost small', onclick: () => { if (confirm('Clear all your saved times?')) { times = []; save('times', times); drawStats(); } } }, 'Clear') : null),
        h('div', { class: 'row small' }, h('span', {}, 'Best ', h('b', {}, fmt(best))), h('span', {}, 'Ao5 ', h('b', {}, fmt(average(times, 5)))), h('span', {}, 'Ao12 ', h('b', {}, fmt(average(times, 12)))), h('span', { class: 'muted' }, `${times.length} solves`)),
        h('div', { class: 'mono small muted', style: { marginTop: '6px' } }, times.slice(-12).reverse().map((t) => fmt(t.ms)).join('  ') || 'Scramble, then start turning: the timer starts on your first move.'),
      );
    }

    async function newScramble() {
      const my = ++scrambleReq;
      player.clear();
      // Ask the server for a ranked scramble; fall back to a local one offline.
      const t = await getTicket('speed');
      if (my !== scrambleReq || disposed) return;
      ticket = t;
      scramble = t ? parseMoves(t.scramble) : randomScramble();
      save('lastScramble', scramble);
      moves = [];
      ctrl.setState(applyMoves(solvedState(), scramble));
      armTimer();
      drawMoves();
    }
    function applyCustom() {
      try {
        scramble = parseMoves(custom.value);
        ticket = null; scrambleReq++;
        player.clear(); moves = [];
        ctrl.setState(applyMoves(solvedState(), scramble));
        save('lastScramble', scramble);
        armTimer(); drawMoves();
      } catch (e) { toast(e.message, 'bad'); }
    }
    function reset() { ticket = null; scrambleReq++; player.clear(); scramble = []; moves = []; stopTimer(false); ctrl.setState(solvedState()); drawMoves(); }
    function share() {
      const url = shareUrl(`play&s=${encodeURIComponent(formatMoves(scramble))}&m=${encodeURIComponent(formatMoves(simplifyMoves(moves)))}`);
      navigator.clipboard?.writeText(url).then(() => toast('Link copied'), () => prompt('Copy this link', url));
    }

    // ---- timer: armed after a scramble, starts on first move (or after inspection), stops when solved
    function armTimer() {
      cancelAnimationFrame(timer.raf);
      timer.phase = timer.inspection ? 'inspect' : 'armed';
      timer.start = performance.now();
      timerEl.className = 'timer' + (timer.inspection ? ' inspect' : '');
      if (timer.inspection) tick(); else timerEl.textContent = '0.00';
    }
    function startTimer() {
      // WCA: starting after 15 s of inspection (but within 17 s) costs +2 s.
      timer.penalty = timer.phase === 'inspect' && performance.now() - timer.start > 15000 ? 2000 : 0;
      timer.phase = 'running'; timer.start = performance.now() - timer.penalty; timerEl.className = 'timer running'; tick();
    }
    function stopTimer(record = true) {
      cancelAnimationFrame(timer.raf);
      if (timer.phase === 'running' && record) {
        const ms = performance.now() - timer.start;
        times.push({ ms, at: Date.now(), moves: countMoves(moves) });
        save('times', times.slice(-500));
        timerEl.textContent = fmt(ms);
        toast(`Solved in ${fmt(ms)}s with ${countMoves(moves)} moves! 🎉`, 'good');
        drawStats();
        if (ticket) { offerRanked({ mode: 'speed', ticket: ticket.ticket, solution: formatMoves(moves), ms }); ticket = null; drawMoves(); }
      }
      timer.phase = 'idle'; timerEl.className = 'timer';
    }
    function tick() {
      const t = performance.now() - timer.start;
      if (timer.phase === 'inspect') {
        const left = 15 - t / 1000;
        timerEl.textContent = left > 0 ? Math.ceil(left) : left > -2 ? '+2' : 'DNF';
        if (left <= -2) { timer.phase = 'idle'; times.push({ ms: Infinity, at: Date.now() }); save('times', times); drawStats(); return; }
      } else if (timer.phase === 'running') timerEl.textContent = fmt(t);
      else return;
      timer.raf = requestAnimationFrame(tick);
    }

    const off = ctrl.on((ev) => {
      if (ev.type !== 'move' || ev.source === 'player') return;
      if (ev.source === 'user') moves.push(ev.tok); else if (ev.source === 'undo') moves.pop();
      if ((timer.phase === 'armed' || timer.phase === 'inspect') && ev.source === 'user' && !/^[xyz]/.test(ev.tok)) startTimer();
      if (timer.phase === 'running' && isSolved(ctrl.state)) stopTimer(true);
      drawMoves();
    });

    this.onKey = (k) => {
      if (k === 'scramble') newScramble();
      else if (k === 'guide') ctx.go('learn');
      else if (k === 'enter') {
        if (timer.phase === 'running') stopTimer(true);
        else if (timer.phase === 'inspect' || timer.phase === 'armed') startTimer();
        else { timer.phase = 'armed'; startTimer(); }
      }
      return false;
    };
    let disposed = false;
    this.cleanup = () => { disposed = true; off(); cancelAnimationFrame(timer.raf); };
    drawMoves(); drawStats();
  },
  unmount() { this.cleanup?.(); },
};
