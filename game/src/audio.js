// Starward Survey — tiny WebAudio synth. No audio files, no network: every
// sound is an oscillator shaped in code. Silent until the first user gesture
// creates the context (browsers require it), and muteable with M.
let ctx = null;
let muted = false;
let hum = null;

export function ensureAudio() {
  if (ctx) return;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
  } catch {
    ctx = null;
  }
}

export function setMuted(m) {
  muted = m;
  if (hum) stopHum();
}

export function isMuted() {
  return muted;
}

function tone(freq, dur, type, gain, slideTo) {
  if (!ctx || muted) return;
  try {
    const t0 = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    g.gain.setValueAtTime(gain || 0.12, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  } catch {
    // Audio is decoration; a failure never breaks the game.
  }
}

export const sfx = {
  scan() { tone(880, 0.18, 'sine', 0.1); setTimeout(() => tone(1320, 0.22, 'sine', 0.1), 90); },
  discovery() { [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.3, 'triangle', 0.12), i * 110)); },
  harvest() { tone(420, 0.12, 'square', 0.07, 640); },
  pickup() { tone(660, 0.1, 'sine', 0.1, 990); },
  hit() { tone(140, 0.25, 'sawtooth', 0.14, 60); },
  flare() { tone(220, 0.6, 'sawtooth', 0.08, 880); },
  click() { tone(1200, 0.05, 'sine', 0.06); },
  win() { [523, 659, 784, 1047, 1319].forEach((f, i) => setTimeout(() => tone(f, 0.4, 'triangle', 0.12), i * 140)); },
  lose() { [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.4, 'sawtooth', 0.09), i * 170)); },
};

export function startHum() {
  if (!ctx || muted || hum) return;
  try {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.value = 52;
    g.gain.value = 0.018;
    const filt = ctx.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.value = 220;
    osc.connect(filt).connect(g).connect(ctx.destination);
    osc.start();
    hum = { osc, g };
  } catch {
    hum = null;
  }
}

export function stopHum() {
  if (!hum) return;
  try { hum.osc.stop(); } catch { /* already stopped */ }
  hum = null;
}
