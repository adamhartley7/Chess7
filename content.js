/* content.js — adds a friendly Chess7 launcher to chess.com / lichess.
 * It does NOT read or assist with live games. It's a draggable shortcut to your
 * free trainer, plus your puzzle streak so you can drill between games. */
(function () {
  if (window.__chess7Injected) return;
  window.__chess7Injected = true;
  const api = typeof browser !== 'undefined' ? browser : chrome;

  const fab = document.createElement('div');
  fab.id = 'chess7-fab';
  fab.innerHTML =
    '<div class="c7-pawn">♟</div>' +
    '<div class="c7-label"><b>Chess7</b><span>Train free</span></div>';
  fab.title = 'Open the Chess7 trainer';

  function openTrainer(mode) {
    const url = api.runtime.getURL('board.html') + (mode ? '#' + mode : '');
    window.open(url, '_blank');
  }

  // Click opens trainer; tiny menu on hover for quick modes.
  const menu = document.createElement('div');
  menu.id = 'chess7-menu';
  [['play', '♚ Play Bot'], ['puzzles', '⚡ Puzzles'], ['openings', '📖 Openings'], ['analysis', '🔬 Analysis']]
    .forEach(([m, label]) => {
      const b = document.createElement('button');
      b.textContent = label;
      b.addEventListener('click', e => { e.stopPropagation(); openTrainer(m); });
      menu.appendChild(b);
    });

  fab.appendChild(menu);
  fab.addEventListener('click', () => openTrainer('puzzles'));

  // Draggable so it never blocks the board
  let drag = null;
  fab.addEventListener('pointerdown', e => {
    if (e.target.closest('#chess7-menu')) return;
    drag = { x: e.clientX, y: e.clientY, moved: false, l: fab.offsetLeft, t: fab.offsetTop };
  });
  document.addEventListener('pointermove', e => {
    if (!drag) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (Math.hypot(dx, dy) > 4) drag.moved = true;
    if (drag.moved) {
      fab.style.left = Math.max(4, drag.l + dx) + 'px';
      fab.style.top = Math.max(4, drag.t + dy) + 'px';
      fab.style.right = 'auto'; fab.style.bottom = 'auto';
    }
  });
  document.addEventListener('pointerup', () => {
    if (drag && drag.moved) {
      const block = ev => { ev.stopPropagation(); fab.removeEventListener('click', block, true); };
      fab.addEventListener('click', block, true);
    }
    drag = null;
  });

  function mount() {
    if (!document.body) return setTimeout(mount, 300);
    document.body.appendChild(fab);
  }
  mount();
})();
