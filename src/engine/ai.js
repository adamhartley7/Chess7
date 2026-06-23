// Chess7 — zero-dependency AI opponent & analysis.
// Negamax with alpha-beta pruning, iterative deepening, quiescence search,
// material + piece-square-table evaluation. Pure JS, runs in browser & Node.

import { Chess } from './chess.js';

// Centipawn piece values.
const VALUES = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 20000 };

// Piece-square tables (from White's perspective, a8..h1 reading order).
// Encourage good development, centre control, and king safety.
const PST = {
  p: [
     0,  0,  0,  0,  0,  0,  0,  0,
    50, 50, 50, 50, 50, 50, 50, 50,
    10, 10, 20, 30, 30, 20, 10, 10,
     5,  5, 10, 25, 25, 10,  5,  5,
     0,  0,  0, 20, 20,  0,  0,  0,
     5, -5,-10,  0,  0,-10, -5,  5,
     5, 10, 10,-20,-20, 10, 10,  5,
     0,  0,  0,  0,  0,  0,  0,  0,
  ],
  n: [
   -50,-40,-30,-30,-30,-30,-40,-50,
   -40,-20,  0,  0,  0,  0,-20,-40,
   -30,  0, 10, 15, 15, 10,  0,-30,
   -30,  5, 15, 20, 20, 15,  5,-30,
   -30,  0, 15, 20, 20, 15,  0,-30,
   -30,  5, 10, 15, 15, 10,  5,-30,
   -40,-20,  0,  5,  5,  0,-20,-40,
   -50,-40,-30,-30,-30,-30,-40,-50,
  ],
  b: [
   -20,-10,-10,-10,-10,-10,-10,-20,
   -10,  0,  0,  0,  0,  0,  0,-10,
   -10,  0,  5, 10, 10,  5,  0,-10,
   -10,  5,  5, 10, 10,  5,  5,-10,
   -10,  0, 10, 10, 10, 10,  0,-10,
   -10, 10, 10, 10, 10, 10, 10,-10,
   -10,  5,  0,  0,  0,  0,  5,-10,
   -20,-10,-10,-10,-10,-10,-10,-20,
  ],
  r: [
     0,  0,  0,  0,  0,  0,  0,  0,
     5, 10, 10, 10, 10, 10, 10,  5,
    -5,  0,  0,  0,  0,  0,  0, -5,
    -5,  0,  0,  0,  0,  0,  0, -5,
    -5,  0,  0,  0,  0,  0,  0, -5,
    -5,  0,  0,  0,  0,  0,  0, -5,
    -5,  0,  0,  0,  0,  0,  0, -5,
     0,  0,  0,  5,  5,  0,  0,  0,
  ],
  q: [
   -20,-10,-10, -5, -5,-10,-10,-20,
   -10,  0,  0,  0,  0,  0,  0,-10,
   -10,  0,  5,  5,  5,  5,  0,-10,
    -5,  0,  5,  5,  5,  5,  0, -5,
     0,  0,  5,  5,  5,  5,  0, -5,
   -10,  5,  5,  5,  5,  5,  0,-10,
   -10,  0,  5,  0,  0,  0,  0,-10,
   -20,-10,-10, -5, -5,-10,-10,-20,
  ],
  k: [
   -30,-40,-40,-50,-50,-40,-40,-30,
   -30,-40,-40,-50,-50,-40,-40,-30,
   -30,-40,-40,-50,-50,-40,-40,-30,
   -30,-40,-40,-50,-50,-40,-40,-30,
   -20,-30,-30,-40,-40,-30,-30,-20,
   -10,-20,-20,-20,-20,-20,-20,-10,
    20, 20,  0,  0,  0,  0, 20, 20,
    20, 30, 10,  0,  0, 10, 30, 20,
  ],
  // King in the endgame: centralise.
  k_end: [
   -50,-40,-30,-20,-20,-30,-40,-50,
   -30,-20,-10,  0,  0,-10,-20,-30,
   -30,-10, 20, 30, 30, 20,-10,-30,
   -30,-10, 30, 40, 40, 30,-10,-30,
   -30,-10, 30, 40, 40, 30,-10,-30,
   -30,-10, 20, 30, 30, 20,-10,-30,
   -30,-30,  0,  0,  0,  0,-30,-30,
   -50,-30,-30,-30,-30,-30,-30,-50,
  ],
};

const MATE = 100000;

// Difficulty presets. Higher levels search deeper and blunder less.
export const DIFFICULTIES = {
  1: { name: 'Kitten',     depth: 1, blunder: 0.55, randomness: 80 },
  2: { name: 'Beginner',   depth: 2, blunder: 0.35, randomness: 50 },
  3: { name: 'Casual',     depth: 2, blunder: 0.18, randomness: 25 },
  4: { name: 'Club',       depth: 3, blunder: 0.08, randomness: 12 },
  5: { name: 'Sharp',      depth: 3, blunder: 0.03, randomness: 5 },
  6: { name: 'Expert',     depth: 4, blunder: 0.0,  randomness: 0 },
  7: { name: 'Master',     depth: 5, blunder: 0.0,  randomness: 0 },
};

function squareTo64(boardIndex) {
  // Convert a 0x88 index to a 0..63 PST index (a8 = 0).
  return (boardIndex >> 4) * 8 + (boardIndex & 7);
}

function isEndgame(game) {
  // Endgame heuristic: no queens, or few minor pieces.
  let majors = 0;
  let minors = 0;
  for (let i = 0; i < 128; i++) {
    if (i & 0x88) continue;
    const p = game.board[i];
    if (!p) continue;
    if (p.type === 'q') majors += 2;
    if (p.type === 'r') majors += 1;
    if (p.type === 'n' || p.type === 'b') minors += 1;
  }
  return majors <= 2 && minors <= 3;
}

export function evaluate(game) {
  // Positive = good for the side to move (negamax convention).
  let score = 0;
  const endgame = isEndgame(game);
  for (let i = 0; i < 128; i++) {
    if (i & 0x88) continue;
    const p = game.board[i];
    if (!p) continue;
    const sq64 = squareTo64(i);
    const table =
      p.type === 'k' ? (endgame ? PST.k_end : PST.k) : PST[p.type];
    let value = VALUES[p.type];
    // PST is from White's view; mirror for Black.
    value += p.color === 'w' ? table[sq64] : table[63 - sq64];
    score += p.color === 'w' ? value : -value;
  }
  return game.turnColor === 'w' ? score : -score;
}

function moveValue(game, m) {
  // MVV-LVA-ish ordering: captures of valuable pieces by cheap pieces first.
  let v = 0;
  const victim = game.board[m.to];
  if (victim) v += 10 * VALUES[victim.type] - VALUES[m.piece];
  if (m.flags & 16) v += VALUES[m.promotion || 'q'];
  return v;
}

function orderedMoves(game) {
  const moves = game._generateMoves({ legal: true });
  moves.sort((a, b) => moveValue(game, b) - moveValue(game, a));
  return moves;
}

function quiesce(game, alpha, beta, nodes) {
  nodes.count++;
  let standPat = evaluate(game);
  if (standPat >= beta) return beta;
  if (alpha < standPat) alpha = standPat;

  const moves = game._generateMoves({ legal: true });
  // Only consider captures & promotions in quiescence.
  const tactical = moves
    .filter((m) => m.flags & (2 | 8 | 16))
    .sort((a, b) => moveValue(game, b) - moveValue(game, a));

  for (const m of tactical) {
    game._makeMove(m);
    const score = -quiesce(game, -beta, -alpha, nodes);
    game._undoMove();
    if (score >= beta) return beta;
    if (score > alpha) alpha = score;
  }
  return alpha;
}

function negamax(game, depth, alpha, beta, nodes, deadline) {
  nodes.count++;
  if (deadline && nodes.count % 2048 === 0 && Date.now() > deadline) {
    nodes.timedOut = true;
  }

  const moves = orderedMoves(game);
  if (moves.length === 0) {
    // Checkmate or stalemate.
    if (game.inCheck()) return -MATE + (nodes.rootDepth - depth);
    return 0;
  }
  if (depth === 0) return quiesce(game, alpha, beta, nodes);

  let best = -Infinity;
  for (const m of moves) {
    game._makeMove(m);
    const score = -negamax(game, depth - 1, -beta, -alpha, nodes, deadline);
    game._undoMove();
    if (nodes.timedOut) return best === -Infinity ? alpha : best;
    if (score > best) best = score;
    if (score > alpha) alpha = score;
    if (alpha >= beta) break;
  }
  return best;
}

// Search the root and return all moves scored, sorted best-first.
export function searchRoot(game, depth, deadline) {
  const nodes = { count: 0, rootDepth: depth, timedOut: false };
  const moves = orderedMoves(game);
  const scored = [];
  let alpha = -Infinity;
  const beta = Infinity;
  for (const m of moves) {
    game._makeMove(m);
    const score = -negamax(game, depth - 1, -beta, -alpha, nodes, deadline);
    game._undoMove();
    scored.push({ move: m, score });
    if (score > alpha) alpha = score;
    if (nodes.timedOut) break;
  }
  scored.sort((a, b) => b.score - a.score);
  return { scored, nodes: nodes.count, timedOut: nodes.timedOut };
}

// Iterative deepening up to maxDepth or until the time budget runs out.
export function analyze(game, { maxDepth = 4, maxTime = 1500 } = {}) {
  const deadline = maxTime ? Date.now() + maxTime : 0;
  let result = null;
  for (let d = 1; d <= maxDepth; d++) {
    const r = searchRoot(game, d, deadline);
    if (!r.timedOut || !result) result = { ...r, depth: d };
    if (r.timedOut) break;
    if (deadline && Date.now() > deadline) break;
    // Early exit on forced mate.
    if (result.scored[0] && Math.abs(result.scored[0].score) > MATE - 100) break;
  }
  return result;
}

function pickFrom(scored, randomness) {
  // Choose among near-best moves within `randomness` centipawns of the top.
  if (!randomness || scored.length === 1) return scored[0];
  const top = scored[0].score;
  const pool = scored.filter((s) => top - s.score <= randomness);
  return pool[Math.floor(Math.random() * pool.length)];
}

// Returns a move descriptor { from, to, promotion } suitable for game.move().
export function getBestMove(game, opts = {}) {
  const {
    level = null,
    depth = null,
    maxTime = 1200,
  } = opts;

  const cfg = level ? DIFFICULTIES[level] || DIFFICULTIES[4] : null;
  const searchDepth = depth || (cfg ? cfg.depth : 3);
  const blunder = cfg ? cfg.blunder : 0;
  const randomness = cfg ? cfg.randomness : 0;

  const result = analyze(game, { maxDepth: searchDepth, maxTime });
  if (!result || !result.scored.length) return null;

  let chosen;
  if (blunder && Math.random() < blunder && result.scored.length > 1) {
    // Make a sub-optimal but not catastrophic move (avoid the very worst).
    const cutoff = Math.max(1, Math.floor(result.scored.length * 0.6));
    const pool = result.scored.slice(1, cutoff + 1);
    chosen = pool[Math.floor(Math.random() * pool.length)] || result.scored[0];
  } else {
    chosen = pickFrom(result.scored, randomness);
  }

  const m = chosen.move;
  const out = { from: algebraicFromIndex(m.from), to: algebraicFromIndex(m.to) };
  if (m.promotion) out.promotion = m.promotion;
  out.score = chosen.score;
  return out;
}

function algebraicFromIndex(sq) {
  return 'abcdefgh'.charAt(sq & 7) + (8 - (sq >> 4));
}

export { MATE };
