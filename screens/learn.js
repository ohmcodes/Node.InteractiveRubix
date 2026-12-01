// Learn: pick a method, get a step-by-step guide from the cube's current state,
// then watch it or do it yourself while the app checks each move.
import { h, clear, toast } from '../libs/ui/dom.js';
import { loopIcon } from '../libs/ui/icons.js';
import { requestPlan } from '../libs/ui/solverClient.js';
import { METHODS } from '../libs/solver/guide.js';
import { describeMove, formatMoves, parseMoves } from '../libs/cube/notation.js';
import { solvedState, applyMoves, applyMove, statesEqual, isSolved, getMove } from '../libs/cube/cube.js';
import { randomScramble } from '../libs/cube/scramble.js';
import { load, save } from '../libs/ui/storage.js';
import { getTicket, offerRanked, fmtTime } from '../libs/ui/ranked.js';

const METHOD_OPTIONS = { ...Object.fromEntries(Object.entries(METHODS).map(([id, m]) => [id, m.name])), fewest: 'Fewest moves (computer solver)' };

// A step whose moves repeat one short sequence (st.repeat = { start, len, times })
// shows that sequence once with a ×times badge, and the highlight loops through
// it each round: the learner sees 4 moves to memorize, not 20.
function stepLayout(st) {
  const r = st.repeat;
  if (!r) return { shown: st.moves, at: (j) => j };
  const end = r.start + r.len * r.times;
  return {
    shown: [...st.moves.slice(0, r.start + r.len), ...st.moves.slice(end)],
    at: (j) => (j < r.start ? j : j < end ? r.start + ((j - r.start) % r.len) : j - r.len * (r.times - 1)),
    round: (j) => (j < r.start ? 0 : j < end ? Math.floor((j - r.start) / r.len) + 1 : r.times),
  };
}

export function renderStages(container, steps, stages, player, { onPick } = {}) {
  clear(container);
  const stepEls = [];
  let flat = 0, offset = 0;
  stages.forEach((stage, si) => {
    const card = h('div', { class: 'stage-card' });
    const head = h('header', {}, h('span', { class: 'num' }, si + 1), h('h3', {}, stage.name), h('span', { class: 'muted small' }, `${stage.steps.reduce((n, s) => n + s.moves.length, 0)} moves`));
    const explain = h('div', { class: 'explain' }, stage.explain || '');
    card.append(head, explain);
    stage.steps.forEach((st) => {
      const idx = flat++;
      const lay = stepLayout(st);
      const r = st.repeat;
      const chips = h('div', { class: 'chips' });
      const words = h('ul', { class: 'moves-words', hidden: true });
      const chipList = lay.shown.map((tok, k) => {
        const c = h('span', { class: 'chip', title: describeMove(tok).title }, tok);
        if (r && k === r.start) chips.append(h('span', { class: 'chip-paren' }, '('));
        chips.append(c);
        if (r && k === r.start + r.len - 1) chips.append(h('span', { class: 'chip-paren' }, ')'), h('span', { class: 'chip-times', title: `Do these ${r.len} moves ${r.times} times in a row` }, `×${r.times}`));
        const d = describeMove(tok);
        words.append(h('li', {}, h('b', {}, tok), `${d.arrow} ${d.title}`));
        return c;
      });
      const round = r ? h('span', { class: 'chip-round muted small' }) : null;
      if (round) chips.append(round);
      const count = r ? `${r.len} × ${r.times}` : st.moves.length;
      // Repeat just this step until Loop is turned off: drill one set of moves.
      const loopBtn = onPick ? null : h('button', {
        class: 'btn ghost small step-loop', title: 'Loop this step', 'aria-label': 'Loop this step',
        onclick: (e) => { e.stopPropagation(); player.loopStep(idx); },
      }, loopIcon('step'));
      const el = h('div', { class: 'step', onclick: () => (onPick ? onPick(idx) : player.gotoStep(idx)) },
        h('div', { class: 'title' }, h('span', {}, st.title), h('span', { class: 'row', style: { gap: '6px', alignItems: 'center' } }, loopBtn, h('span', { class: 'muted small' }, count))),
        st.note ? h('div', { class: 'note' }, st.note) : null, chips, words);
      el._words = words;
      card.append(el); stepEls.push({ el, loopBtn, stage: si, card, chipList, lay, round, r, offset, n: st.moves.length });
      offset += st.moves.length;
    });
    head.addEventListener('click', () => { explain.hidden = !explain.hidden; });
    container.append(card);
  });
  const update = () => {
    const cur = player.done ? -1 : player.currentStep;
    const curStage = cur >= 0 ? stepEls[cur]?.stage : stages.length;
    stepEls.forEach((s, i) => {
      s.el.classList.toggle('current', i === cur);
      s.el.classList.toggle('done', player.done || i < cur);
      s.el._words.hidden = i !== cur;
      s.loopBtn?.classList.toggle('active', player.loop && player.loopScope === 'step' && i === cur);
      s.card.classList.toggle('current', s.stage === curStage);
      s.card.classList.toggle('done', s.stage < curStage);
      // Highlight by the player's position inside this step. In a repeat, the
      // chips reset each round and the counter says which round you're on.
      const local = player.index - s.offset;
      const at = local < 0 ? -1 : local >= s.n ? s.chipList.length : s.lay.at(local);
      s.chipList.forEach((c, k) => { c.classList.toggle('done', k < at); c.classList.toggle('current', k === at); });
      if (s.round) {
        const k = local < 0 ? 0 : local >= s.n ? s.r.times : s.lay.round(local);
        s.round.textContent = local >= s.n ? 'done' : local >= 0 && k > 0 ? `round ${k} of ${s.r.times}` : '';
      }
    });
    // Keep the current step visible inside the side panel only (never scroll
    // the page: that would hide the cube).
    const panel = container.closest('.side');
    if (cur >= 0 && player.playing && panel && panel.scrollHeight > panel.clientHeight + 1 && getComputedStyle(panel).overflowY !== 'visible') {
      const el = stepEls[cur].el;
      const top = el.getBoundingClientRect().top - panel.getBoundingClientRect().top + panel.scrollTop;
      if (top < panel.scrollTop || top + el.offsetHeight > panel.scrollTop + panel.clientHeight) {
        panel.scrollTo({ top: top - 60, behavior: 'smooth' });
      }
    }
  };
  update();
  return update;
}

export default {
  id: 'learn',
  title: 'Learn',
  mount(ctx, side) {
    const { ctrl, player, hud } = ctx;
    let plan = null, expected = [], method = load('method', 'beginner'), mode = load('learnMode', 'watch');
    const status = h('div', { class: 'status-pill', hidden: true });
    const clock = h('div', { class: 'status-pill ranked-clock', hidden: true, title: 'Ranked run: follow the guide yourself' });
    hud.append(status, clock);
    // Ranked guided run ("Do it myself" from a server scramble). Every move
    // must be your own: a move played by the guide makes the run unranked.
    let ranked = null, scrambleReq = 0, clockRaf = 0;
    function tickClock() {
      if (!ranked?.start) { clock.hidden = !ranked; clock.textContent = '🏁 Ranked · 0.00'; return; }
      clock.hidden = false;
      clock.textContent = `🏁 ${fmtTime(performance.now() - ranked.start)}`;
      clockRaf = requestAnimationFrame(tickClock);
    }
    function endRanked(reason) {
      if (!ranked) return;
      cancelAnimationFrame(clockRaf);
      ranked = null; clock.hidden = true;
      if (reason) toast(reason);
    }

    const select = h('select', { 'aria-label': 'Method', onchange: () => { method = select.value; save('method', method); if (plan) guide(); } },
      Object.entries(METHOD_OPTIONS).map(([id, name]) => h('option', { value: id, selected: id === method }, name)));
    const guideBtn = h('button', { class: 'btn primary', onclick: () => guide() }, 'Guide me from here');
    const modeSeg = h('div', { class: 'seg', role: 'group', 'aria-label': 'Mode' });
    const drawMode = () => {
      clear(modeSeg);
      for (const [id, label] of [['watch', 'Watch'], ['practice', 'Do it myself']]) {
        modeSeg.append(h('button', { 'aria-pressed': String(mode === id), onclick: () => { mode = id; save('learnMode', id); player.pause(); drawMode(); setStatus(); } }, label));
      }
    };
    drawMode();
    const info = h('div', { class: 'muted small' });
    const list = h('div', { class: 'stages' });
    let update = () => {};

    side.append(
      h('div', { class: 'section-title' }, h('h2', {}, 'Learn to solve'), h('span', { class: 'muted small' }, 'G = guide · H = hint')),
      h('label', { class: 'field' }, h('span', {}, 'Method'), select),
      h('div', { class: 'row' },
        h('button', { class: 'btn', onclick: () => scramble(), title: 'New scramble (N)' }, '🔀 Scramble'),
        h('button', { class: 'btn', onclick: () => { endRanked(); scrambleReq++; player.clear(); plan = null; ctrl.setState(solvedState()); info.textContent = ''; setStatus(); render(); } }, 'Reset'),
        guideBtn),
      h('div', { class: 'row' }, h('span', { class: 'muted small' }, 'Mode'), modeSeg),
      info, list,
    );

    async function scramble() {
      const my = ++scrambleReq;
      endRanked();
      const t = await getTicket('guided');
      if (disposed || my !== scrambleReq) return;
      const s = t ? parseMoves(t.scramble) : randomScramble();
      player.clear(); plan = null; setStatus();
      ctrl.setState(applyMoves(solvedState(), s));
      info.textContent = (t ? '🏁 Ranked · ' : '') + 'Scramble: ' + formatMoves(s);
      if (t) { ranked = { ticket: t.ticket, moves: [], start: 0 }; tickClock(); }
      render();
      if (t && mode === 'practice') toast('Ranked: press G for a guide, then do every move yourself. The clock starts on your first turn.');
    }

    let disposed = false, reqId = 0;
    async function guide() {
      const my = ++reqId;
      guideBtn.disabled = true;
      const old = guideBtn.textContent;
      clear(guideBtn).append(h('span', { class: 'spinner' }), ' Planning…');
      try {
        await ctrl.whenIdle();
        const start = ctrl.state;
        if (isSolved(start)) { toast('The cube is already solved. Scramble it first!'); return; }
        const result = await requestPlan(start, method);
        // Ignore replies for a tab we left or a request that was replaced.
        if (disposed || my !== reqId) return;
        plan = result;
        // .stage lets Loop repeat just the stage you're on (Settings).
        const steps = plan.stages.flatMap((st, si) => st.steps.map((s) => ({ ...s, stage: si })));
        player.load({ start, steps, title: METHOD_OPTIONS[method] });
        expected = [start];
        for (const m of player.moves) expected.push(applyMove(expected[expected.length - 1], m.tok));
        info.textContent = `${plan.moveCount} moves in ${plan.stages.length} stages · ${METHOD_OPTIONS[method]}`;
        render();
        setStatus();
        if (mode === 'watch') toast('Press ▶ to watch, or → to go move by move');
        else toast('Your turn: do the highlighted move (drag a sticker or press its key)');
      } catch (e) {
        toast(e.message, 'bad');
      } finally {
        guideBtn.disabled = false; guideBtn.textContent = old;
      }
    }

    function render() {
      if (!plan) {
        clear(list).append(h('div', { class: 'card muted' },
          h('p', { style: { marginTop: 0 } }, 'Scramble the cube, enter your own cube on the My Cube tab, or turn it yourself. Then press "Guide me from here".'),
          h('p', { style: { marginBottom: 0 } }, 'Watch mode plays each step for you. "Do it myself" waits for you to make each move and tells you if you go off track.')));
        update = () => {};
        return;
      }
      update = renderStages(list, plan.stages.flatMap((s) => s.steps), plan.stages, player);
    }

    function setStatus(kind, text) {
      if (!plan || !kind) { status.hidden = true; return; }
      status.hidden = false; status.className = 'status-pill ' + kind; status.textContent = text;
    }

    // Track the user's own moves against the plan.
    const offMove = ctrl.on((ev) => {
      if (ev.type !== 'move' || !plan || (ev.source !== 'user' && ev.source !== 'undo')) return;
      const s = ctrl.state;
      const i = player.index;
      if (i < expected.length - 1 && statesEqual(s, expected[i + 1])) { player.index = i + 1; player.emit(); setStatus('good', player.done ? 'Solved! 🎉' : 'Nice'); return; }
      for (let j = i; j >= 0; j--) if (statesEqual(s, expected[j])) { player.index = j; player.emit(); setStatus('good', 'Back on track'); return; }
      const want = player.moves[i] && getMove(player.moves[i].tok);
      if (want && want.turns === 2 && [want.base, want.base + "'"].some((q) => statesEqual(s, applyMove(expected[i], q)))) { setStatus('good', 'Half way, once more'); return; }
      setStatus('bad', 'Off the plan: undo (Ctrl+Z) or press G to re-plan');
    });
    // Ranked run bookkeeping: your moves, the clock, and the finish.
    const offRanked = ctrl.on((ev) => {
      if (!ranked) return;
      if (ev.type === 'turn' && ev.source === 'user' && !ranked.start) { ranked.start = performance.now(); tickClock(); }
      if (ev.type !== 'move') return;
      if (ev.source === 'player' || ev.source === 'system') return endRanked('Not ranked: the guide made a move. Scramble again for a ranked run.');
      if (ev.source === 'user') ranked.moves.push(ev.tok);
      else if (ev.source === 'undo') ranked.moves.pop();
      if (ranked.moves.length && isSolved(ctrl.state)) {
        const run = { mode: 'guided', ticket: ranked.ticket, solution: formatMoves(ranked.moves), ms: performance.now() - ranked.start, method, label: `Guided · ${METHOD_OPTIONS[method] || method}` };
        endRanked();
        if (plan && method !== 'fewest') offerRanked(run);
        else toast('Solved! Ranked guided runs count when you follow a method guide (press G before you start).');
      }
    });
    const offPlayer = player.on(() => {
      update();
      // Back on the guide (▶ / → put the cube back): drop the old warning.
      if (status.classList.contains('bad') && !player.offPlan) setStatus();
    });

    this.onKey = (k) => {
      if (k === 'scramble') scramble();
      else if (k === 'guide') guide();
      else if (k === 'hint') {
        if (!player.loaded || player.done) return toast('Press G to get a guide first');
        const tok = player.moves[player.index].tok;
        ctrl.view.highlight(ctrl.view.layerFacelets(tok));
        toast(`Next: ${tok} = ${describeMove(tok).title}`);
      }
      else if (k === 'space' && mode === 'practice') return true;
      return false;
    };
    this.cleanup = () => { disposed = true; cancelAnimationFrame(clockRaf); offMove(); offPlayer(); offRanked(); };
    render();
  },
  unmount() { this.cleanup?.(); },
};
