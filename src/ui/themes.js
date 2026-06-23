// Chess7 — board themes. Applies CSS custom properties to the board element.

export const THEMES = [
  { id: 'green',   name: 'Tournament', light: '#eeeed2', dark: '#769656', accent: '#f6f669', move: 'rgba(255,255,51,.5)' },
  { id: 'blue',    name: 'Ocean',      light: '#dee3e6', dark: '#788a94', accent: '#7fd3ff', move: 'rgba(127,211,255,.5)' },
  { id: 'brown',   name: 'Walnut',     light: '#f0d9b5', dark: '#b58863', accent: '#f6d36b', move: 'rgba(246,211,107,.55)' },
  { id: 'midnight',name: 'Midnight',   light: '#9aa7c4', dark: '#3a4466', accent: '#7c6cff', move: 'rgba(124,108,255,.5)' },
  { id: 'neon',    name: 'Neon',       light: '#1f2233', dark: '#0c0e1a', accent: '#39ff14', move: 'rgba(57,255,20,.35)' },
  { id: 'coral',   name: 'Coral',      light: '#ffd9c7', dark: '#e07a5f', accent: '#ffe066', move: 'rgba(255,224,102,.5)' },
];

export function getTheme(id) {
  return THEMES.find((t) => t.id === id) || THEMES[0];
}

export function applyTheme(boardEl, settings) {
  let light, dark, accent, move;
  if (settings.theme === 'custom') {
    light = settings.customLight;
    dark = settings.customDark;
    accent = '#f6f669';
    move = 'rgba(255,255,51,.5)';
  } else {
    const t = getTheme(settings.theme);
    light = t.light;
    dark = t.dark;
    accent = t.accent;
    move = t.move;
  }
  boardEl.style.setProperty('--sq-light', light);
  boardEl.style.setProperty('--sq-dark', dark);
  boardEl.style.setProperty('--sq-accent', accent);
  boardEl.style.setProperty('--sq-move', move);
  // Neon theme gets a glow.
  boardEl.classList.toggle('theme-neon', settings.theme === 'neon');
}
