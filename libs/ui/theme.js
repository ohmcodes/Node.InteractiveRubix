// Settings (theme, accent, sticker colors, speed) stored per browser.
import { load, save } from './storage.js';

export const ACCENTS = {
  ocean: { name: 'Ocean', color: '#3b82f6' },
  ember: { name: 'Ember', color: '#f97316' },
  forest: { name: 'Forest', color: '#22c55e' },
  neon: { name: 'Neon', color: '#d946ef' },
  gold: { name: 'Gold', color: '#eab308' },
  mono: { name: 'Mono', color: '#94a3b8' },
};

export const CUBE_SCHEMES = {
  standard: { name: 'Standard', U: '#ffd500', D: '#ffffff', F: '#009b48', B: '#0046ad', R: '#ff5800', L: '#b71234', X: '#5b5f6b' },
  bright: { name: 'Bright', U: '#ffeb3b', D: '#f5f5f5', F: '#00e676', B: '#2979ff', R: '#ff9100', L: '#ff1744', X: '#5b5f6b' },
  pastel: { name: 'Pastel', U: '#fde68a', D: '#f8fafc', F: '#86efac', B: '#93c5fd', R: '#fdba74', L: '#fca5a5', X: '#5b5f6b' },
  colorblind: { name: 'Color-blind friendly', U: '#f0e442', D: '#ffffff', F: '#009e73', B: '#0072b2', R: '#e69f00', L: '#cc79a7', X: '#5b5f6b' },
};

const DEFAULTS = { mode: 'system', accent: 'ocean', scheme: 'standard', speed: 1, pause: 300, sound: true, volume: 0.5, rankedPost: 'ask', hints: true, recent: true, loopScope: 'stage', faceLabels: false, name: '' };
let settings = { ...DEFAULTS, ...load('settings', {}) };
if (settings.loopStage === false) settings.loopScope = 'all'; // older on/off setting
delete settings.loopStage;
const listeners = new Set();

export const getSettings = () => settings;
export function setSettings(patch) {
  settings = { ...settings, ...patch };
  save('settings', settings);
  apply();
  for (const fn of listeners) fn(settings);
}
export const onSettings = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };

const media = window.matchMedia('(prefers-color-scheme: dark)');
media.addEventListener?.('change', () => apply());

export function resolvedMode() {
  return settings.mode === 'system' ? (media.matches ? 'dark' : 'light') : settings.mode;
}

export function apply() {
  const root = document.documentElement;
  root.dataset.theme = resolvedMode();
  root.style.setProperty('--accent', (ACCENTS[settings.accent] || ACCENTS.ocean).color);
}

export const palette = () => CUBE_SCHEMES[settings.scheme] || CUBE_SCHEMES.standard;
