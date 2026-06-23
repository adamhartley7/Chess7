// Engine correctness tests. Run with: node test/perft.mjs
// Validates the hand-written move generator against known perft node counts,
// plus a few targeted rule checks and an AI mate-in-1 sanity test.

import { Chess, DEFAULT_FEN } from '../src/engine/chess.js';
import { getBestMove } from '../src/engine/ai.js';
import { PUZZLES } from '../src/data/puzzles.js';
import { OPENINGS } from '../src/data/openings.js';

let failures = 0;
function check(name, got, want) {
  const ok = got === want;
  if (!ok) failures++;
  console.log(`${ok ? '✓' : '✗'} ${name}: got ${got}${ok ? '' : `, want ${want}`}`);
}

// --- Perft: standard known node counts -------------------------------------
console.log('\n# Perft — start position');
{
  const g = new Chess(DEFAULT_FEN);
  check('startpos depth 1', g.perft(1), 20);
  check('startpos depth 2', g.perft(2), 400);
  check('startpos depth 3', g.perft(3), 8902);
  check('startpos depth 4', g.perft(4), 197281);
}

console.log('\n# Perft — Kiwipete (castling, ep, promotions)');
{
  const g = new Chess(
    'r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1'
  );
  check('kiwipete depth 1', g.perft(1), 48);
  check('kiwipete depth 2', g.perft(2), 2039);
  check('kiwipete depth 3', g.perft(3), 97862);
}

console.log('\n# Perft — Position 3 (en passant edge cases)');
{
  const g = new Chess('8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1');
  check('pos3 depth 1', g.perft(1), 14);
  check('pos3 depth 2', g.perft(2), 191);
  check('pos3 depth 3', g.perft(3), 2812);
  check('pos3 depth 4', g.perft(4), 43238);
}

console.log('\n# Perft — Position 5 (promotions, checks)');
{
  const g = new Chess('rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8');
  check('pos5 depth 1', g.perft(1), 44);
  check('pos5 depth 2', g.perft(2), 1486);
  check('pos5 depth 3', g.perft(3), 62379);
}

// --- Targeted rule checks --------------------------------------------------
console.log('\n# Rule checks');
{
  // Checkmate detection — Fool's mate.
  const g = new Chess();
  g.move('f3');
  g.move('e5');
  g.move('g4');
  g.move('Qh4');
  check('fool\'s mate is checkmate', g.isCheckmate(), true);
  check('fool\'s mate ends game', g.isGameOver(), true);
}
{
  // Stalemate detection.
  const g = new Chess('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1');
  check('stalemate detected', g.isStalemate(), true);
  check('stalemate is draw', g.isDraw(), true);
}
{
  // Insufficient material (K vs K).
  const g = new Chess('8/8/4k3/8/8/3K4/8/8 w - - 0 1');
  check('K vs K insufficient', g.isInsufficientMaterial(), true);
}
{
  // Promotion + SAN.
  const g = new Chess('8/P7/8/8/8/8/8/k1K5 w - - 0 1');
  const m = g.move('a8=Q');
  check('promotion to queen works', m && m.promotion === 'q', true);
}
{
  // En passant capture.
  const g = new Chess('rnbqkbnr/ppp1p1pp/8/3pPp2/8/8/PPPP1PPP/RNBQKBNR w KQkq f6 0 3');
  const m = g.move('exf6');
  check('en passant capture works', m && m.flags.includes('e'), true);
}
{
  // Castling SAN round-trips.
  const g = new Chess('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1');
  const sans = g.moves();
  check('kingside castle available', sans.includes('O-O'), true);
  check('queenside castle available', sans.includes('O-O-O'), true);
}

// --- AI sanity: must find a mate in 1 --------------------------------------
console.log('\n# AI sanity');
{
  // White to move: Qh7# (back-rank-ish mate). Simple, unambiguous mate-in-1.
  const g = new Chess('6k1/5ppp/8/8/8/8/8/4Q1K1 w - - 0 1');
  const best = getBestMove(g, { depth: 3 });
  g.move(best);
  check('AI finds a mate in 1', g.isCheckmate(), true);
}

// --- Data integrity: puzzles & openings ------------------------------------
console.log('\n# Puzzle data');
{
  let allValid = true;
  for (const p of PUZZLES) {
    const g = new Chess(p.fen);
    let ok = true;
    for (const uci of p.moves) {
      const res = g.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
      if (!res) { ok = false; break; }
    }
    if (!ok || !g.isCheckmate()) {
      allValid = false;
      console.log(`  ✗ ${p.id} (${p.fen}) invalid`);
    }
  }
  check('all puzzles legal & end in mate', allValid, true);
}

console.log('\n# Opening lines');
{
  let allValid = true;
  for (const o of OPENINGS) {
    const g = new Chess();
    for (const san of o.line) {
      if (!g.move(san)) {
        allValid = false;
        console.log(`  ✗ ${o.name}: illegal move "${san}"`);
        break;
      }
    }
  }
  check('all opening lines legal', allValid, true);
}

console.log(`\n${failures === 0 ? 'ALL TESTS PASSED ✓' : `${failures} TEST(S) FAILED ✗`}`);
process.exit(failures === 0 ? 0 : 1);
