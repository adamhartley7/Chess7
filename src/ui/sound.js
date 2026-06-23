// Chess7 — procedurally generated sound effects via the Web Audio API.
// No audio files needed; everything is synthesized so the extension stays tiny.

let ctx = null;
let enabled = true;
let masterVolume = 0.6;

function getCtx() {
  if (typeof window === 'undefined') return null;
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

export function configureSound({ enabled: en, volume } = {}) {
  if (typeof en === 'boolean') enabled = en;
  if (typeof volume === 'number') masterVolume = volume;
}

function tone(freq, start, dur, type = 'sine', gain = 0.2) {
  const ac = getCtx();
  if (!ac) return;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ac.currentTime + start);
  g.gain.setValueAtTime(0, ac.currentTime + start);
  g.gain.linearRampToValueAtTime(gain * masterVolume, ac.currentTime + start + 0.005);
  g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + start + dur);
  osc.connect(g);
  g.connect(ac.destination);
  osc.start(ac.currentTime + start);
  osc.stop(ac.currentTime + start + dur + 0.02);
}

function noiseBurst(start, dur, gain = 0.15) {
  const ac = getCtx();
  if (!ac) return;
  const buffer = ac.createBuffer(1, ac.sampleRate * dur, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) {
    data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  }
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const g = ac.createGain();
  g.gain.value = gain * masterVolume;
  const filter = ac.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 2200;
  src.connect(filter);
  filter.connect(g);
  g.connect(ac.destination);
  src.start(ac.currentTime + start);
}

export const Sound = {
  move() {
    if (!enabled) return;
    tone(420, 0, 0.07, 'triangle', 0.18);
    noiseBurst(0, 0.04, 0.06);
  },
  capture() {
    if (!enabled) return;
    tone(200, 0, 0.09, 'sawtooth', 0.18);
    noiseBurst(0, 0.07, 0.14);
  },
  castle() {
    if (!enabled) return;
    tone(330, 0, 0.07, 'triangle', 0.16);
    tone(440, 0.06, 0.08, 'triangle', 0.16);
  },
  check() {
    if (!enabled) return;
    tone(880, 0, 0.08, 'square', 0.12);
    tone(1180, 0.05, 0.1, 'square', 0.1);
  },
  promote() {
    if (!enabled) return;
    [523, 659, 784, 1046].forEach((f, i) => tone(f, i * 0.06, 0.12, 'triangle', 0.16));
  },
  illegal() {
    if (!enabled) return;
    tone(160, 0, 0.12, 'sawtooth', 0.12);
  },
  win() {
    if (!enabled) return;
    [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, i * 0.09, 0.25, 'triangle', 0.2));
  },
  lose() {
    if (!enabled) return;
    [440, 392, 349, 262].forEach((f, i) => tone(f, i * 0.12, 0.3, 'sine', 0.18));
  },
  draw() {
    if (!enabled) return;
    tone(440, 0, 0.2, 'sine', 0.16);
    tone(440, 0.12, 0.25, 'sine', 0.12);
  },
  correct() {
    if (!enabled) return;
    tone(659, 0, 0.1, 'triangle', 0.18);
    tone(988, 0.08, 0.16, 'triangle', 0.18);
  },
  wrong() {
    if (!enabled) return;
    tone(220, 0, 0.18, 'sawtooth', 0.16);
  },
  levelUp() {
    if (!enabled) return;
    [523, 784, 1046, 1568].forEach((f, i) => tone(f, i * 0.08, 0.3, 'triangle', 0.2));
  },
  click() {
    if (!enabled) return;
    tone(600, 0, 0.03, 'triangle', 0.08);
  },
};

// Browsers require a user gesture before audio can play; call this on first click.
export function unlockAudio() {
  const ac = getCtx();
  if (ac && ac.state === 'suspended') ac.resume();
}
