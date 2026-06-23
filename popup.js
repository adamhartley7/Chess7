// Chess7 popup — show quick stats and open the full trainer page.
const api =
  (typeof browser !== 'undefined' && browser.runtime && browser) ||
  (typeof chrome !== 'undefined' && chrome.runtime && chrome) ||
  null;

function openTrainer(hash) {
  const path = 'index.html' + (hash || '');
  const url = api && api.runtime ? api.runtime.getURL(path) : path;
  if (api && api.tabs && api.tabs.create) api.tabs.create({ url });
  else window.open(url, '_blank');
  if (window.close) window.close();
}

document.getElementById('openTrainer').addEventListener('click', (e) => { e.preventDefault(); openTrainer(''); });
document.getElementById('qPlay').addEventListener('click', (e) => { e.preventDefault(); openTrainer('#play'); });
document.getElementById('qTactics').addEventListener('click', (e) => { e.preventDefault(); openTrainer('#tactics'); });

(async function loadStats() {
  try {
    let data = {};
    if (api && api.storage && api.storage.local) {
      const r = await api.storage.local.get('chess7');
      data = r.chess7 || {};
    } else if (typeof localStorage !== 'undefined') {
      data = JSON.parse(localStorage.getItem('chess7') || '{}');
    }
    const p = data.profile || {};
    const s = p.stats || {};
    document.getElementById('lvl').textContent = p.level || 1;
    document.getElementById('wins').textContent = s.wins || 0;
    document.getElementById('puz').textContent = s.puzzlesSolved || 0;
  } catch (e) { /* ignore */ }
})();
