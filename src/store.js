// Chess7 — persistent settings, stats and progress.
// Uses the WebExtension storage API when available, falling back to
// localStorage (so the app also works when opened as a plain file during dev).

const api =
  (typeof browser !== 'undefined' && browser.storage && browser.storage.local && browser) ||
  (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local && chrome) ||
  null;

const KEY = 'chess7';

export const DEFAULT_SETTINGS = {
  // Appearance
  theme: 'green',
  customLight: '#eeeed2',
  customDark: '#769656',
  pieceSet: 'neo',
  showCoordinates: true,
  highlightMoves: true,
  highlightLast: true,
  boardSize: 'comfortable', // compact | comfortable | large
  // Behaviour
  sound: true,
  volume: 0.6,
  animationSpeed: 'normal', // off | fast | normal | slow
  showEvalBar: true,
  autoFlip: false,
  confirmResign: true,
  // Play defaults
  difficulty: 4,
  playAs: 'w',
};

export const DEFAULT_PROFILE = {
  name: 'Player',
  accent: '#f7a000',
  xp: 0,
  level: 1,
  achievements: {}, // id -> unlocked timestamp
  stats: {
    gamesPlayed: 0,
    wins: 0,
    losses: 0,
    draws: 0,
    puzzlesSolved: 0,
    puzzlesFailed: 0,
    puzzleStreak: 0,
    bestPuzzleStreak: 0,
    puzzleRating: 1000,
    winStreak: 0,
    bestWinStreak: 0,
  },
  // progress
  solvedPuzzles: {}, // id -> true
  lastDaily: null,
};

let cache = null;

function clone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

function mergeDefaults(stored) {
  const out = {
    settings: { ...clone(DEFAULT_SETTINGS), ...(stored.settings || {}) },
    profile: {
      ...clone(DEFAULT_PROFILE),
      ...(stored.profile || {}),
    },
  };
  out.profile.stats = { ...clone(DEFAULT_PROFILE.stats), ...(stored.profile?.stats || {}) };
  out.profile.achievements = stored.profile?.achievements || {};
  out.profile.solvedPuzzles = stored.profile?.solvedPuzzles || {};
  return out;
}

export async function loadState() {
  if (cache) return cache;
  let stored = {};
  try {
    if (api) {
      const res = await api.storage.local.get(KEY);
      stored = res[KEY] || {};
    } else if (typeof localStorage !== 'undefined') {
      stored = JSON.parse(localStorage.getItem(KEY) || '{}');
    }
  } catch (e) {
    stored = {};
  }
  cache = mergeDefaults(stored);
  return cache;
}

export async function saveState(state) {
  cache = state;
  try {
    if (api) {
      await api.storage.local.set({ [KEY]: state });
    } else if (typeof localStorage !== 'undefined') {
      localStorage.setItem(KEY, JSON.stringify(state));
    }
  } catch (e) {
    /* best effort */
  }
}

export async function getSettings() {
  return (await loadState()).settings;
}

export async function updateSettings(patch) {
  const state = await loadState();
  state.settings = { ...state.settings, ...patch };
  await saveState(state);
  return state.settings;
}

export async function getProfile() {
  return (await loadState()).profile;
}

export async function saveProfile(profile) {
  const state = await loadState();
  state.profile = profile;
  await saveState(state);
}

// XP curve: level N needs N*100 cumulative-ish; simple and snappy.
export function levelForXp(xp) {
  return Math.floor(Math.sqrt(xp / 50)) + 1;
}

export function xpForLevel(level) {
  return 50 * (level - 1) * (level - 1);
}

export async function addXp(amount) {
  const state = await loadState();
  const before = state.profile.level;
  state.profile.xp += amount;
  state.profile.level = levelForXp(state.profile.xp);
  await saveState(state);
  return { leveledUp: state.profile.level > before, level: state.profile.level };
}

export const ACHIEVEMENTS = {
  first_win: { name: 'First Blood', desc: 'Win your first game', icon: '⚔️' },
  win_streak_3: { name: 'On a Roll', desc: 'Win 3 games in a row', icon: '🔥' },
  win_streak_5: { name: 'Unstoppable', desc: 'Win 5 games in a row', icon: '🌋' },
  beat_master: { name: 'Giant Slayer', desc: 'Beat the Master AI', icon: '🐉' },
  puzzle_10: { name: 'Tactician', desc: 'Solve 10 puzzles', icon: '🧩' },
  puzzle_streak_5: { name: 'Sharp Eye', desc: 'Solve 5 puzzles in a row', icon: '👁️' },
  puzzle_streak_10: { name: 'Calculation Machine', desc: '10 puzzle streak', icon: '🤖' },
  opening_master: { name: 'Book Smart', desc: 'Complete an opening drill', icon: '📚' },
  level_5: { name: 'Rising Star', desc: 'Reach level 5', icon: '⭐' },
  level_10: { name: 'Veteran', desc: 'Reach level 10', icon: '🏆' },
};

export async function unlockAchievement(id) {
  const state = await loadState();
  if (state.profile.achievements[id]) return null;
  state.profile.achievements[id] = Date.now();
  await saveState(state);
  return ACHIEVEMENTS[id] || null;
}
