// Chess7 — Opening trainer: explore main lines or drill them from memory.
import { Chess } from '../engine/chess.js';
import { OPENINGS, openingById } from '../data/openings.js';

export function createOpeningsMode(ctx) {
  let opening = OPENINGS[0];
  let game = new Chess();
  let ply = 0; // moves played so far
  let drilling = false;
  let learnerColor = 'w';

  function legalDests(square) {
    if (!drilling) return [];
    return game.moves({ square, verbose: true }).map((m) => m.to);
  }

  function reset() {
    game = new Chess();
    ply = 0;
    ctx.board.setOrientation(learnerColor);
    ctx.board.clearArrows();
    ctx.board.setPositionFromGame(game, { animate: false });
    renderLine();
  }

  function renderLine() {
    const box = ctx.panel.querySelector('.line-box');
    if (!box) return;
    let html = '';
    for (let i = 0; i < opening.line.length; i++) {
      const done = i < ply;
      const current = i === ply;
      if (i % 2 === 0) html += `<span class="mn">${i / 2 + 1}.</span>`;
      html += `<span class="mv ${done ? 'done' : ''} ${current ? 'cur' : ''}" data-i="${i}">${opening.line[i]}</span>`;
    }
    box.innerHTML = html;
  }

  // Explore mode: step forward/back through the line.
  function stepForward() {
    if (ply >= opening.line.length) return;
    const san = opening.line[ply];
    const mv = game.move(san);
    soundFor(mv);
    ctx.board.setPositionFromGame(game, { lastMove: { from: mv.from, to: mv.to } });
    ply++;
    renderLine();
    showNextArrow();
  }

  function stepBack() {
    if (ply <= 0) return;
    game.undo();
    ply--;
    ctx.board.setPositionFromGame(game, { animate: false });
    renderLine();
    showNextArrow();
  }

  function showNextArrow() {
    ctx.board.clearArrows();
    if (drilling) return;
    if (ply < opening.line.length) {
      // Compute from/to of the next move without committing.
      const probe = new Chess(game.fen());
      const mv = probe.move(opening.line[ply]);
      if (mv) ctx.board.drawArrows([{ from: mv.from, to: mv.to, color: 'rgba(124,108,255,.8)' }]);
    }
  }

  function soundFor(mv) {
    if (!mv) return;
    if (mv.flags.includes('k') || mv.flags.includes('q')) ctx.sound.castle();
    else if (mv.captured) ctx.sound.capture();
    else ctx.sound.move();
  }

  // Drill mode: learner reproduces their side's moves; app plays the opponent.
  function startDrill() {
    drilling = true;
    learnerColor = opening.side;
    reset();
    ctx.board.setInteractive(true);
    ctx.setStatus(`Drill: play the ${opening.name} as ${learnerColor === 'w' ? 'White' : 'Black'}.`);
    // If learner is black, white plays the first move automatically.
    if (game.turn() !== learnerColor) autoOpponent();
    updateDrillButtons();
  }

  function stopDrill() {
    drilling = false;
    reset();
    ctx.setStatus('Explore mode — step through the moves.');
    updateDrillButtons();
  }

  function autoOpponent() {
    if (ply >= opening.line.length) return;
    setTimeout(() => {
      const mv = game.move(opening.line[ply]);
      soundFor(mv);
      ctx.board.setPositionFromGame(game, { lastMove: { from: mv.from, to: mv.to } });
      ply++;
      renderLine();
      checkDrillDone();
    }, 350);
  }

  function onMove({ from, to, promotion }) {
    if (!drilling) return;
    const expectedSan = opening.line[ply];
    const probe = new Chess(game.fen());
    const expected = probe.move(expectedSan);
    if (expected && expected.from === from && expected.to === to) {
      const mv = game.move(expectedSan);
      soundFor(mv);
      ctx.board.setPositionFromGame(game, { lastMove: { from, to } });
      ply++;
      renderLine();
      if (checkDrillDone()) return;
      autoOpponent();
    } else {
      ctx.sound.wrong();
      ctx.board.shakeCheck();
      ctx.setStatus('That’s not the book move — try again!');
      ctx.board.setPositionFromGame(game, { animate: false });
    }
  }

  function checkDrillDone() {
    if (ply >= opening.line.length) {
      ctx.sound.correct();
      ctx.effects.confetti({ count: 70, duration: 1500 });
      ctx.setStatus(`Nailed it! You played the full ${opening.name}. ✅`);
      ctx.addXp(25, 'opening drill');
      ctx.unlockAch('opening_master');
      return true;
    }
    return false;
  }

  function updateDrillButtons() {
    const explore = ctx.panel.querySelector('.explore-controls');
    const drill = ctx.panel.querySelector('.drill-controls');
    if (explore) explore.style.display = drilling ? 'none' : '';
    if (drill) drill.style.display = drilling ? '' : 'none';
  }

  function selectOpening(id) {
    opening = openingById(id) || OPENINGS[0];
    learnerColor = opening.side;
    drilling = false;
    reset();
    const idea = ctx.panel.querySelector('.opening-idea');
    if (idea) idea.textContent = opening.idea;
    showNextArrow();
    updateDrillButtons();
  }

  function buildPanel() {
    const opts = OPENINGS.map(
      (o) => `<option value="${o.id}">${o.name} (${o.eco})</option>`
    ).join('');
    ctx.panel.innerHTML = `
      <div class="panel-card">
        <h2>Opening Trainer</h2>
        <select class="opening-select">${opts}</select>
        <p class="opening-idea"></p>
        <div class="line-box"></div>
        <div class="explore-controls btn-row">
          <button class="btn" data-act="back">◀ Back</button>
          <button class="btn primary" data-act="fwd">Next ▶</button>
          <button class="btn" data-act="reset">⟲</button>
        </div>
        <div class="drill-controls btn-row" style="display:none">
          <button class="btn danger" data-act="stopdrill">Stop drill</button>
        </div>
        <button class="btn ghost wide" data-act="drill">🎯 Drill from memory</button>
      </div>`;

    ctx.panel.querySelector('.opening-select').addEventListener('change', (e) => selectOpening(e.target.value));
    ctx.panel.querySelector('[data-act="fwd"]').addEventListener('click', stepForward);
    ctx.panel.querySelector('[data-act="back"]').addEventListener('click', stepBack);
    ctx.panel.querySelector('[data-act="reset"]').addEventListener('click', () => { reset(); showNextArrow(); });
    ctx.panel.querySelector('[data-act="drill"]').addEventListener('click', startDrill);
    ctx.panel.querySelector('[data-act="stopdrill"]').addEventListener('click', stopDrill);
  }

  return {
    start() {
      buildPanel();
      ctx.board.onMove = onMove;
      ctx.board.getLegalDests = legalDests;
      ctx.showEval(false);
      selectOpening(opening.id);
    },
    stop() {
      ctx.board.clearArrows();
    },
  };
}
