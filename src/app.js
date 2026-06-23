// Chess7 — application shell. Wires the board, modes, profile, settings drawer,
// eval bar and the gamification layer (XP, streaks, achievements).

import { Board } from './ui/board.js';
import { Sound, configureSound, unlockAudio } from './ui/sound.js';
import { toast, confetti, achievementToast, flash } from './ui/effects.js';
import { THEMES } from './ui/themes.js';
import { PIECE_SETS } from './ui/pieces.js';
import { Chess } from './engine/chess.js';
import { getBestMove, analyze } from './engine/ai.js';
import {
  loadState, saveState, getSettings, updateSettings, getProfile, saveProfile,
  addXp, unlockAchievement, levelForXp, xpForLevel, ACHIEVEMENTS, DEFAULT_SETTINGS,
} from './store.js';
import { createPlayMode } from './modes/play.js';
import { createTacticsMode } from './modes/tactics.js';
import { createOpeningsMode } from './modes/openings.js';
import { createAnalysisMode } from './modes/analysis.js';
import { dailyPuzzle, PUZZLES } from './data/puzzles.js';
import { OPENINGS } from './data/openings.js';

const $ = (sel, root = document) => root.querySelector(sel);

let state, settings, profile, board, ctx;
let currentMode = null;
let currentModeName = null;

const MODE_FACTORIES = {
  play: createPlayMode,
  tactics: createTacticsMode,
  openings: createOpeningsMode,
  analysis: createAnalysisMode,
};

async function init() {
  state = await loadState();
  settings = state.settings;
  profile = state.profile;
  configureSound({ enabled: settings.sound, volume: settings.volume });

  board = new Board($('#board'), {
    settings,
    orientation: settings.autoFlip ? settings.playAs : 'w',
  });

  ctx = buildContext();

  buildNav();
  buildSettingsDrawer();
  refreshProfileUI();

  document.addEventListener('pointerdown', () => unlockAudio(), { once: true });

  // Open directly into a mode if requested via #hash (used by the popup links).
  const hashMode = location.hash.replace('#', '');
  switchMode(MODE_FACTORIES[hashMode] || hashMode === 'home' ? hashMode : 'home');
  window.addEventListener('hashchange', () => {
    const m = location.hash.replace('#', '');
    if (MODE_FACTORIES[m] || m === 'home') switchMode(m);
  });
}

function buildContext() {
  return {
    Chess,
    board,
    sound: Sound,
    effects: { toast, confetti, achievementToast, flash },
    ai: { getBestMove, analyze },
    get settings() { return settings; },
    get profile() { return profile; },
    panel: $('#panel'),
    setStatus(text) { $('.board-status').textContent = text; },
    showEval(on) { $('.eval-bar').style.display = on ? '' : 'none'; },
    setEval(cp) {
      // cp is White-centric centipawns; clamp to a 0..100% white share.
      const clamped = Math.max(-1000, Math.min(1000, cp));
      const whiteShare = 50 + (clamped / 1000) * 50;
      $('.eval-bar .fill').style.height = (100 - whiteShare) + '%';
      const lbl = $('.eval-bar .eval-num');
      if (lbl) lbl.textContent = (cp >= 0 ? '+' : '') + (cp / 100).toFixed(1);
    },
    async updateSettings(patch) {
      settings = await updateSettings(patch);
      configureSound({ enabled: settings.sound, volume: settings.volume });
      board.refreshSettings(settings);
    },
    async addXp(amount, reason) {
      const before = profile.level;
      profile.xp += amount;
      profile.level = levelForXp(profile.xp);
      await saveProfile(profile);
      refreshProfileUI();
      if (profile.level > before) {
        Sound.levelUp();
        flash();
        toast(`Level ${profile.level}!`, { type: 'achievement', icon: '⬆️', duration: 2600 });
        if (profile.level >= 5) tryUnlock('level_5');
        if (profile.level >= 10) tryUnlock('level_10');
      }
      if (reason) toast(`+${amount} XP · ${reason}`, { icon: '✨', duration: 1400 });
    },
    async unlockAch(id) { tryUnlock(id); },
    async recordGame(outcome, difficulty) {
      const s = profile.stats;
      s.gamesPlayed++;
      if (outcome === 'win') {
        s.wins++; s.winStreak++; s.bestWinStreak = Math.max(s.bestWinStreak, s.winStreak);
        await ctx.addXp(20 + difficulty * 5, 'win');
        tryUnlock('first_win');
        if (s.winStreak >= 3) tryUnlock('win_streak_3');
        if (s.winStreak >= 5) tryUnlock('win_streak_5');
        if (difficulty >= 7) tryUnlock('beat_master');
      } else if (outcome === 'loss') {
        s.losses++; s.winStreak = 0;
        await ctx.addXp(5, 'good effort');
      } else {
        s.draws++; s.winStreak = 0;
        await ctx.addXp(10, 'draw');
      }
      await saveProfile(profile);
      refreshProfileUI();
    },
    async recordPuzzle(solved, rating) {
      const s = profile.stats;
      if (solved) {
        s.puzzlesSolved++;
        s.puzzleStreak++;
        s.bestPuzzleStreak = Math.max(s.bestPuzzleStreak, s.puzzleStreak);
        s.puzzleRating += Math.max(4, Math.round((rating - s.puzzleRating) / 12) + 8);
        await ctx.addXp(10 + 5, 'puzzle solved');
        if (s.puzzlesSolved >= 10) tryUnlock('puzzle_10');
        if (s.puzzleStreak >= 5) tryUnlock('puzzle_streak_5');
        if (s.puzzleStreak >= 10) tryUnlock('puzzle_streak_10');
      } else {
        s.puzzlesFailed++;
        s.puzzleStreak = 0;
        s.puzzleRating = Math.max(400, s.puzzleRating - 6);
      }
      await saveProfile(profile);
      refreshProfileUI();
    },
  };
}

async function tryUnlock(id) {
  const ach = await unlockAchievement(id);
  if (ach) {
    achievementToast(ach);
    Sound.levelUp();
  }
}

function buildNav() {
  $$('.modes button').forEach((b) =>
    b.addEventListener('click', () => switchMode(b.dataset.mode))
  );
  $('.settings-btn').addEventListener('click', toggleSettings);
  const brand = $('[data-brand]');
  if (brand) brand.addEventListener('click', () => switchMode('home'));
}
function $$(sel, root = document) { return [...root.querySelectorAll(sel)]; }

function switchMode(name) {
  if (currentMode && currentMode.stop) currentMode.stop();
  currentMode = null;
  currentModeName = name;

  $$('.modes button').forEach((b) => b.classList.toggle('active', b.dataset.mode === name));

  const boardWrap = $('.board-wrap');
  if (name === 'home') {
    boardWrap.style.display = 'none';
    renderHome();
    return;
  }
  boardWrap.style.display = '';
  const factory = MODE_FACTORIES[name];
  if (!factory) return;
  currentMode = factory(ctx);
  currentMode.start();
}

function renderHome() {
  const s = profile.stats;
  const daily = dailyPuzzle();
  const nextAch = Object.entries(ACHIEVEMENTS).find(([id]) => !profile.achievements[id]);
  ctx.panel.innerHTML = `
    <div class="home">
      <div class="hero panel-card">
        <h1>Welcome back, ${escapeHtml(profile.name)}</h1>
        <p class="tag">Your free, fun, fully-offline chess trainer.</p>
        <div class="big-stats">
          <div><span class="bs-num">${profile.level}</span><span class="bs-lbl">Level</span></div>
          <div><span class="bs-num">${s.wins}</span><span class="bs-lbl">Wins</span></div>
          <div><span class="bs-num">${s.puzzlesSolved}</span><span class="bs-lbl">Puzzles</span></div>
          <div><span class="bs-num">🔥 ${s.winStreak}</span><span class="bs-lbl">Streak</span></div>
        </div>
      </div>
      <div class="card-grid">
        <button class="mode-card play" data-go="play"><span class="mc-ico">♟</span><b>Play vs AI</b><small>7 strength levels</small></button>
        <button class="mode-card tactics" data-go="tactics"><span class="mc-ico">🧩</span><b>Tactics</b><small>${PUZZLES.length} puzzles</small></button>
        <button class="mode-card openings" data-go="openings"><span class="mc-ico">📚</span><b>Openings</b><small>${OPENINGS.length} lines</small></button>
        <button class="mode-card analysis" data-go="analysis"><span class="mc-ico">🔬</span><b>Analysis</b><small>Engine + eval</small></button>
      </div>
      <div class="panel-card daily-card">
        <h3>📅 Daily Puzzle</h3>
        <p>Theme: <b>${daily.theme}</b> · Mate in ${daily.mateIn}</p>
        <button class="btn primary" data-go="tactics">Solve today’s puzzle</button>
      </div>
      <div class="panel-card">
        <h3>🏅 Achievements (${Object.keys(profile.achievements).length}/${Object.keys(ACHIEVEMENTS).length})</h3>
        <div class="ach-grid">
          ${Object.entries(ACHIEVEMENTS).map(([id, a]) => {
            const got = profile.achievements[id];
            return `<div class="ach ${got ? 'got' : 'locked'}" title="${a.desc}">
              <span class="ach-ico">${got ? a.icon : '🔒'}</span><span class="ach-name">${a.name}</span></div>`;
          }).join('')}
        </div>
      </div>
    </div>`;
  $$('.home [data-go]').forEach((b) => b.addEventListener('click', () => switchMode(b.dataset.go)));
}

function refreshProfileUI() {
  const lvl = profile.level;
  const curBase = xpForLevel(lvl);
  const nextBase = xpForLevel(lvl + 1);
  const pct = Math.max(0, Math.min(100, ((profile.xp - curBase) / (nextBase - curBase)) * 100));
  $('.profile-chip .level').textContent = 'Lv ' + lvl;
  $('.profile-chip .xp-bar i').style.width = pct + '%';
  $('.profile-chip .streak').textContent = '🔥 ' + profile.stats.winStreak;
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

// ---- Settings drawer -------------------------------------------------------
function toggleSettings() {
  $('.settings-drawer').classList.toggle('open');
  $('.drawer-scrim').classList.toggle('show');
}

function buildSettingsDrawer() {
  const themeBtns = THEMES.map(
    (t) => `<button class="theme-swatch ${settings.theme === t.id ? 'on' : ''}" data-theme="${t.id}"
      style="--a:${t.light};--b:${t.dark}" title="${t.name}"></button>`
  ).join('') + `<button class="theme-swatch ${settings.theme === 'custom' ? 'on' : ''}" data-theme="custom"
      style="--a:${settings.customLight};--b:${settings.customDark}" title="Custom">✎</button>`;

  const pieceBtns = PIECE_SETS.map(
    (p) => `<button class="opt-btn ${settings.pieceSet === p.id ? 'on' : ''}" data-piece="${p.id}">${p.name}</button>`
  ).join('');

  $('.settings-drawer').innerHTML = `
    <div class="drawer-head"><h2>⚙ Settings</h2><button class="close-btn" data-act="close">✕</button></div>
    <div class="drawer-body">
      <section>
        <h3>Profile</h3>
        <label class="field">Name <input type="text" class="set-name" value="${escapeHtml(profile.name)}" maxlength="18"></label>
      </section>
      <section>
        <h3>Board theme</h3>
        <div class="swatches">${themeBtns}</div>
        <div class="custom-colors ${settings.theme === 'custom' ? '' : 'hidden'}">
          <label class="field">Light <input type="color" class="set-light" value="${settings.customLight}"></label>
          <label class="field">Dark <input type="color" class="set-dark" value="${settings.customDark}"></label>
        </div>
      </section>
      <section>
        <h3>Pieces</h3>
        <div class="opt-row">${pieceBtns}</div>
      </section>
      <section>
        <h3>Animation</h3>
        <div class="opt-row">
          ${['off', 'fast', 'normal', 'slow'].map((sp) => `<button class="opt-btn ${settings.animationSpeed === sp ? 'on' : ''}" data-anim="${sp}">${sp}</button>`).join('')}
        </div>
      </section>
      <section>
        <h3>Toggles</h3>
        ${toggle('showCoordinates', 'Board coordinates')}
        ${toggle('highlightMoves', 'Highlight legal moves')}
        ${toggle('highlightLast', 'Highlight last move')}
        ${toggle('showEvalBar', 'Evaluation bar')}
        ${toggle('sound', 'Sound effects')}
        ${toggle('confirmResign', 'Confirm resign')}
      </section>
      <section>
        <h3>Volume</h3>
        <input type="range" min="0" max="1" step="0.05" value="${settings.volume}" class="set-volume wide">
      </section>
      <section>
        <button class="btn danger wide" data-act="reset-progress">Reset all progress</button>
      </section>
    </div>`;

  wireDrawer();
}

function toggle(key, label) {
  return `<label class="switch-row"><span>${label}</span>
    <input type="checkbox" data-toggle="${key}" ${settings[key] ? 'checked' : ''}><span class="slider"></span></label>`;
}

function wireDrawer() {
  const drawer = $('.settings-drawer');
  $('[data-act="close"]', drawer).addEventListener('click', toggleSettings);
  $('.drawer-scrim').addEventListener('click', toggleSettings);

  $$('[data-theme]', drawer).forEach((b) =>
    b.addEventListener('click', async () => {
      await ctx.updateSettings({ theme: b.dataset.theme });
      $$('[data-theme]', drawer).forEach((x) => x.classList.toggle('on', x === b));
      $('.custom-colors', drawer).classList.toggle('hidden', b.dataset.theme !== 'custom');
    })
  );
  const lightInput = $('.set-light', drawer);
  const darkInput = $('.set-dark', drawer);
  if (lightInput) lightInput.addEventListener('input', () => ctx.updateSettings({ customLight: lightInput.value, theme: 'custom' }));
  if (darkInput) darkInput.addEventListener('input', () => ctx.updateSettings({ customDark: darkInput.value, theme: 'custom' }));

  $$('[data-piece]', drawer).forEach((b) =>
    b.addEventListener('click', async () => {
      await ctx.updateSettings({ pieceSet: b.dataset.piece });
      $$('[data-piece]', drawer).forEach((x) => x.classList.toggle('on', x === b));
    })
  );
  $$('[data-anim]', drawer).forEach((b) =>
    b.addEventListener('click', async () => {
      await ctx.updateSettings({ animationSpeed: b.dataset.anim });
      $$('[data-anim]', drawer).forEach((x) => x.classList.toggle('on', x === b));
    })
  );
  $$('[data-toggle]', drawer).forEach((c) =>
    c.addEventListener('change', () => ctx.updateSettings({ [c.dataset.toggle]: c.checked }))
  );
  $('.set-volume', drawer).addEventListener('input', (e) => ctx.updateSettings({ volume: +e.target.value }));
  $('.set-name', drawer).addEventListener('change', async (e) => {
    profile.name = e.target.value || 'Player';
    await saveProfile(profile);
    if (currentModeName === 'home') renderHome();
  });
  $('[data-act="reset-progress"]', drawer).addEventListener('click', async () => {
    if (!confirm('Reset ALL progress, stats and achievements? This cannot be undone.')) return;
    const fresh = { settings, profile: undefined };
    // Re-create default profile.
    const { DEFAULT_PROFILE } = await import('./store.js');
    profile = JSON.parse(JSON.stringify(DEFAULT_PROFILE));
    await saveState({ settings, profile });
    state.profile = profile;
    refreshProfileUI();
    toast('Progress reset', { icon: '🧹' });
    if (currentModeName === 'home') renderHome();
  });
}

document.addEventListener('DOMContentLoaded', init);
