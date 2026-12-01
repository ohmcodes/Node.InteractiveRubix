// Small inline SVG icons shared by the player bar and the guide panel.
import { h } from './dom.js';

// Same loop arrows for all three, with a mark inside: 1 = one step,
// stacked bars = a stage (several steps), ∞ = the whole solve. Drawn as SVG
// because emoji like 🔂 and ♾ look alike, or are missing, in many fonts.
const LOOP_MARK = {
  step: '<text x="12" y="15.2" text-anchor="middle" font-size="10" font-weight="800" fill="currentColor" stroke="none">1</text>',
  stage: '<path d="M8 9.2h8M8 12h8M8 14.8h8" stroke-width="1.8"/>',
  all: '<path d="M12 12c-1.2-1.6-2-2.2-3-2.2a2.2 2.2 0 0 0 0 4.4c1 0 1.8-.6 3-2.2s2-2.2 3-2.2a2.2 2.2 0 0 1 0 4.4c-1 0-1.8-.6-3-2.2z" stroke-width="1.9"/>',
};
export const loopIcon = (id) => {
  const s = h('span', { class: 'loop-svg', 'aria-hidden': 'true' });
  s.innerHTML = `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m17 2 4 4-4 4"/><path d="M3 11V9a3 3 0 0 1 3-3h15"/><path d="m7 22-4-4 4-4"/><path d="M21 13v2a3 3 0 0 1-3 3H3"/>${LOOP_MARK[id]}</svg>`;
  return s;
};
