/* popup.js — toolbar launcher */
(function () {
  const api = typeof browser !== 'undefined' ? browser : chrome;
  function open(mode) {
    const url = api.runtime.getURL('board.html') + (mode ? '#' + mode : '');
    api.tabs.create({ url });
    window.close();
  }
  document.querySelectorAll('[data-mode]').forEach(b => {
    b.addEventListener('click', () => open(b.dataset.mode));
  });
  try {
    const s = JSON.parse(localStorage.getItem('chess7.stats') || '{}');
    document.getElementById('pSolved').textContent = s.solved || 0;
    document.getElementById('pStreak').textContent = s.streak || 0;
    document.getElementById('pBest').textContent = s.best || 0;
  } catch (e) {}
})();
