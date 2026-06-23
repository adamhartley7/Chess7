// Chess7 — Play vs Computer mode.
import { Chess } from '../engine/chess.js';
import { getBestMove, analyze, DIFFICULTIES } from '../engine/ai.js';

export function createPlayMode(ctx) {
  let game = new Chess();
  let humanColor = ctx.settings.playAs === 'b' ? 'b' : 'w';
  let difficulty = ctx.settings.difficulty || 4;
  let thinking = false;
  let gameOver = false;
  let aiTimer = null;

  function legalDests(square) {
    return game
      .moves({ square, verbose: true })
      .map((m) => m.to);
  }

  function render(lastMove, animate = true) {
    ctx.board.setPositionFromGame(game, { lastMove, animate });
    renderMoveList();
    updateStatus();
    updateEval();
  }

  function updateStatus() {
    const st = game.status();
    let text = '';
    if (st.over) {
      if (st.result === 'draw') text = `Draw — ${st.reason}`;
      else text = `${st.result === 'w' ? 'White' : 'Black'} wins — ${st.reason}`;
    } else {
      const turn = game.turn() === 'w' ? 'White' : 'Black';
      text = thinking ? 'Computer is thinking…' : `${turn} to move`;
      if (st.check) text += ' — Check!';
    }
    ctx.setStatus(text);
  }

  async function updateEval() {
    if (!ctx.settings.showEvalBar) {
      ctx.showEval(false);
      return;
    }
    ctx.showEval(true);
    // Shallow, fast eval for the bar.
    const res = analyze(game, { maxDepth: 2, maxTime: 250 });
    if (res && res.scored.length) {
      // score is from side-to-move perspective; convert to White-centric cp.
      let cp = res.scored[0].score;
      if (game.turn() === 'b') cp = -cp;
      ctx.setEval(cp);
    }
  }

  function renderMoveList() {
    const hist = game.history();
    let html = '<ol class="move-list">';
    for (let i = 0; i < hist.length; i += 2) {
      const n = i / 2 + 1;
      const w = hist[i] || '';
      const b = hist[i + 1] || '';
      html += `<li><span class="mn">${n}.</span><span class="mv">${w}</span><span class="mv">${b}</span></li>`;
    }
    html += '</ol>';
    const el = ctx.panel.querySelector('.moves-box');
    if (el) {
      el.innerHTML = html;
      el.scrollTop = el.scrollHeight;
    }
  }

  function maybeAIMove() {
    if (gameOver) return;
    if (game.turn() === humanColor) return;
    thinking = true;
    ctx.board.setInteractive(false);
    updateStatus();
    aiTimer = setTimeout(() => {
      const best = getBestMove(game, { level: difficulty, maxTime: 900 });
      thinking = false;
      ctx.board.setInteractive(true);
      if (!best) {
        finishIfOver();
        return;
      }
      const mv = game.move({ from: best.from, to: best.to, promotion: best.promotion });
      playSoundFor(mv);
      render({ from: best.from, to: best.to });
      finishIfOver();
    }, 350);
  }

  function playSoundFor(mv) {
    if (!mv) return;
    if (game.inCheck()) ctx.sound.check();
    else if (mv.flags.includes('k') || mv.flags.includes('q')) ctx.sound.castle();
    else if (mv.flags.includes('p')) ctx.sound.promote();
    else if (mv.captured) ctx.sound.capture();
    else ctx.sound.move();
  }

  function onHumanMove({ from, to, promotion }) {
    if (gameOver || thinking) return;
    const mv = game.move({ from, to, promotion });
    if (!mv) {
      ctx.sound.illegal();
      ctx.board.shakeCheck();
      return;
    }
    playSoundFor(mv);
    render({ from, to });
    if (!finishIfOver()) maybeAIMove();
  }

  function finishIfOver() {
    const st = game.status();
    if (!st.over) return false;
    gameOver = true;
    updateStatus();
    handleResult(st);
    return true;
  }

  function handleResult(st) {
    let outcome;
    if (st.result === 'draw') outcome = 'draw';
    else outcome = st.result === humanColor ? 'win' : 'loss';

    ctx.recordGame(outcome, difficulty);

    if (outcome === 'win') {
      ctx.sound.win();
      ctx.effects.confetti();
      ctx.effects.toast('You win! 🎉', { type: 'success', icon: '👑' });
    } else if (outcome === 'loss') {
      ctx.sound.lose();
      ctx.effects.toast('Checkmate — better luck next time!', { type: 'info', icon: '💀' });
    } else {
      ctx.sound.draw();
      ctx.effects.toast('Draw.', { type: 'info', icon: '🤝' });
    }
    showGameOverPanel(st, outcome);
  }

  function showGameOverPanel(st, outcome) {
    const box = ctx.panel.querySelector('.result-box');
    if (!box) return;
    const cls = outcome === 'win' ? 'res-win' : outcome === 'loss' ? 'res-loss' : 'res-draw';
    box.innerHTML = `<div class="result ${cls}">
      <div class="result-title">${outcome === 'win' ? 'Victory' : outcome === 'loss' ? 'Defeat' : 'Draw'}</div>
      <div class="result-sub">${st.reason}</div>
      <button class="btn primary" data-act="rematch">Play again</button>
    </div>`;
    box.querySelector('[data-act="rematch"]').addEventListener('click', () => newGame());
  }

  function newGame() {
    clearTimeout(aiTimer);
    game = new Chess();
    gameOver = false;
    thinking = false;
    humanColor = ctx.settings.playAs === 'b' ? 'b' : 'w';
    difficulty = ctx.settings.difficulty || 4;
    ctx.board.setInteractive(true);
    ctx.board.setOrientation(humanColor);
    ctx.board.clearArrows();
    const box = ctx.panel.querySelector('.result-box');
    if (box) box.innerHTML = '';
    render(null, false);
    maybeAIMove();
  }

  function hint() {
    if (gameOver || thinking || game.turn() !== humanColor) return;
    const best = getBestMove(game, { depth: 4, maxTime: 700 });
    if (best) {
      ctx.board.drawArrows([{ from: best.from, to: best.to, color: 'rgba(57,255,20,.85)' }]);
      ctx.effects.toast('Hint shown', { icon: '💡', duration: 1200 });
    }
  }

  function takeback() {
    if (thinking) return;
    // Undo back to the human's turn (undo AI move + human move).
    if (game.history().length === 0) return;
    game.undo();
    if (game.turn() !== humanColor && game.history().length > 0) game.undo();
    gameOver = false;
    ctx.board.clearArrows();
    const box = ctx.panel.querySelector('.result-box');
    if (box) box.innerHTML = '';
    render(null, false);
  }

  function resign() {
    if (gameOver) return;
    if (ctx.settings.confirmResign && !confirm('Resign this game?')) return;
    gameOver = true;
    ctx.recordGame('loss', difficulty);
    ctx.sound.lose();
    ctx.setStatus('You resigned.');
    showGameOverPanel({ reason: 'resignation' }, 'loss');
  }

  function buildPanel() {
    const diffOpts = Object.entries(DIFFICULTIES)
      .map(([lvl, d]) => `<option value="${lvl}" ${+lvl === difficulty ? 'selected' : ''}>${lvl}. ${d.name}</option>`)
      .join('');
    ctx.panel.innerHTML = `
      <div class="panel-card">
        <h2>Play vs Computer</h2>
        <div class="control-row">
          <label>Strength</label>
          <select class="diff-select">${diffOpts}</select>
        </div>
        <div class="control-row">
          <label>Play as</label>
          <div class="seg">
            <button data-side="w" class="${humanColor === 'w' ? 'on' : ''}">White</button>
            <button data-side="b" class="${humanColor === 'b' ? 'on' : ''}">Black</button>
          </div>
        </div>
        <div class="btn-row">
          <button class="btn primary" data-act="new">New game</button>
          <button class="btn" data-act="hint">💡 Hint</button>
        </div>
        <div class="btn-row">
          <button class="btn" data-act="flip">⇅ Flip</button>
          <button class="btn" data-act="takeback">↶ Takeback</button>
          <button class="btn danger" data-act="resign">⚑ Resign</button>
        </div>
      </div>
      <div class="panel-card result-box"></div>
      <div class="panel-card grow">
        <h3>Moves</h3>
        <div class="moves-box"></div>
      </div>`;

    ctx.panel.querySelector('.diff-select').addEventListener('change', (e) => {
      difficulty = +e.target.value;
      ctx.updateSettings({ difficulty });
    });
    ctx.panel.querySelectorAll('.seg [data-side]').forEach((b) =>
      b.addEventListener('click', () => {
        humanColor = b.dataset.side;
        ctx.panel.querySelectorAll('.seg [data-side]').forEach((x) => x.classList.toggle('on', x === b));
        ctx.updateSettings({ playAs: humanColor });
        newGame();
      })
    );
    ctx.panel.querySelector('[data-act="new"]').addEventListener('click', newGame);
    ctx.panel.querySelector('[data-act="hint"]').addEventListener('click', hint);
    ctx.panel.querySelector('[data-act="flip"]').addEventListener('click', () => {
      ctx.board.setOrientation(ctx.board.orientation === 'w' ? 'b' : 'w');
    });
    ctx.panel.querySelector('[data-act="takeback"]').addEventListener('click', takeback);
    ctx.panel.querySelector('[data-act="resign"]').addEventListener('click', resign);
  }

  return {
    start() {
      buildPanel();
      ctx.board.onMove = onHumanMove;
      ctx.board.getLegalDests = legalDests;
      ctx.board.setInteractive(true);
      newGame();
    },
    stop() {
      clearTimeout(aiTimer);
      ctx.board.clearArrows();
    },
  };
}
