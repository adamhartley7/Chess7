// Chess7 — opening repertoire. Each opening is a named main line in SAN.
// Lines are validated for legality by test/perft.mjs (validateOpenings).
// In drill mode the learner plays `side` and the app replies with the other
// side's moves straight from the line.

export const OPENINGS = [
  {
    id: 'italian',
    name: 'Italian Game',
    eco: 'C50',
    side: 'w',
    line: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'c3', 'Nf6', 'd3', 'd6'],
    idea: 'Classic, principled development. Bishop eyes f7, prepare d4 with c3.',
  },
  {
    id: 'ruylopez',
    name: 'Ruy López',
    eco: 'C60',
    side: 'w',
    line: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'a6', 'Ba4', 'Nf6', 'O-O', 'Be7'],
    idea: 'Pressure the e5 pawn via the c6-knight. One of the oldest, deepest openings.',
  },
  {
    id: 'scotch',
    name: 'Scotch Game',
    eco: 'C45',
    side: 'w',
    line: ['e4', 'e5', 'Nf3', 'Nc6', 'd4', 'exd4', 'Nxd4', 'Nf6', 'Nc3', 'Bb4'],
    idea: 'Open the centre immediately and seize space. Aggressive and clear.',
  },
  {
    id: 'vienna',
    name: 'Vienna Game',
    eco: 'C25',
    side: 'w',
    line: ['e4', 'e5', 'Nc3', 'Nf6', 'f4', 'd5', 'fxe5', 'Nxe4'],
    idea: 'A delayed King’s Gambit feel — fast f-file play and central tension.',
  },
  {
    id: 'london',
    name: 'London System',
    eco: 'D02',
    side: 'w',
    line: ['d4', 'd5', 'Bf4', 'Nf6', 'e3', 'e6', 'Nf3', 'Bd6', 'Bg3', 'O-O'],
    idea: 'A solid, easy-to-learn setup you can play against almost anything.',
  },
  {
    id: 'qgd',
    name: 'Queen’s Gambit Declined',
    eco: 'D30',
    side: 'w',
    line: ['d4', 'd5', 'c4', 'e6', 'Nc3', 'Nf6', 'Bg5', 'Be7', 'e3', 'O-O'],
    idea: 'Fight for the centre with the c-pawn; rock-solid classical structure.',
  },
  {
    id: 'sicilian',
    name: 'Sicilian Najdorf',
    eco: 'B90',
    side: 'b',
    line: ['e4', 'c5', 'Nf3', 'd6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3', 'a6'],
    idea: 'The sharpest answer to 1.e4. a6 prepares ...e5/...b5 with rich play.',
  },
  {
    id: 'french',
    name: 'French Defense',
    eco: 'C00',
    side: 'b',
    line: ['e4', 'e6', 'd4', 'd5', 'Nc3', 'Nf6', 'Bg5', 'Be7'],
    idea: 'Solid pawn chain; counterattack the centre with ...c5 later.',
  },
  {
    id: 'carokann',
    name: 'Caro-Kann',
    eco: 'B10',
    side: 'b',
    line: ['e4', 'c6', 'd4', 'd5', 'Nc3', 'dxe4', 'Nxe4', 'Bf5'],
    idea: 'Sturdy and reliable — develop the light bishop before ...e6.',
  },
  {
    id: 'scandinavian',
    name: 'Scandinavian Defense',
    eco: 'B01',
    side: 'b',
    line: ['e4', 'd5', 'exd5', 'Qxd5', 'Nc3', 'Qa5', 'd4', 'Nf6'],
    idea: 'Challenge the centre on move one. Simple plans, quick development.',
  },
  {
    id: 'kid',
    name: 'King’s Indian Defense',
    eco: 'E60',
    side: 'b',
    line: ['d4', 'Nf6', 'c4', 'g6', 'Nc3', 'Bg7', 'e4', 'd6', 'Nf3', 'O-O'],
    idea: 'Let White build a big centre, then smash it with ...e5 or ...c5.',
  },
  {
    id: 'english',
    name: 'English Opening',
    eco: 'A20',
    side: 'w',
    line: ['c4', 'e5', 'Nc3', 'Nf6', 'Nf3', 'Nc6', 'g3', 'd5', 'cxd5', 'Nxd5'],
    idea: 'A flexible flank opening — fianchetto and pressure the d5/e4 squares.',
  },
];

export function openingById(id) {
  return OPENINGS.find((o) => o.id === id) || null;
}
