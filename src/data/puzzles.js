// Chess7 — tactics puzzles. Every entry is generated & verified by the
// (perft-tested) engine via test/build-puzzles.mjs, so all solution lines are
// guaranteed legal and to end in checkmate. Do not hand-edit `moves`; instead
// edit the source lists in test/build-puzzles.mjs and regenerate.
//
// Each puzzle:
//   id      unique id
//   fen     starting position (the side in `side` is to move = the solver)
//   moves   solution line in UCI ("e2e4"). Odd indices are the opponent's
//           scripted reply; the solver plays the even-index moves.
//   side    'w' | 'b' — who solves
//   mateIn  forced mate distance
//   theme   short label
//   rating  difficulty estimate

export const PUZZLES = [
  { id: 'p1', fen: '6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1', moves: ['a1a8'], rating: 800, theme: 'Back rank', mateIn: 1, side: 'w' },
  { id: 'p2', fen: 'r5k1/5ppp/8/8/8/8/5PPP/6K1 b - - 0 1', moves: ['a8a1'], rating: 800, theme: 'Back rank', mateIn: 1, side: 'b' },
  { id: 'p3', fen: '1k6/8/1K6/8/8/8/8/7R w - - 0 1', moves: ['h1h8'], rating: 850, theme: 'King & rook', mateIn: 1, side: 'w' },
  { id: 'p4', fen: '6k1/5N2/6K1/8/8/8/8/3Q4 w - - 0 1', moves: ['d1d8'], rating: 1000, theme: 'Queen & knight', mateIn: 1, side: 'w' },
  { id: 'p5', fen: '6k1/8/6K1/8/8/8/8/Q7 w - - 0 1', moves: ['a1a8'], rating: 900, theme: 'Queen mate', mateIn: 1, side: 'w' },
  { id: 'p6', fen: '7k/8/7K/8/8/8/8/R7 w - - 0 1', moves: ['a1a8'], rating: 850, theme: 'King & rook', mateIn: 1, side: 'w' },
  { id: 'p7', fen: '6k1/5ppp/8/8/8/8/8/3R2K1 w - - 0 1', moves: ['d1d8'], rating: 800, theme: 'Back rank', mateIn: 1, side: 'w' },
  { id: 'p8', fen: '3r2k1/5ppp/8/8/8/8/5PPP/3R2K1 b - - 0 1', moves: ['d8d1'], rating: 800, theme: 'Back rank', mateIn: 1, side: 'b' },
  { id: 'p9', fen: '2k5/8/2K5/8/8/8/8/7Q w - - 0 1', moves: ['h1h8'], rating: 950, theme: 'Queen mate', mateIn: 1, side: 'w' },
  { id: 'p10', fen: 'k7/8/1K6/8/8/8/8/7Q w - - 0 1', moves: ['h1h8'], rating: 900, theme: 'Queen mate', mateIn: 1, side: 'w' },
  { id: 'p11', fen: '7k/1R6/8/8/8/8/8/R6K w - - 0 1', moves: ['a1a8'], rating: 900, theme: 'Rook ladder', mateIn: 1, side: 'w' },
  { id: 'p12', fen: '6k1/6pp/4K3/8/8/8/8/Q7 w - - 0 1', moves: ['a1a8'], rating: 950, theme: 'Queen mate', mateIn: 1, side: 'w' },
  { id: 'p13', fen: 'k7/8/1K6/8/8/8/8/7R w - - 0 1', moves: ['h1h8'], rating: 850, theme: 'King & rook', mateIn: 1, side: 'w' },
  { id: 'p14', fen: '7k/8/5K2/8/8/8/8/1R6 w - - 0 1', moves: ['f6f7', 'h8h7', 'b1h1'], rating: 1200, theme: 'K+R mate', mateIn: 2, side: 'w' },
  { id: 'p15', fen: '7k/8/5K2/8/8/8/8/Q7 w - - 0 1', moves: ['f6f7', 'h8h7', 'a1g7'], rating: 1150, theme: 'K+Q mate', mateIn: 2, side: 'w' },
  { id: 'p16', fen: 'k7/8/2K5/8/8/8/8/1R6 w - - 0 1', moves: ['c6c7', 'a8a7', 'b1a1'], rating: 1250, theme: 'K+R mate', mateIn: 2, side: 'w' },
  { id: 'p17', fen: '7k/8/8/8/8/8/6R1/R3K3 w - - 0 1', moves: ['a1a3', 'h8h7', 'a3h3'], rating: 1300, theme: 'Two rooks', mateIn: 2, side: 'w' },
];

// Deterministic daily puzzle based on the date (same for everyone, changes daily).
export function dailyPuzzle(date = new Date()) {
  const epochDay = Math.floor(
    Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000
  );
  return PUZZLES[epochDay % PUZZLES.length];
}

// Pick a puzzle near a target rating, optionally excluding already-solved ids.
export function pickPuzzle(targetRating = 1000, solved = {}) {
  const unsolved = PUZZLES.filter((p) => !solved[p.id]);
  const pool = unsolved.length ? unsolved : PUZZLES;
  // Sort by closeness to target rating, then pick randomly among the nearest few.
  const sorted = [...pool].sort(
    (a, b) => Math.abs(a.rating - targetRating) - Math.abs(b.rating - targetRating)
  );
  const near = sorted.slice(0, Math.min(5, sorted.length));
  return near[Math.floor(Math.random() * near.length)];
}

export function puzzleById(id) {
  return PUZZLES.find((p) => p.id === id) || null;
}
