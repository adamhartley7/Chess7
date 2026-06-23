/* popup.js — quick launcher: shows saved stats and opens the full trainer. */
(function () {
  'use strict';
  const api = typeof browser !== 'undefined' ? browser : (typeof chrome !== 'undefined' ? chrome : null);

  // Stats are stored by the trainer page in localStorage of the extension origin.
  // The popup shares that origin, so we can read them directly.
  try {
    const stats = JSON.parse(localStorage.getItem('c7_stats') || '{}');
    document.getElementById('rating').textContent = stats.puzzleRating || 800;
    document.getElementById('streak').textContent = stats.bestStreak || 0;
    document.getElementById('wins').textContent = stats.wins || 0;
  } catch (e) { /* defaults shown */ }

  function open(mode) {
    const url = (api ? api.runtime.getURL('trainer.html') : 'trainer.html') + '#' + mode;
    if (api && api.tabs && api.tabs.create) {
      api.tabs.create({ url });
      if (window.close) window.close();
    } else {
      window.open(url, '_blank');
    }
  }

  document.querySelectorAll('button[data-mode]').forEach(b => {
    b.addEventListener('click', () => open(b.dataset.mode));
  });
})();
