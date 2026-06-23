// Chess7 — Tactics (puzzle) mode.
import { Chess } from '../engine/chess.js';
import { pickPuzzle, dailyPuzzle, PUZZLES } from '../data/puzzles.js';

export function createTacticsMode(ctx) {
  let game = new Chess();
  let puzzle = null;
  let solverColor = 'w';
  let step = 0; // index into puzzle.moves for the solver's next move
  let solved = false;
  let failed = false;

  function uciToMove(uci) {
    return { from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] };
  }

  function legalDests(square) {
    if (solved || failed) return [];
    return game.moves({ square, verbose: true }).map((m) => m.to);
  }

  function loadPuzzle(p) {
    puzzle = p;
    game = new Chess(p.fen);
    solverColor = game.turn();
    step = 0;
    solved = false;
    failed = false;
    ctx.board.setInteractive(true);
    ctx.board.setOrientation(solverColor);
    ctx.board.clearArrows();
    ctx.board.setPositionFromGame(game, { animate: false });
    ctx.showEval(false);
    updateInfo();
    ctx.setStatus(`${solverColor === 'w' ? 'White' : 'Black'} to move — find the win!`);
  }

  function updateInfo() {
    const box = ctx.panel.querySelector('.puzzle-info');
    if (!box || !puzzle) return;
    box.innerHTML = `
      <div class="puzzle-meta">
        <span class="badge">${puzzle.theme}</span>
        <span class="badge alt">Mate in ${puzzle.mateIn}</span>
        <span class="badge ghost">~${puzzle.rating}</span>
      </div>
      <div class="puzzle-prompt">${solverColor === 'w' ? 'White' : 'Black'} to move.</div>`;
    const streakEl = ctx.panel.querySelector('.streak-val');
    if (streakEl) streakEl.textContent = ctx.profile.stats.puzzleStreak;
    const ratingEl = ctx.panel.querySelector('.prating-val');
    if (ratingEl) ratingEl.textContent = ctx.profile.stats.puzzleRating;
  }

  function onMove({ from, to, promotion }) {
    if (solved || failed) return;
    const expected = puzzle.moves[step];
    const want = uciToMove(expected);
    // Allow any promotion piece if the target square is a promotion and engine accepts;
    // but the puzzle solution is exact, so compare from/to (+promotion if specified).
    const matches =
      from === want.from &&
      to === want.to &&
      (!want.promotion || (promotion || 'q') === want.promotion);

    if (!matches) {
      // Is it even legal? If yes but wrong, it's an incorrect solution.
      const mv = game.move({ from, to, promotion });
      if (mv) game.undo();
      wrong();
      return;
    }

    const mv = game.move(want);
    playSoundFor(mv);
    ctx.board.setPositionFromGame(game, { lastMove: { from, to } });
    step++;

    if (game.isCheckmate()) return success();

    // Play scripted opponent reply.
    const reply = puzzle.moves[step];
    if (reply) {
      setTimeout(() => {
        const r = uciToMove(reply);
        const rmv = game.move(r);
        playSoundFor(rmv);
        ctx.board.setPositionFromGame(game, { lastMove: { from: r.from, to: r.to } });
        step++;
        if (game.isCheckmate()) success();
        else ctx.setStatus('Good — now finish it!');
      }, 380);
    } else {
      // No more scripted moves but not mate -> treat as solved (winning line done).
      success();
    }
  }

  function playSoundFor(mv) {
    if (!mv) return;
    if (game.inCheck()) ctx.sound.check();
    else if (mv.captured) ctx.sound.capture();
    else ctx.sound.move();
  }

  function wrong() {
    failed = true;
    ctx.sound.wrong();
    ctx.board.shakeCheck();
    ctx.setStatus('Not quite — that’s not the winning move.');
    ctx.recordPuzzle(false, puzzle.rating);
    updateInfo();
    const box = ctx.panel.querySelector('.puzzle-result');
    box.innerHTML = `<div class="result res-loss">
      <div class="result-title">Incorrect</div>
      <button class="btn" data-act="retry">Try again</button>
      <button class="btn primary" data-act="next">Next puzzle</button>
      <button class="btn ghost" data-act="solution">Show solution</button>
    </div>`;
    wireResult(box);
  }

  function success() {
    solved = true;
    ctx.sound.correct();
    ctx.effects.confetti({ count: 90, duration: 1800 });
    ctx.setStatus('Solved! 🎯');
    ctx.recordPuzzle(true, puzzle.rating);
    updateInfo();
    const box = ctx.panel.querySelector('.puzzle-result');
    box.innerHTML = `<div class="result res-win">
      <div class="result-title">Solved!</div>
      <div class="result-sub">+${10 + puzzle.mateIn * 5} XP · streak ${ctx.profile.stats.puzzleStreak}</div>
      <button class="btn primary" data-act="next">Next puzzle</button>
    </div>`;
    wireResult(box);
  }

  function showSolution() {
    // Replay the full solution line on the board from the puzzle start.
    game = new Chess(puzzle.fen);
    ctx.board.setPositionFromGame(game, { animate: false });
    let i = 0;
    const play = () => {
      if (i >= puzzle.moves.length) return;
      const m = uciToMove(puzzle.moves[i]);
      const mv = game.move(m);
      playSoundFor(mv);
      ctx.board.setPositionFromGame(game, { lastMove: { from: m.from, to: m.to } });
      i++;
      setTimeout(play, 700);
    };
    play();
  }

  function wireResult(box) {
    box.querySelectorAll('[data-act]').forEach((b) =>
      b.addEventListener('click', () => {
        const act = b.dataset.act;
        if (act === 'retry') loadPuzzle(puzzle);
        else if (act === 'next') nextPuzzle();
        else if (act === 'solution') showSolution();
      })
    );
  }

  function nextPuzzle() {
    const box = ctx.panel.querySelector('.puzzle-result');
    if (box) box.innerHTML = '';
    loadPuzzle(pickPuzzle(ctx.profile.stats.puzzleRating, ctx.profile.solvedPuzzles));
  }

  function buildPanel() {
    ctx.panel.innerHTML = `
      <div class="panel-card">
        <h2>Tactics Trainer</h2>
        <div class="puzzle-info"></div>
        <div class="stat-strip">
          <div><span class="stat-num streak-val">0</span><span class="stat-lbl">Streak</span></div>
          <div><span class="stat-num prating-val">1000</span><span class="stat-lbl">Rating</span></div>
        </div>
        <div class="btn-row">
          <button class="btn primary" data-act="next">New puzzle</button>
          <button class="btn" data-act="daily">📅 Daily</button>
        </div>
        <button class="btn ghost wide" data-act="hint">💡 Hint</button>
      </div>
      <div class="panel-card puzzle-result"></div>
      <div class="panel-card">
        <h3>How it works</h3>
        <p class="hint-text">Find the strongest move for the side to move. Each puzzle is a
        forced checkmate — every solution is verified by the engine.</p>
      </div>`;

    ctx.panel.querySelector('[data-act="next"]').addEventListener('click', nextPuzzle);
    ctx.panel.querySelector('[data-act="daily"]').addEventListener('click', () => {
      const box = ctx.panel.querySelector('.puzzle-result');
      if (box) box.innerHTML = '';
      loadPuzzle(dailyPuzzle());
      ctx.effects.toast('Daily puzzle loaded', { icon: '📅', duration: 1200 });
    });
    ctx.panel.querySelector('[data-act="hint"]').addEventListener('click', () => {
      if (solved || failed || !puzzle) return;
      const m = uciToMove(puzzle.moves[step]);
      ctx.board.drawArrows([{ from: m.from, to: m.to, color: 'rgba(57,255,20,.6)' }]);
      setTimeout(() => ctx.board.clearArrows(), 1400);
    });
  }

  return {
    start() {
      buildPanel();
      ctx.board.onMove = onMove;
      ctx.board.getLegalDests = legalDests;
      ctx.showEval(false);
      loadPuzzle(pickPuzzle(ctx.profile.stats.puzzleRating, ctx.profile.solvedPuzzles));
    },
    stop() {
      ctx.board.clearArrows();
    },
  };
}
