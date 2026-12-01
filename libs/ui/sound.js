// Sound effects, made with Web Audio at run time (no audio files to load).
// A turn is a short filtered noise "clack" with a little random pitch, so a
// run of moves doesn't sound like a machine gun. Browsers only allow audio
// after the user has interacted with the page, so the context is created
// (or resumed) on the first pointer or key press.
let ctx = null, master = null, noise = null;
let enabled = true, volume = 0.5;

function ensure() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = volume;
    master.connect(ctx.destination);
    // One second of white noise, reused for every click.
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

/** Call once at start-up: unlocks audio on the first user gesture. */
export function initSound() {
  const unlock = () => { ensure(); window.removeEventListener('pointerdown', unlock); window.removeEventListener('keydown', unlock); };
  window.addEventListener('pointerdown', unlock);
  window.addEventListener('keydown', unlock);
}

export function setSound({ on, vol }) {
  if (on !== undefined) enabled = !!on;
  if (vol !== undefined) volume = Math.max(0, Math.min(1, vol));
  if (master) master.gain.value = volume;
}

/**
 * The click of a layer turn.
 * @param {{half?:boolean, soft?:boolean}} o half turns are a bit longer; soft = played by the guide
 */
export function playTurn({ half = false, soft = false } = {}) {
  if (!enabled || !volume || !ensure() || ctx.state !== 'running') return;
  const t = ctx.currentTime;
  const src = ctx.createBufferSource();
  src.buffer = noise;
  src.playbackRate.value = 0.9 + Math.random() * 0.25;
  const band = ctx.createBiquadFilter();
  band.type = 'bandpass';
  band.frequency.value = (half ? 1400 : 1900) + Math.random() * 500;
  band.Q.value = 1.4;
  const g = ctx.createGain();
  const peak = soft ? 0.35 : 0.6;
  const len = half ? 0.12 : 0.07;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + 0.004);
  g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  src.connect(band).connect(g).connect(master);
  src.start(t, Math.random() * 0.5, len + 0.02);
  // A second, lower knock gives it some body (the "clack" of plastic).
  const o = ctx.createOscillator();
  const og = ctx.createGain();
  o.type = 'triangle';
  o.frequency.setValueAtTime(half ? 210 : 260, t);
  o.frequency.exponentialRampToValueAtTime(120, t + 0.05);
  og.gain.setValueAtTime(0.0001, t);
  og.gain.exponentialRampToValueAtTime(peak * 0.5, t + 0.003);
  og.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);
  o.connect(og).connect(master);
  o.start(t);
  o.stop(t + 0.08);
}

/** A short rising chime when a cube is solved. */
export function playSolved() {
  if (!enabled || !volume || !ensure() || ctx.state !== 'running') return;
  const t = ctx.currentTime;
  [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'sine';
    o.frequency.value = f;
    const s = t + i * 0.08;
    g.gain.setValueAtTime(0.0001, s);
    g.gain.exponentialRampToValueAtTime(0.25, s + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, s + 0.5);
    o.connect(g).connect(master);
    o.start(s);
    o.stop(s + 0.55);
  });
}
