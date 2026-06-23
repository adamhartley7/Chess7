/*
 * themes.js — board themes, piece glyphs, and opening lines for Chess7.
 */
(function (root) {
  'use strict';

  // Board colour themes. `bg` is the page backdrop, `glow` the accent colour.
  const THEMES = [
    { id: 'neon',     name: 'Midnight Neon', light: '#3a3a6a', dark: '#1b1b3a', glow: '#00e5ff', bg: 'radial-gradient(circle at 30% 10%, #1a1a3e 0%, #0a0a1a 70%)', boardShadow: '0 0 60px rgba(0,229,255,.35)' },
    { id: 'wood',     name: 'Classic Wood',  light: '#f0d9b5', dark: '#b58863', glow: '#e0a96d', bg: 'radial-gradient(circle at 50% 0%, #3a2c20 0%, #1c1410 80%)', boardShadow: '0 18px 50px rgba(0,0,0,.55)' },
    { id: 'emerald',  name: 'Emerald',       light: '#e8f5e9', dark: '#2e7d52', glow: '#3ddc84', bg: 'radial-gradient(circle at 50% 0%, #0f2a1d 0%, #05130c 80%)', boardShadow: '0 0 50px rgba(61,220,132,.3)' },
    { id: 'coral',    name: 'Coral Reef',    light: '#ffe9e3', dark: '#e86a5c', glow: '#ff8a65', bg: 'radial-gradient(circle at 50% 0%, #2c1512 0%, #160a09 80%)', boardShadow: '0 0 50px rgba(255,138,101,.3)' },
    { id: 'cyber',    name: 'Cyberpunk',     light: '#2b2b40', dark: '#15151f', glow: '#ff2bd6', bg: 'linear-gradient(160deg, #1a0a2e 0%, #05010d 100%)', boardShadow: '0 0 60px rgba(255,43,214,.4)' },
    { id: 'ice',      name: 'Glacier',       light: '#eef6ff', dark: '#6699cc', glow: '#7fdbff', bg: 'radial-gradient(circle at 50% 0%, #16243a 0%, #070d18 80%)', boardShadow: '0 0 50px rgba(127,219,255,.3)' },
    { id: 'candy',    name: 'Candy',         light: '#fff0f8', dark: '#d96fb0', glow: '#ff9ed8', bg: 'radial-gradient(circle at 50% 0%, #2a1424 0%, #150a12 80%)', boardShadow: '0 0 50px rgba(255,158,216,.3)' },
    { id: 'mono',     name: 'Carbon',        light: '#9aa0a6', dark: '#3c4043', glow: '#e8eaed', bg: 'radial-gradient(circle at 50% 0%, #202124 0%, #0a0a0b 80%)', boardShadow: '0 14px 40px rgba(0,0,0,.6)' }
  ];

  // Piece glyphs. We always draw the *filled* glyph and colour it via CSS,
  // so both colours share the exact same silhouette.
  const GLYPH = { p: '♟', n: '♞', b: '♝', r: '♜', q: '♛', k: '♚' };

  const PIECE_STYLES = [
    { id: 'classic', name: 'Classic' },
    { id: 'neon',    name: 'Neon Glow' },
    { id: 'flat',    name: 'Flat' },
    { id: 'outline', name: 'Outline' }
  ];

  // A handful of opening lines for the Opening Trainer. Moves are SAN;
  // the trainer plays both sides and explains the idea at each step.
  const OPENINGS = [
    {
      name: 'Italian Game', eco: 'C50',
      idea: 'A classical king-pawn opening: develop fast, aim at the f7 square and castle early.',
      line: [
        { san: 'e4',  note: 'Stake a claim in the centre and free the bishop and queen.' },
        { san: 'e5',  note: 'Black mirrors, contesting the centre.' },
        { san: 'Nf3', note: 'Develop with a threat — the e5 pawn is attacked.' },
        { san: 'Nc6', note: 'Black defends e5 and develops.' },
        { san: 'Bc4', note: 'The Italian bishop eyes the weak f7 square.' },
        { san: 'Bc5', note: 'The Giuoco Piano: a quiet, symmetrical battle begins.' },
        { san: 'c3',  note: 'Prepare d4, building a big pawn centre.' },
        { san: 'Nf6', note: 'Black develops and pressures e4.' }
      ]
    },
    {
      name: 'Ruy López', eco: 'C60',
      idea: 'Pressure the knight defending e5 to chip away at Black\'s centre.',
      line: [
        { san: 'e4',  note: 'King-pawn opening.' },
        { san: 'e5',  note: 'Classical reply.' },
        { san: 'Nf3', note: 'Attack e5.' },
        { san: 'Nc6', note: 'Defend e5.' },
        { san: 'Bb5', note: 'The Ruy López — pin pressure on the e5 defender.' },
        { san: 'a6',  note: 'The Morphy Defence, questioning the bishop.' },
        { san: 'Ba4', note: 'Maintain the pin while keeping the bishop.' },
        { san: 'Nf6', note: 'Develop and hit e4.' }
      ]
    },
    {
      name: 'Sicilian Defence', eco: 'B20',
      idea: 'Black fights for the centre asymmetrically and plays for a win with Black.',
      line: [
        { san: 'e4',  note: 'White grabs the centre.' },
        { san: 'c5',  note: 'The Sicilian — unbalance the position immediately.' },
        { san: 'Nf3', note: 'Flexible development toward d4.' },
        { san: 'd6',  note: 'Support a later ...e5/...Nf6 setup.' },
        { san: 'd4',  note: 'Open the centre.' },
        { san: 'cxd4', note: 'Trade the wing pawn for a central one.' },
        { san: 'Nxd4', note: 'Recapture with a well-placed knight.' },
        { san: 'Nf6', note: 'Develop and attack e4.' }
      ]
    },
    {
      name: 'Queen\'s Gambit', eco: 'D06',
      idea: 'Offer a wing pawn to deflect Black and dominate the centre.',
      line: [
        { san: 'd4',  note: 'A queen-pawn opening for long-term central control.' },
        { san: 'd5',  note: 'Black stakes the centre too.' },
        { san: 'c4',  note: 'The Queen\'s Gambit — pressure d5.' },
        { san: 'e6',  note: 'The solid Queen\'s Gambit Declined.' },
        { san: 'Nc3', note: 'Develop and pile up on d5.' },
        { san: 'Nf6', note: 'Defend d5 and develop.' },
        { san: 'Bg5', note: 'Pin the knight to increase pressure on d5.' },
        { san: 'Be7', note: 'Break the pin and prepare to castle.' }
      ]
    },
    {
      name: 'London System', eco: 'D02',
      idea: 'A solid, easy-to-learn setup you can play against almost anything.',
      line: [
        { san: 'd4',  note: 'Claim the centre.' },
        { san: 'Nf6', note: 'Black develops.' },
        { san: 'Nf3', note: 'Calm development.' },
        { san: 'd5',  note: 'Black grabs central space.' },
        { san: 'Bf4', note: 'The London bishop, outside the pawn chain.' },
        { san: 'e6',  note: 'Black opens lines for the bishop.' },
        { san: 'e3',  note: 'Solidify and support d4.' },
        { san: 'Bd6', note: 'Black challenges the strong London bishop.' }
      ]
    }
  ];

  const DIFFICULTY = [
    { level: 1, name: 'Pawn',   depth: 1, skill: 0.15, elo: '~400'  },
    { level: 2, name: 'Knight', depth: 1, skill: 0.35, elo: '~600'  },
    { level: 3, name: 'Bishop', depth: 2, skill: 0.45, elo: '~850'  },
    { level: 4, name: 'Rook',   depth: 2, skill: 0.7,  elo: '~1100' },
    { level: 5, name: 'Queen',  depth: 3, skill: 0.85, elo: '~1400' },
    { level: 6, name: 'King',   depth: 3, skill: 1.0,  elo: '~1650' },
    { level: 7, name: 'Master', depth: 4, skill: 1.0,  elo: '~1900' },
    { level: 8, name: 'Titan',  depth: 4, skill: 1.0,  elo: '~2100' }
  ];

  const api = { THEMES, GLYPH, PIECE_STYLES, OPENINGS, DIFFICULTY };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.Chess7Themes = api;
})(typeof window !== 'undefined' ? window : globalThis);
