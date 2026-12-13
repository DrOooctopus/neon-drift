// Synthesised sound for Neon Drift: every effect is a few WebAudio
// oscillators, so the game ships no audio files and stays fully offline.

let ctx = null;
let enabled = true;
let unlocked = false;
// Browsers only allow audio after a user gesture; stay silent until then.
window.addEventListener('pointerdown', () => { unlocked = true; });
window.addEventListener('keydown', () => { unlocked = true; });

function ensureContext() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type, gain, slideTo, delay) {
  if (!enabled || !unlocked) return;
  const ac = ensureContext();
  if (!ac) return;
  const t0 = ac.currentTime + (delay || 0);
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type || 'sine';
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  amp.gain.setValueAtTime(gain || 0.08, t0);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

const sfx = {
  get enabled() { return enabled; },
  toggle() { enabled = !enabled; return enabled; },
  step() { tone(220 + Math.random() * 60, 0.05, 'triangle', 0.015); },
  bump() { tone(90, 0.09, 'square', 0.03, 60); },
  gem() { tone(1180, 0.14, 'sine', 0.07); tone(1770, 0.2, 'sine', 0.05, null, 0.06); },
  key() { [660, 880, 1320].forEach((f, i) => tone(f, 0.18, 'triangle', 0.08, null, i * 0.09)); },
  gate() { tone(140, 0.5, 'sawtooth', 0.05, 420); tone(70, 0.5, 'square', 0.04, 140); },
  locked() { tone(180, 0.12, 'square', 0.05); tone(150, 0.16, 'square', 0.05, null, 0.13); },
  sonar() { tone(520, 0.7, 'sine', 0.09, 1560); },
  caught() { tone(440, 0.35, 'sawtooth', 0.09, 110); },
  win() { [523, 659, 784, 1047, 1319].forEach((f, i) =>
    tone(f, 0.34, 'triangle', 0.09, null, i * 0.13)); },
};
