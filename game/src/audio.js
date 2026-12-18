// audio.js — tiny WebAudio chimes, no files. Starts on first user gesture.

let ctx = null;

export function ensureAudio() {
  if (!ctx) {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
}

function tone(freq, at, dur, type = 'sine', gain = 0.12) {
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  amp.gain.setValueAtTime(gain, ctx.currentTime + at);
  amp.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + at + dur);
  osc.connect(amp).connect(ctx.destination);
  osc.start(ctx.currentTime + at);
  osc.stop(ctx.currentTime + at + dur + 0.05);
}

const SUIT_NOTES = { ember: 392, tide: 330, leaf: 440, star: 587 };

export function playSuit(suit, strong) {
  const base = SUIT_NOTES[suit] || 440;
  tone(base, 0, 0.22, 'triangle');
  tone(base * 1.5, 0.07, 0.26, 'sine', 0.09);
  if (strong) tone(base * 2, 0.14, 0.34, 'sine', 0.1);
}

export function fanfare(win) {
  const notes = win ? [523, 659, 784, 1047] : [392, 330, 262, 196];
  notes.forEach((n, i) => tone(n, i * 0.16, 0.5, 'triangle', 0.13));
}

export function click() { tone(660, 0, 0.08, 'sine', 0.06); }
