// audio.js — minimal WebAudio bleeps (winch, deliver, decision, alarm).
// Guarded: silent until a user gesture, and silent in headless capture.

let ctx = null;
function ac() {
  if (ctx) return ctx;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    return ctx;
  } catch (e) { return null; }
}
function beep(freq, durS, type, gainV) {
  const c = ac();
  if (!c || c.state !== 'running') return;
  try {
    const o = c.createOscillator(), g = c.createGain();
    o.type = type || 'sine'; o.frequency.value = freq;
    g.gain.setValueAtTime(gainV || 0.05, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + durS);
    o.connect(g); g.connect(c.destination);
    o.start(); o.stop(c.currentTime + durS);
  } catch (e) { /* silent */ }
}
export const sfx = {
  unlock() { ac(); },
  find() { beep(880, 0.12, 'sine', 0.05); },
  winch() { beep(440, 0.2, 'triangle', 0.05); },
  aboard() { beep(660, 0.15, 'sine', 0.06); setTimeout(() => beep(880, 0.2, 'sine', 0.06), 120); },
  deliver() { beep(523, 0.15, 'sine', 0.06); setTimeout(() => beep(659, 0.15, 'sine', 0.06), 130); setTimeout(() => beep(784, 0.25, 'sine', 0.06), 260); },
  decision() { beep(220, 0.3, 'square', 0.04); },
  alarm() { beep(330, 0.18, 'square', 0.04); setTimeout(() => beep(330, 0.18, 'square', 0.04), 220); },
};
