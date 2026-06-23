/*
 * chess.js — a compact, correct chess rules engine for Chess7.
 * Pure logic only: board representation, legal move generation, make/unmake,
 * check / checkmate / stalemate detection, FEN, SAN. No DOM, no globals leak.
 *
 * Board: 64-element array, index 0 = a8 (top-left), index 63 = h1.
 *   file = idx % 8        (0 = a-file ... 7 = h-file)
 *   rank = floor(idx / 8) (0 = 8th rank top ... 7 = 1st rank bottom)
 * Pieces: white = P N B R Q K (uppercase), black = p n b r q k. Empty = null.
 *
 * Works in the browser (window.Chess7Engine) and in Node (module.exports).
 */
(function (root) {
  'use strict';

  const WHITE = 'w', BLACK = 'b';

  const KNIGHT_OFFS = [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]];
  const KING_OFFS   = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
  const ROOK_DIRS   = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const BISHOP_DIRS = [[1, 1], [1, -1], [-1, 1], [-1, -1]];

  const isUpper = c => c >= 'A' && c <= 'Z';
  const colorOf = p => (p == null ? null : (isUpper(p) ? WHITE : BLACK));
  const fileOf  = idx => idx % 8;
  const rankOf  = idx => (idx / 8) | 0;
  const inBounds = (f, r) => f >= 0 && f < 8 && r >= 0 && r < 8;
  const sq = (f, r) => r * 8 + f;

  const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

  class Chess {
    constructor(fen) {
      this.load(fen || START_FEN);
    }

    load(fen) {
      const parts = fen.trim().split(/\s+/);
      const board = new Array(64).fill(null);
      const rows = parts[0].split('/');
      for (let r = 0; r < 8; r++) {
        let f = 0;
        for (const ch of rows[r]) {
          if (ch >= '1' && ch <= '8') { f += +ch; }
          else { board[r * 8 + f] = ch; f++; }
        }
      }
      this.board = board;
      this.turn = (parts[1] === 'b') ? BLACK : WHITE;
      const c = parts[2] || '-';
      this.castling = { K: c.includes('K'), Q: c.includes('Q'), k: c.includes('k'), q: c.includes('q') };
      this.ep = (parts[3] && parts[3] !== '-') ? algToIdx(parts[3]) : null;
      this.halfmove = parts[4] ? +parts[4] : 0;
      this.fullmove = parts[5] ? +parts[5] : 1;
      this.history = [];
      return this;
    }

    clone() {
      const g = new Chess(this.fen());
      return g;
    }

    fen() {
      let rows = [];
      for (let r = 0; r < 8; r++) {
        let row = '', empty = 0;
        for (let f = 0; f < 8; f++) {
          const p = this.board[r * 8 + f];
          if (p == null) { empty++; }
          else { if (empty) { row += empty; empty = 0; } row += p; }
        }
        if (empty) row += empty;
        rows.push(row);
      }
      const cast = (this.castling.K ? 'K' : '') + (this.castling.Q ? 'Q' : '') +
                   (this.castling.k ? 'k' : '') + (this.castling.q ? 'q' : '') || '-';
      const ep = this.ep == null ? '-' : idxToAlg(this.ep);
      return `${rows.join('/')} ${this.turn} ${cast} ${ep} ${this.halfmove} ${this.fullmove}`;
    }

    get(idx) { return this.board[idx]; }

    kingIndex(color) {
      const k = color === WHITE ? 'K' : 'k';
      for (let i = 0; i < 64; i++) if (this.board[i] === k) return i;
      return -1;
    }

    // Is square idx attacked by `color`?
    isAttacked(idx, color) {
      const b = this.board;
      const f = fileOf(idx), r = rankOf(idx);
      const white = color === WHITE;

      // Pawns: a white pawn sits diagonally below the target (dr = +1 in our rank index).
      const pr = white ? r + 1 : r - 1;
      const pawn = white ? 'P' : 'p';
      for (const df of [-1, 1]) {
        if (inBounds(f + df, pr) && b[sq(f + df, pr)] === pawn) return true;
      }
      // Knights
      const kn = white ? 'N' : 'n';
      for (const [df, dr] of KNIGHT_OFFS) {
        if (inBounds(f + df, r + dr) && b[sq(f + df, r + dr)] === kn) return true;
      }
      // King
      const kg = white ? 'K' : 'k';
      for (const [df, dr] of KING_OFFS) {
        if (inBounds(f + df, r + dr) && b[sq(f + df, r + dr)] === kg) return true;
      }
      // Sliding: rooks/queen orthogonal, bishops/queen diagonal
      const rq = white ? 'RQ' : 'rq';
      for (const [df, dr] of ROOK_DIRS) {
        let nf = f + df, nr = r + dr;
        while (inBounds(nf, nr)) {
          const p = b[sq(nf, nr)];
          if (p) { if (rq.includes(p)) return true; break; }
          nf += df; nr += dr;
        }
      }
      const bq = white ? 'BQ' : 'bq';
      for (const [df, dr] of BISHOP_DIRS) {
        let nf = f + df, nr = r + dr;
        while (inBounds(nf, nr)) {
          const p = b[sq(nf, nr)];
          if (p) { if (bq.includes(p)) return true; break; }
          nf += df; nr += dr;
        }
      }
      return false;
    }

    inCheck(color) {
      color = color || this.turn;
      return this.isAttacked(this.kingIndex(color), color === WHITE ? BLACK : WHITE);
    }

    // Pseudo-legal move generation for the side to move.
    _pseudoMoves() {
      const moves = [];
      const b = this.board;
      const white = this.turn === WHITE;
      const own = white ? colorIsWhite : colorIsBlack;
      const enemy = white ? colorIsBlack : colorIsWhite;

      for (let i = 0; i < 64; i++) {
        const p = b[i];
        if (p == null || colorOf(p) !== this.turn) continue;
        const f = fileOf(i), r = rankOf(i);
        const up = p.toUpperCase();

        if (up === 'P') {
          const dir = white ? -1 : 1;          // rank-index delta moving forward
          const startRank = white ? 6 : 1;
          const promoRank = white ? 0 : 7;
          // forward one
          const r1 = r + dir;
          if (inBounds(f, r1) && b[sq(f, r1)] == null) {
            addPawn(moves, i, sq(f, r1), r1 === promoRank, white);
            // forward two
            const r2 = r + 2 * dir;
            if (r === startRank && b[sq(f, r2)] == null) {
              moves.push({ from: i, to: sq(f, r2), flag: 'double' });
            }
          }
          // captures + en passant
          for (const df of [-1, 1]) {
            const cf = f + df, cr = r + dir;
            if (!inBounds(cf, cr)) continue;
            const t = sq(cf, cr);
            if (b[t] != null && enemy(b[t])) {
              addPawn(moves, i, t, cr === promoRank, white);
            } else if (t === this.ep) {
              moves.push({ from: i, to: t, flag: 'ep' });
            }
          }
        } else if (up === 'N') {
          for (const [df, dr] of KNIGHT_OFFS) {
            const nf = f + df, nr = r + dr;
            if (!inBounds(nf, nr)) continue;
            const t = sq(nf, nr);
            if (b[t] == null || enemy(b[t])) moves.push({ from: i, to: t });
          }
        } else if (up === 'K') {
          for (const [df, dr] of KING_OFFS) {
            const nf = f + df, nr = r + dr;
            if (!inBounds(nf, nr)) continue;
            const t = sq(nf, nr);
            if (b[t] == null || enemy(b[t])) moves.push({ from: i, to: t });
          }
          // castling
          this._castleMoves(moves, i, white);
        } else {
          const dirs = up === 'R' ? ROOK_DIRS : up === 'B' ? BISHOP_DIRS : ROOK_DIRS.concat(BISHOP_DIRS);
          for (const [df, dr] of dirs) {
            let nf = f + df, nr = r + dr;
            while (inBounds(nf, nr)) {
              const t = sq(nf, nr);
              if (b[t] == null) { moves.push({ from: i, to: t }); }
              else { if (enemy(b[t])) moves.push({ from: i, to: t }); break; }
              nf += df; nr += dr;
            }
          }
        }
      }
      return moves;
    }

    _castleMoves(moves, kingIdx, white) {
      const b = this.board;
      const enemyColor = white ? BLACK : WHITE;
      const homeRank = white ? 7 : 0;
      if (kingIdx !== sq(4, homeRank)) return;
      if (this.isAttacked(kingIdx, enemyColor)) return; // can't castle out of check
      const rights = this.castling;
      // King side
      if ((white ? rights.K : rights.k) &&
          b[sq(5, homeRank)] == null && b[sq(6, homeRank)] == null &&
          b[sq(7, homeRank)] === (white ? 'R' : 'r') &&
          !this.isAttacked(sq(5, homeRank), enemyColor) &&
          !this.isAttacked(sq(6, homeRank), enemyColor)) {
        moves.push({ from: kingIdx, to: sq(6, homeRank), flag: 'castleK' });
      }
      // Queen side
      if ((white ? rights.Q : rights.q) &&
          b[sq(3, homeRank)] == null && b[sq(2, homeRank)] == null && b[sq(1, homeRank)] == null &&
          b[sq(0, homeRank)] === (white ? 'R' : 'r') &&
          !this.isAttacked(sq(3, homeRank), enemyColor) &&
          !this.isAttacked(sq(2, homeRank), enemyColor)) {
        moves.push({ from: kingIdx, to: sq(2, homeRank), flag: 'castleQ' });
      }
    }

    // Fully legal moves.
    moves() {
      const out = [];
      const pseudo = this._pseudoMoves();
      const me = this.turn;
      for (const m of pseudo) {
        const undo = this._make(m);
        if (!this.isAttacked(this.kingIndex(me), me === WHITE ? BLACK : WHITE)) out.push(m);
        this._unmake(undo);
      }
      return out;
    }

    movesFrom(idx) { return this.moves().filter(m => m.from === idx); }

    // Apply a move object; returns undo info. Assumes move is legal/pseudo-legal.
    _make(m) {
      const b = this.board;
      const piece = b[m.from];
      const white = colorOf(piece) === WHITE;
      const undo = {
        m, piece, captured: b[m.to], capturedIdx: m.to,
        castling: Object.assign({}, this.castling), ep: this.ep,
        halfmove: this.halfmove, fullmove: this.fullmove, turn: this.turn
      };

      // move piece
      b[m.to] = piece;
      b[m.from] = null;

      if (m.flag === 'ep') {
        const capIdx = m.to + (white ? 8 : -8);
        undo.captured = b[capIdx];
        undo.capturedIdx = capIdx;
        b[capIdx] = null;
      } else if (m.flag === 'castleK') {
        const hr = white ? 7 : 0;
        b[sq(5, hr)] = b[sq(7, hr)]; b[sq(7, hr)] = null;
      } else if (m.flag === 'castleQ') {
        const hr = white ? 7 : 0;
        b[sq(3, hr)] = b[sq(0, hr)]; b[sq(0, hr)] = null;
      }

      if (m.promo) b[m.to] = white ? m.promo.toUpperCase() : m.promo.toLowerCase();

      // castling rights
      const c = this.castling;
      if (piece === 'K') { c.K = c.Q = false; }
      if (piece === 'k') { c.k = c.q = false; }
      if (m.from === 63 || m.to === 63) c.K = false;
      if (m.from === 56 || m.to === 56) c.Q = false;
      if (m.from === 7  || m.to === 7)  c.k = false;
      if (m.from === 0  || m.to === 0)  c.q = false;

      // en passant target
      this.ep = (m.flag === 'double') ? (m.from + m.to) / 2 : null;

      // clocks
      if (piece.toUpperCase() === 'P' || undo.captured != null) this.halfmove = 0;
      else this.halfmove++;
      if (this.turn === BLACK) this.fullmove++;
      this.turn = white ? BLACK : WHITE;
      return undo;
    }

    _unmake(undo) {
      const b = this.board;
      const m = undo.m;
      const white = colorOf(undo.piece) === WHITE;
      b[m.from] = undo.piece;
      b[m.to] = null;
      if (undo.captured != null) b[undo.capturedIdx] = undo.captured;

      if (m.flag === 'castleK') {
        const hr = white ? 7 : 0;
        b[sq(7, hr)] = b[sq(5, hr)]; b[sq(5, hr)] = null;
      } else if (m.flag === 'castleQ') {
        const hr = white ? 7 : 0;
        b[sq(0, hr)] = b[sq(3, hr)]; b[sq(3, hr)] = null;
      }
      this.castling = undo.castling;
      this.ep = undo.ep;
      this.halfmove = undo.halfmove;
      this.fullmove = undo.fullmove;
      this.turn = undo.turn;
    }

    // Public move: accepts a move object (from/to[/promo]) or {from,to,promo} alg.
    // Returns the matched legal move (with SAN) or null if illegal.
    move(input) {
      const legal = this.moves();
      let from = input.from, to = input.to, promo = input.promo;
      if (typeof from === 'string') from = algToIdx(from);
      if (typeof to === 'string') to = algToIdx(to);
      const match = legal.find(m =>
        m.from === from && m.to === to &&
        ((!m.promo && !promo) || (m.promo && promo && m.promo.toLowerCase() === promo.toLowerCase())));
      if (!match) return null;
      match.san = this.toSan(match, legal);
      match.fenBefore = this.fen();
      const undo = this._make(match);
      this.history.push(undo);
      match.check = this.inCheck(this.turn);
      match.mate = match.check && this.moves().length === 0;
      return match;
    }

    undo() {
      const undo = this.history.pop();
      if (!undo) return null;
      this._unmake(undo);
      return undo.m;
    }

    isCheckmate() { return this.inCheck() && this.moves().length === 0; }
    isStalemate() { return !this.inCheck() && this.moves().length === 0; }
    isDraw() {
      return this.isStalemate() || this.halfmove >= 100 || this._insufficient();
    }
    isGameOver() { return this.isCheckmate() || this.isDraw(); }

    _insufficient() {
      const pieces = this.board.filter(p => p != null).map(p => p.toUpperCase());
      const nonKing = pieces.filter(p => p !== 'K');
      if (nonKing.length === 0) return true;                         // K v K
      if (nonKing.length === 1 && (nonKing[0] === 'B' || nonKing[0] === 'N')) return true; // K+minor
      return false;
    }

    // Standard algebraic notation for a move (legal list optional, for disambiguation).
    toSan(m, legal) {
      if (m.flag === 'castleK') return this._sanSuffix(m, 'O-O');
      if (m.flag === 'castleQ') return this._sanSuffix(m, 'O-O-O');
      const piece = this.board[m.from];
      const up = piece.toUpperCase();
      const capture = this.board[m.to] != null || m.flag === 'ep';
      let san = '';
      if (up === 'P') {
        if (capture) san += FILES[fileOf(m.from)] + 'x';
        san += idxToAlg(m.to);
        if (m.promo) san += '=' + m.promo.toUpperCase();
      } else {
        san += up;
        // disambiguation
        legal = legal || this.moves();
        const ambig = legal.filter(o => o.to === m.to && o.from !== m.from &&
          this.board[o.from] && this.board[o.from].toUpperCase() === up);
        if (ambig.length) {
          const sameFile = ambig.some(o => fileOf(o.from) === fileOf(m.from));
          const sameRank = ambig.some(o => rankOf(o.from) === rankOf(m.from));
          if (!sameFile) san += FILES[fileOf(m.from)];
          else if (!sameRank) san += (8 - rankOf(m.from));
          else san += idxToAlg(m.from);
        }
        if (capture) san += 'x';
        san += idxToAlg(m.to);
      }
      return this._sanSuffix(m, san);
    }

    _sanSuffix(m, san) {
      const undo = this._make(m);
      if (this.inCheck()) san += this.moves().length === 0 ? '#' : '+';
      this._unmake(undo);
      return san;
    }

    perft(depth) {
      if (depth === 0) return 1;
      let nodes = 0;
      for (const m of this.moves()) {
        const undo = this._make(m);
        nodes += this.perft(depth - 1);
        this._unmake(undo);
      }
      return nodes;
    }
  }

  // ---- helpers ----
  const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
  function colorIsWhite(p) { return p != null && isUpper(p); }
  function colorIsBlack(p) { return p != null && !isUpper(p); }
  function idxToAlg(idx) { return FILES[fileOf(idx)] + (8 - rankOf(idx)); }
  function algToIdx(a) { return (8 - +a[1]) * 8 + FILES.indexOf(a[0]); }
  function addPawn(moves, from, to, promo, white) {
    if (promo) {
      for (const pc of ['q', 'r', 'b', 'n']) moves.push({ from, to, promo: pc });
    } else {
      moves.push({ from, to });
    }
  }

  const api = { Chess, WHITE, BLACK, START_FEN, idxToAlg, algToIdx, fileOf, rankOf, FILES };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.Chess7Engine = api;
})(typeof window !== 'undefined' ? window : globalThis);
