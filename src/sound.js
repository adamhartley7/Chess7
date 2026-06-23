/*
 * sound.js — procedural sound effects via the Web Audio API.
 * No audio files needed: every blip, click and fanfare is synthesised.
 */
(function (root) {
  'use strict';

  let ctx = null;
  let enabled = true;

  function ac() {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function tone(freq, dur, type, gain, when, glideTo) {
    const c = ac();
    const t = c.currentTime + (when || 0);
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t);
    if (glideTo) osc.frequency.exponentialRampToValueAtTime(glideTo, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain || 0.2, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(c.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  function noise(dur, gain, when) {
    const c = ac();
    const t = c.currentTime + (when || 0);
    const buf = c.createBuffer(1, c.sampleRate * dur, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    const src = c.createBufferSource();
    src.buffer = buf;
    const g = c.createGain();
    g.gain.value = gain || 0.15;
    const f = c.createBiquadFilter();
    f.type = 'highpass'; f.frequency.value = 1200;
    src.connect(f).connect(g).connect(c.destination);
    src.start(t);
  }

  const SFX = {
    move()    { if (enabled) tone(330, 0.08, 'triangle', 0.18, 0, 240); },
    capture() { if (enabled) { noise(0.09, 0.12); tone(180, 0.12, 'sawtooth', 0.16, 0, 90); } },
    castle()  { if (enabled) { tone(300, 0.07, 'triangle', 0.16); tone(380, 0.07, 'triangle', 0.16, 0.08); } },
    check()   { if (enabled) { tone(660, 0.1, 'square', 0.12); tone(880, 0.1, 'square', 0.12, 0.07); } },
    select()  { if (enabled) tone(520, 0.04, 'sine', 0.1); },
    illegal() { if (enabled) tone(140, 0.14, 'sawtooth', 0.16, 0, 100); },
    win()     { if (enabled) [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.18, 'triangle', 0.2, i * 0.1)); },
    lose()    { if (enabled) [392, 330, 262, 196].forEach((f, i) => tone(f, 0.22, 'sine', 0.18, i * 0.12)); },
    solve()   { if (enabled) [659, 784, 988, 1318].forEach((f, i) => tone(f, 0.16, 'triangle', 0.2, i * 0.08)); },
    fail()    { if (enabled) { tone(200, 0.25, 'sawtooth', 0.16, 0, 120); } },
    tick()    { if (enabled) tone(800, 0.02, 'sine', 0.06); }
  };

  const api = {
    play: (name) => { try { (SFX[name] || (() => {}))(); } catch (e) {} },
    setEnabled: (v) => { enabled = !!v; },
    isEnabled: () => enabled,
    resume: () => { try { ac(); } catch (e) {} }
  };
  root.Chess7Sound = api;
})(typeof window !== 'undefined' ? window : globalThis);
