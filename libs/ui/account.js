// Who is playing: a guest (a random name, kept in Settings) or an itch.io
// account. Guests need nothing; signing in with itch.io puts your itch name on
// the leaderboard and on what you share, on any device.
import { load, save } from './storage.js';
import { getSettings, setSettings } from './theme.js';
import { api } from './api.js';

const ADJ = ['Swift', 'Clever', 'Brave', 'Calm', 'Lucky', 'Quick', 'Bold', 'Sunny', 'Witty', 'Nimble', 'Steady', 'Bright', 'Cosmic', 'Mighty', 'Snappy', 'Zesty'];
const ANIMAL = ['Otter', 'Fox', 'Panda', 'Koala', 'Falcon', 'Lynx', 'Gecko', 'Badger', 'Heron', 'Tiger', 'Dolphin', 'Owl', 'Rabbit', 'Puffin', 'Lemur', 'Moose'];
const pick = (a) => a[Math.floor(Math.random() * a.length)];

export const randomName = () => `${pick(ADJ)} ${pick(ANIMAL)} ${Math.floor(Math.random() * 900) + 100}`;

/** The guest name, made up once if the player never set one. */
export function guestName() {
  let n = (getSettings().name || '').trim();
  if (!n) { n = randomName(); setSettings({ name: n }); }
  return n;
}

const listeners = new Set();
export const onAccount = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };
const emit = () => { for (const fn of listeners) fn(account()); };

/** { type: 'itch'|'guest', name, user? } */
export function account() {
  const s = load('session', null);
  if (s?.token && s.user) return { type: 'itch', name: s.user.displayName, user: s.user };
  return { type: 'guest', name: guestName() };
}

/** Check a saved session is still valid (on start-up). */
export async function refreshAccount() {
  if (!load('session', null)?.token) return;
  try { const user = await api.me(); save('session', { ...load('session', null), user }); emit(); }
  catch (e) { if (e.status === 401) { save('session', null); emit(); } }
}

let itchEnabled = null;
/** Is sign-in with itch.io set up on the server? Cached. */
export async function itchAvailable() {
  if (itchEnabled === null) { try { itchEnabled = !!(await api.authConfig()).itch; } catch { itchEnabled = false; } }
  return itchEnabled;
}

/**
 * Sign in with itch.io in a popup, then wait for the server to finish.
 * Must be called from a click (the popup is opened before any await so
 * browsers don't block it). onLink(url) is called if the popup was blocked,
 * so the page can show a link to click instead.
 */
export async function signInWithItch({ onLink } = {}) {
  let win = window.open('', 'rubix-itch-login', 'width=520,height=720');
  const { url, state } = await api.itchStart();
  if (win && !win.closed) win.location.href = url;
  else { win = null; onLink?.(url); }
  const until = Date.now() + 5 * 60 * 1000;
  while (Date.now() < until) {
    await new Promise((r) => setTimeout(r, 1500));
    const r = await api.itchPoll(state); // throws on cancel / failure / expiry
    if (r.token) {
      save('session', { token: r.token, user: r.user });
      try { win?.close(); } catch { /* other origin */ }
      emit();
      return account();
    }
  }
  throw new Error('Sign-in timed out. Try again');
}

export async function signOut() {
  try { await api.logout(); } catch { /* signed out locally anyway */ }
  save('session', null);
  emit();
}

/** Rename the guest. */
export function setGuestName(name) {
  const n = String(name || '').trim().slice(0, 32);
  setSettings({ name: n || randomName() });
  emit();
}
