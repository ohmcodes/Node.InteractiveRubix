// Ranked runs: get a server scramble (a "ticket") and offer to post the time.
// Works offline too: with no server, getTicket returns null and the run is
// simply not ranked.
import { h, toast } from './dom.js';
import { api } from './api.js';
import { account } from './account.js';
import { getSettings, setSettings } from './theme.js';

export const MODE_NAMES = { speed: 'Free play', guided: 'Guided', alg: 'Algorithm drills' };

/** m:ss.cc above a minute, else s.cc */
export function fmtTime(ms) {
  if (ms == null) return '–';
  if (ms === Infinity) return 'DNF';
  const s = ms / 1000;
  if (s < 60) return s.toFixed(2);
  const m = Math.floor(s / 60);
  return `${m}:${(s - m * 60).toFixed(2).padStart(5, '0')}`;
}

/** A ranked scramble, or null if the server can't be reached. */
export async function getTicket(mode, variant = '') {
  try { return await api.ticket(mode, variant); } catch { return null; }
}

async function post(run) {
  try {
    const r = await api.postTime({ ticket: run.ticket, solution: run.solution, ms: Math.round(run.ms), method: run.method, displayName: account().name });
    const best = r.best;
    const label = run.label || MODE_NAMES[r.mode];
    if (best && best.ms === r.ms) toast(`🏆 New best! #${best.rank} of ${r.total} on ${label}`, 'good');
    else if (best) toast(`Posted. Your best is ${fmtTime(best.ms)} s (#${best.rank} of ${r.total})`, 'good');
    return r;
  } catch (e) { toast(e.message, 'bad'); return null; }
}

/**
 * After a ranked run: post it (setting "always"), skip it ("never"), or ask.
 * @param {{ticket:string, solution:string, ms:number, method?:string, label?:string}} run
 */
export function offerRanked(run) {
  const pref = getSettings().rankedPost || 'ask';
  if (pref === 'never') return;
  if (pref === 'always') { post(run); return; }
  const who = account();
  const dlg = h('dialog', { 'aria-label': 'Post your time' },
    h('div', { class: 'dlg-head' }, h('h2', {}, `⏱ ${fmtTime(run.ms)} s`), h('button', { class: 'btn ghost icon', 'aria-label': 'Close', onclick: () => dlg.close() }, '✕')),
    h('div', { class: 'dlg-body' },
      h('p', { style: { margin: 0 } }, `Post this time to the ${run.label || MODE_NAMES[run.mode] || ''} leaderboard as `, h('b', {}, who.name), who.type === 'itch' ? ' (itch.io)' : ' (guest)', '?'),
      h('p', { class: 'muted small', style: { margin: 0 } }, who.type === 'itch' ? 'Your itch.io name is shown.' : 'Change your name in Settings, or sign in with itch.io on the Leaderboard tab.'),
      h('div', { class: 'row' },
        h('button', { class: 'btn primary', onclick: () => { dlg.close(); post(run); } }, 'Post'),
        h('button', { class: 'btn', onclick: () => { setSettings({ rankedPost: 'always' }); dlg.close(); post(run); } }, 'Always post'),
        h('button', { class: 'btn ghost', onclick: () => dlg.close() }, 'Not now'))));
  dlg.addEventListener('close', () => dlg.remove());
  document.body.append(dlg);
  dlg.showModal();
}
