// Headless DOM smoke test (jsdom). Boots the real app from index.html, switches
// through every mode, and simulates a board move — catching runtime errors that
// only appear when the UI actually runs. Run: node test/dom-smoke.mjs
import { JSDOM } from 'jsdom';
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, '..');

let failures = 0;
function check(name, cond) {
  if (!cond) failures++;
  console.log(`${cond ? '✓' : '✗'} ${name}`);
}

const html = readFileSync(join(root, 'index.html'), 'utf8');
const dom = new JSDOM(html, { url: 'https://localhost/', pretendToBeVisual: true });
const { window } = dom;

// ---- Polyfills jsdom lacks --------------------------------------------------
global.window = window;
global.document = window.document;
global.localStorage = window.localStorage;
try { global.location = window.location; } catch (e) { Object.defineProperty(global, 'location', { value: window.location, configurable: true }); }
global.confirm = () => true;
global.prompt = () => null;
global.requestAnimationFrame = (cb) => setTimeout(() => cb(Date.now()), 0);
global.cancelAnimationFrame = (id) => clearTimeout(id);
window.requestAnimationFrame = global.requestAnimationFrame;
window.cancelAnimationFrame = global.cancelAnimationFrame;
window.scrollTo = () => {};
Object.defineProperty(window.navigator, 'clipboard', { value: { writeText: () => Promise.resolve() }, configurable: true });

// Stub Web Audio so sound.js doesn't crash.
class FakeNode { connect() {} start() {} stop() {} }
class FakeParam { setValueAtTime() {} linearRampToValueAtTime() {} exponentialRampToValueAtTime() {} }
class FakeAudio {
  constructor() { this.currentTime = 0; this.destination = {}; this.state = 'running'; this.sampleRate = 44100; }
  createOscillator() { return Object.assign(new FakeNode(), { frequency: new FakeParam(), type: '' }); }
  createGain() { return Object.assign(new FakeNode(), { gain: new FakeParam() }); }
  createBiquadFilter() { return Object.assign(new FakeNode(), { frequency: {}, type: '' }); }
  createBuffer() { return { getChannelData: () => new Float32Array(8) }; }
  createBufferSource() { return Object.assign(new FakeNode(), { buffer: null }); }
  resume() {}
}
window.AudioContext = FakeAudio;
window.webkitAudioContext = FakeAudio;
// Canvas 2d stub for confetti.
window.HTMLCanvasElement.prototype.getContext = () => ({
  clearRect() {}, save() {}, restore() {}, translate() {}, rotate() {},
  fillRect() {}, beginPath() {}, arc() {}, fill() {}, set fillStyle(v) {}, set globalAlpha(v) {},
});

// A realistic board rect so pointer math works.
function installRect(el, size = 640) {
  el.getBoundingClientRect = () => ({ left: 0, top: 0, width: size, height: size, right: size, bottom: size, x: 0, y: 0 });
}

async function tick(ms = 30) { return new Promise((r) => setTimeout(r, ms)); }

(async function run() {
  // Boot the app exactly as the browser would.
  await import('../src/app.js');
  window.document.dispatchEvent(new window.Event('DOMContentLoaded'));
  await tick(80);

  const panel = window.document.getElementById('panel');
  check('home dashboard rendered', /Welcome back/.test(panel.innerHTML));

  // Visit every mode via the nav buttons.
  for (const mode of ['play', 'tactics', 'openings', 'analysis']) {
    const btn = [...window.document.querySelectorAll('.modes button')].find((b) => b.dataset.mode === mode);
    btn.dispatchEvent(new window.Event('click', { bubbles: true }));
    await tick(60);
    const board = window.document.getElementById('board');
    const pieces = board.querySelectorAll('.piece').length;
    check(`mode "${mode}" mounts with pieces on board (${pieces})`, pieces > 0);
  }

  // Go to Play and simulate a real drag move e2 -> e4.
  const playBtn = [...window.document.querySelectorAll('.modes button')].find((b) => b.dataset.mode === 'play');
  playBtn.dispatchEvent(new window.Event('click', { bubbles: true }));
  await tick(60);

  const boardEl = window.document.getElementById('board');
  installRect(boardEl, 640);
  const sq = 80; // 640 / 8
  // e2 is file e (col 4), rank 2 -> from white's view row 6. centre:
  const e2 = { x: 4 * sq + sq / 2, y: 6 * sq + sq / 2 };
  const e4 = { x: 4 * sq + sq / 2, y: 4 * sq + sq / 2 };

  function pointer(type, pt, target) {
    const ev = new window.Event(type, { bubbles: true });
    ev.clientX = pt.x; ev.clientY = pt.y; ev.preventDefault = () => {};
    (target || window).dispatchEvent(ev);
  }
  const beforePieces = boardEl.querySelectorAll('.piece').length;
  pointer('pointerdown', e2, boardEl);
  pointer('pointermove', e4);
  pointer('pointerup', e4);
  await tick(120);

  const movesText = panel.querySelector('.moves-box')?.textContent || '';
  check('human move e4 recorded in move list', /e4/.test(movesText));
  check('board still has 32 pieces after move', boardEl.querySelectorAll('.piece').length === beforePieces);

  // Open settings drawer and toggle a theme.
  window.document.querySelector('.settings-btn').dispatchEvent(new window.Event('click', { bubbles: true }));
  await tick(20);
  check('settings drawer opens', window.document.querySelector('.settings-drawer').classList.contains('open'));
  const blue = window.document.querySelector('[data-theme="blue"]');
  blue.dispatchEvent(new window.Event('click', { bubbles: true }));
  await tick(20);
  check('theme switch applied', window.document.getElementById('board').style.getPropertyValue('--sq-dark') !== '');

  console.log(`\n${failures === 0 ? 'DOM SMOKE PASSED ✓' : failures + ' DOM CHECK(S) FAILED ✗'}`);
  process.exit(failures === 0 ? 0 : 1);
})().catch((e) => { console.error('THREW:', e); process.exit(1); });
