// Plays a list of steps on the cube: play/pause, move or step at a time,
// backwards, loop, speed. Used by guides, algorithm previews and community solves.
import { applyMove, statesEqual } from '../cube/cube.js';
import { invertMove } from '../cube/notation.js';

export class Player {
  constructor(ctrl) {
    this.ctrl = ctrl;
    this.moves = []; // {tok, step}
    this.steps = [];
    this.index = 0;
    this.playing = false;
    this.loop = false;
    this.loopScope = 'stage'; // what Loop repeats: 'step', 'stage' (steps carry .stage) or 'all'
    this.gap = 300; // pause between moves while playing (ms), set from settings
    this.start = null;
    this.listeners = new Set();
    this.token = 0;
  }

  on(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); }
  emit() { for (const fn of this.listeners) fn(this); }

  get loaded() { return this.moves.length > 0; }
  get done() { return this.index >= this.moves.length; }
  get currentStep() {
    // At the end of a looping round the index already points at the next
    // step's first move. Keep showing the looping step, or the side panel
    // flicks to the next step and back every round.
    const i = this.loopEnd != null && this.index === this.loopEnd && this.index > 0 ? this.index - 1 : this.index;
    return this.moves[Math.min(i, this.moves.length - 1)]?.step ?? -1;
  }

  /** @param {{start:Uint8Array, steps:{title:string, moves:string[]}[], title?:string}} p */
  load({ start, steps, title = '' }) {
    this.stop();
    this.start = Uint8Array.from(start);
    // The cube state before each move, so we can tell when the real cube no
    // longer matches the guide (someone turned it during playback).
    this.states = [this.start];
    this.steps = steps;
    this.title = title;
    this.moves = steps.flatMap((s, step) => s.moves.map((tok) => ({ tok, step })));
    for (const m of this.moves) this.states.push(applyMove(this.states[this.states.length - 1], m.tok));
    this.index = 0;
    this.ctrl.setState(this.start);
    this.emit();
  }

  clear() { this.stop(); this.moves = []; this.steps = []; this.states = []; this.index = 0; this.start = null; this.emit(); }

  /** True when the cube (at rest) is not where the guide says it should be. */
  get offPlan() {
    if (!this.loaded || this.ctrl.running || this.ctrl.queue.length) return false;
    return !statesEqual(this.ctrl.state, this.states[this.index]);
  }

  /** Put the cube back where the guide is, if it was turned off the plan. */
  resync() {
    if (this.loaded && !statesEqual(this.ctrl.state, this.states[this.index])) this.ctrl.setState(this.states[this.index], { keepHistory: true });
  }

  /** [from, to) move indexes Loop repeats: the current step, stage, or everything. */
  loopRange() {
    const n = this.moves.length;
    // Between rounds the index sits on the next step's first move: count it as the looping one.
    const at = Math.min(this.loopEnd != null && this.index === this.loopEnd && this.index > 0 ? this.index - 1 : this.index, n - 1);
    const key = this.loopScope === 'step' ? (i) => this.moves[i].step
      : this.loopScope === 'stage' ? (i) => this.steps[this.moves[i].step]?.stage : null;
    if (!key || at < 0 || key(at) === undefined) return [0, n];
    const s = key(at);
    let a = at, b = at;
    while (a > 0 && key(a - 1) === s) a--;
    while (b < n && key(b) === s) b++;
    return [a, b];
  }

  /** True while Loop is repeating one step or stage (not the whole solve). */
  get loopingPart() { return this.playing && this.loop && this.loopScope !== 'all'; }

  /**
   * While a step (or stage) loops, ⏮ ⏭ ⏩ move the loop to the previous or next
   * step and keep looping there, instead of stopping it.
   */
  skipLoop(dir) {
    const [from, to] = this.loopRange();
    let target = to;
    if (dir < 0) {
      if (from === 0) target = 0;
      else { const keep = this.index; this.index = from - 1; target = this.loopRange()[0]; this.index = keep; }
    }
    if (target >= this.moves.length) target = from; // last one: keep looping it
    this.goto(target);
    this.play();
  }

  /** Loop one step: jump to its start and play it over and over. */
  loopStep(step) {
    this.loopScope = 'step'; this.loop = true;
    this.gotoStep(step);
    this.play();
  }

  stop() { this.loopEnd = null; this.playing = false; this.partial = 0; this.token++; }

  async play() {
    if (!this.loaded || this.playing) return;
    if (this.done) this.goto(this.loop ? this.loopRange()[0] : 0);
    await this.ctrl.whenIdle();
    if (this.playing) return;
    this.resync();
    this.playing = true;
    const my = ++this.token;
    const [from, to] = this.loopRange();
    this.loopEnd = this.loop ? to : null;
    this.emit();
    while (this.playing && my === this.token) {
      this.loopEnd = this.loop ? to : null; // Loop can be turned on/off mid-play
      if (this.done || (this.loop && this.index >= to)) {
        if (!this.loop) break;
        await wait(900);
        if (my !== this.token) return;
        // Not goto(): that would stop() this very loop.
        this.index = from;
        this.ctrl.setState(this.states[from]);
        this.emit();
        await wait(400);
        continue;
      }
      if (!statesEqual(this.ctrl.state, this.states[this.index])) break; // turned by hand: stop, the card says so
      await this.ctrl.move(this.moves[this.index].tok, 'player');
      if (my !== this.token) return;
      this.index++;
      this.emit();
      if (!this.done && this.gap > 0) { await wait(this.gap); if (my !== this.token) return; }
    }
    if (my === this.token) { this.playing = false; this.loopEnd = null; this.emit(); }
  }

  pause() { this.stop(); this.emit(); }
  toggle() { this.playing ? this.pause() : this.play(); }

  async next() {
    if (this.loopingPart) return this.skipLoop(1);
    this.pause();
    await this.ctrl.whenIdle();
    if (this.done) return;
    this.resync();
    const { tok } = this.moves[this.index];
    const p = this.ctrl.move(tok, 'player');
    this.index++;
    this.emit();
    await p;
  }

  async prev() {
    if (this.loopingPart) return this.skipLoop(-1);
    this.pause();
    await this.ctrl.whenIdle();
    if (this.index === 0) return;
    this.resync();
    const p = this.ctrl.move(invertMove(this.moves[this.index - 1].tok), 'player');
    this.index--;
    this.emit();
    await p;
  }

  /** Play exactly the rest of the current step. */
  async nextStep() {
    if (this.loopingPart) return this.skipLoop(1);
    this.pause();
    await this.ctrl.whenIdle();
    if (this.done) return;
    this.resync();
    const step = this.moves[this.index].step;
    const my = ++this.token;
    this.playing = true; this.emit();
    while (!this.done && this.moves[this.index].step === step && my === this.token) {
      if (!statesEqual(this.ctrl.state, this.states[this.index])) break;
      await this.ctrl.move(this.moves[this.index].tok, 'player');
      if (my !== this.token) return;
      this.index++; this.emit();
      if (!this.done && this.moves[this.index].step === step && this.gap > 0) { await wait(this.gap); if (my !== this.token) return; }
    }
    if (my === this.token) { this.playing = false; this.emit(); }
  }

  /** Jump without animation. */
  goto(i) {
    this.stop();
    this.index = Math.max(0, Math.min(i, this.moves.length));
    this.ctrl.setState(this.states[this.index]);
    this.emit();
  }

  gotoStep(step) {
    const looping = this.loopingPart;
    const i = this.moves.findIndex((m) => m.step === step);
    if (i < 0) return;
    this.goto(i);
    if (looping) this.play(); // picked another step while looping: loop that one
  }
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
