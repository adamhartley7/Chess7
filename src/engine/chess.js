// Chess7 — zero-dependency chess engine (rules + move generation).
// 0x88 board representation. Works as an ES module in both the browser and Node.
//
// Public API (subset of the popular chess.js shape, re-implemented from scratch):
//   const game = new Chess(fen?)
//   game.moves({ square?, verbose? })   -> SAN strings, or verbose move objects
//   game.move(san | {from,to,promotion}) -> move object | null
//   game.undo()                          -> move object | null
//   game.fen()                           -> FEN string
//   game.turn()                          -> 'w' | 'b'
//   game.board()                         -> 8x8 array of { type, color } | null
//   game.get(square) / game.put(piece, square) / game.remove(square)
//   game.inCheck() / game.isCheckmate() / game.isStalemate()
//   game.isDraw() / game.isInsufficientMaterial() / game.isThreefoldRepetition()
//   game.isGameOver()
//   game.history({ verbose? })
//   game.ascii()

export const WHITE = 'w';
export const BLACK = 'b';

export const PAWN = 'p';
export const KNIGHT = 'n';
export const BISHOP = 'b';
export const ROOK = 'r';
export const QUEEN = 'q';
export const KING = 'k';

export const DEFAULT_FEN =
  'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

// Move flag bits.
const FLAGS = {
  NORMAL: 'n',
  CAPTURE: 'c',
  BIG_PAWN: 'b', // 2-square pawn advance
  EP_CAPTURE: 'e',
  PROMOTION: 'p',
  KSIDE_CASTLE: 'k',
  QSIDE_CASTLE: 'q',
};

const BITS = {
  NORMAL: 1,
  CAPTURE: 2,
  BIG_PAWN: 4,
  EP_CAPTURE: 8,
  PROMOTION: 16,
  KSIDE_CASTLE: 32,
  QSIDE_CASTLE: 64,
};

// Castling rights bitmask per colour.
const CASTLE_K = 32;
const CASTLE_Q = 64;

// Offsets (0x88) per piece type.
const PAWN_OFFSETS = {
  w: [-16, -32, -17, -15],
  b: [16, 32, 17, 15],
};

const PIECE_OFFSETS = {
  n: [-18, -33, -31, -14, 18, 33, 31, 14],
  b: [-17, -15, 17, 15],
  r: [-16, 1, 16, -1],
  q: [-17, -16, -15, 1, 17, 16, 15, -1],
  k: [-17, -16, -15, 1, 17, 16, 15, -1],
};

// Square name <-> 0x88 index helpers.
const SQUARES = {};
(function buildSquares() {
  for (let r = 0; r < 8; r++) {
    for (let f = 0; f < 8; f++) {
      const file = 'abcdefgh'[f];
      const rank = 8 - r;
      SQUARES[file + rank] = r * 16 + f;
    }
  }
})();

function rank(sq) {
  return sq >> 4;
}
function file(sq) {
  return sq & 7;
}
function algebraic(sq) {
  const f = file(sq);
  const r = rank(sq);
  return 'abcdefgh'.charAt(f) + (8 - r);
}
function swapColor(c) {
  return c === WHITE ? BLACK : WHITE;
}
function isDigit(c) {
  return '0123456789'.indexOf(c) !== -1;
}

const RANK_1 = 7;
const RANK_2 = 6;
const RANK_7 = 1;
const RANK_8 = 0;

const PROMOTION_PIECES = [QUEEN, ROOK, BISHOP, KNIGHT];

export class Chess {
  constructor(fen = DEFAULT_FEN) {
    this.board = new Array(128).fill(null); // 0x88 array of {type,color}
    this.kings = { w: -1, b: -1 };
    this.turnColor = WHITE;
    this.castling = { w: 0, b: 0 };
    this.epSquare = -1; // 0x88 index of en-passant target, or -1
    this.halfMoves = 0;
    this.moveNumber = 1;
    this.historyStack = [];
    this.positionCounts = Object.create(null);
    this.load(fen);
  }

  // ---- Setup ---------------------------------------------------------------
  clear() {
    this.board = new Array(128).fill(null);
    this.kings = { w: -1, b: -1 };
    this.turnColor = WHITE;
    this.castling = { w: 0, b: 0 };
    this.epSquare = -1;
    this.halfMoves = 0;
    this.moveNumber = 1;
    this.historyStack = [];
    this.positionCounts = Object.create(null);
  }

  load(fen) {
    const tokens = fen.split(/\s+/);
    const position = tokens[0];
    this.clear();

    let sq = 0;
    for (let i = 0; i < position.length; i++) {
      const piece = position.charAt(i);
      if (piece === '/') {
        sq += 8;
      } else if (isDigit(piece)) {
        sq += parseInt(piece, 10);
      } else {
        const color = piece < 'a' ? WHITE : BLACK;
        const type = piece.toLowerCase();
        this._put({ type, color }, sq);
        sq++;
      }
    }

    this.turnColor = tokens[1] === 'b' ? BLACK : WHITE;

    const castle = tokens[2] || '-';
    if (castle.indexOf('K') !== -1) this.castling.w |= CASTLE_K;
    if (castle.indexOf('Q') !== -1) this.castling.w |= CASTLE_Q;
    if (castle.indexOf('k') !== -1) this.castling.b |= CASTLE_K;
    if (castle.indexOf('q') !== -1) this.castling.b |= CASTLE_Q;

    this.epSquare =
      tokens[3] && tokens[3] !== '-' ? SQUARES[tokens[3]] : -1;
    this.halfMoves = parseInt(tokens[4], 10) || 0;
    this.moveNumber = parseInt(tokens[5], 10) || 1;

    this._recordPosition();
    return true;
  }

  _put(piece, sq) {
    this.board[sq] = { type: piece.type, color: piece.color };
    if (piece.type === KING) this.kings[piece.color] = sq;
  }

  put(piece, square) {
    if (!(square in SQUARES)) return false;
    this._put(piece, SQUARES[square]);
    return true;
  }

  get(square) {
    const p = this.board[SQUARES[square]];
    return p ? { type: p.type, color: p.color } : null;
  }

  remove(square) {
    const sq = SQUARES[square];
    const p = this.board[sq];
    this.board[sq] = null;
    if (p && p.type === KING) this.kings[p.color] = -1;
    return p ? { type: p.type, color: p.color } : null;
  }

  // ---- Export --------------------------------------------------------------
  fen() {
    let empty = 0;
    let out = '';
    for (let i = SQUARES.a8; i <= SQUARES.h1; i++) {
      const p = this.board[i];
      if (p) {
        if (empty > 0) {
          out += empty;
          empty = 0;
        }
        out += p.color === WHITE ? p.type.toUpperCase() : p.type;
      } else {
        empty++;
      }
      if ((i + 1) & 0x88) {
        if (empty > 0) out += empty;
        if (i !== SQUARES.h1) out += '/';
        empty = 0;
        i += 8;
      }
    }

    let castle = '';
    if (this.castling.w & CASTLE_K) castle += 'K';
    if (this.castling.w & CASTLE_Q) castle += 'Q';
    if (this.castling.b & CASTLE_K) castle += 'k';
    if (this.castling.b & CASTLE_Q) castle += 'q';
    if (castle === '') castle = '-';

    const ep = this.epSquare === -1 ? '-' : algebraic(this.epSquare);
    return [
      out,
      this.turnColor,
      castle,
      ep,
      this.halfMoves,
      this.moveNumber,
    ].join(' ');
  }

  turn() {
    return this.turnColor;
  }

  board2d() {
    const out = [];
    let row = [];
    for (let i = SQUARES.a8; i <= SQUARES.h1; i++) {
      const p = this.board[i];
      row.push(p ? { type: p.type, color: p.color, square: algebraic(i) } : null);
      if ((i + 1) & 0x88) {
        out.push(row);
        row = [];
        i += 8;
      }
    }
    return out;
  }

  ascii() {
    let s = '   +------------------------+\n';
    for (let i = SQUARES.a8; i <= SQUARES.h1; i++) {
      if (file(i) === 0) s += ' ' + (8 - rank(i)) + ' |';
      const p = this.board[i];
      if (p) {
        s += ' ' + (p.color === WHITE ? p.type.toUpperCase() : p.type) + ' ';
      } else {
        s += ' . ';
      }
      if ((i + 1) & 0x88) {
        s += '|\n';
        i += 8;
      }
    }
    s += '   +------------------------+\n     a  b  c  d  e  f  g  h\n';
    return s;
  }

  // ---- Move generation -----------------------------------------------------
  // Is `square` attacked by any piece of `color`? Scans outward from the
  // target square — robust and free of any table/ray direction pitfalls.
  _attacked(color, square) {
    if (square < 0 || (square & 0x88)) return false;

    // Pawn attacks. A pawn of `color` attacks `square` if it stands on the
    // square diagonally "behind" the attack direction.
    if (color === WHITE) {
      for (const off of [15, 17]) {
        const s = square + off;
        if (!(s & 0x88)) {
          const p = this.board[s];
          if (p && p.color === WHITE && p.type === PAWN) return true;
        }
      }
    } else {
      for (const off of [-15, -17]) {
        const s = square + off;
        if (!(s & 0x88)) {
          const p = this.board[s];
          if (p && p.color === BLACK && p.type === PAWN) return true;
        }
      }
    }

    // Knights.
    for (const off of PIECE_OFFSETS.n) {
      const s = square + off;
      if (!(s & 0x88)) {
        const p = this.board[s];
        if (p && p.color === color && p.type === KNIGHT) return true;
      }
    }

    // King (adjacent).
    for (const off of PIECE_OFFSETS.k) {
      const s = square + off;
      if (!(s & 0x88)) {
        const p = this.board[s];
        if (p && p.color === color && p.type === KING) return true;
      }
    }

    // Bishops / queens (diagonals).
    for (const off of PIECE_OFFSETS.b) {
      let s = square + off;
      while (!(s & 0x88)) {
        const p = this.board[s];
        if (p) {
          if (p.color === color && (p.type === BISHOP || p.type === QUEEN)) {
            return true;
          }
          break;
        }
        s += off;
      }
    }

    // Rooks / queens (files & ranks).
    for (const off of PIECE_OFFSETS.r) {
      let s = square + off;
      while (!(s & 0x88)) {
        const p = this.board[s];
        if (p) {
          if (p.color === color && (p.type === ROOK || p.type === QUEEN)) {
            return true;
          }
          break;
        }
        s += off;
      }
    }

    return false;
  }

  _kingAttacked(color) {
    return this._attacked(swapColor(color), this.kings[color]);
  }

  inCheck() {
    return this._kingAttacked(this.turnColor);
  }

  _buildMove(from, to, flags, promotion) {
    const piece = this.board[from];
    const move = {
      color: piece.color,
      from,
      to,
      piece: piece.type,
      flags,
    };
    if (promotion) {
      move.flags |= BITS.PROMOTION;
      move.promotion = promotion;
    }
    if (this.board[to]) {
      move.captured = this.board[to].type;
    } else if (flags & BITS.EP_CAPTURE) {
      move.captured = PAWN;
    }
    return move;
  }

  _generateMoves({ legal = true, square = null } = {}) {
    const moves = [];
    const us = this.turnColor;
    const them = swapColor(us);
    const secondRank = { b: RANK_7, w: RANK_2 };

    let firstSq = SQUARES.a8;
    let lastSq = SQUARES.h1;
    let singleSquare = false;
    if (square) {
      if (!(square in SQUARES)) return [];
      firstSq = lastSq = SQUARES[square];
      singleSquare = true;
    }

    for (let from = firstSq; from <= lastSq; from++) {
      if (from & 0x88) {
        from += 7;
        continue;
      }
      const piece = this.board[from];
      if (!piece || piece.color !== us) continue;

      if (piece.type === PAWN) {
        // Single & double advances.
        let to = from + PAWN_OFFSETS[us][0];
        if (!this.board[to]) {
          this._addMove(moves, from, to, BITS.NORMAL);
          to = from + PAWN_OFFSETS[us][1];
          if (secondRank[us] === rank(from) && !this.board[to]) {
            this._addMove(moves, from, to, BITS.BIG_PAWN);
          }
        }
        // Captures.
        for (let j = 2; j < 4; j++) {
          to = from + PAWN_OFFSETS[us][j];
          if (to & 0x88) continue;
          if (this.board[to] && this.board[to].color === them) {
            this._addMove(moves, from, to, BITS.CAPTURE);
          } else if (to === this.epSquare) {
            this._addMove(moves, from, to, BITS.EP_CAPTURE);
          }
        }
      } else {
        const offsets = PIECE_OFFSETS[piece.type];
        for (let j = 0; j < offsets.length; j++) {
          const offset = offsets[j];
          let to = from;
          while (true) {
            to += offset;
            if (to & 0x88) break;
            if (!this.board[to]) {
              this._addMove(moves, from, to, BITS.NORMAL);
            } else {
              if (this.board[to].color === them) {
                this._addMove(moves, from, to, BITS.CAPTURE);
              }
              break;
            }
            if (piece.type === KNIGHT || piece.type === KING) break;
          }
        }
      }
    }

    // Castling — only when generating for the king's square or all squares.
    if (!singleSquare || lastSq === this.kings[us]) {
      if (this.kings[us] !== -1) {
        const kFrom = this.kings[us];
        if (this.castling[us] & CASTLE_K) {
          const kTo = kFrom + 2;
          if (
            !this.board[kFrom + 1] &&
            !this.board[kTo] &&
            !this._attacked(them, kFrom) &&
            !this._attacked(them, kFrom + 1) &&
            !this._attacked(them, kTo)
          ) {
            this._addMove(moves, kFrom, kTo, BITS.KSIDE_CASTLE);
          }
        }
        if (this.castling[us] & CASTLE_Q) {
          const kTo = kFrom - 2;
          if (
            !this.board[kFrom - 1] &&
            !this.board[kFrom - 2] &&
            !this.board[kFrom - 3] &&
            !this._attacked(them, kFrom) &&
            !this._attacked(them, kFrom - 1) &&
            !this._attacked(them, kTo)
          ) {
            this._addMove(moves, kFrom, kTo, BITS.QSIDE_CASTLE);
          }
        }
      }
    }

    if (!legal) return moves;

    // Filter out moves that leave our king in check.
    const legalMoves = [];
    for (const m of moves) {
      this._makeMove(m);
      if (!this._kingAttacked(us)) legalMoves.push(m);
      this._undoMove();
    }
    return legalMoves;
  }

  _addMove(moves, from, to, flags) {
    const piece = this.board[from];
    // Promotion.
    if (
      piece.type === PAWN &&
      (rank(to) === RANK_8 || rank(to) === RANK_1)
    ) {
      for (const promo of PROMOTION_PIECES) {
        moves.push(this._buildMove(from, to, flags, promo));
      }
    } else {
      moves.push(this._buildMove(from, to, flags));
    }
  }

  // ---- Make / unmake -------------------------------------------------------
  _makeMove(move) {
    const us = this.turnColor;
    const them = swapColor(us);

    this.historyStack.push({
      move,
      kings: { w: this.kings.w, b: this.kings.b },
      turn: this.turnColor,
      castling: { w: this.castling.w, b: this.castling.b },
      epSquare: this.epSquare,
      halfMoves: this.halfMoves,
      moveNumber: this.moveNumber,
    });

    this.board[move.to] = this.board[move.from];
    this.board[move.from] = null;

    // En-passant: remove the captured pawn.
    if (move.flags & BITS.EP_CAPTURE) {
      if (us === WHITE) {
        this.board[move.to + 16] = null;
      } else {
        this.board[move.to - 16] = null;
      }
    }

    // Promotion.
    if (move.flags & BITS.PROMOTION) {
      this.board[move.to] = { type: move.promotion, color: us };
    }

    // King moves: update king position and rook for castling.
    if (this.board[move.to].type === KING) {
      this.kings[us] = move.to;
      if (move.flags & BITS.KSIDE_CASTLE) {
        const castlingTo = move.to - 1;
        const castlingFrom = move.to + 1;
        this.board[castlingTo] = this.board[castlingFrom];
        this.board[castlingFrom] = null;
      } else if (move.flags & BITS.QSIDE_CASTLE) {
        const castlingTo = move.to + 1;
        const castlingFrom = move.to - 2;
        this.board[castlingTo] = this.board[castlingFrom];
        this.board[castlingFrom] = null;
      }
      this.castling[us] = 0;
    }

    // Update castling rights when rooks move or are captured.
    if (this.castling[us]) {
      if (us === WHITE) {
        if (move.from === SQUARES.a1) this.castling.w &= ~CASTLE_Q;
        if (move.from === SQUARES.h1) this.castling.w &= ~CASTLE_K;
      } else {
        if (move.from === SQUARES.a8) this.castling.b &= ~CASTLE_Q;
        if (move.from === SQUARES.h8) this.castling.b &= ~CASTLE_K;
      }
    }
    if (this.castling[them]) {
      if (them === WHITE) {
        if (move.to === SQUARES.a1) this.castling.w &= ~CASTLE_Q;
        if (move.to === SQUARES.h1) this.castling.w &= ~CASTLE_K;
      } else {
        if (move.to === SQUARES.a8) this.castling.b &= ~CASTLE_Q;
        if (move.to === SQUARES.h8) this.castling.b &= ~CASTLE_K;
      }
    }

    // En-passant target.
    if (move.flags & BITS.BIG_PAWN) {
      this.epSquare = us === WHITE ? move.to + 16 : move.to - 16;
    } else {
      this.epSquare = -1;
    }

    // Move clocks.
    if (move.piece === PAWN || move.flags & (BITS.CAPTURE | BITS.EP_CAPTURE)) {
      this.halfMoves = 0;
    } else {
      this.halfMoves++;
    }
    if (us === BLACK) this.moveNumber++;

    this.turnColor = them;
  }

  _undoMove() {
    const old = this.historyStack.pop();
    if (!old) return null;
    const move = old.move;

    this.kings = old.kings;
    this.turnColor = old.turn;
    this.castling = old.castling;
    this.epSquare = old.epSquare;
    this.halfMoves = old.halfMoves;
    this.moveNumber = old.moveNumber;

    const us = this.turnColor;
    const them = swapColor(us);

    this.board[move.from] = this.board[move.to];
    this.board[move.from].type = move.piece; // undo promotion
    this.board[move.to] = null;

    if (move.flags & BITS.CAPTURE) {
      this.board[move.to] = { type: move.captured, color: them };
    } else if (move.flags & BITS.EP_CAPTURE) {
      const epSq = us === WHITE ? move.to + 16 : move.to - 16;
      this.board[epSq] = { type: PAWN, color: them };
    }

    if (move.flags & (BITS.KSIDE_CASTLE | BITS.QSIDE_CASTLE)) {
      let castlingTo, castlingFrom;
      if (move.flags & BITS.KSIDE_CASTLE) {
        castlingTo = move.to + 1;
        castlingFrom = move.to - 1;
      } else {
        castlingTo = move.to - 2;
        castlingFrom = move.to + 1;
      }
      this.board[castlingTo] = this.board[castlingFrom];
      this.board[castlingFrom] = null;
    }

    return move;
  }

  // ---- SAN -----------------------------------------------------------------
  _moveToSan(move, moves) {
    let output = '';
    if (move.flags & BITS.KSIDE_CASTLE) {
      output = 'O-O';
    } else if (move.flags & BITS.QSIDE_CASTLE) {
      output = 'O-O-O';
    } else {
      if (move.piece !== PAWN) {
        const disambiguator = this._getDisambiguator(move, moves);
        output += move.piece.toUpperCase() + disambiguator;
      }
      if (move.flags & (BITS.CAPTURE | BITS.EP_CAPTURE)) {
        if (move.piece === PAWN) output += algebraic(move.from)[0];
        output += 'x';
      }
      output += algebraic(move.to);
      if (move.flags & BITS.PROMOTION) {
        output += '=' + move.promotion.toUpperCase();
      }
    }

    this._makeMove(move);
    if (this._kingAttacked(this.turnColor)) {
      output += this._generateMoves().length === 0 ? '#' : '+';
    }
    this._undoMove();
    return output;
  }

  _getDisambiguator(move, moves) {
    let sameRank = 0;
    let sameFile = 0;
    let ambiguous = 0;
    for (const m of moves) {
      if (
        m.piece === move.piece &&
        m.from !== move.from &&
        m.to === move.to
      ) {
        ambiguous++;
        if (rank(m.from) === rank(move.from)) sameRank++;
        if (file(m.from) === file(move.from)) sameFile++;
      }
    }
    if (ambiguous === 0) return '';
    const fromAlg = algebraic(move.from);
    if (sameFile > 0 && sameRank > 0) return fromAlg;
    if (sameFile > 0) return fromAlg[1];
    return fromAlg[0];
  }

  _stripDecoration(san) {
    return san.replace(/=/, '').replace(/[+#]?[?!]*$/, '');
  }

  // ---- Public move API -----------------------------------------------------
  moves({ square = null, verbose = false } = {}) {
    const moves = this._generateMoves({ legal: true, square });
    if (verbose) {
      return moves.map((m) => this._makePretty(m, moves));
    }
    return moves.map((m) => this._moveToSan(m, this._generateMoves({ legal: true })));
  }

  _makePretty(move, allMoves) {
    const flagStr = Object.keys(BITS)
      .filter((k) => BITS[k] & move.flags)
      .map((k) => FLAGS[k])
      .join('');
    const pretty = {
      color: move.color,
      from: algebraic(move.from),
      to: algebraic(move.to),
      piece: move.piece,
      flags: flagStr,
      san: this._moveToSan(move, allMoves || this._generateMoves({ legal: true })),
    };
    if (move.captured) pretty.captured = move.captured;
    if (move.promotion) pretty.promotion = move.promotion;
    return pretty;
  }

  move(arg) {
    const legalMoves = this._generateMoves({ legal: true });
    let chosen = null;

    if (typeof arg === 'string') {
      const target = this._stripDecoration(arg);
      for (const m of legalMoves) {
        if (this._stripDecoration(this._moveToSan(m, legalMoves)) === target) {
          chosen = m;
          break;
        }
      }
    } else if (arg && typeof arg === 'object') {
      const from = arg.from;
      const to = arg.to;
      for (const m of legalMoves) {
        if (
          algebraic(m.from) === from &&
          algebraic(m.to) === to &&
          (!(m.flags & BITS.PROMOTION) ||
            (arg.promotion || 'q') === m.promotion)
        ) {
          chosen = m;
          break;
        }
      }
    }

    if (!chosen) return null;
    const pretty = this._makePretty(chosen, legalMoves);
    pretty.before = this.fen();
    this._makeMove(chosen);
    pretty.after = this.fen();
    this._recordPosition();
    return pretty;
  }

  undo() {
    const move = this._undoMove();
    if (!move) return null;
    this._unrecordPosition();
    return this._makePretty(move);
  }

  history({ verbose = false } = {}) {
    // Replay from scratch to build SAN list (keeps history independent of state).
    const reversed = [];
    const undone = [];
    while (this.historyStack.length) {
      undone.push(this.undo());
    }
    const out = [];
    while (undone.length) {
      const pretty = undone.pop();
      const moves = this._generateMoves({ legal: true });
      // Re-find the matching internal move to push it.
      for (const m of moves) {
        if (
          algebraic(m.from) === pretty.from &&
          algebraic(m.to) === pretty.to &&
          (pretty.promotion ? m.promotion === pretty.promotion : true)
        ) {
          out.push(verbose ? this._makePretty(m, moves) : this._moveToSan(m, moves));
          this._makeMove(m);
          this._recordPosition();
          break;
        }
      }
    }
    return out;
  }

  // ---- Game state ----------------------------------------------------------
  isCheckmate() {
    return this.inCheck() && this._generateMoves({ legal: true }).length === 0;
  }

  isStalemate() {
    return !this.inCheck() && this._generateMoves({ legal: true }).length === 0;
  }

  isInsufficientMaterial() {
    const counts = { w: {}, b: {} };
    const bishops = [];
    let numPieces = 0;
    for (let i = SQUARES.a8; i <= SQUARES.h1; i++) {
      if (i & 0x88) {
        i += 7;
        continue;
      }
      const p = this.board[i];
      if (!p) continue;
      numPieces++;
      counts[p.color][p.type] = (counts[p.color][p.type] || 0) + 1;
      if (p.type === BISHOP) bishops.push((rank(i) + file(i)) % 2);
    }
    if (numPieces === 2) return true; // K vs K
    if (numPieces === 3) {
      // K+B vs K or K+N vs K
      if (
        (counts.w[BISHOP] || counts.b[BISHOP] || counts.w[KNIGHT] || counts.b[KNIGHT])
      ) {
        return true;
      }
    }
    // All bishops on the same colour (no pawns/rooks/queens/knights).
    if (
      numPieces > 2 &&
      bishops.length === numPieces - 2 &&
      !counts.w[PAWN] && !counts.b[PAWN] &&
      !counts.w[ROOK] && !counts.b[ROOK] &&
      !counts.w[QUEEN] && !counts.b[QUEEN] &&
      !counts.w[KNIGHT] && !counts.b[KNIGHT]
    ) {
      const allSame = bishops.every((b) => b === bishops[0]);
      if (allSame) return true;
    }
    return false;
  }

  _positionKey() {
    // FEN without the move clocks (repetition only cares about position + rights + ep).
    const f = this.fen().split(' ');
    return f.slice(0, 4).join(' ');
  }

  _recordPosition() {
    const key = this._positionKey();
    this.positionCounts[key] = (this.positionCounts[key] || 0) + 1;
  }

  _unrecordPosition() {
    const key = this._positionKey();
    if (this.positionCounts[key]) this.positionCounts[key]--;
  }

  isThreefoldRepetition() {
    return (this.positionCounts[this._positionKey()] || 0) >= 3;
  }

  isFiftyMoveDraw() {
    return this.halfMoves >= 100;
  }

  isDraw() {
    return (
      this.isStalemate() ||
      this.isInsufficientMaterial() ||
      this.isThreefoldRepetition() ||
      this.isFiftyMoveDraw()
    );
  }

  isGameOver() {
    return this.isCheckmate() || this.isStalemate() || this.isDraw();
  }

  // Convenience for callers that prefer a single status object.
  status() {
    if (this.isCheckmate()) {
      return { over: true, result: swapColor(this.turnColor), reason: 'checkmate' };
    }
    if (this.isStalemate()) return { over: true, result: 'draw', reason: 'stalemate' };
    if (this.isThreefoldRepetition()) {
      return { over: true, result: 'draw', reason: 'repetition' };
    }
    if (this.isInsufficientMaterial()) {
      return { over: true, result: 'draw', reason: 'insufficient material' };
    }
    if (this.isFiftyMoveDraw()) return { over: true, result: 'draw', reason: 'fifty-move rule' };
    return { over: false, check: this.inCheck() };
  }

  // ---- Perft (test helper) -------------------------------------------------
  perft(depth) {
    const moves = this._generateMoves({ legal: false });
    let nodes = 0;
    const us = this.turnColor;
    for (const m of moves) {
      this._makeMove(m);
      if (!this._kingAttacked(us)) {
        if (depth - 1 > 0) {
          nodes += this.perft(depth - 1);
        } else {
          nodes++;
        }
      }
      this._undoMove();
    }
    return nodes;
  }
}

export { SQUARES, algebraic };
export default Chess;
