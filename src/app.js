/* Chess7 app.js — UI, interaction, and game modes. */
(function () {
  'use strict';

  const $ = sel => document.querySelector(sel);
  const $$ = sel => Array.from(document.querySelectorAll(sel));
  const GLYPH = { p: '♟', n: '♞', b: '♝', r: '♜', q: '♛', k: '♚' };

  const THEMES = [
    { id: 'green',     name: 'Green',     light: '#eeeed2', dark: '#769656', hl: 'rgba(255,235,59,.55)', mv: 'rgba(20,40,20,.30)' },
    { id: 'blue',      name: 'Ocean',     light: '#dee3e6', dark: '#4a7eb5', hl: 'rgba(120,200,255,.55)', mv: 'rgba(10,30,60,.30)' },
    { id: 'wood',      name: 'Walnut',    light: '#e8c99b', dark: '#a06a3c', hl: 'rgba(255,210,80,.55)', mv: 'rgba(60,30,0,.30)' },
    { id: 'gray',      name: 'Tournament',light: '#d9d9d9', dark: '#7d8796', hl: 'rgba(255,235,59,.5)',  mv: 'rgba(20,20,30,.3)' },
    { id: 'neon',      name: 'Neon',      light: '#1b2a44', dark: '#0c1530', hl: 'rgba(0,255,170,.45)',  mv: 'rgba(0,255,200,.35)' },
    { id: 'coral',     name: 'Coral',     light: '#ffe7d6', dark: '#e07a5f', hl: 'rgba(255,220,120,.55)', mv: 'rgba(80,20,10,.28)' },
    { id: 'marble',    name: 'Marble',    light: '#f2f2f2', dark: '#b8b8c4', hl: 'rgba(150,200,255,.5)', mv: 'rgba(40,40,60,.25)' },
    { id: 'bubblegum', name: 'Bubblegum', light: '#ffe1f1', dark: '#ff7eb6', hl: 'rgba(255,255,120,.55)', mv: 'rgba(120,20,70,.28)' },
    { id: 'sky',       name: 'Sky',       light: '#e6f4ff', dark: '#6fb1e0', hl: 'rgba(255,230,100,.55)', mv: 'rgba(10,40,70,.28)' },
    { id: 'midnight',  name: 'Midnight',  light: '#5a6076', dark: '#2c3144', hl: 'rgba(120,200,255,.4)', mv: 'rgba(0,0,0,.35)' },
    { id: 'purple',    name: 'Amethyst',  light: '#e8defb', dark: '#8a63c9', hl: 'rgba(255,230,120,.5)', mv: 'rgba(40,10,70,.3)' },
    { id: 'sand',      name: 'Desert',    light: '#f4e4c1', dark: '#c2a36a', hl: 'rgba(255,220,90,.55)', mv: 'rgba(70,50,10,.28)' }
  ];

  const PIECE_STYLES = [
    { id: 'classic', label: 'Classic' },
    { id: 'bold', label: 'Bold' },
    { id: 'neon', label: 'Neon' },
    { id: 'outline', label: 'Outline' }
  ];

  const LEVELS = {
    1: 'Beginner', 2: 'Casual', 3: 'Improver', 4: 'Club',
    5: 'Strong', 6: 'Expert', 7: 'Master', 8: 'Beast'
  };

  // ---------- State ----------
  const S = {
    mode: 'play',
    chess: new window.Chess(),
    orientation: 'w',
    humanColor: 'w',
    level: 4,
    selected: null,
    legalMoves: [],
    lastMove: null,
    gameOver: false,
    thinking: false,
    sanList: [],
    // puzzles
    puzzle: null, puzzleHumanColor: 'w', puzzleSolved: false, puzzleFailed: false,
    // openings
    opening: null, openingIndex: 0, openingDrilling: false,
    // analysis
    autoEval: true, depth: 3,
    settings: loadJSON('chess7.settings', {
      theme: 'green', pieces: 'classic', sound: true, coords: true,
      dots: true, anim: true, confetti: true, lastMove: true
    }),
    stats: loadJSON('chess7.stats', {
      solved: 0, attempts: 0, correct: 0, streak: 0, best: 0, seen: []
    })
  };

  function loadJSON(k, def) { try { return Object.assign({}, def, JSON.parse(localStorage.getItem(k) || '{}')); } catch (e) { return def; } }
  function saveSettings() { localStorage.setItem('chess7.settings', JSON.stringify(S.settings)); }
  function saveStats() { localStorage.setItem('chess7.stats', JSON.stringify(S.stats)); }

  // ---------- Engine worker ----------
  let worker = null, reqId = 0, pending = {};
  try {
    worker = new Worker('src/engine-worker.js');
    worker.onmessage = e => { const d = e.data; if (pending[d.id]) { pending[d.id](d); delete pending[d.id]; } };
    worker.onerror = () => { worker = null; };
  } catch (e) { worker = null; }

  function engine(cmd, data) {
    return new Promise(resolve => {
      if (worker) {
        const id = ++reqId; pending[id] = resolve;
        worker.postMessage(Object.assign({ id, cmd }, data));
      } else {
        // main-thread fallback
        setTimeout(() => {
          if (cmd === 'bestmove') resolve({ move: window.ChessAI.bestMove(data.fen, data.level) });
          else resolve({ result: window.ChessAI.analyze(data.fen, data.depth) });
        }, 10);
      }
    });
  }

  // ---------- Audio ----------
  let actx = null;
  function audio() { if (!actx) { try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) {} } return actx; }
  function beep(freq, dur, type, vol, when) {
    const a = audio(); if (!a) return;
    const t = a.currentTime + (when || 0);
    const o = a.createOscillator(), g = a.createGain();
    o.type = type || 'sine'; o.frequency.value = freq;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol || 0.18, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + dur + 0.02);
  }
  function sound(type) {
    if (!S.settings.sound) return;
    switch (type) {
      case 'move': beep(330, 0.09, 'sine', 0.15); break;
      case 'capture': beep(180, 0.12, 'square', 0.13); break;
      case 'check': beep(660, 0.1, 'triangle', 0.18); beep(880, 0.12, 'triangle', 0.15, 0.06); break;
      case 'castle': beep(294, 0.09, 'sine', 0.15); beep(392, 0.1, 'sine', 0.15, 0.07); break;
      case 'win': [523, 659, 784, 1047].forEach((f, i) => beep(f, 0.16, 'triangle', 0.16, i * 0.09)); break;
      case 'lose': [392, 330, 262, 196].forEach((f, i) => beep(f, 0.18, 'sawtooth', 0.12, i * 0.1)); break;
      case 'good': beep(660, 0.1, 'sine', 0.18); beep(990, 0.12, 'sine', 0.16, 0.08); break;
      case 'bad': beep(160, 0.22, 'sawtooth', 0.14); break;
    }
  }
  function moveSound(mv) {
    if (!mv) return;
    if (mv.flags === 'k' || mv.flags === 'q') return sound('castle');
    if (S.chess.inCheck()) return sound('check');
    if (/x/.test(mv.san) || mv.flags === 'c' || mv.flags === 'e' || mv.flags === 'cp') return sound('capture');
    sound('move');
  }

  // ---------- Board geometry ----------
  const boardEl = $('#board');
  function sqSize() { return boardEl.getBoundingClientRect().width / 8; }
  function dispToSquare(df, dr) {
    return S.orientation === 'w' ? dr * 8 + df : (7 - dr) * 8 + (7 - df);
  }
  function squareToDisp(sq) {
    const f = sq & 7, r = sq >> 3;
    return S.orientation === 'w' ? { df: f, dr: r } : { df: 7 - f, dr: 7 - r };
  }
  function squareFromPoint(x, y) {
    const rect = boardEl.getBoundingClientRect();
    if (x < rect.left || x > rect.right || y < rect.top || y > rect.bottom) return null;
    const s = rect.width / 8;
    let df = Math.floor((x - rect.left) / s), dr = Math.floor((y - rect.top) / s);
    df = Math.max(0, Math.min(7, df)); dr = Math.max(0, Math.min(7, dr));
    return dispToSquare(df, dr);
  }

  // ---------- Render ----------
  function render(animMove) {
    const c = S.chess, b = c.board;
    boardEl.innerHTML = '';
    const checkSq = c.inCheck() ? c.kingSquare(c.turn) : -1;
    const targets = S.selected != null ? S.legalMoves.map(m => m.to) : [];

    for (let dr = 0; dr < 8; dr++) {
      for (let df = 0; df < 8; df++) {
        const sq = dispToSquare(df, dr);
        const f = sq & 7, r = sq >> 3;
        const cell = document.createElement('div');
        cell.className = 'sq ' + (((f + r) % 2 === 0) ? 'light' : 'dark');
        cell.dataset.sq = sq;
        if (S.settings.lastMove && S.lastMove && (sq === S.lastMove.from || sq === S.lastMove.to)) cell.classList.add('hl');
        if (sq === checkSq) cell.classList.add('check');

        if (S.settings.coords) {
          if (df === 0) { const c1 = document.createElement('span'); c1.className = 'coord rank'; c1.textContent = 8 - r; cell.appendChild(c1); }
          if (dr === 7) { const c2 = document.createElement('span'); c2.className = 'coord file'; c2.textContent = 'abcdefgh'[f]; cell.appendChild(c2); }
        }
        if (S.settings.dots && targets.includes(sq)) {
          const dot = document.createElement('span');
          dot.className = 'dot' + ((b[sq] || S.legalMoves.find(m => m.to === sq && m.flags === 'e')) ? ' capture' : '');
          cell.appendChild(dot);
        }
        const p = b[sq];
        if (p) {
          const pc = document.createElement('span');
          pc.className = 'piece ' + (p === p.toUpperCase() ? 'w' : 'b');
          pc.textContent = GLYPH[p.toLowerCase()];
          pc.dataset.sq = sq;
          cell.appendChild(pc);
        }
        boardEl.appendChild(cell);
      }
    }
    if (animMove && S.settings.anim) animateSlide(animMove);
    updateMaterial();
  }

  function animateSlide(mv) {
    const toEl = boardEl.querySelector('.sq[data-sq="' + mv.to + '"] .piece');
    if (!toEl) return;
    const from = squareToDisp(mv.from), to = squareToDisp(mv.to);
    const s = sqSize();
    const dx = (from.df - to.df) * s, dy = (from.dr - to.dr) * s;
    toEl.style.transition = 'none';
    toEl.style.transform = `translate(${dx}px, ${dy}px)`;
    requestAnimationFrame(() => requestAnimationFrame(() => {
      toEl.style.transition = '';
      toEl.style.transform = '';
    }));
  }

  // ---------- Interaction ----------
  function movableColor() {
    switch (S.mode) {
      case 'play': return S.gameOver || S.thinking ? null : S.humanColor;
      case 'puzzles': return (S.puzzle && !S.puzzleSolved && !S.thinking) ? S.puzzleHumanColor : null;
      case 'openings': return (S.openingDrilling && !S.thinking) ? S.opening.side : null;
      case 'analysis': return S.thinking ? null : S.chess.turn;
    }
    return null;
  }
  function humanToMove() {
    const mc = movableColor();
    return mc != null && S.chess.turn === mc;
  }

  function select(sq) {
    const c = S.chess;
    if (!c.board[sq] || window.Chess.colorOf(c.board[sq]) !== c.turn || !humanToMove()) { clearSelect(); return; }
    S.selected = sq;
    S.legalMoves = c.moves({ square: sq });
    render();
  }
  function clearSelect() { S.selected = null; S.legalMoves = []; render(); }

  let drag = null;
  boardEl.addEventListener('pointerdown', e => {
    if (e.button !== 0) return;
    const sq = squareFromPoint(e.clientX, e.clientY);
    if (sq == null) return;
    const c = S.chess;
    // clicking a legal destination for the current selection
    if (S.selected != null && S.legalMoves.some(m => m.to === sq)) {
      doUserMove(S.selected, sq);
      return;
    }
    if (c.board[sq] && window.Chess.colorOf(c.board[sq]) === c.turn && humanToMove()) {
      select(sq);
      const el = boardEl.querySelector('.sq[data-sq="' + sq + '"] .piece');
      drag = { sq, el, x0: e.clientX, y0: e.clientY, moved: false };
      try { boardEl.setPointerCapture(e.pointerId); } catch (er) {}
    } else {
      clearSelect();
    }
  });
  boardEl.addEventListener('pointermove', e => {
    if (!drag) return;
    const dx = e.clientX - drag.x0, dy = e.clientY - drag.y0;
    if (!drag.moved && Math.hypot(dx, dy) > 5) {
      drag.moved = true;
      if (drag.el) { const s = sqSize(); drag.el.classList.add('dragging'); drag.el.style.position = 'fixed'; drag.el.style.width = s + 'px'; drag.el.style.height = s + 'px'; drag.el.style.display = 'flex'; drag.el.style.alignItems = 'center'; drag.el.style.justifyContent = 'center'; drag.el.style.pointerEvents = 'none'; }
    }
    if (drag.moved && drag.el) {
      const s = sqSize();
      drag.el.style.left = (e.clientX - s / 2) + 'px';
      drag.el.style.top = (e.clientY - s / 2) + 'px';
      $$('.sq.target-hover').forEach(x => x.classList.remove('target-hover'));
      const t = squareFromPoint(e.clientX, e.clientY);
      if (t != null && S.legalMoves.some(m => m.to === t)) {
        const tEl = boardEl.querySelector('.sq[data-sq="' + t + '"]');
        if (tEl) tEl.classList.add('target-hover');
      }
    }
  });
  boardEl.addEventListener('pointerup', e => {
    if (!drag) return;
    const d = drag; drag = null;
    if (d.moved) {
      const t = squareFromPoint(e.clientX, e.clientY);
      if (t != null && S.legalMoves.some(m => m.to === t)) doUserMove(d.sq, t);
      else render(); // snap back
    }
  });

  function doUserMove(from, to) {
    const c = S.chess;
    const opts = c.moves({ square: from }).filter(m => m.to === to);
    if (!opts.length) { clearSelect(); return; }
    const needsPromo = opts.some(m => m.promo);
    if (needsPromo) {
      pickPromotion(c.turn, promo => applyUserMove(from, to, promo));
    } else {
      applyUserMove(from, to, null);
    }
  }

  function applyUserMove(from, to, promo) {
    const c = S.chess;
    const res = c.move({ from: window.Chess.sqName(from), to: window.Chess.sqName(to), promo });
    if (!res) { clearSelect(); return; }
    S.selected = null; S.legalMoves = [];
    S.lastMove = { from, to };
    S.sanList.push(res.san);
    render({ from, to });
    moveSound(res);
    renderMoves();
    onUserMove(res);
  }

  function onUserMove(res) {
    if (S.mode === 'play') {
      if (checkGameEnd()) return;
      updateEval();
      if (S.chess.turn !== S.humanColor) botMove();
    } else if (S.mode === 'analysis') {
      checkGameEnd(true);
      if (S.autoEval) updateEval();
    } else if (S.mode === 'puzzles') {
      handlePuzzleMove(res);
    } else if (S.mode === 'openings') {
      handleOpeningMove(res);
    }
  }

  // ---------- Promotion ----------
  function pickPromotion(color, cb) {
    const overlay = $('#promoOverlay'), box = $('#promoPieces');
    box.innerHTML = '';
    ['q', 'r', 'b', 'n'].forEach(t => {
      const btn = document.createElement('button');
      btn.className = 'piece ' + (color === 'w' ? 'w' : 'b');
      btn.textContent = GLYPH[t];
      btn.onclick = () => { overlay.classList.add('hidden'); cb(t); };
      box.appendChild(btn);
    });
    overlay.classList.remove('hidden');
  }

  // ---------- Bot ----------
  async function botMove() {
    S.thinking = true;
    setStatus('Thinking…', 'The bot is calculating its move.');
    const fen = S.chess.fen();
    const { move } = await engine('bestmove', { fen, level: S.level });
    S.thinking = false;
    if (S.mode !== 'play' || S.gameOver) return;
    if (!move) { checkGameEnd(); return; }
    const res = S.chess.move({ from: move.from, to: move.to, promo: move.promo });
    if (res) {
      S.lastMove = { from: window.Chess.nameToSq(move.from), to: window.Chess.nameToSq(move.to) };
      S.sanList.push(res.san);
      render(S.lastMove);
      moveSound(res);
      renderMoves();
    }
    if (!checkGameEnd()) { setStatus('Your move', 'Make your move — good luck!'); updateEval(); }
  }

  // ---------- Eval ----------
  async function updateEval() {
    const fen = S.chess.fen();
    const { result } = await engine('analyze', { fen, depth: Math.min(S.depth, 3) });
    if (!result) return;
    let score = result.score; // side-to-move POV
    let white = S.chess.turn === 'w' ? score : -score;
    const fill = $('#evalFill'), num = $('#evalNum');
    if (Math.abs(white) > 90000) {
      const mate = Math.ceil((100000 - Math.abs(white % 100000 || 100000)) / 2) || 1;
      fill.style.height = white > 0 ? '100%' : '0%';
      num.textContent = (white > 0 ? 'M' : '-M');
    } else {
      const p = 1 / (1 + Math.exp(-white / 400));
      fill.style.height = (p * 100).toFixed(1) + '%';
      num.textContent = (white >= 0 ? '+' : '') + (white / 100).toFixed(1);
    }
  }

  // ---------- Game end ----------
  function checkGameEnd(silent) {
    const c = S.chess;
    if (c.isCheckmate()) {
      S.gameOver = true;
      const winner = c.turn === 'w' ? 'Black' : 'White';
      if (S.mode === 'play') {
        const won = (c.turn !== S.humanColor);
        setStatus(won ? '🏆 Checkmate — you win!' : '💀 Checkmate — you lose', won ? 'Brilliant! Want another game?' : 'Tough one. Try again or lower the strength.', won ? 'win' : 'lose');
        sound(won ? 'win' : 'lose');
        if (won && S.settings.confetti) confetti();
      } else {
        setStatus('Checkmate', winner + ' wins by checkmate.', 'win');
        sound('win');
      }
      return true;
    }
    if (c.isStalemate()) { S.gameOver = true; setStatus('Stalemate', 'Draw — no legal moves but not in check.', 'draw'); return true; }
    if (c.isDraw()) { S.gameOver = true; setStatus('Draw', 'Insufficient material or 50-move rule.', 'draw'); return true; }
    return false;
  }

  // ---------- Status / toast ----------
  function setStatus(title, sub, cls) {
    $('#statusTitle').textContent = title;
    $('#statusSub').textContent = sub || '';
    const card = $('#statusCard');
    card.className = 'status-card' + (cls ? ' ' + cls : '');
  }
  let toastTimer = null;
  function toast(msg, kind) {
    const t = $('#toast');
    t.textContent = msg;
    t.className = 'toast show ' + (kind || '');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.className = 'toast', 1800);
  }

  // ---------- Move list ----------
  function renderMoves() {
    const list = $('#moveList');
    list.innerHTML = '';
    for (let i = 0; i < S.sanList.length; i += 2) {
      const num = document.createElement('li'); num.className = 'num'; num.textContent = (i / 2 + 1) + '.';
      const w = document.createElement('li'); w.className = 'mv'; w.textContent = S.sanList[i] || '';
      const blk = document.createElement('li'); blk.className = 'mv'; blk.textContent = S.sanList[i + 1] || '';
      if (i + 1 === S.sanList.length || (i + 2 >= S.sanList.length && !S.sanList[i + 1])) w.classList.add('current');
      if (i + 2 === S.sanList.length && S.sanList[i + 1]) blk.classList.add('current');
      list.appendChild(num); list.appendChild(w); list.appendChild(blk);
    }
    list.scrollTop = list.scrollHeight;
  }

  function pgn() {
    let out = '';
    for (let i = 0; i < S.sanList.length; i += 2) {
      out += (i / 2 + 1) + '. ' + S.sanList[i] + ' ' + (S.sanList[i + 1] || '') + ' ';
    }
    return out.trim();
  }

  // ---------- Material ----------
  function updateMaterial() {
    const c = S.chess, vals = { p: 1, n: 3, b: 3, r: 5, q: 9 };
    const start = { p: 8, n: 2, b: 2, r: 2, q: 1 };
    const cnt = { w: {}, b: {} };
    for (const p of c.board) if (p) { const col = p === p.toUpperCase() ? 'w' : 'b'; const t = p.toLowerCase(); cnt[col][t] = (cnt[col][t] || 0) + 1; }
    let scoreW = 0;
    const capByWhite = [], capByBlack = [];
    for (const t of ['q', 'r', 'b', 'n', 'p']) {
      const missingBlack = start[t] - (cnt.b[t] || 0); // white captured these
      const missingWhite = start[t] - (cnt.w[t] || 0);
      for (let i = 0; i < missingBlack; i++) capByWhite.push(GLYPH[t]);
      for (let i = 0; i < missingWhite; i++) capByBlack.push(GLYPH[t]);
      scoreW += (missingBlack - missingWhite) * vals[t];
    }
    const bottomIsWhite = S.orientation === 'w';
    const capBottom = bottomIsWhite ? capByWhite : capByBlack;
    const capTop = bottomIsWhite ? capByBlack : capByWhite;
    const advBottom = bottomIsWhite ? scoreW : -scoreW;
    $('#capBottom').textContent = capBottom.join('');
    $('#capTop').textContent = capTop.join('');
    $('#advBottom').textContent = advBottom > 0 ? '+' + advBottom : '';
    $('#advTop').textContent = advBottom < 0 ? '+' + (-advBottom) : '';
    $('#capBottom').className = 'captured ' + (bottomIsWhite ? 'w' : 'b');
    $('#capTop').className = 'captured ' + (bottomIsWhite ? 'b' : 'w');
  }

  // ---------- Confetti ----------
  const confettiCanvas = $('#confetti');
  let cctx = confettiCanvas.getContext('2d'), particles = [], confAnim = null;
  function confetti() {
    confettiCanvas.width = innerWidth; confettiCanvas.height = innerHeight;
    particles = [];
    const colors = ['#7dd957', '#46c2ff', '#f6c453', '#ff5d6c', '#b07cff', '#ffffff'];
    for (let i = 0; i < 160; i++) {
      particles.push({ x: innerWidth / 2, y: innerHeight / 3, vx: (Math.random() - 0.5) * 14, vy: Math.random() * -14 - 4, g: 0.3 + Math.random() * 0.2, c: colors[i % colors.length], s: 5 + Math.random() * 7, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 0.4, life: 1 });
    }
    if (confAnim) cancelAnimationFrame(confAnim);
    stepConfetti();
  }
  function stepConfetti() {
    cctx.clearRect(0, 0, confettiCanvas.width, confettiCanvas.height);
    let alive = false;
    for (const p of particles) {
      p.vy += p.g; p.x += p.vx; p.y += p.vy; p.rot += p.vr; p.life -= 0.008;
      if (p.life > 0 && p.y < confettiCanvas.height + 20) {
        alive = true;
        cctx.save(); cctx.translate(p.x, p.y); cctx.rotate(p.rot); cctx.globalAlpha = Math.max(0, p.life);
        cctx.fillStyle = p.c; cctx.fillRect(-p.s / 2, -p.s / 2, p.s, p.s * 0.6); cctx.restore();
      }
    }
    if (alive) confAnim = requestAnimationFrame(stepConfetti);
    else cctx.clearRect(0, 0, confettiCanvas.width, confettiCanvas.height);
  }

  // ---------- Modes ----------
  function newGame() {
    let col = S.colorPref || 'w';
    if (col === 'r') col = Math.random() < 0.5 ? 'w' : 'b';
    S.humanColor = col;
    S.orientation = col;
    S.chess = new window.Chess();
    S.gameOver = false; S.thinking = false; S.selected = null; S.legalMoves = []; S.lastMove = null; S.sanList = [];
    setStatus('New game', 'You play ' + (col === 'w' ? 'White' : 'Black') + ' vs ' + LEVELS[S.level] + ' bot.');
    render(); renderMoves();
    $('#bottomName').textContent = 'You (' + (col === 'w' ? 'White' : 'Black') + ')';
    $('#topName').textContent = LEVELS[S.level] + ' Bot';
    updateEval();
    if (S.chess.turn !== S.humanColor) botMove();
  }

  // PUZZLES
  function loadPuzzle(p) {
    S.puzzle = p;
    S.chess = new window.Chess(p.fen);
    S.puzzleHumanColor = S.chess.turn;
    S.orientation = S.chess.turn;
    S.puzzleSolved = false; S.puzzleFailed = false; S.thinking = false; S.puzzleStage = undefined;
    S.selected = null; S.legalMoves = []; S.lastMove = null; S.sanList = []; S.gameOver = false;
    $('#puzzleTheme').textContent = p.theme;
    $('#puzzleId').textContent = '#' + p.id;
    $('#puzzleRating').textContent = 'Rating ' + (p.theme === 'Mate in 2' ? 1200 : 800);
    $('#puzzlePrompt').innerHTML = 'Find the best move for <b>' + (S.chess.turn === 'w' ? 'White' : 'Black') + '</b>.';
    setStatus('⚡ ' + p.title, p.theme + ' — ' + (S.chess.turn === 'w' ? 'White' : 'Black') + ' to play.');
    $('#bottomName').textContent = 'You';
    $('#topName').textContent = 'Puzzle';
    render(); renderMoves();
  }
  function randomPuzzle() {
    const all = window.PUZZLES;
    // prefer unseen
    let pool = all.filter(p => !S.stats.seen.includes(p.id));
    if (!pool.length) { S.stats.seen = []; pool = all; }
    const p = pool[Math.floor(Math.random() * pool.length)];
    loadPuzzle(p);
  }
  function handlePuzzleMove(res) {
    const p = S.puzzle;
    if (S.puzzleSolved) return;
    if (p.theme === 'Mate in 1') {
      S.stats.attempts++;
      if (res.san.replace('+', '').replace('#', '') === p.answer[0].replace('+', '').replace('#', '') || p.answer.includes(res.san) || S.chess.isCheckmate()) {
        puzzleSuccess();
      } else {
        puzzleFail();
      }
    } else { // Mate in 2
      if (S.puzzleStage === undefined) S.puzzleStage = 0;
      if (S.puzzleStage === 0) {
        S.stats.attempts++;
        if (p.answer.includes(res.san) || (matchesAnyAnswer(res.san, p.answer))) {
          // correct first move — let opponent reply, then ask for mate
          S.puzzleStage = 1;
          setStatus('Good — now finish it!', 'Find the mating move.');
          sound('move');
          puzzleOpponentReply();
        } else {
          puzzleFail();
        }
      } else {
        // second move: must be mate
        if (S.chess.isCheckmate()) puzzleSuccess();
        else puzzleFail();
      }
    }
    saveStats();
    updatePuzzleStats();
  }
  function matchesAnyAnswer(san, answers) {
    const norm = s => s.replace(/[+#]/g, '');
    return answers.some(a => norm(a) === norm(san));
  }
  async function puzzleOpponentReply() {
    S.thinking = true;
    const fen = S.chess.fen();
    const { move } = await engine('bestmove', { fen, level: 6 });
    S.thinking = false;
    if (!move) return;
    const r = S.chess.move({ from: move.from, to: move.to, promo: move.promo });
    if (r) { S.lastMove = { from: window.Chess.nameToSq(move.from), to: window.Chess.nameToSq(move.to) }; S.sanList.push(r.san); render(S.lastMove); moveSound(r); renderMoves(); }
  }
  function puzzleSuccess() {
    S.puzzleSolved = true;
    S.stats.correct++; S.stats.solved++; S.stats.streak++;
    if (S.stats.streak > S.stats.best) S.stats.best = S.stats.streak;
    if (!S.stats.seen.includes(S.puzzle.id)) S.stats.seen.push(S.puzzle.id);
    S.puzzleStage = undefined;
    setStatus('✅ Solved!', 'Nice find. On to the next one!', 'win');
    sound('good');
    if (S.settings.confetti) confetti();
    saveStats(); updatePuzzleStats(); updateStreakBadge();
    setTimeout(() => { if (S.mode === 'puzzles' && S.puzzleSolved) randomPuzzle(); }, 1400);
  }
  function puzzleFail() {
    S.puzzleFailed = true;
    S.stats.streak = 0;
    S.puzzleStage = undefined;
    setStatus('❌ Not quite', 'That isn\'t the best move. Retry, or reveal the solution.', 'lose');
    sound('bad');
    saveStats(); updatePuzzleStats(); updateStreakBadge();
    // revert to puzzle start so they can retry
    setTimeout(() => { if (S.mode === 'puzzles') retryPuzzle(); }, 700);
  }
  function retryPuzzle() {
    if (!S.puzzle) return;
    const p = S.puzzle;
    S.chess = new window.Chess(p.fen);
    S.puzzleSolved = false; S.puzzleStage = undefined; S.lastMove = null; S.sanList = []; S.selected = null; S.legalMoves = [];
    setStatus('⚡ ' + p.title, p.theme + ' — ' + (S.chess.turn === 'w' ? 'White' : 'Black') + ' to play.');
    render(); renderMoves();
  }
  function solvePuzzle() {
    if (!S.puzzle) return;
    retryPuzzle();
    const p = S.puzzle;
    const first = p.answer[0];
    const r = S.chess.move(first);
    if (r) { S.lastMove = { from: window.Chess.nameToSq(r.from), to: window.Chess.nameToSq(r.to) }; S.sanList.push(r.san); render(S.lastMove); moveSound(r); renderMoves(); }
    setStatus('👁 Solution', 'The key move is ' + first + '.', 'draw');
    S.puzzleSolved = true; S.puzzleStage = undefined;
  }
  function updatePuzzleStats() {
    $('#solvedCount').textContent = S.stats.solved;
    $('#bestStreak').textContent = S.stats.best;
    const acc = S.stats.attempts ? Math.round(100 * S.stats.correct / S.stats.attempts) : null;
    $('#puzzleAccuracy').textContent = acc == null ? '—' : acc + '%';
  }
  function updateStreakBadge() { $('#streakNum').textContent = S.stats.streak; }

  // OPENINGS
  function fillOpenings() {
    const sel = $('#openingSelect');
    sel.innerHTML = '';
    window.OPENINGS.forEach((o, i) => {
      const opt = document.createElement('option');
      opt.value = i; opt.textContent = o.name + ' (' + (o.side === 'w' ? 'White' : 'Black') + ')';
      sel.appendChild(opt);
    });
    sel.onchange = () => previewOpening(+sel.value);
    previewOpening(0);
  }
  function previewOpening(i) {
    S.opening = window.OPENINGS[i];
    $('#openingIdea').textContent = '💡 ' + S.opening.idea;
    $('#openingProgress').textContent = 'Press “Start Drill” to begin.';
  }
  function startOpening() {
    const o = S.opening;
    S.chess = new window.Chess();
    S.orientation = o.side; S.openingIndex = 0; S.openingDrilling = true; S.thinking = false;
    S.selected = null; S.legalMoves = []; S.lastMove = null; S.sanList = []; S.gameOver = false;
    $('#bottomName').textContent = 'You (' + (o.side === 'w' ? 'White' : 'Black') + ')';
    $('#topName').textContent = 'Trainer';
    setStatus('📖 ' + o.name, 'Play the main line. I\'ll play the replies.');
    render(); renderMoves();
    if (o.side === 'b') openingPlayTrainer(); // white moves first
    else promptOpeningMove();
  }
  function promptOpeningMove() {
    if (S.openingIndex >= S.opening.moves.length) { openingDone(); return; }
    $('#openingProgress').textContent = 'Move ' + (S.openingIndex + 1) + ' of ' + S.opening.moves.length + ' — your turn.';
  }
  function handleOpeningMove(res) {
    const expected = S.opening.moves[S.openingIndex];
    if (matchesAnyAnswer(res.san, [expected]) || res.san === expected) {
      S.openingIndex++;
      sound('move');
      if (S.openingIndex >= S.opening.moves.length) { openingDone(); return; }
      openingPlayTrainer();
    } else {
      // wrong — revert this move
      sound('bad');
      toast('Main line is ' + expected + ' — try again', 'bad');
      S.chess.undo();
      S.sanList.pop();
      S.lastMove = null;
      render(); renderMoves();
    }
  }
  function openingPlayTrainer() {
    if (S.openingIndex >= S.opening.moves.length) { openingDone(); return; }
    const san = S.opening.moves[S.openingIndex];
    const r = S.chess.move(san);
    if (r) { S.lastMove = { from: window.Chess.nameToSq(r.from), to: window.Chess.nameToSq(r.to) }; S.sanList.push(r.san); render(S.lastMove); moveSound(r); renderMoves(); }
    S.openingIndex++;
    if (S.openingIndex >= S.opening.moves.length) { openingDone(); return; }
    promptOpeningMove();
  }
  function openingDone() {
    S.openingDrilling = false;
    setStatus('✅ Line complete!', 'You\'ve played the ' + S.opening.name + ' main line. Keep going freely or pick another.', 'win');
    $('#openingProgress').textContent = 'Done! You can keep playing freely.';
    sound('good');
    if (S.settings.confetti) confetti();
  }

  // ANALYSIS
  async function analyzeBest() {
    setStatus('Analysing…', 'Finding the best move.');
    const { result } = await engine('analyze', { fen: S.chess.fen(), depth: S.depth });
    if (result && result.move) {
      S.lastMove = { from: window.Chess.nameToSq(result.move.from), to: window.Chess.nameToSq(result.move.to) };
      render();
      const sc = S.chess.turn === 'w' ? result.score : -result.score;
      setStatus('Best: ' + result.move.san, 'Evaluation ' + (sc >= 0 ? '+' : '') + (sc / 100).toFixed(2) + ' (white).');
      toast('Best move: ' + result.move.san, 'good');
    }
    if (S.autoEval) updateEval();
  }

  // ---------- Tabs ----------
  function setMode(mode) {
    S.mode = mode;
    $$('.tab').forEach(t => t.classList.toggle('active', t.dataset.mode === mode));
    $$('.panel').forEach(p => p.classList.toggle('hidden', p.dataset.panel !== mode));
    S.selected = null; S.legalMoves = [];
    if (mode === 'play') newGame();
    else if (mode === 'puzzles') { updatePuzzleStats(); randomPuzzle(); }
    else if (mode === 'openings') { fillOpenings(); S.chess = new window.Chess(); S.orientation = 'w'; S.sanList = []; S.lastMove = null; render(); renderMoves(); setStatus('📖 Opening Trainer', 'Pick an opening and press Start Drill.'); }
    else if (mode === 'analysis') { S.chess = new window.Chess(); S.orientation = 'w'; S.gameOver = false; S.sanList = []; S.lastMove = null; render(); renderMoves(); setStatus('🔬 Analysis board', 'Move freely for both sides. Engine evaluates as you go.'); updateEval(); }
  }

  // ---------- Settings / theme ----------
  function applyTheme() {
    const t = THEMES.find(x => x.id === S.settings.theme) || THEMES[0];
    const r = document.documentElement.style;
    r.setProperty('--sq-light', t.light);
    r.setProperty('--sq-dark', t.dark);
    r.setProperty('--sq-highlight', t.hl);
    r.setProperty('--sq-move', t.mv);
    document.body.dataset.pieces = S.settings.pieces;
    document.body.dataset.anim = S.settings.anim ? 'on' : 'off';
  }
  function buildThemeGrid() {
    const grid = $('#themeGrid'); grid.innerHTML = '';
    THEMES.forEach(t => {
      const sw = document.createElement('div');
      sw.className = 'theme-swatch' + (S.settings.theme === t.id ? ' active' : '');
      sw.style.background = `linear-gradient(135deg, ${t.light} 0 50%, ${t.dark} 50% 100%)`;
      sw.innerHTML = `<span class="sw-name">${t.name}</span>`;
      sw.onclick = () => { S.settings.theme = t.id; saveSettings(); applyTheme(); buildThemeGrid(); render(); };
      grid.appendChild(sw);
    });
    const pg = $('#pieceGrid'); pg.innerHTML = '';
    PIECE_STYLES.forEach(ps => {
      const el = document.createElement('div');
      el.className = 'piece-opt' + (S.settings.pieces === ps.id ? ' active' : '');
      el.dataset.style = ps.id;
      el.textContent = GLYPH.n;
      el.title = ps.label;
      el.onclick = () => { S.settings.pieces = ps.id; saveSettings(); applyTheme(); buildThemeGrid(); render(); };
      pg.appendChild(el);
    });
  }

  function openDrawer() { $('#drawer').classList.remove('hidden'); $('#drawerOverlay').classList.remove('hidden'); buildThemeGrid(); }
  function closeDrawer() { $('#drawer').classList.add('hidden'); $('#drawerOverlay').classList.add('hidden'); }

  // ---------- Wire up ----------
  function init() {
    applyTheme();
    updateStreakBadge();
    updatePuzzleStats();

    $('#tabs').addEventListener('click', e => { const b = e.target.closest('.tab'); if (b) setMode(b.dataset.mode); });

    // play controls
    $('#colorSeg').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; $$('#colorSeg button').forEach(x => x.classList.remove('active')); b.classList.add('active'); S.colorPref = b.dataset.color; });
    S.colorPref = 'w';
    $('#levelRange').addEventListener('input', e => { S.level = +e.target.value; $('#lvlLabel').textContent = S.level + ' · ' + LEVELS[S.level]; });
    $('#newGameBtn').onclick = newGame;
    $('#hintBtn').onclick = showHint;
    $('#undoBtn').onclick = takeback;
    $('#flipBtn').onclick = () => { S.orientation = S.orientation === 'w' ? 'b' : 'w'; render(); };
    $('#resignBtn').onclick = () => { if (S.mode === 'play' && !S.gameOver) { S.gameOver = true; setStatus('You resigned', 'No worries — start a new game any time.', 'lose'); sound('lose'); } };

    // puzzles
    $('#nextPuzzleBtn').onclick = randomPuzzle;
    $('#retryPuzzleBtn').onclick = retryPuzzle;
    $('#solvePuzzleBtn').onclick = solvePuzzle;
    $('#puzzleHintBtn').onclick = puzzleHint;

    // openings
    $('#startOpeningBtn').onclick = startOpening;
    $('#openingHintBtn').onclick = openingHint;

    // analysis
    $('#depthRange').addEventListener('input', e => { S.depth = +e.target.value; $('#depthLabel').textContent = S.depth; });
    $('#analyzeBtn').onclick = analyzeBest;
    $('#autoEvalBtn').onclick = e => { S.autoEval = !S.autoEval; e.target.textContent = '📊 Auto-eval: ' + (S.autoEval ? 'On' : 'Off'); if (S.autoEval) updateEval(); };
    $('#anUndoBtn').onclick = takeback;
    $('#anFlipBtn').onclick = () => { S.orientation = S.orientation === 'w' ? 'b' : 'w'; render(); };
    $('#anResetBtn').onclick = () => { S.chess = new window.Chess(); S.sanList = []; S.lastMove = null; S.gameOver = false; render(); renderMoves(); updateEval(); };
    $('#loadFenBtn').onclick = () => { const f = $('#fenInput').value.trim(); if (!f) return; try { const test = new window.Chess(f); S.chess = test; S.sanList = []; S.lastMove = null; S.gameOver = false; S.orientation = test.turn; render(); renderMoves(); updateEval(); toast('Position loaded', 'good'); } catch (er) { toast('Invalid FEN', 'bad'); } };
    $('#copyFenBtn').onclick = () => { copy(S.chess.fen()); toast('FEN copied', 'good'); };
    $('#copyPgnBtn').onclick = () => { copy(pgn()); toast('PGN copied', 'good'); };

    // drawer
    $('#themeBtn').onclick = openDrawer;
    $('#closeDrawer').onclick = closeDrawer;
    $('#drawerOverlay').onclick = closeDrawer;
    bindToggle('optSound', 'sound'); bindToggle('optCoords', 'coords'); bindToggle('optDots', 'dots');
    bindToggle('optAnim', 'anim'); bindToggle('optConfetti', 'confetti'); bindToggle('optLastMove', 'lastMove');
    $('#resetStatsBtn').onclick = () => { S.stats = { solved: 0, attempts: 0, correct: 0, streak: 0, best: 0, seen: [] }; saveStats(); updatePuzzleStats(); updateStreakBadge(); toast('Stats reset', 'good'); };

    // reflect saved toggles
    ['Sound', 'Coords', 'Dots', 'Anim', 'Confetti', 'LastMove'].forEach((k, i) => {
      const map = ['sound', 'coords', 'dots', 'anim', 'confetti', 'lastMove'];
      $('#opt' + k).checked = S.settings[map[i]];
    });
    $('#levelRange').value = S.level; $('#lvlLabel').textContent = S.level + ' · ' + LEVELS[S.level];

    window.addEventListener('resize', () => render());
    document.addEventListener('keydown', e => { if (e.key === 'f') { S.orientation = S.orientation === 'w' ? 'b' : 'w'; render(); } if (e.key === 'Escape') closeDrawer(); });
    window.addEventListener('hashchange', () => { const m = location.hash.replace('#', ''); if (['play', 'puzzles', 'openings', 'analysis'].includes(m)) setMode(m); });

    const initial = location.hash.replace('#', '');
    setMode(['play', 'puzzles', 'openings', 'analysis'].includes(initial) ? initial : 'play');
  }

  function bindToggle(id, key) {
    $('#' + id).addEventListener('change', e => { S.settings[key] = e.target.checked; saveSettings(); applyTheme(); render(); });
  }

  function takeback() {
    if (S.mode === 'play') {
      if (S.thinking || !S.sanList.length) return;
      // undo bot + human (two plies) so it stays human's turn
      S.chess.undo(); S.sanList.pop();
      if (S.chess.turn !== S.humanColor && S.sanList.length) { S.chess.undo(); S.sanList.pop(); }
      S.gameOver = false; S.lastMove = null; S.selected = null; S.legalMoves = [];
      render(); renderMoves(); updateEval(); setStatus('Takeback', 'Your move again.');
    } else if (S.mode === 'analysis') {
      if (!S.sanList.length) return;
      S.chess.undo(); S.sanList.pop(); S.gameOver = false; S.lastMove = null; render(); renderMoves(); if (S.autoEval) updateEval();
    }
  }

  async function showHint() {
    if (S.mode !== 'play' || !humanToMove()) return;
    setStatus('💡 Hint', 'Thinking of a good move for you…');
    const { result } = await engine('analyze', { fen: S.chess.fen(), depth: Math.min(S.depth + 1, 4) });
    if (result && result.move) {
      flashHint(result.move);
      setStatus('💡 Hint', 'Consider ' + result.move.san + '.');
      toast('Try ' + result.move.san, 'good');
    }
  }
  async function puzzleHint() {
    if (!S.puzzle) return;
    const a = S.puzzle.answer[0];
    // derive from/to by trying the move on a clone
    const c = new window.Chess(S.chess.fen());
    const r = c.move(a);
    if (r) { flashHint({ from: r.from, to: r.to }); toast('The piece to move is highlighted', 'good'); }
    else toast('Look for a forcing move!', 'good');
  }
  async function openingHint() {
    if (!S.opening || S.openingIndex >= S.opening.moves.length) return;
    const san = S.opening.moves[S.openingIndex];
    toast('Main line: ' + san, 'good');
    const c = new window.Chess(S.chess.fen());
    const r = c.move(san);
    if (r) flashHint({ from: r.from, to: r.to });
  }
  function flashHint(move) {
    const fromSq = typeof move.from === 'string' ? window.Chess.nameToSq(move.from) : move.from;
    const toSq = typeof move.to === 'string' ? window.Chess.nameToSq(move.to) : move.to;
    [fromSq, toSq].forEach(sq => {
      const el = boardEl.querySelector('.sq[data-sq="' + sq + '"]');
      if (el) { el.classList.add('hl'); setTimeout(() => el.classList.remove('hl'), 1200); }
    });
  }

  function copy(text) {
    try { navigator.clipboard.writeText(text); } catch (e) {
      const ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove();
    }
  }

  // unlock audio on first interaction
  document.addEventListener('pointerdown', function unlock() { audio(); document.removeEventListener('pointerdown', unlock); }, { once: true });

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
