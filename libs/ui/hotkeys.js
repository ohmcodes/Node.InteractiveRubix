// Keyboard: turn layers, drive the player, undo/redo, open help.
// Letters turn faces (Shift = counter-clockwise); press 2 first for a half turn.
import { getSettings, setSettings } from './theme.js';

const MOVE_KEYS = { KeyU: 'U', KeyD: 'D', KeyL: 'L', KeyR: 'R', KeyF: 'F', KeyB: 'B', KeyM: 'M', KeyE: 'E', KeyS: 'S', KeyX: 'x', KeyY: 'y', KeyZ: 'z' };

export const HOTKEYS = [
  ['U D L R F B', 'Turn a face clockwise'],
  ['Shift + letter', 'Turn counter-clockwise (prime)'],
  ['2 then letter', 'Half turn (e.g. 2 R = R2)'],
  ['M E S', 'Middle slices'],
  ['X Y Z', 'Rotate the whole cube'],
  ['Space', 'Play / pause'],
  ['← →', 'Previous / next move'],
  ['↓', 'Play the current step'],
  ['Home', 'Restart'],
  ['[ ]', 'Slower / faster turns'],
  ['V', 'Reset the view'],
  ['Ctrl+Z / Ctrl+Y', 'Undo / redo your moves'],
  ['N', 'New scramble'],
  ['G', 'Guide me from here'],
  ['H', 'Hint: show the next move'],
  ['Enter', 'Start / stop the timer (Free play)'],
  ['T', 'Dark / light theme'],
  ['P', 'Hide / show the side panel'],
  ['K', 'Show / hide the face names (Front, Back, Left, Right, Top, Down)'],
  ['?', 'This help'],
];

export function bindHotkeys({ ctrl, player, toggleTheme, togglePanel, openHelp, screen }) {
  let double = false;
  window.addEventListener('keydown', (e) => {
    const t = e.target;
    if (t.closest?.('input, textarea, select, [contenteditable]') || document.querySelector('dialog[open]')) return;
    if (e.altKey || e.metaKey) return;
    // Enter/Space on a focused button should press the button, not fire a hotkey too.
    if ((e.code === 'Enter' || e.code === 'Space') && t.closest?.('button, a, [role=button]')) return;
    if (e.ctrlKey) {
      if (e.code === 'KeyZ') { e.preventDefault(); player.pause(); ctrl.undo(); }
      else if (e.code === 'KeyY') { e.preventDefault(); player.pause(); ctrl.redo(); }
      return;
    }
    const scr = screen();
    if (e.key === '?') { openHelp(); return; }
    if (e.key === '2' || e.code === 'Digit2') { double = true; return; }
    if (MOVE_KEYS[e.code] && !(scr?.ownsKey?.(e))) {
      e.preventDefault();
      const tok = MOVE_KEYS[e.code] + (double ? '2' : e.shiftKey ? "'" : '');
      double = false;
      if (player.playing) player.pause(); // your turn takes over from the guide
      ctrl.move(tok, 'user');
      return;
    }
    double = false;
    switch (e.code) {
      case 'Space': e.preventDefault(); if (scr?.onKey?.('space')) return; player.toggle(); break;
      case 'ArrowRight': e.preventDefault(); player.next(); break;
      case 'ArrowLeft': e.preventDefault(); player.prev(); break;
      case 'ArrowDown': e.preventDefault(); player.nextStep(); break;
      case 'Home': player.goto(0); break;
      case 'BracketLeft': setSettings({ speed: Math.max(0.25, getSettings().speed - 0.25) }); break;
      case 'BracketRight': setSettings({ speed: Math.min(3, getSettings().speed + 0.25) }); break;
      case 'KeyT': toggleTheme(); break;
      case 'KeyP': togglePanel?.(); break;
      case 'KeyV': ctrl.view.resetCamera(); break;
      case 'KeyK': setSettings({ faceLabels: !getSettings().faceLabels }); break;
      case 'KeyN': scr?.onKey?.('scramble'); break;
      case 'KeyG': scr?.onKey?.('guide'); break;
      case 'KeyH': scr?.onKey?.('hint'); break;
      case 'Enter': scr?.onKey?.('enter'); break;
      default:
    }
  });
}
