// Build: make your own solution, segment by segment, from a scramble to solved.
// Every turn you make (drag, keys, move pad or typed moves) is recorded into
// the current segment. Name each segment (Cross, F2L 1, …), add a note, replay
// it, share the whole solve, or share one segment as an algorithm.
import { h, clear, toast } from '../libs/ui/dom.js';
import { solvedState, applyMove, applyMoves, isSolved } from '../libs/cube/cube.js';
import { parseMoves, formatMoves, invertMoves, countMoves } from '../libs/cube/notation.js';
import { randomScramble } from '../libs/cube/scramble.js';
import { requestPlan } from '../libs/ui/solverClient.js';
import { load, save } from '../libs/ui/storage.js';
import { openSubmit, openShareAlg, METHOD_NAMES } from './community.js';
import { saveMyAlg } from '../libs/ui/myAlgs.js';

const MAX_SEGMENTS = 30; // same limit as the server
export const SEGMENT_NAMES = {
  beginner: ['White cross', 'White corners', 'Middle layer', 'Yellow cross', 'Match the top edges', 'Put corners in place', 'Twist the corners'],
  cfop2: ['Cross', 'F2L 1', 'F2L 2', 'F2L 3', 'F2L 4', 'OLL (edges)', 'OLL (corners)', 'PLL (corners)', 'PLL (edges)', 'AUF'],
  cfop: ['Cross', 'F2L 1', 'F2L 2', 'F2L 3', 'F2L 4', 'OLL', 'PLL', 'AUF'],
  roux: ['First block', 'Second block', 'CMLL', 'LSE: edge orientation', 'LSE: UL and UR', 'LSE: last 4 edges'],
  zz: ['EOLine', 'Left block', 'Right block', 'Last layer', 'AUF'],
  other: [],
};
const suggest = (method, i) => (SEGMENT_NAMES[method] || [])[i] || `Step ${i + 1}`;
const blankBuild = () => ({ scramble: [], method: 'cfop', segments: [] });

// A saved build from an older version (or edited by hand) must not stop the
// tab from opening: check its shape and that every move is real.
function loadBuild() {
  const isMoves = (a) => Array.isArray(a) && a.every((t) => typeof t === 'string');
  try {
    const v = load('build', null);
    if (!v || !isMoves(v.scramble) || !Array.isArray(v.segments)) return blankBuild();
    const segments = v.segments.map((s) => ({ title: String(s?.title ?? ''), note: String(s?.note ?? ''), moves: s?.moves }));
    if (!segments.every((s) => isMoves(s.moves))) return blankBuild();
    applyMoves(solvedState(), [...v.scramble, ...segments.flatMap((s) => s.moves)]); // throws on a bad move
    return { scramble: v.scramble, method: typeof v.method === 'string' ? v.method : 'cfop', segments };
  } catch { return blankBuild(); }
}

export default {
  id: 'build',
  title: 'Build',
  mount(ctx, side, arg) {
    const { ctrl, player, hud } = ctx;
    let b = loadBuild();
    const persist = () => save('build', b);
    const started = () => b.scramble.length > 0;
    const startState = () => applyMoves(solvedState(), b.scramble);
    const allMoves = () => b.segments.flatMap((s) => s.moves);
    const endState = () => applyMoves(startState(), allMoves());
    const current = () => b.segments[b.segments.length - 1];

    const status = h('div', { class: 'status-pill', hidden: true });
    hud.append(status);
    const names = h('datalist', { id: 'segment-names' });
    const method = h('select', { 'aria-label': 'Method', onchange: () => { b.method = method.value; persist(); drawNames(); } },
      Object.entries(METHOD_NAMES).map(([id, n]) => h('option', { value: id, selected: id === b.method }, n)));
    const custom = h('input', { type: 'text', placeholder: "Your own scramble, e.g. R U R' F2 …", 'aria-label': 'Scramble' });
    const typed = h('input', { type: 'text', placeholder: "Type moves, e.g. R U R' U'", 'aria-label': 'Moves to add', onkeydown: (e) => { if (e.key === 'Enter') addTyped(); } });
    const info = h('div', { class: 'mono small muted', style: { wordBreak: 'break-word' } });
    const list = h('div', { class: 'build-list' });
    const actions = h('div', { class: 'row' });

    side.append(
      h('div', { class: 'section-title' }, h('h2', {}, 'Build your solution'), h('span', { class: 'muted small' }, 'Ctrl+Z = undo')),
      h('p', { class: 'muted', style: { margin: 0 } }, 'Pick a scramble, then solve it one segment at a time. Every turn you make goes into the current segment. Name each segment so others can learn how you did it.'),
      h('label', { class: 'field' }, h('span', {}, 'Method (for segment names)'), method),
      h('div', { class: 'row' },
        h('button', { class: 'btn', onclick: () => confirmRestart() && begin(randomScramble()) }, '🔀 Random scramble'),
        h('button', { class: 'btn', onclick: () => useCurrent() }, '📦 Use the cube as it is')),
      h('div', { class: 'row' }, h('div', { class: 'grow' }, custom), h('button', { class: 'btn', onclick: () => useCustom() }, 'Use')),
      info, names, list,
      h('div', { class: 'row' }, h('div', { class: 'grow' }, typed), h('button', { class: 'btn', onclick: () => addTyped() }, 'Add moves')),
      actions,
    );

    function drawNames() {
      clear(names).append(...(SEGMENT_NAMES[b.method] || []).map((n) => h('option', { value: n })));
    }

    function confirmRestart() {
      return !allMoves().length || confirm('Start a new build? Your current segments will be cleared.');
    }

    function begin(scramble) {
      player.clear();
      b = { scramble, method: b.method, segments: [{ title: suggest(b.method, 0), note: '', moves: [] }] };
      persist();
      ctrl.setState(startState());
      draw();
      toast('Solve it! Your turns go into "' + current().title + '"');
    }
    function useCustom() {
      try {
        const s = parseMoves(custom.value);
        if (!s.length) return toast('Type a scramble first', 'bad');
        if (isSolved(applyMoves(solvedState(), s))) return toast('That scramble leaves the cube solved', 'bad');
        if (confirmRestart()) { custom.value = ''; begin(s); }
      } catch (e) { toast(e.message, 'bad'); }
    }
    // Start from whatever is on the 3D cube (e.g. a cube from My cube).
    // A scramble is needed to share, so make one: the fewest-moves solution run backwards.
    async function useCurrent(given, confirmed = false) {
      await ctrl.whenIdle();
      // While a replay is loaded the cube shows a replay position, not the build.
      const state = given || (started() && player.loaded ? endState() : ctrl.state);
      if (isSolved(state)) return toast('The cube is solved. Scramble it, or load your cube on My cube first', 'bad');
      if (!confirmed && !confirmRestart()) return;
      try {
        toast('Working out a scramble for this position…');
        const plan = await requestPlan(state, 'fewest');
        if (disposed) return;
        begin(invertMoves(plan.stages.flatMap((st) => st.steps.flatMap((x) => x.moves))));
      } catch (e) { toast(e.message, 'bad'); }
    }
    function addTyped() {
      if (!started()) return toast('Pick a scramble first', 'bad');
      try {
        const m = parseMoves(typed.value);
        if (!m.length) return;
        typed.value = '';
        // Put the cube back at the end of the build before queueing, so the
        // moves land where they are recorded.
        if (player.loaded) { player.clear(); ctrl.setState(endState(), { keepHistory: true }); }
        for (const t of m) ctrl.move(t, 'user'); // recorded by the listener below
      } catch (e) { toast(e.message, 'bad'); }
    }
    async function newSegment() {
      await ctrl.whenIdle(); // moves still turning belong to the current segment
      if (b.segments.length >= MAX_SEGMENTS) return toast(`Up to ${MAX_SEGMENTS} segments`, 'bad');
      if (!current().moves.length) return toast('Make some moves in this segment first');
      b.segments.push({ title: suggest(b.method, b.segments.length), note: '', moves: [] });
      persist(); draw();
    }
    // Drop the moves of the last segment (or the whole last segment if it is empty).
    async function removeLast() {
      await ctrl.whenIdle();
      const seg = current();
      if (seg.moves.length) seg.moves = [];
      else if (b.segments.length > 1) b.segments.pop();
      else return;
      player.clear();
      persist();
      ctrl.setState(endState()); // also clears undo, which held the removed moves
      draw();
    }
    function nonEmpty() { return b.segments.map((s, i) => ({ ...s, i })).filter((s) => s.moves.length); }
    async function replay(fromSeg = null) {
      await ctrl.whenIdle();
      const segs = nonEmpty();
      if (!segs.length) return toast('Nothing to replay yet');
      player.load({ start: startState(), steps: segs.map((s) => ({ title: s.title, note: s.note, moves: s.moves })), title: 'Your solve' });
      if (fromSeg == null) player.play();
      else { player.gotoStep(segs.findIndex((s) => s.i === fromSeg)); player.nextStep(); }
    }
    async function share() {
      await ctrl.whenIdle();
      if (!isSolved(endState())) return toast('Finish the solve first: the cube must end solved', 'bad');
      openSubmit({
        scramble: formatMoves(b.scramble), method: b.method,
        segments: nonEmpty().map((s) => ({ title: s.title, moves: formatMoves(s.moves), note: s.note })),
      });
    }

    function setStatus() {
      if (!started()) { status.hidden = true; return; }
      status.hidden = false;
      const solved = isSolved(endState());
      status.className = 'status-pill' + (solved ? ' good' : '');
      status.textContent = solved ? `Solved in ${countMoves(allMoves())} moves ✓` : `Recording: ${current().title}`;
    }

    function draw() {
      setStatus();
      if (!started()) {
        info.textContent = '';
        clear(list).append(h('div', { class: 'card muted' }, 'Choose a random scramble, type your own, or use the cube as it is (for example after entering your real cube on My cube).'));
        clear(actions);
        return;
      }
      info.textContent = 'Scramble: ' + formatMoves(b.scramble);
      clear(list);
      const last = b.segments.length - 1;
      b.segments.forEach((seg, i) => {
        const title = h('input', { type: 'text', maxlength: 40, value: seg.title, list: 'segment-names', 'aria-label': `Segment ${i + 1} name`,
          oninput: () => { seg.title = title.value; persist(); setStatus(); } });
        const note = h('input', { type: 'text', maxlength: 200, value: seg.note, placeholder: 'Note for learners (optional)', 'aria-label': `Segment ${i + 1} note`,
          oninput: () => { seg.note = note.value; persist(); } });
        list.append(h('div', { class: 'build-seg' + (i === last ? ' current' : '') },
          h('header', {}, h('span', { class: 'num' }, i + 1), h('div', { class: 'grow' }, title), h('span', { class: 'muted small' }, `${countMoves(seg.moves)} moves`)),
          h('div', { class: 'mono small', style: { wordBreak: 'break-word' } }, seg.moves.length ? formatMoves(seg.moves) : (i === last ? 'Turn the cube: your moves appear here.' : '')),
          note,
          h('div', { class: 'row' },
            seg.moves.length ? h('button', { class: 'btn small', onclick: () => replay(i) }, '▶ Play') : null,
            seg.moves.length ? h('button', { class: 'btn small', onclick: () => openShareAlg({ title: seg.title, moves: formatMoves(seg.moves), notes: seg.note }) }, '⬆ Share as algorithm') : null,
            seg.moves.length ? h('button', { class: 'btn small', onclick: () => {
              try { const a = saveMyAlg({ name: seg.title, moves: formatMoves(seg.moves), note: seg.note }); toast(`Saved "${a.name}" to My algorithms`, 'good'); } catch (e) { toast(e.message, 'bad'); }
            } }, '★ Save as my algorithm') : null,
            i === last && (seg.moves.length || b.segments.length > 1) ? h('button', { class: 'btn ghost small', onclick: () => removeLast() }, seg.moves.length ? 'Clear moves' : 'Remove segment') : null)));
      });
      const solved = isSolved(endState());
      clear(actions).append(...[
        solved ? null : h('button', { class: 'btn', onclick: () => newSegment() }, '+ Next segment'),
        h('button', { class: 'btn', onclick: () => replay() }, '▶ Replay all'),
        h('button', { class: 'btn' + (solved ? ' primary' : ''), onclick: () => share() }, '⬆ Share to community'),
        h('button', { class: 'btn ghost', onclick: () => { if (confirmRestart()) { player.clear(); b = { ...blankBuild(), method: b.method }; persist(); ctrl.setState(solvedState()); draw(); } } }, 'Start over'),
      ].filter(Boolean));
    }

    // Record the user's own turns into the current segment.
    let disposed = false, resyncing = false;
    async function resyncWhenIdle() {
      if (resyncing) return;
      resyncing = true;
      await ctrl.whenIdle();
      resyncing = false;
      if (!disposed) ctrl.setState(endState(), { keepHistory: true });
    }
    const off = ctrl.on((ev) => {
      if (ev.type !== 'move' || !started() || (ev.source !== 'user' && ev.source !== 'undo')) return;
      if (ev.source === 'user') current().moves.push(ev.tok);
      else {
        // Undo: take the move back from the last segment that has moves.
        const seg = [...b.segments].reverse().find((s) => s.moves.length);
        if (seg) seg.moves.pop();
      }
      // A turn while a replay is loaded was made on the replay position.
      // Keep recording every turn, and once the queue is empty put the cube at
      // the end of the build (which now includes those turns). Resetting at
      // once would drop turns still in the queue.
      if (player.loaded) { player.clear(); resyncWhenIdle(); }
      persist();
      draw();
      if (ev.source === 'user' && isSolved(endState())) toast(`Solved in ${countMoves(allMoves())} moves! Share it, or replay it first.`, 'good');
    });

    this.onKey = (k) => {
      if (k === 'scramble') { if (confirmRestart()) begin(randomScramble()); return true; }
      return false;
    };
    this.cleanup = () => { disposed = true; off(); };
    player.clear();
    drawNames();
    if (arg?.state) {
      // Sent here from My cube with a painted cube.
      ctrl.setState(arg.state);
      draw();
      if (confirmRestart()) useCurrent(arg.state, true);
      else ctrl.setState(endState());
    } else {
      if (started()) ctrl.setState(endState());
      draw();
    }
  },
  unmount() { this.cleanup?.(); },
};
