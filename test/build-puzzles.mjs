// Build & validate the puzzle set using the (perft-verified) engine.
// Prints a JS array of puzzle objects to stdout. Run:
//   node test/build-puzzles.mjs > src/data/puzzles.generated.json
// Then it is embedded into src/data/puzzles.js.
//
// Two sources:
//  1) Hand-authored mate-in-1 FENs — validated by playing the solution and
//     asserting checkmate.
//  2) Mate-in-2 source positions — the engine *proves* a forced mate in two
//     and the principal line is extracted automatically.

import { Chess } from '../src/engine/chess.js';

function legalUci(g) {
  return g.moves({ verbose: true }).map((m) => ({
    from: m.from,
    to: m.to,
    promotion: m.promotion,
  }));
}
function uci(m) {
  return m.from + m.to + (m.promotion || '');
}

// Does the side to move have a forced mate in <= n of *their* moves?
// Returns the proving first move (uci object) or null.
function findForcedMate(g, n) {
  for (const mv of legalUci(g)) {
    g.move(mv);
    let ok = false;
    if (g.isCheckmate()) {
      ok = true;
    } else if (n > 1 && !g.isGameOver()) {
      const replies = legalUci(g);
      if (replies.length > 0) {
        ok = true;
        for (const r of replies) {
          g.move(r);
          const sub = findForcedMate(g, n - 1);
          g.undo();
          if (!sub) {
            ok = false;
            break;
          }
        }
      }
    }
    g.undo();
    if (ok) return mv;
  }
  return null;
}

// ---- Mate-in-1 candidates --------------------------------------------------
const MATE1 = [
  { fen: '6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1', sol: 'a1a8', theme: 'Back rank', rating: 800 },
  { fen: 'r5k1/5ppp/8/8/8/8/5PPP/6K1 b - - 0 1', sol: 'a8a1', theme: 'Back rank', rating: 800 },
  { fen: '1k6/8/1K6/8/8/8/8/7R w - - 0 1', sol: 'h1h8', theme: 'King & rook', rating: 850 },
  { fen: '6k1/5N2/6K1/8/8/8/8/3Q4 w - - 0 1', sol: 'd1d8', theme: 'Queen & knight', rating: 1000 },
  { fen: '6k1/8/6K1/8/8/8/8/Q7 w - - 0 1', sol: 'a1a8', theme: 'Queen mate', rating: 900 },
  { fen: '7k/8/7K/8/8/8/8/R7 w - - 0 1', sol: 'a1a8', theme: 'King & rook', rating: 850 },
  { fen: '6k1/5ppp/8/8/8/8/8/3R2K1 w - - 0 1', sol: 'd1d8', theme: 'Back rank', rating: 800 },
  { fen: '3r2k1/5ppp/8/8/8/8/5PPP/3R2K1 b - - 0 1', sol: 'd8d1', theme: 'Back rank', rating: 800 },
  { fen: '2k5/8/2K5/8/8/8/8/7Q w - - 0 1', sol: 'h1h8', theme: 'Queen mate', rating: 950 },
  { fen: 'k7/8/1K6/8/8/8/8/7Q w - - 0 1', sol: 'h1h8', theme: 'Queen mate', rating: 900 },
  { fen: '7k/1R6/8/8/8/8/8/R6K w - - 0 1', sol: 'a1a8', theme: 'Rook ladder', rating: 900 },
  { fen: '6k1/6pp/4K3/8/8/8/8/Q7 w - - 0 1', sol: 'a1a8', theme: 'Queen mate', rating: 950 },
  { fen: 'k7/8/1K6/8/8/8/8/7R w - - 0 1', sol: 'h1h8', theme: 'King & rook', rating: 850 },
];

// ---- Mate-in-2 source positions (engine proves the line) -------------------
const MATE2_SOURCES = [
  { fen: '7k/8/5K2/8/8/8/8/1R6 w - - 0 1', theme: 'K+R mate', rating: 1200 },
  { fen: '7k/8/5K2/8/8/8/8/Q7 w - - 0 1', theme: 'K+Q mate', rating: 1150 },
  { fen: 'k7/8/2K5/8/8/8/8/1R6 w - - 0 1', theme: 'K+R mate', rating: 1250 },
  { fen: 'k7/8/2K5/8/8/8/8/Q7 w - - 0 1', theme: 'K+Q mate', rating: 1200 },
  { fen: '7k/8/8/8/8/8/6R1/R3K3 w - - 0 1', theme: 'Two rooks', rating: 1300 },
];

const out = [];
let id = 1;
const errs = [];

for (const p of MATE1) {
  const g = new Chess(p.fen);
  const mv = { from: p.sol.slice(0, 2), to: p.sol.slice(2, 4), promotion: p.sol[4] };
  const res = g.move(mv);
  if (!res || !g.isCheckmate()) {
    errs.push(`mate1 INVALID: ${p.fen} sol ${p.sol} (res=${!!res}, mate=${res && g.isCheckmate()})`);
    continue;
  }
  out.push({
    id: 'p' + id++,
    fen: p.fen,
    moves: [p.sol],
    rating: p.rating,
    theme: p.theme,
    mateIn: 1,
    side: p.fen.split(' ')[1],
  });
}

for (const p of MATE2_SOURCES) {
  const g = new Chess(p.fen);
  if (findForcedMate(g, 1)) {
    errs.push(`mate2 source is actually mate-in-1: ${p.fen}`);
    continue;
  }
  const first = findForcedMate(g, 2);
  if (!first) {
    errs.push(`mate2 source has NO forced mate in 2: ${p.fen}`);
    continue;
  }
  // Extract a principal line: play first move, take first legal reply, find mate.
  g.move(first);
  const replies = legalUci(g);
  const reply = replies[0];
  g.move(reply);
  const mate = findForcedMate(g, 1);
  g.move(mate);
  if (!g.isCheckmate()) {
    errs.push(`mate2 line did not end in mate: ${p.fen}`);
    continue;
  }
  out.push({
    id: 'p' + id++,
    fen: p.fen,
    moves: [uci(first), uci(reply), uci(mate)],
    rating: p.rating,
    theme: p.theme,
    mateIn: 2,
    side: p.fen.split(' ')[1],
  });
}

if (errs.length) {
  process.stderr.write('PUZZLE BUILD WARNINGS:\n' + errs.join('\n') + '\n');
}
process.stderr.write(`Generated ${out.length} valid puzzles (${errs.length} rejected).\n`);
process.stdout.write(JSON.stringify(out, null, 2) + '\n');
