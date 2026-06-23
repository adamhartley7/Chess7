/*
 * ai.js — a lightweight negamax + alpha-beta chess AI for Chess7.
 * Material + piece-square tables, quiescence on captures, MVV-LVA ordering.
 * Difficulty is expressed as search depth plus a "blunder" chance so the
 * lower levels feel beatable and human. Pure logic; no DOM.
 */
(function (root) {
  'use strict';

  const VAL = { P: 100, N: 320, B: 330, R: 500, Q: 900, K: 20000 };

  // Piece-square tables (white's view, index 0 = a8). Black mirrors vertically.
  const PST = {
    P: [ 0,0,0,0,0,0,0,0, 50,50,50,50,50,50,50,50, 10,10,20,30,30,20,10,10,
         5,5,10,25,25,10,5,5, 0,0,0,20,20,0,0,0, 5,-5,-10,0,0,-10,-5,5,
         5,10,10,-20,-20,10,10,5, 0,0,0,0,0,0,0,0 ],
    N: [ -50,-40,-30,-30,-30,-30,-40,-50, -40,-20,0,0,0,0,-20,-40,
         -30,0,10,15,15,10,0,-30, -30,5,15,20,20,15,5,-30,
         -30,0,15,20,20,15,0,-30, -30,5,10,15,15,10,5,-30,
         -40,-20,0,5,5,0,-20,-40, -50,-40,-30,-30,-30,-30,-40,-50 ],
    B: [ -20,-10,-10,-10,-10,-10,-10,-20, -10,0,0,0,0,0,0,-10,
         -10,0,5,10,10,5,0,-10, -10,5,5,10,10,5,5,-10,
         -10,0,10,10,10,10,0,-10, -10,10,10,10,10,10,10,-10,
         -10,5,0,0,0,0,5,-10, -20,-10,-10,-10,-10,-10,-10,-20 ],
    R: [ 0,0,0,0,0,0,0,0, 5,10,10,10,10,10,10,5, -5,0,0,0,0,0,0,-5,
         -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5,
         -5,0,0,0,0,0,0,-5, 0,0,0,5,5,0,0,0 ],
    Q: [ -20,-10,-10,-5,-5,-10,-10,-20, -10,0,0,0,0,0,0,-10, -10,0,5,5,5,5,0,-10,
         -5,0,5,5,5,5,0,-5, 0,0,5,5,5,5,0,-5, -10,5,5,5,5,5,0,-10,
         -10,0,5,0,0,0,0,-10, -20,-10,-10,-5,-5,-10,-10,-20 ],
    K: [ -30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30,
         -30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30,
         -20,-30,-30,-40,-40,-30,-30,-20, -10,-20,-20,-20,-20,-20,-20,-10,
         20,20,0,0,0,0,20,20, 20,30,10,0,0,10,30,20 ]
  };

  const isUpper = c => c >= 'A' && c <= 'Z';

  function evaluate(game) {
    const b = game.board;
    let score = 0;
    for (let i = 0; i < 64; i++) {
      const p = b[i];
      if (!p) continue;
      const up = p.toUpperCase();
      const white = isUpper(p);
      const pstIdx = white ? i : (i ^ 56); // flip rank for black
      const v = VAL[up] + PST[up][pstIdx];
      score += white ? v : -v;
    }
    // side-to-move perspective for negamax
    return game.turn === 'w' ? score : -score;
  }

  function mvvLva(game, m) {
    const victim = game.board[m.to];
    const attacker = game.board[m.from];
    if (!victim) return m.promo ? 90 : 0;
    return (VAL[victim.toUpperCase()] || 0) * 10 - (VAL[attacker.toUpperCase()] || 0);
  }

  function quiesce(game, alpha, beta, nodes) {
    let stand = evaluate(game);
    if (stand >= beta) return beta;
    if (alpha < stand) alpha = stand;
    const caps = game.moves().filter(m => game.board[m.to] != null || m.flag === 'ep' || m.promo);
    caps.sort((a, b) => mvvLva(game, b) - mvvLva(game, a));
    for (const m of caps) {
      nodes.n++;
      const u = game._make(m);
      const s = -quiesce(game, -beta, -alpha, nodes);
      game._unmake(u);
      if (s >= beta) return beta;
      if (s > alpha) alpha = s;
    }
    return alpha;
  }

  function negamax(game, depth, alpha, beta, nodes) {
    if (depth === 0) return quiesce(game, alpha, beta, nodes);
    const moves = game.moves();
    if (moves.length === 0) {
      // checkmate or stalemate
      return game.inCheck() ? -100000 + (10 - depth) : 0;
    }
    moves.sort((a, b) => mvvLva(game, b) - mvvLva(game, a));
    let best = -Infinity;
    for (const m of moves) {
      nodes.n++;
      const u = game._make(m);
      const s = -negamax(game, depth - 1, -beta, -alpha, nodes);
      game._unmake(u);
      if (s > best) best = s;
      if (s > alpha) alpha = s;
      if (alpha >= beta) break;
    }
    return best;
  }

  /**
   * Pick a move. opts = { depth, skill (0..1, lower = more blunders) }
   * Returns { move, score, nodes, ms }.
   */
  function bestMove(game, opts = {}) {
    const depth = opts.depth || 2;
    const skill = opts.skill == null ? 1 : opts.skill;
    const t0 = Date.now();
    const nodes = { n: 0 };
    const moves = game.moves();
    if (moves.length === 0) return { move: null, score: 0, nodes: 0, ms: 0 };
    moves.sort((a, b) => mvvLva(game, b) - mvvLva(game, a));

    const scored = [];
    let alpha = -Infinity;
    for (const m of moves) {
      const u = game._make(m);
      const s = -negamax(game, depth - 1, -Infinity, Infinity, nodes);
      game._unmake(u);
      scored.push({ move: m, score: s });
    }
    scored.sort((a, b) => b.score - a.score);

    // Difficulty: with prob (1-skill) pick a slightly weaker move from the top band.
    let chosen = scored[0];
    if (skill < 1 && scored.length > 1 && Math.random() > skill) {
      const band = Math.min(scored.length - 1, 1 + Math.floor((1 - skill) * 4));
      // only blunder among moves that aren't catastrophically worse
      const cands = scored.slice(0, band + 1).filter(s => scored[0].score - s.score < 250);
      chosen = cands[Math.floor(Math.random() * cands.length)] || scored[0];
    }
    return { move: chosen.move, score: chosen.score, nodes: nodes.n, ms: Date.now() - t0, ranked: scored };
  }

  // Evaluate a single position (centipawns, white-positive) for the eval bar.
  function staticEval(game) {
    const e = evaluate(game);
    return game.turn === 'w' ? e : -e;
  }

  const api = { bestMove, evaluate, staticEval, VAL };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.Chess7AI = api;
})(typeof window !== 'undefined' ? window : globalThis);
