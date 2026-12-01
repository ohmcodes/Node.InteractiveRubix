// localStorage wrapper that never throws (private mode, blocked storage).
const PREFIX = 'rubix:';
export function load(key, fallback) {
  try { const v = localStorage.getItem(PREFIX + key); return v === null ? fallback : JSON.parse(v); } catch { return fallback; }
}
export function save(key, value) {
  try { localStorage.setItem(PREFIX + key, JSON.stringify(value)); } catch { /* storage unavailable */ }
}
export function clientId() {
  let id = load('clientId', null);
  if (!id) { id = (crypto.randomUUID?.() || String(Math.random()).slice(2) + Date.now()); save('clientId', id); }
  return id;
}
