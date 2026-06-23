/*
 * app.js — Chess7 application controller.
 * Owns game state, the four training modes, settings, stats, the AI worker,
 * the eval bar, captured-material trays, move list and the confetti.
 */
(function () {
  'use strict';

  const { Chess, START_FEN, idxToAlg } = window.Chess7Engine;
  const { THEMES, GLYPH, PIECE_STYLES, OPENINGS, DIFFICULTY } = window.Chess7Themes;
  const AI = window.Chess7AI;
  const Sound = window.Chess7Sound;
  const PUZZLES = window.Chess7Puzzles || [];

  const $ = (id) => document.getElementById(id);
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };

  const DEFAULT_SETTINGS = {
    theme: 'neon', pieceStyle: 'classic', sound: true, animate: true,
    showHints: true, showCoords: true, showLast: true, confetti: true,
    animSpeed: 180, level: 3, humanSide: 'w'
  };
  const DEFAULT_STATS = {
    played: 0, wins: 0, losses: 0, draws: 0,
    puzzleRating: 800, solved: 0, streak: 0, bestStreak: 0, puzzlesSeen: []
  };

  const App = {
    settings: load('c7_settings', DEFAULT_SETTINGS),
    stats: load('c7_stats', DEFAULT_STATS),
    mode: 'play',
    game: new Chess(),
    moves: [],           // {san}
    aiThinking: false,
    worker: null,
    workerId: 0,
    workerCbs: {},

    init() {
      this.settings = Object.assign({}, DEFAULT_SETTINGS, this.settings);
      this.stats = Object.assign({}, DEFAULT_STATS, this.stats);
      Sound.setEnabled(this.settings.sound);
      this.applyTheme();
      this.initWorker();

      this.board = new window.Chess7Board($('board'), {
        getGame: () => this.game,
        canMove: () => this.canHumanMove(),
        onMove: (f, t, p) => this.onHumanMove(f, t, p),
        settings: this.settings
      });

      this.wireChrome();
      this.buildDrawer();
      this.wireKeys();
      const hash = (location.hash || '').replace('#', '');
      const start = ['play', 'puzzle', 'opening', 'analysis'].includes(hash) ? hash : 'play';
      document.querySelectorAll('.c7-mode').forEach(x => x.classList.toggle('active', x.dataset.mode === start));
      this.setMode(start);
      window.addEventListener('resize', () => this.board.render());
    },

    // ---------- AI worker ----------
    initWorker() {
      try {
        this.worker = new Worker('src/worker.js');
        this.worker.onmessage = (e) => {
          const cb = this.workerCbs[e.data.id];
          if (cb) { delete this.workerCbs[e.data.id]; cb(e.data); }
        };
      } catch (err) { this.worker = null; }
    },
    think(fen, depth, skill) {
      return new Promise((resolve) => {
        if (this.worker) {
          const id = ++this.workerId;
          this.workerCbs[id] = resolve;
          this.worker.postMessage({ id, fen, depth, skill });
        } else {
          // fallback on main thread
          setTimeout(() => {
            const g = new Chess(fen);
            const r = AI.bestMove(g, { depth, skill });
            resolve({ move: r.move ? { from: r.move.from, to: r.move.to, promo: r.move.promo || null } : null, score: r.score });
          }, 10);
        }
      });
    },

    // ---------- theme ----------
    applyTheme() {
      const t = THEMES.find(x => x.id === this.settings.theme) || THEMES[0];
      const r = document.documentElement.style;
      r.setProperty('--light', t.light);
      r.setProperty('--dark', t.dark);
      r.setProperty('--glow', t.glow);
      r.setProperty('--board-shadow', t.boardShadow);
      document.body.style.background = t.bg;
      document.body.dataset.theme = t.id;
    },

    // ---------- chrome (header / toolbar / drawer) ----------
    wireChrome() {
      $('modes').addEventListener('click', (e) => {
        const b = e.target.closest('.c7-mode');
        if (!b) return;
        document.querySelectorAll('.c7-mode').forEach(x => x.classList.toggle('active', x === b));
        this.setMode(b.dataset.mode);
      });
      $('btnFlip').onclick = () => { Sound.resume(); this.board.flip(); };
      $('btnNew').onclick = () => this.onNew();
      $('btnUndo').onclick = () => this.onUndo();
      $('btnHint').onclick = () => this.onHint();
      $('settingsBtn').onclick = () => this.toggleDrawer(true);
      $('closeDrawer').onclick = () => this.toggleDrawer(false);
      $('scrim').onclick = () => this.toggleDrawer(false);
    },

    wireKeys() {
      document.addEventListener('keydown', (e) => {
        if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
        const k = e.key.toLowerCase();
        if (k === 'f') this.board.flip();
        else if (k === 'n') this.onNew();
        else if (k === 'h') this.onHint();
        else if (k === 's') this.toggleDrawer();
        else if (e.key === 'ArrowLeft') this.onUndo();
      });
    },

    toggleDrawer(force) {
      const open = force == null ? !$('drawer').classList.contains('open') : force;
      $('drawer').classList.toggle('open', open);
      $('scrim').classList.toggle('show', open);
    },

    buildDrawer() {
      const sw = $('themeSwatches'); sw.innerHTML = '';
      THEMES.forEach(t => {
        const s = el('button', 'c7-swatch');
        s.style.background = `linear-gradient(135deg, ${t.light} 0 50%, ${t.dark} 50% 100%)`;
        s.title = t.name;
        s.classList.toggle('sel', t.id === this.settings.theme);
        s.onclick = () => { this.settings.theme = t.id; this.applyTheme(); this.buildDrawer(); this.board.render(); this.save(); };
        sw.appendChild(s);
      });
      const ps = $('pieceStyles'); ps.innerHTML = '';
      PIECE_STYLES.forEach(p => {
        const b = el('button', 'c7-pill', p.name);
        b.classList.toggle('sel', p.id === this.settings.pieceStyle);
        b.onclick = () => { this.settings.pieceStyle = p.id; this.buildDrawer(); this.board.render(); this.save(); };
        ps.appendChild(b);
      });
      const bind = (id, key, after) => {
        const c = $(id); c.checked = !!this.settings[key];
        c.onchange = () => { this.settings[key] = c.checked; if (after) after(); this.save(); this.board.render(); };
      };
      bind('setSound', 'sound', () => Sound.setEnabled(this.settings.sound));
      bind('setAnimate', 'animate');
      bind('setHints', 'showHints');
      bind('setCoords', 'showCoords');
      bind('setLast', 'showLast');
      bind('setConfetti', 'confetti');
      const sp = $('setAnimSpeed'); sp.value = this.settings.animSpeed;
      $('animVal').textContent = this.settings.animSpeed + 'ms';
      sp.oninput = () => { this.settings.animSpeed = +sp.value; $('animVal').textContent = sp.value + 'ms'; this.save(); };
      $('resetStats').onclick = () => {
        if (confirm('Reset all stats and settings?')) {
          localStorage.removeItem('c7_settings'); localStorage.removeItem('c7_stats');
          location.reload();
        }
      };
    },

    save() { localStorage.setItem('c7_settings', JSON.stringify(this.settings)); },
    saveStats() { localStorage.setItem('c7_stats', JSON.stringify(this.stats)); },

    // ---------- mode switching ----------
    setMode(mode) {
      this.mode = mode;
      this.board.checkSq = null;
      this.board.lastMove = null;
      if (mode === 'play') this.setupPlay();
      else if (mode === 'puzzle') this.setupPuzzle();
      else if (mode === 'opening') this.setupOpening();
      else if (mode === 'analysis') this.setupAnalysis();
    },

    status(msg) { $('statusMsg').innerHTML = msg; },

    // =========================================================
    //  PLAY vs BOT
    // =========================================================
    setupPlay() {
      this.game = new Chess();
      this.moves = [];
      this.playOver = false;
      const human = this.settings.humanSide;
      this.board.setOrientation(human);
      this.board.render();
      this.renderEval();
      this.renderCaptured();

      const diff = DIFFICULTY.find(d => d.level === this.settings.level);
      const panel = $('panel'); panel.innerHTML = '';
      panel.appendChild(el('div', 'c7-panel-title', 'Play the Bot'));

      // difficulty selector
      const dwrap = el('div', 'c7-diff');
      dwrap.appendChild(el('div', 'c7-sub', `Difficulty — <b id="diffName">${diff.name}</b> <span class="c7-mini" id="diffElo">${diff.elo}</span>`));
      const slider = el('input', 'c7-slider'); slider.type = 'range'; slider.min = 1; slider.max = 8; slider.value = this.settings.level;
      slider.oninput = () => {
        this.settings.level = +slider.value; this.save();
        const d = DIFFICULTY.find(x => x.level === +slider.value);
        $('diffName').textContent = d.name; $('diffElo').textContent = d.elo;
      };
      dwrap.appendChild(slider);
      panel.appendChild(dwrap);

      // side selector
      const sideRow = el('div', 'c7-side-row');
      ['w', 'b'].forEach(sd => {
        const b = el('button', 'c7-pill' + (this.settings.humanSide === sd ? ' sel' : ''), sd === 'w' ? '♔ White' : '♚ Black');
        b.onclick = () => { this.settings.humanSide = sd; this.save(); this.setupPlay(); };
        sideRow.appendChild(b);
      });
      panel.appendChild(el('div', 'c7-sub', 'Play as'));
      panel.appendChild(sideRow);

      // record
      const rec = el('div', 'c7-record');
      rec.innerHTML = `<div class="c7-stat"><b>${this.stats.wins}</b><span>Wins</span></div>
        <div class="c7-stat"><b>${this.stats.draws}</b><span>Draws</span></div>
        <div class="c7-stat"><b>${this.stats.losses}</b><span>Losses</span></div>`;
      panel.appendChild(rec);

      panel.appendChild(el('div', 'c7-sub', 'Moves'));
      this.moveListEl = el('div', 'c7-movelist');
      panel.appendChild(this.moveListEl);

      this.setNames(human === 'w' ? 'You' : 'Computer', human === 'w' ? 'Computer' : 'You');
      $('avatarTop').textContent = '🤖';
      $('avatarBottom').textContent = '😎';
      this.status('Your move. Good luck!');

      if (human !== 'w') setTimeout(() => this.aiMove(), 400); // bot is white
    },

    setNames(top, bottom) { $('nameTop').textContent = top; $('nameBottom').textContent = bottom; },

    canHumanMove() {
      if (this.mode === 'analysis') return true;
      if (this.mode === 'play') return !this.aiThinking && !this.playOver && this.game.turn === this.settings.humanSide;
      if (this.mode === 'puzzle') return this.puzzleActive && this.game.turn === this.puzzleSide;
      if (this.mode === 'opening') return this.openingActive && this.game.turn === this.openingSide;
      return false;
    },

    onHumanMove(from, to, promo) {
      if (this.mode === 'play') return this.playHumanMove(from, to, promo);
      if (this.mode === 'analysis') return this.analysisMove(from, to, promo);
      if (this.mode === 'puzzle') return this.puzzleMove(from, to, promo);
      if (this.mode === 'opening') return this.openingMove(from, to, promo);
    },

    commitMove(from, to, promo) {
      const mv = this.game.move({ from, to, promo });
      if (!mv) { this.board.shake(); Sound.play('illegal'); return null; }
      this.board.applyMove(mv);
      this.playSound(mv);
      this.moves.push(mv);
      this.renderMoveList();
      this.renderEval();
      this.renderCaptured();
      return mv;
    },

    playSound(mv) {
      if (mv.flag === 'castleK' || mv.flag === 'castleQ') Sound.play('castle');
      else if (this.game.history.length && (mv.captured != null || mv.flag === 'ep')) Sound.play('capture');
      else Sound.play('move');
      if (mv.mate) setTimeout(() => Sound.play(mv.check ? 'win' : 'move'), 120);
      else if (mv.check) Sound.play('check');
    },

    playHumanMove(from, to, promo) {
      const mv = this.commitMove(from, to, promo);
      if (!mv) return;
      if (this.checkGameEnd('play')) return;
      setTimeout(() => this.aiMove(), 220);
    },

    async aiMove() {
      if (this.playOver) return;
      const diff = DIFFICULTY.find(d => d.level === this.settings.level);
      this.aiThinking = true;
      this.status(`<span class="c7-thinking">Computer is thinking<span class="c7-dots"></span></span>`);
      const t0 = Date.now();
      const res = await this.think(this.game.fen(), diff.depth, diff.skill);
      const wait = Math.max(0, 350 - (Date.now() - t0));
      setTimeout(() => {
        this.aiThinking = false;
        if (!res.move) { this.checkGameEnd('play'); return; }
        const mv = this.commitMove(res.move.from, res.move.to, res.move.promo);
        this.status('Your move.');
        this.checkGameEnd('play');
      }, wait);
    },

    checkGameEnd(context) {
      const g = this.game;
      if (g.isCheckmate()) {
        const winner = g.turn === 'w' ? 'b' : 'w';
        if (context === 'play') {
          this.playOver = true;
          const humanWon = winner === this.settings.humanSide;
          this.stats.played++;
          if (humanWon) { this.stats.wins++; this.celebrate('Checkmate — you win! 🏆'); Sound.play('win'); }
          else { this.stats.losses++; this.status('Checkmate — the bot wins. Try again!'); Sound.play('lose'); }
          this.saveStats(); this.setupPlay.recordRefresh && this.setupPlay.recordRefresh();
          this.refreshRecord();
        }
        return true;
      }
      if (g.isStalemate()) { this.endDraw(context, 'Stalemate — it\'s a draw.'); return true; }
      if (g.isDraw()) { this.endDraw(context, 'Draw.'); return true; }
      return false;
    },
    endDraw(context, msg) {
      if (context === 'play') { this.playOver = true; this.stats.played++; this.stats.draws++; this.saveStats(); this.refreshRecord(); }
      this.status(msg); Sound.play('move');
    },
    refreshRecord() {
      const rec = document.querySelector('.c7-record');
      if (rec) rec.innerHTML = `<div class="c7-stat"><b>${this.stats.wins}</b><span>Wins</span></div>
        <div class="c7-stat"><b>${this.stats.draws}</b><span>Draws</span></div>
        <div class="c7-stat"><b>${this.stats.losses}</b><span>Losses</span></div>`;
    },

    onNew() {
      if (this.mode === 'play') this.setupPlay();
      else if (this.mode === 'puzzle') this.nextPuzzle();
      else if (this.mode === 'opening') this.startOpening(this.currentOpeningIdx || 0);
      else if (this.mode === 'analysis') this.setupAnalysis();
    },

    onUndo() {
      if (this.mode === 'play') {
        if (this.aiThinking || this.game.history.length === 0) return;
        // take back to the human's turn
        this.game.undo(); this.moves.pop();
        if (this.game.turn !== this.settings.humanSide && this.game.history.length) { this.game.undo(); this.moves.pop(); }
        this.playOver = false;
        this.board.lastMove = this.lastMoveObj();
        this.board.checkSq = this.game.inCheck() ? this.game.kingIndex(this.game.turn) : null;
        this.board.render(); this.renderMoveList(); this.renderEval(); this.renderCaptured();
        this.status('Took back a move.');
      } else if (this.mode === 'analysis') {
        if (!this.game.history.length) return;
        this.game.undo(); this.moves.pop();
        this.board.lastMove = this.lastMoveObj();
        this.board.checkSq = this.game.inCheck() ? this.game.kingIndex(this.game.turn) : null;
        this.board.render(); this.renderMoveList(); this.renderEval(); this.renderCaptured();
      } else if (this.mode === 'puzzle') {
        this.resetPuzzle();
      }
    },

    lastMoveObj() {
      const h = this.game.history;
      if (!h.length) return null;
      const m = h[h.length - 1].m;
      return { from: m.from, to: m.to };
    },

    async onHint() {
      if (!this.canHumanMove()) { this.status('No hint available right now.'); return; }
      this.status('Thinking of a hint…');
      const res = await this.think(this.game.fen(), 3, 1);
      if (res.move) {
        this.board.pulse(res.move.from, 'hintsq');
        this.board.pulse(res.move.to, 'hintsq');
        this.status(`Hint: consider <b>${idxToAlg(res.move.from)} → ${idxToAlg(res.move.to)}</b>`);
        Sound.play('select');
      }
    },

    // ---------- eval bar + captured ----------
    renderEval() {
      const cp = AI.staticEval(this.game); // white-positive centipawns
      const pawns = cp / 100;
      const pct = 50 + 50 * (2 / (1 + Math.exp(-0.42 * pawns)) - 1); // sigmoid 0..100 white share
      const fill = $('evalFill');
      // orientation: bar bottom = side at bottom of board
      const whiteBottom = this.board.orientation === 'w';
      fill.style.height = (whiteBottom ? pct : 100 - pct) + '%';
      const num = $('evalNum');
      const v = Math.abs(pawns) >= 9.9 ? '∞' : Math.abs(pawns).toFixed(1);
      num.textContent = (pawns >= 0 ? '+' : '−') + v;
      num.style.color = pawns >= 0 ? '#fff' : '#111';
    },

    renderCaptured() {
      // count material differences
      const counts = { P: 0, N: 0, B: 0, R: 0, Q: 0, p: 0, n: 0, b: 0, r: 0, q: 0 };
      for (const pc of this.game.board) if (pc && counts[pc] != null) counts[pc]++;
      const start = { P: 8, N: 2, B: 2, R: 2, Q: 1 };
      const val = { P: 1, N: 3, B: 3, R: 5, Q: 9 };
      let whiteLost = '', blackLost = '', wScore = 0, bScore = 0;
      for (const k of ['Q', 'R', 'B', 'N', 'P']) {
        const wMissing = start[k] - counts[k];
        const bMissing = start[k] - counts[k.toLowerCase()];
        for (let i = 0; i < bMissing; i++) { whiteLost += `<span class="cap p w">${GLYPH[k.toLowerCase()]}</span>`; wScore += val[k]; }
        for (let i = 0; i < wMissing; i++) { blackLost += `<span class="cap p b">${GLYPH[k.toLowerCase()]}</span>`; bScore += val[k]; }
      }
      const diff = wScore - bScore;
      const human = this.settings.humanSide;
      const bottomIsWhite = this.board.orientation === 'w';
      // top tray shows pieces captured BY the top player
      const topCaps = bottomIsWhite ? blackLost : whiteLost;
      const botCaps = bottomIsWhite ? whiteLost : blackLost;
      $('capTop').innerHTML = topCaps;
      $('capBottom').innerHTML = botCaps;
      const topAdv = bottomIsWhite ? -diff : diff;
      $('matTop').textContent = topAdv > 0 ? '+' + topAdv : '';
      $('matBottom').textContent = -topAdv > 0 ? '+' + (-topAdv) : '';
    },

    renderMoveList() {
      if (!this.moveListEl) return;
      let html = '';
      for (let i = 0; i < this.moves.length; i += 2) {
        const n = i / 2 + 1;
        const w = this.moves[i] ? this.moves[i].san : '';
        const b = this.moves[i + 1] ? this.moves[i + 1].san : '';
        html += `<div class="c7-mrow"><span class="c7-mnum">${n}.</span><span class="c7-mw">${w}</span><span class="c7-mb">${b}</span></div>`;
      }
      this.moveListEl.innerHTML = html || '<div class="c7-empty">No moves yet.</div>';
      this.moveListEl.scrollTop = this.moveListEl.scrollHeight;
    },

    // =========================================================
    //  PUZZLES
    // =========================================================
    setupPuzzle() {
      const panel = $('panel'); panel.innerHTML = '';
      panel.appendChild(el('div', 'c7-panel-title', 'Tactics Trainer'));
      const board = el('div', 'c7-puzzle-stats');
      board.innerHTML = `
        <div class="c7-stat big"><b id="pzRating">${this.stats.puzzleRating}</b><span>Rating</span></div>
        <div class="c7-stat"><b id="pzStreak">${this.stats.streak}</b><span>Streak</span></div>
        <div class="c7-stat"><b id="pzBest">${this.stats.bestStreak}</b><span>Best</span></div>
        <div class="c7-stat"><b id="pzSolved">${this.stats.solved}</b><span>Solved</span></div>`;
      panel.appendChild(board);
      this.pzInfo = el('div', 'c7-puzzle-info');
      panel.appendChild(this.pzInfo);
      const actions = el('div', 'c7-side-row');
      const skip = el('button', 'c7-pill', '↦ Skip');
      skip.onclick = () => { this.registerFail(true); this.nextPuzzle(); };
      const retry = el('button', 'c7-pill', '↺ Retry');
      retry.onclick = () => this.resetPuzzle();
      actions.appendChild(retry); actions.appendChild(skip);
      panel.appendChild(actions);
      this.setNames('Opponent', 'You');
      $('avatarTop').textContent = '♟';
      $('avatarBottom').textContent = '🧠';
      this.nextPuzzle();
    },

    pickPuzzle() {
      if (!PUZZLES.length) return null;
      const rating = this.stats.puzzleRating;
      // prefer unseen puzzles near the player's rating
      const seen = new Set(this.stats.puzzlesSeen.slice(-40));
      let pool = PUZZLES.map((p, i) => ({ p, i }))
        .filter(x => Math.abs((x.p.rating || 800) - rating) < 450);
      if (!pool.length) pool = PUZZLES.map((p, i) => ({ p, i }));
      let fresh = pool.filter(x => !seen.has(x.i));
      if (!fresh.length) fresh = pool;
      const choice = fresh[Math.floor(Math.random() * fresh.length)];
      this.stats.puzzlesSeen.push(choice.i);
      if (this.stats.puzzlesSeen.length > 80) this.stats.puzzlesSeen = this.stats.puzzlesSeen.slice(-80);
      return choice.p;
    },

    nextPuzzle() {
      const pz = this.pickPuzzle();
      if (!pz) { this.pzInfo.innerHTML = 'No puzzles loaded.'; return; }
      this.currentPuzzle = pz;
      this.game = new Chess(pz.fen);
      this.moves = [];
      this.puzzleSide = this.game.turn;
      this.puzzleActive = true;
      this.puzzlePlies = pz.theme.includes('2') ? 3 : 1; // plies the solver needs
      this.board.setOrientation(this.puzzleSide);
      this.board.lastMove = null;
      this.board.checkSq = this.game.inCheck() ? this.game.kingIndex(this.game.turn) : null;
      this.board.render();
      this.renderEval(); this.renderCaptured();
      const sideName = this.puzzleSide === 'w' ? 'White' : 'Black';
      this.pzInfo.innerHTML = `<div class="c7-pz-theme">${pz.theme}</div>
        <div class="c7-pz-prompt"><b>${sideName}</b> to move — find the win.</div>
        <div class="c7-pz-rating">Puzzle rating ${pz.rating || '—'}</div>`;
      this.status('Solve the puzzle: find the best move.');
    },

    resetPuzzle() {
      if (!this.currentPuzzle) return;
      this.game = new Chess(this.currentPuzzle.fen);
      this.moves = [];
      this.puzzleActive = true;
      this.puzzleSide = this.game.turn;
      this.puzzlePlies = this.currentPuzzle.theme.includes('2') ? 3 : 1;
      this.board.lastMove = null;
      this.board.checkSq = this.game.inCheck() ? this.game.kingIndex(this.game.turn) : null;
      this.board.render(); this.renderEval();
      this.status('Try again.');
    },

    // mate solver: can side to move force mate within d plies?
    mateInPlies(g, d) {
      if (d <= 0) return false;
      for (const m of g.moves()) {
        const u = g._make(m);
        let good;
        if (g.isCheckmate()) good = true;
        else if (d === 1) good = false;
        else {
          const replies = g.moves();
          if (replies.length === 0) good = false;
          else { good = true; for (const r of replies) { const u2 = g._make(r); const ok = this.mateInPlies(g, d - 2); g._unmake(u2); if (!ok) { good = false; break; } } }
        }
        g._unmake(u);
        if (good) return true;
      }
      return false;
    },

    puzzleMove(from, to, promo) {
      const g = this.game;
      const legal = g.movesFrom(from).filter(m => m.to === to);
      if (!legal.length) { this.board.shake(); Sound.play('illegal'); return; }
      // tentatively make to evaluate
      const mv = g.move({ from, to, promo });
      if (!mv) { this.board.shake(); return; }

      const solvedNow = g.isCheckmate();
      // correct if: delivers mate, or keeps a forced mate alive for the remaining plies
      let correct = solvedNow;
      if (!correct && this.puzzlePlies >= 3) {
        // after our move it's opponent to move; we needed: opponent cannot avoid mate-in-1
        correct = this.opponentForcedMated(g);
      }
      if (!correct) {
        // wrong: revert and count fail
        g.undo();
        this.board.shake(); Sound.play('fail');
        this.registerFail(false);
        this.status('Not quite — that lets the win slip. Try again or Retry.');
        return;
      }
      // accept the move visually
      this.board.applyMove(mv); this.playSound(mv); this.moves.push(mv); this.renderEval(); this.renderCaptured();

      if (solvedNow) { this.puzzleSolved(); return; }
      // multi-move: opponent replies, then user must finish
      this.puzzleActive = false;
      this.status('Good! Now finish it…');
      setTimeout(() => {
        const reply = this.bestDefense(g);
        if (reply) {
          const rm = g.move(reply);
          this.board.applyMove(rm); this.playSound(rm); this.moves.push(rm); this.renderEval();
        }
        this.puzzlePlies = 1;
        this.puzzleActive = true;
      }, 380);
    },

    // for a mate-in-2: after our 1st move, is every opponent reply mated-in-1 by us?
    opponentForcedMated(g) {
      const replies = g.moves();
      if (replies.length === 0) return false; // stalemate => not a win
      for (const r of replies) {
        const u = g._make(r);
        const canMate = this.mateInPlies(g, 1);
        g._unmake(u);
        if (!canMate) return false;
      }
      return true;
    },

    // pick the opponent reply that resists longest (most legal moves afterward)
    bestDefense(g) {
      const replies = g.moves();
      if (!replies.length) return null;
      let best = replies[0], bestScore = -1;
      for (const r of replies) {
        const u = g._make(r);
        const resist = g.moves().length + (g.inCheck() ? -50 : 0);
        g._unmake(u);
        if (resist > bestScore) { bestScore = resist; best = r; }
      }
      return best;
    },

    puzzleSolved() {
      this.puzzleActive = false;
      this.stats.solved++;
      this.stats.streak++;
      this.stats.bestStreak = Math.max(this.stats.bestStreak, this.stats.streak);
      this.stats.puzzleRating += this.ratingDelta(true);
      this.saveStats(); this.refreshPuzzleStats();
      Sound.play('solve');
      this.celebrate('Solved! ✦ +' + this.lastDelta);
      this.status('Brilliant! Puzzle solved.');
      setTimeout(() => this.nextPuzzle(), 1400);
    },

    registerFail(skipped) {
      if (!this.puzzleActive && !skipped) return;
      this.puzzleActive = false;
      this.stats.streak = 0;
      this.stats.puzzleRating = Math.max(400, this.stats.puzzleRating + this.ratingDelta(false));
      this.saveStats(); this.refreshPuzzleStats();
    },

    ratingDelta(success) {
      const pr = this.stats.puzzleRating;
      const diff = (this.currentPuzzle && this.currentPuzzle.rating) || pr;
      const expected = 1 / (1 + Math.pow(10, (diff - pr) / 400));
      const d = Math.round(28 * ((success ? 1 : 0) - expected));
      this.lastDelta = Math.abs(d);
      return d;
    },

    refreshPuzzleStats() {
      if ($('pzRating')) $('pzRating').textContent = this.stats.puzzleRating;
      if ($('pzStreak')) $('pzStreak').textContent = this.stats.streak;
      if ($('pzBest')) $('pzBest').textContent = this.stats.bestStreak;
      if ($('pzSolved')) $('pzSolved').textContent = this.stats.solved;
    },

    // =========================================================
    //  OPENING TRAINER
    // =========================================================
    setupOpening() {
      const panel = $('panel'); panel.innerHTML = '';
      panel.appendChild(el('div', 'c7-panel-title', 'Opening Trainer'));
      const list = el('div', 'c7-open-list');
      OPENINGS.forEach((o, i) => {
        const b = el('button', 'c7-open-item', `<b>${o.name}</b><span>${o.eco}</span>`);
        b.onclick = () => { document.querySelectorAll('.c7-open-item').forEach(x => x.classList.remove('sel')); b.classList.add('sel'); this.startOpening(i); };
        list.appendChild(b);
      });
      panel.appendChild(list);
      this.openInfo = el('div', 'c7-open-info');
      panel.appendChild(this.openInfo);
      this.setNames('Book', 'You');
      $('avatarTop').textContent = '📖';
      $('avatarBottom').textContent = '🎓';
      this.startOpening(0);
      list.firstChild.classList.add('sel');
    },

    startOpening(idx) {
      this.currentOpeningIdx = idx;
      const o = OPENINGS[idx];
      this.opening = o;
      this.game = new Chess();
      this.moves = [];
      this.openingStep = 0;
      this.openingSide = 'w';
      this.openingActive = true;
      this.board.setOrientation('w');
      this.board.lastMove = null; this.board.checkSq = null;
      this.board.render(); this.renderEval(); this.renderCaptured();
      this.openInfo.innerHTML = `<div class="c7-open-name">${o.name} <span class="c7-mini">${o.eco}</span></div>
        <div class="c7-open-idea">${o.idea}</div>
        <div class="c7-open-step" id="openStep"></div>`;
      this.showOpeningStep();
    },

    showOpeningStep() {
      const o = this.opening;
      const step = $('openStep');
      if (this.openingStep >= o.line.length) {
        step.innerHTML = `<div class="c7-open-done">✓ Line complete! You\'ve learned the ${o.name}.</div>`;
        this.status('Opening complete — pick another or replay.');
        this.openingActive = false;
        Sound.play('solve'); this.celebrate('Line mastered! ✓');
        return;
      }
      const next = o.line[this.openingStep];
      const whoseTurn = this.game.turn;
      this.openingSide = whoseTurn;
      step.innerHTML = `<div class="c7-open-next"><b>${whoseTurn === 'w' ? 'White' : 'Black'} to play:</b>
        <span class="c7-bookmove">${next.san}</span></div>
        <div class="c7-open-note">${next.note}</div>
        <button class="c7-tool wide" id="openShow">Play it for me ▶</button>`;
      $('openShow').onclick = () => this.autoOpeningMove();
      this.status(`Find the book move for ${whoseTurn === 'w' ? 'White' : 'Black'}.`);
    },

    autoOpeningMove() {
      const next = this.opening.line[this.openingStep];
      const legal = this.game.moves();
      const target = legal.find(m => this.game.toSan(m, legal) === next.san);
      if (target) this.applyOpening(target);
    },

    openingMove(from, to, promo) {
      const next = this.opening.line[this.openingStep];
      const legal = this.game.moves();
      const candidates = legal.filter(m => m.from === from && m.to === to && ((!m.promo && !promo) || (m.promo && m.promo === promo)));
      const target = legal.find(m => this.game.toSan(m, legal) === next.san);
      const played = candidates[0];
      if (!played) { this.board.shake(); Sound.play('illegal'); return; }
      if (!target || played.from !== target.from || played.to !== target.to) {
        this.board.shake(); Sound.play('fail');
        this.status(`That\'s not the book move here. The line wants <b>${next.san}</b>.`);
        return;
      }
      this.applyOpening(target);
    },

    applyOpening(target) {
      const mv = this.game.move({ from: target.from, to: target.to, promo: target.promo });
      this.board.applyMove(mv); this.playSound(mv); this.moves.push(mv);
      this.renderEval(); this.renderCaptured();
      this.openingStep++;
      Sound.play('select');
      setTimeout(() => this.showOpeningStep(), 260);
    },

    // =========================================================
    //  ANALYSIS / FREE PLAY
    // =========================================================
    setupAnalysis() {
      this.game = new Chess();
      this.moves = [];
      this.board.setOrientation('w');
      this.board.lastMove = null; this.board.checkSq = null;
      this.board.render(); this.renderEval(); this.renderCaptured();
      const panel = $('panel'); panel.innerHTML = '';
      panel.appendChild(el('div', 'c7-panel-title', 'Analysis Board'));
      panel.appendChild(el('div', 'c7-sub', 'Move both sides freely. Load a position or ask the engine for the best move.'));

      const fenRow = el('div', 'c7-fen-row');
      const input = el('input', 'c7-input'); input.placeholder = 'Paste FEN…'; input.id = 'fenInput';
      const load = el('button', 'c7-pill', 'Load');
      load.onclick = () => {
        try {
          const g = new Chess(input.value.trim());
          g.fen(); this.game = g; this.moves = [];
          this.board.lastMove = null; this.board.checkSq = g.inCheck() ? g.kingIndex(g.turn) : null;
          this.board.render(); this.renderEval(); this.renderCaptured(); this.renderMoveList();
          this.status('Position loaded.');
        } catch (e) { this.status('Invalid FEN.'); this.board.shake(); }
      };
      fenRow.appendChild(input); fenRow.appendChild(load);
      panel.appendChild(fenRow);

      const tools = el('div', 'c7-side-row');
      const best = el('button', 'c7-pill', '✨ Best move');
      best.onclick = () => this.onHint();
      const copy = el('button', 'c7-pill', '⧉ Copy FEN');
      copy.onclick = () => { navigator.clipboard && navigator.clipboard.writeText(this.game.fen()); this.status('FEN copied.'); };
      tools.appendChild(best); tools.appendChild(copy);
      panel.appendChild(tools);

      panel.appendChild(el('div', 'c7-sub', 'Moves'));
      this.moveListEl = el('div', 'c7-movelist');
      panel.appendChild(this.moveListEl);
      this.renderMoveList();
      this.setNames('Black', 'White');
      $('avatarTop').textContent = '♚'; $('avatarBottom').textContent = '♔';
      this.status('Analysis mode — move any piece.');
    },

    analysisMove(from, to, promo) {
      const mv = this.commitMove(from, to, promo);
      if (!mv) return;
      this.setNames(this.game.turn === 'w' ? 'Black' : 'White', '');
      if (this.game.isCheckmate()) this.status('Checkmate.');
      else if (this.game.isStalemate()) this.status('Stalemate.');
    },

    // =========================================================
    //  CONFETTI
    // =========================================================
    celebrate(msg) {
      this.status(msg);
      const banner = el('div', 'c7-banner', msg);
      $('boardOverlay').appendChild(banner);
      setTimeout(() => banner.classList.add('show'), 10);
      setTimeout(() => { banner.classList.remove('show'); setTimeout(() => banner.remove(), 400); }, 1600);
      if (this.settings.confetti) this.confetti();
    },

    confetti() {
      const canvas = $('confetti');
      const wrap = canvas.parentElement;
      canvas.width = wrap.clientWidth; canvas.height = wrap.clientHeight;
      const ctx = canvas.getContext('2d');
      const colors = ['#00e5ff', '#ff2bd6', '#3ddc84', '#ffd166', '#ff6b6b', '#fff'];
      const N = 140;
      const parts = [];
      for (let i = 0; i < N; i++) {
        parts.push({
          x: canvas.width / 2 + (Math.random() - 0.5) * 80,
          y: canvas.height / 2,
          vx: (Math.random() - 0.5) * 11,
          vy: (Math.random() - 1) * 11 - 2,
          g: 0.32 + Math.random() * 0.2,
          size: 4 + Math.random() * 6,
          color: colors[Math.random() * colors.length | 0],
          rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 0.4, life: 1
        });
      }
      let frame = 0;
      const tick = () => {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        let alive = false;
        for (const p of parts) {
          p.vy += p.g; p.x += p.vx; p.y += p.vy; p.rot += p.vr;
          p.life -= 0.008;
          if (p.life > 0 && p.y < canvas.height + 20) {
            alive = true;
            ctx.save(); ctx.globalAlpha = Math.max(0, p.life);
            ctx.translate(p.x, p.y); ctx.rotate(p.rot);
            ctx.fillStyle = p.color;
            ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.6);
            ctx.restore();
          }
        }
        frame++;
        if (alive && frame < 240) requestAnimationFrame(tick);
        else ctx.clearRect(0, 0, canvas.width, canvas.height);
      };
      tick();
    }
  };

  function load(key, def) {
    try { const v = JSON.parse(localStorage.getItem(key)); return v || def; }
    catch (e) { return def; }
  }

  window.Chess7App = App;
  document.addEventListener('DOMContentLoaded', () => App.init());
})();
