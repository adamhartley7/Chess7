/*
 * ai.js — a compact negamax + alpha-beta chess AI with piece-square tables,
 * move ordering, and a light quiescence search. Strength is tuned by `level`
 * (1 = beginner blunders, 8 = plays solidly several plies deep).
 */
(function (root) {
  'use strict';

  const VAL = { P: 100, N: 320, B: 330, R: 500, Q: 900, K: 20000 };

  // Piece-square tables (white POV, index 0 = a8 .. 63 = h1).
  const PST = {
    P: [0,0,0,0,0,0,0,0, 50,50,50,50,50,50,50,50, 10,10,20,30,30,20,10,10,
        5,5,10,25,25,10,5,5, 0,0,0,20,20,0,0,0, 5,-5,-10,0,0,-10,-5,5,
        5,10,10,-20,-20,10,10,5, 0,0,0,0,0,0,0,0],
    N: [-50,-40,-30,-30,-30,-30,-40,-50, -40,-20,0,0,0,0,-20,-40, -30,0,10,15,15,10,0,-30,
        -30,5,15,20,20,15,5,-30, -30,0,15,20,20,15,0,-30, -30,5,10,15,15,10,5,-30,
        -40,-20,0,5,5,0,-20,-40, -50,-40,-30,-30,-30,-30,-40,-50],
    B: [-20,-10,-10,-10,-10,-10,-10,-20, -10,0,0,0,0,0,0,-10, -10,0,5,10,10,5,0,-10,
        -10,5,5,10,10,5,5,-10, -10,0,10,10,10,10,0,-10, -10,10,10,10,10,10,10,-10,
        -10,5,0,0,0,0,5,-10, -20,-10,-10,-10,-10,-10,-10,-20],
    R: [0,0,0,0,0,0,0,0, 5,10,10,10,10,10,10,5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5,
        -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, 0,0,0,5,5,0,0,0],
    Q: [-20,-10,-10,-5,-5,-10,-10,-20, -10,0,0,0,0,0,0,-10, -10,0,5,5,5,5,0,-10,
        -5,0,5,5,5,5,0,-5, 0,0,5,5,5,5,0,-5, -10,5,5,5,5,5,0,-10,
        -10,0,5,0,0,0,0,-10, -20,-10,-10,-5,-5,-10,-10,-20],
    K: [-30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30,
        -30,-40,-40,-50,-50,-40,-40,-30, -20,-30,-30,-40,-40,-30,-30,-20, -10,-20,-20,-20,-20,-20,-20,-10,
        20,20,0,0,0,0,20,20, 20,30,10,0,0,10,30,20],
    Kend: [-50,-40,-30,-20,-20,-30,-40,-50, -30,-20,-10,0,0,-10,-20,-30, -30,-10,20,30,30,20,-10,-30,
        -30,-10,30,40,40,30,-10,-30, -30,-10,30,40,40,30,-10,-30, -30,-10,20,30,30,20,-10,-30,
        -30,-30,0,0,0,0,-30,-30, -50,-30,-30,-30,-30,-30,-30,-50]
  };

  function mirror(sq) { return ((7 - (sq >> 3)) << 3) | (sq & 7); }

  function evaluate(c) {
    const b = c.board;
    let score = 0, material = 0;
    for (let i = 0; i < 64; i++) {
      const p = b[i];
      if (!p) continue;
      const white = p === p.toUpperCase();
      const t = p.toUpperCase();
      material += VAL[t];
    }
    const endgame = material < 2 * VAL.Q + 2 * VAL.R + 4 * VAL.B; // rough phase
    for (let i = 0; i < 64; i++) {
      const p = b[i];
      if (!p) continue;
      const white = p === p.toUpperCase();
      const t = p.toUpperCase();
      let v = VAL[t];
      let table = PST[t];
      if (t === 'K' && endgame) table = PST.Kend;
      v += table[white ? i : mirror(i)];
      score += white ? v : -v;
    }
    return c.turn === 'w' ? score : -score;
  }

  function scoreMove(c, m) {
    // MVV-LVA-ish ordering
    let s = 0;
    const victim = c.board[m.to];
    if (victim) s += 10 * VAL[victim.toUpperCase()] - VAL[c.board[m.from].toUpperCase()];
    if (m.flags === 'e') s += 10 * VAL.P;
    if (m.promo) s += VAL[m.promo.toUpperCase()];
    return s;
  }

  function quiesce(c, alpha, beta) {
    let stand = evaluate(c);
    if (stand >= beta) return beta;
    if (alpha < stand) alpha = stand;
    const caps = c._pseudoMoves()
      .filter(m => c.board[m.to] || m.flags === 'e' || m.promo)
      .sort((a, b) => scoreMove(c, b) - scoreMove(c, a));
    for (const m of caps) {
      c._make(m);
      if (c.inCheck(c.turn === 'w' ? 'b' : 'w')) { c._unmake(); continue; }
      const sc = -quiesce(c, -beta, -alpha);
      c._unmake();
      if (sc >= beta) return beta;
      if (sc > alpha) alpha = sc;
    }
    return alpha;
  }

  function negamax(c, depth, alpha, beta, deadline) {
    if (Date.now() > deadline) return { score: evaluate(c) };
    if (depth === 0) return { score: quiesce(c, alpha, beta) };
    const moves = c.moves();
    if (moves.length === 0) {
      if (c.inCheck()) return { score: -100000 + (50 - depth) }; // prefer faster mates
      return { score: 0 };
    }
    moves.sort((a, b) => scoreMove(c, b) - scoreMove(c, a));
    let best = null;
    for (const m of moves) {
      c._make(m);
      const sc = -negamax(c, depth - 1, -beta, -alpha, deadline).score;
      c._unmake();
      if (best === null || sc > best.score) best = { score: sc, move: m };
      if (sc > alpha) alpha = sc;
      if (alpha >= beta) break;
    }
    return best;
  }

  // Public: pick a move. level 1..8.
  function bestMove(fen, level) {
    const Chess = root.Chess;
    const c = new Chess(fen);
    const moves = c.moves();
    if (!moves.length) return null;
    level = Math.max(1, Math.min(8, level || 4));

    // Beginner levels: introduce randomness / blunders for fun + fairness.
    const depthByLevel = { 1: 1, 2: 1, 3: 2, 4: 2, 5: 3, 6: 3, 7: 4, 8: 4 };
    const timeByLevel = { 1: 60, 2: 80, 3: 150, 4: 300, 5: 600, 6: 1000, 7: 1600, 8: 2500 };
    const randomness = { 1: 0.85, 2: 0.6, 3: 0.4, 4: 0.22, 5: 0.12, 6: 0.05, 7: 0.0, 8: 0.0 };

    if (Math.random() < randomness[level]) {
      // sometimes just play a (reasonable) random move
      moves.sort((a, b) => scoreMove(c, b) - scoreMove(c, a));
      const pool = moves.slice(0, Math.max(2, Math.ceil(moves.length * (level <= 2 ? 1 : 0.5))));
      const m = pool[Math.floor(Math.random() * pool.length)];
      return fmt(c, m);
    }

    const deadline = Date.now() + timeByLevel[level];
    let result = null;
    // simple iterative deepening
    for (let d = 1; d <= depthByLevel[level]; d++) {
      const r = negamax(c, d, -1e9, 1e9, deadline);
      if (r && r.move) result = r;
      if (Date.now() > deadline) break;
    }
    if (!result || !result.move) result = { move: moves[0] };
    return fmt(c, result.move, result.score);
  }

  // Analysis: return best move + score (centipawns, side-to-move POV) at given depth.
  function analyze(fen, depth) {
    const Chess = root.Chess;
    const c = new Chess(fen);
    if (!c.moves().length) return { score: c.inCheck() ? -100000 : 0, move: null };
    const deadline = Date.now() + 4000;
    let result = null;
    for (let d = 1; d <= (depth || 3); d++) {
      const r = negamax(c, d, -1e9, 1e9, deadline);
      if (r && r.move) result = r;
      if (Date.now() > deadline) break;
    }
    return { score: result.score, move: result.move ? fmt(c, result.move) : null };
  }

  function fmt(c, m, score) {
    return {
      from: root.Chess.sqName(m.from),
      to: root.Chess.sqName(m.to),
      promo: m.promo || null,
      san: c.toSan(m),
      score: score
    };
  }

  root.ChessAI = { bestMove, analyze, evaluate };
})(typeof window !== 'undefined' ? window : globalThis);
