// Owns the logical cube state and drives the view: a queue of animated moves,
// undo/redo for the player's own turns, drag-to-turn and paint mode.
import { solvedState, applyMove, stateColors } from '../cube/cube.js';
import { invertMove } from '../cube/notation.js';
import { CubeView, moveFromDrag } from '../render/cubeView.js';

export class CubeController {
  constructor(host) {
    this.view = new CubeView(host);
    this.state = solvedState();
    this.queue = [];
    this.running = false;
    this.speed = 1;
    this.baseDuration = 400; // ms per quarter turn at 1x
    this.undoStack = []; this.redoStack = [];
    this.listeners = new Set();
    this.paint = null; // function(facelet) when painting
    this.paintColors = null;
    this.interactive = true;
    this.lockTurns = () => false; // set by the app: true while a guide plays
    this.view.setColors(stateColors(this.state));
    this.bindPointer(host);
  }

  on(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); }
  emit(ev) { for (const fn of this.listeners) fn(ev); }

  get duration() { return this.baseDuration / this.speed; }

  /** Replace the state with no animation. Clears the queue. */
  setState(state, { keepHistory = false } = {}) {
    // Drop queued and in-flight moves: their results would overwrite this state.
    this.gen = (this.gen || 0) + 1;
    const dropped = this.inflight ? [this.inflight, ...this.queue] : this.queue;
    this.queue = [];
    this.inflight = null;
    // Dropped moves never happen, so take them back out of the undo history
    // (newest first), or a later undo would undo a move that was never made.
    for (const q of [...dropped].reverse()) {
      if (q.source === 'user') this.undoStack.pop();
      else if (q.source === 'undo' && this.redoStack.length) this.undoStack.push(this.redoStack.pop());
    }
    this.view.cancelAnim();
    this.view.clearRecent(); // a jump, not a turn: no piece "just moved"
    for (const q of dropped) q.resolve();
    this.state = Uint8Array.from(state);
    if (!keepHistory) { this.undoStack = []; this.redoStack = []; }
    if (!this.paintColors) this.view.setColors(stateColors(this.state));
    this.emit({ type: 'set', state: this.state });
  }

  /**
   * Queue a move. source: 'user' (recorded for undo), 'player', 'system'.
   * @returns {Promise<void>} resolves when this move has finished animating
   */
  move(tok, source = 'user') {
    if (this.paint) return Promise.resolve(); // painting: turning would wipe the painted colors
    return new Promise((resolve) => {
      if (source === 'user') { this.undoStack.push(tok); if (!this.redoing) this.redoStack = []; }
      this.queue.push({ tok, source, resolve });
      this.pump();
    });
  }

  async moves(list, source = 'system') { for (const t of list) await this.move(t, source); }

  async pump() {
    if (this.running) return;
    this.running = true;
    while (this.queue.length) {
      const item = this.queue.shift();
      const { tok, source, resolve } = item;
      this.inflight = item;
      const gen = this.gen;
      const next = applyMove(this.state, tok);
      const dur = this.queue.length > 3 ? this.duration / 2 : this.duration;
      this.emit({ type: 'turn', tok, source }); // start of the animation (sound effects)
      await this.view.animateMove(tok, stateColors(next), dur);
      if (gen !== this.gen) { resolve(); continue; } // setState happened meanwhile
      this.inflight = null;
      this.state = next;
      this.emit({ type: 'move', tok, source, state: this.state });
      resolve();
    }
    this.running = false;
  }

  whenIdle() {
    return new Promise((res) => {
      const check = () => (this.running || this.queue.length ? setTimeout(check, 30) : res());
      check();
    });
  }

  undo() {
    const t = this.undoStack.pop();
    if (!t) return;
    this.redoStack.push(t);
    this.move(invertMove(t), 'undo');
  }
  redo() {
    const t = this.redoStack.pop();
    if (!t) return;
    this.redoing = true;
    this.move(t, 'user');
    this.redoing = false;
  }

  /** Paint mode: show arbitrary colors and report clicked stickers. */
  startPaint(colors, onPaint) { this.paintColors = colors; this.paint = onPaint; this.view.setColors(colors); }
  updatePaint(colors) { this.paintColors = colors; this.view.setColors(colors); }
  stopPaint() { this.paint = null; this.paintColors = null; this.view.setColors(stateColors(this.state)); }

  // A press that starts on a sticker belongs to the cube (turn a layer). A press
  // on the background belongs to the camera (look around, pinch to zoom).
  // We listen on the host in the capture phase, so we see the press before the
  // canvas does, and a sticker press is stopped there: the camera controls never
  // hear about it. (Toggling controls.enabled instead was unreliable on touch:
  // on Safari the controls could grab the finger first and spin the view while
  // the layer turned.)
  bindPointer(host) {
    const el = this.view.renderer.domElement;
    let drag = null;          // the sticker press in progress
    const camera = new Set(); // pointers the camera controls are using
    const mine = new Set();   // pointers we kept from the camera
    const onCanvas = (e) => e.target === el;
    host.addEventListener('pointerdown', (e) => {
      if (!onCanvas(e)) return;
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      // A pinch or rotate is already going: extra fingers are part of it.
      if (camera.size) { camera.add(e.pointerId); return; }
      // One gesture at a time: ignore extra fingers during a sticker swipe.
      if (mine.size) { mine.add(e.pointerId); e.stopPropagation(); return; }
      const f = this.view.pick(e.clientX, e.clientY);
      // Background, or a guide is playing: let the camera have it.
      if (f === null || (!this.paint && (!this.interactive || this.lockTurns()))) { camera.add(e.pointerId); return; }
      e.stopPropagation();
      e.preventDefault();
      mine.add(e.pointerId);
      if (this.paint) { this.paint(f); return; }
      drag = { f, x: e.clientX, y: e.clientY, id: e.pointerId };
    }, { capture: true });
    window.addEventListener('pointermove', (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (Math.hypot(dx, dy) < 14) return;
      const tok = moveFromDrag(this.view, drag.f, dx, dy);
      drag = null; // one turn per swipe; keep holding and nothing else happens
      if (tok) this.move(tok, 'user');
    });
    const end = (e) => {
      camera.delete(e.pointerId); mine.delete(e.pointerId);
      if (drag && drag.id === e.pointerId) drag = null;
    };
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
  }
}
