// Chess7 — Analysis board: free play, engine best move, eval bar, history.
import { Chess } from '../engine/chess.js';
import { analyze } from '../engine/ai.js';

export function createAnalysisMode(ctx) {
  let game = new Chess();
  const undone = []; // redo stack of SAN

  function legalDests(square) {
    return game.moves({ square, verbose: true }).map((m) => m.to);
  }

  function refresh(lastMove, animate = true) {
    ctx.board.setPositionFromGame(game, { lastMove, animate });
    renderMoves();
    runEngine();
    updateStatus();
  }

  function updateStatus() {
    const st = game.status();
    if (st.over) {
      ctx.setStatus(st.result === 'draw' ? `Draw — ${st.reason}` : `${st.result === 'w' ? 'White' : 'Black'} wins — ${st.reason}`);
    } else {
      ctx.setStatus(`${game.turn() === 'w' ? 'White' : 'Black'} to move${st.check ? ' — Check!' : ''}`);
    }
  }

  function renderMoves() {
    const hist = game.history();
    let html = '<ol class="move-list">';
    for (let i = 0; i < hist.length; i += 2) {
      html += `<li><span class="mn">${i / 2 + 1}.</span><span class="mv">${hist[i] || ''}</span><span class="mv">${hist[i + 1] || ''}</span></li>`;
    }
    html += '</ol>';
    const el = ctx.panel.querySelector('.moves-box');
    if (el) { el.innerHTML = html; el.scrollTop = el.scrollHeight; }
  }

  function runEngine() {
    ctx.showEval(ctx.settings.showEvalBar);
    const res = analyze(game, { maxDepth: 4, maxTime: 600 });
    const best = res && res.scored[0];
    if (best) {
      let cp = best.score;
      if (game.turn() === 'b') cp = -cp;
      ctx.setEval(cp);
      const m = best.move;
      const from = 'abcdefgh'[m.from & 7] + (8 - (m.from >> 4));
      const to = 'abcdefgh'[m.to & 7] + (8 - (m.to >> 4));
      ctx.board.drawArrows([{ from, to, color: 'rgba(57,255,20,.8)' }]);
      const ev = ctx.panel.querySelector('.eval-readout');
      if (ev) {
        const pawns = (cp / 100).toFixed(2);
        const mate = Math.abs(best.score) > 90000;
        ev.textContent = mate ? `Mate found` : `Eval: ${cp > 0 ? '+' : ''}${pawns}`;
      }
    } else {
      ctx.board.clearArrows();
    }
  }

  function onMove({ from, to, promotion }) {
    const mv = game.move({ from, to, promotion });
    if (!mv) { ctx.sound.illegal(); return; }
    undone.length = 0;
    if (game.inCheck()) ctx.sound.check();
    else if (mv.captured) ctx.sound.capture();
    else ctx.sound.move();
    refresh({ from, to });
  }

  function undo() {
    const h = game.history();
    if (!h.length) return;
    const last = h[h.length - 1];
    game.undo();
    undone.push(last);
    refresh(null, false);
  }

  function redo() {
    if (!undone.length) return;
    const san = undone.pop();
    const mv = game.move(san);
    if (mv) refresh({ from: mv.from, to: mv.to });
  }

  function setFen() {
    const fen = prompt('Paste a FEN to load:', game.fen());
    if (!fen) return;
    try {
      const test = new Chess(fen);
      game = test;
      undone.length = 0;
      ctx.board.setOrientation(game.turn() === 'b' ? 'b' : ctx.board.orientation);
      refresh(null, false);
      ctx.effects.toast('Position loaded', { icon: '♟', duration: 1000 });
    } catch (e) {
      ctx.effects.toast('Invalid FEN', { type: 'info', icon: '⚠️' });
    }
  }

  function copyFen() {
    const fen = game.fen();
    if (navigator.clipboard) navigator.clipboard.writeText(fen);
    ctx.effects.toast('FEN copied', { icon: '📋', duration: 1000 });
  }

  function buildPanel() {
    ctx.panel.innerHTML = `
      <div class="panel-card">
        <h2>Analysis Board</h2>
        <div class="eval-readout big">Eval: 0.00</div>
        <div class="btn-row">
          <button class="btn" data-act="undo">↶ Undo</button>
          <button class="btn" data-act="redo">↷ Redo</button>
          <button class="btn" data-act="flip">⇅ Flip</button>
        </div>
        <div class="btn-row">
          <button class="btn" data-act="reset">⟲ Start pos</button>
          <button class="btn" data-act="setfen">Load FEN</button>
          <button class="btn" data-act="copyfen">Copy FEN</button>
        </div>
      </div>
      <div class="panel-card grow">
        <h3>Moves</h3>
        <div class="moves-box"></div>
      </div>`;
    ctx.panel.querySelector('[data-act="undo"]').addEventListener('click', undo);
    ctx.panel.querySelector('[data-act="redo"]').addEventListener('click', redo);
    ctx.panel.querySelector('[data-act="flip"]').addEventListener('click', () =>
      ctx.board.setOrientation(ctx.board.orientation === 'w' ? 'b' : 'w'));
    ctx.panel.querySelector('[data-act="reset"]').addEventListener('click', () => {
      game = new Chess(); undone.length = 0; refresh(null, false);
    });
    ctx.panel.querySelector('[data-act="setfen"]').addEventListener('click', setFen);
    ctx.panel.querySelector('[data-act="copyfen"]').addEventListener('click', copyFen);
  }

  return {
    start() {
      buildPanel();
      ctx.board.onMove = onMove;
      ctx.board.getLegalDests = legalDests;
      ctx.board.setInteractive(true);
      game = new Chess();
      refresh(null, false);
    },
    stop() {
      ctx.board.clearArrows();
    },
  };
}
