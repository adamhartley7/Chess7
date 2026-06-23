/*
 * chess.js — a small, self-contained chess engine.
 * Board is an array of 64 squares, index 0 = a8 .. 63 = h1.
 * Pieces: uppercase = white (PNBRQK), lowercase = black (pnbrqk), null = empty.
 *
 * Supports: legal move generation, castling, en passant, promotion,
 * check / checkmate / stalemate / draw detection, FEN in/out, SAN.
 */
(function (root) {
  'use strict';

  const WHITE = 'w', BLACK = 'b';
  const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

  // Square <-> coordinate helpers (0 = a8, 63 = h1)
  function fileOf(sq) { return sq & 7; }
  function rankOf(sq) { return sq >> 3; }
  function sqName(sq) { return 'abcdefgh'[fileOf(sq)] + (8 - rankOf(sq)); }
  function nameToSq(name) {
    const f = 'abcdefgh'.indexOf(name[0]);
    const r = 8 - parseInt(name[1], 10);
    return r * 8 + f;
  }
  function colorOf(p) { return p === p.toUpperCase() ? WHITE : BLACK; }
  function onBoard(f, r) { return f >= 0 && f < 8 && r >= 0 && r < 8; }

  const KNIGHT_D = [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]];
  const KING_D = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
  const BISHOP_D = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
  const ROOK_D = [[1, 0], [-1, 0], [0, 1], [0, -1]];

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
          if (/\d/.test(ch)) { f += parseInt(ch, 10); }
          else { board[r * 8 + f] = ch; f++; }
        }
      }
      this.board = board;
      this.turn = parts[1] || 'w';
      this.castling = parts[2] || '-';
      this.ep = (parts[3] && parts[3] !== '-') ? nameToSq(parts[3]) : null;
      this.halfmove = parseInt(parts[4] || '0', 10);
      this.fullmove = parseInt(parts[5] || '1', 10);
      this.history = [];
      return this;
    }

    fen() {
      let rows = [];
      for (let r = 0; r < 8; r++) {
        let row = '', empty = 0;
        for (let f = 0; f < 8; f++) {
          const p = this.board[r * 8 + f];
          if (!p) { empty++; }
          else { if (empty) { row += empty; empty = 0; } row += p; }
        }
        if (empty) row += empty;
        rows.push(row);
      }
      return [
        rows.join('/'),
        this.turn,
        this.castling || '-',
        this.ep != null ? sqName(this.ep) : '-',
        this.halfmove,
        this.fullmove
      ].join(' ');
    }

    clone() { return new Chess(this.fen()); }

    pieceAt(sq) { return this.board[sq]; }

    kingSquare(color) {
      const k = color === WHITE ? 'K' : 'k';
      for (let i = 0; i < 64; i++) if (this.board[i] === k) return i;
      return -1;
    }

    // Is square `sq` attacked by `color`?
    isAttacked(sq, color) {
      const f0 = fileOf(sq), r0 = rankOf(sq);
      // pawns
      const pawn = color === WHITE ? 'P' : 'p';
      const pawnDir = color === WHITE ? 1 : -1; // attackers sit one rank "behind" target
      for (const df of [-1, 1]) {
        const f = f0 + df, r = r0 + pawnDir;
        if (onBoard(f, r) && this.board[r * 8 + f] === pawn) return true;
      }
      // knights
      const kn = color === WHITE ? 'N' : 'n';
      for (const [df, dr] of KNIGHT_D) {
        const f = f0 + df, r = r0 + dr;
        if (onBoard(f, r) && this.board[r * 8 + f] === kn) return true;
      }
      // king
      const kg = color === WHITE ? 'K' : 'k';
      for (const [df, dr] of KING_D) {
        const f = f0 + df, r = r0 + dr;
        if (onBoard(f, r) && this.board[r * 8 + f] === kg) return true;
      }
      // sliders: bishop/queen on diagonals
      const bishop = color === WHITE ? 'B' : 'b';
      const queen = color === WHITE ? 'Q' : 'q';
      const rook = color === WHITE ? 'R' : 'r';
      for (const [df, dr] of BISHOP_D) {
        let f = f0 + df, r = r0 + dr;
        while (onBoard(f, r)) {
          const p = this.board[r * 8 + f];
          if (p) { if (p === bishop || p === queen) return true; break; }
          f += df; r += dr;
        }
      }
      for (const [df, dr] of ROOK_D) {
        let f = f0 + df, r = r0 + dr;
        while (onBoard(f, r)) {
          const p = this.board[r * 8 + f];
          if (p) { if (p === rook || p === queen) return true; break; }
          f += df; r += dr;
        }
      }
      return false;
    }

    inCheck(color) {
      color = color || this.turn;
      const ks = this.kingSquare(color);
      if (ks < 0) return false;
      return this.isAttacked(ks, color === WHITE ? BLACK : WHITE);
    }

    // Generate pseudo-legal moves for the side to move.
    _pseudoMoves() {
      const moves = [];
      const us = this.turn;
      const them = us === WHITE ? BLACK : WHITE;
      for (let sq = 0; sq < 64; sq++) {
        const p = this.board[sq];
        if (!p || colorOf(p) !== us) continue;
        const type = p.toUpperCase();
        const f0 = fileOf(sq), r0 = rankOf(sq);

        if (type === 'P') {
          const dir = us === WHITE ? -1 : 1; // white moves up (toward rank 8 -> lower index)
          const startRank = us === WHITE ? 6 : 1;
          const promoRank = us === WHITE ? 0 : 7;
          // forward 1
          let r = r0 + dir;
          if (onBoard(f0, r) && !this.board[r * 8 + f0]) {
            this._addPawn(moves, sq, r * 8 + f0, promoRank, r);
            // forward 2
            if (r0 === startRank) {
              const r2 = r0 + 2 * dir;
              if (!this.board[r2 * 8 + f0]) moves.push({ from: sq, to: r2 * 8 + f0, flags: 'b' });
            }
          }
          // captures
          for (const df of [-1, 1]) {
            const f = f0 + df; r = r0 + dir;
            if (!onBoard(f, r)) continue;
            const to = r * 8 + f;
            const tp = this.board[to];
            if (tp && colorOf(tp) === them) this._addPawn(moves, sq, to, promoRank, r, true);
            else if (to === this.ep) moves.push({ from: sq, to, flags: 'e' });
          }
        } else if (type === 'N') {
          for (const [df, dr] of KNIGHT_D) {
            const f = f0 + df, r = r0 + dr;
            if (!onBoard(f, r)) continue;
            const to = r * 8 + f, tp = this.board[to];
            if (!tp || colorOf(tp) === them) moves.push({ from: sq, to, flags: tp ? 'c' : 'n' });
          }
        } else if (type === 'K') {
          for (const [df, dr] of KING_D) {
            const f = f0 + df, r = r0 + dr;
            if (!onBoard(f, r)) continue;
            const to = r * 8 + f, tp = this.board[to];
            if (!tp || colorOf(tp) === them) moves.push({ from: sq, to, flags: tp ? 'c' : 'n' });
          }
          this._addCastling(moves, us, sq);
        } else {
          const dirs = type === 'B' ? BISHOP_D : type === 'R' ? ROOK_D : BISHOP_D.concat(ROOK_D);
          for (const [df, dr] of dirs) {
            let f = f0 + df, r = r0 + dr;
            while (onBoard(f, r)) {
              const to = r * 8 + f, tp = this.board[to];
              if (!tp) moves.push({ from: sq, to, flags: 'n' });
              else { if (colorOf(tp) === them) moves.push({ from: sq, to, flags: 'c' }); break; }
              f += df; r += dr;
            }
          }
        }
      }
      return moves;
    }

    _addPawn(moves, from, to, promoRank, r, isCap) {
      if (r === promoRank) {
        for (const pr of ['q', 'r', 'b', 'n']) moves.push({ from, to, flags: isCap ? 'cp' : 'p', promo: pr });
      } else {
        moves.push({ from, to, flags: isCap ? 'c' : 'n' });
      }
    }

    _addCastling(moves, us, sq) {
      const rights = this.castling;
      const enemy = us === WHITE ? BLACK : WHITE;
      if (us === WHITE && sq === 60) {
        if (rights.includes('K') && !this.board[61] && !this.board[62] &&
            !this.isAttacked(60, enemy) && !this.isAttacked(61, enemy) && !this.isAttacked(62, enemy))
          moves.push({ from: 60, to: 62, flags: 'k' });
        if (rights.includes('Q') && !this.board[59] && !this.board[58] && !this.board[57] &&
            !this.isAttacked(60, enemy) && !this.isAttacked(59, enemy) && !this.isAttacked(58, enemy))
          moves.push({ from: 60, to: 58, flags: 'q' });
      } else if (us === BLACK && sq === 4) {
        if (rights.includes('k') && !this.board[5] && !this.board[6] &&
            !this.isAttacked(4, enemy) && !this.isAttacked(5, enemy) && !this.isAttacked(6, enemy))
          moves.push({ from: 4, to: 6, flags: 'k' });
        if (rights.includes('q') && !this.board[3] && !this.board[2] && !this.board[1] &&
            !this.isAttacked(4, enemy) && !this.isAttacked(3, enemy) && !this.isAttacked(2, enemy))
          moves.push({ from: 4, to: 2, flags: 'q' });
      }
    }

    // Fully legal moves.
    moves(opts) {
      opts = opts || {};
      const pseudo = this._pseudoMoves();
      const legal = [];
      for (const m of pseudo) {
        this._make(m);
        if (!this.inCheck(this.turn === WHITE ? BLACK : WHITE)) legal.push(m);
        this._unmake();
      }
      if (opts.square != null) {
        const from = typeof opts.square === 'string' ? nameToSq(opts.square) : opts.square;
        return legal.filter(m => m.from === from);
      }
      return legal;
    }

    movesVerbose() {
      return this.moves().map(m => ({
        from: sqName(m.from), to: sqName(m.to), promo: m.promo || null,
        san: this.toSan(m), flags: m.flags, _raw: m
      }));
    }

    // Apply a move (no legality check). Saves undo info.
    _make(m) {
      const undo = {
        m, captured: null, capSq: null,
        castling: this.castling, ep: this.ep,
        halfmove: this.halfmove, fullmove: this.fullmove, turn: this.turn
      };
      const piece = this.board[m.from];
      const us = this.turn;
      const them = us === WHITE ? BLACK : WHITE;

      // en passant capture
      if (m.flags === 'e') {
        const capSq = m.to + (us === WHITE ? 8 : -8);
        undo.captured = this.board[capSq];
        undo.capSq = capSq;
        this.board[capSq] = null;
      } else if (this.board[m.to]) {
        undo.captured = this.board[m.to];
        undo.capSq = m.to;
      }

      // move piece
      this.board[m.to] = m.promo ? (us === WHITE ? m.promo.toUpperCase() : m.promo) : piece;
      this.board[m.from] = null;

      // castling rook move
      if (m.flags === 'k') {
        if (us === WHITE) { this.board[61] = 'R'; this.board[63] = null; }
        else { this.board[5] = 'r'; this.board[7] = null; }
      } else if (m.flags === 'q') {
        if (us === WHITE) { this.board[59] = 'R'; this.board[56] = null; }
        else { this.board[3] = 'r'; this.board[0] = null; }
      }

      // update castling rights
      let c = this.castling;
      const pt = piece.toUpperCase();
      if (pt === 'K') c = us === WHITE ? c.replace(/[KQ]/g, '') : c.replace(/[kq]/g, '');
      if (m.from === 56 || m.to === 56) c = c.replace('Q', '');
      if (m.from === 63 || m.to === 63) c = c.replace('K', '');
      if (m.from === 0 || m.to === 0) c = c.replace('q', '');
      if (m.from === 7 || m.to === 7) c = c.replace('k', '');
      this.castling = c || '-';

      // en passant square
      if (m.flags === 'b') this.ep = (m.from + m.to) / 2;
      else this.ep = null;

      // clocks
      if (pt === 'P' || undo.captured) this.halfmove = 0; else this.halfmove++;
      if (us === BLACK) this.fullmove++;
      this.turn = them;
      this.history.push(undo);
    }

    _unmake() {
      const undo = this.history.pop();
      if (!undo) return;
      const m = undo.m;
      this.turn = undo.turn;
      this.castling = undo.castling;
      this.ep = undo.ep;
      this.halfmove = undo.halfmove;
      this.fullmove = undo.fullmove;
      const us = this.turn;

      // restore moved piece (undo promotion)
      const moved = this.board[m.to];
      this.board[m.from] = m.promo ? (us === WHITE ? 'P' : 'p') : moved;
      this.board[m.to] = null;

      // restore captured
      if (undo.captured) this.board[undo.capSq] = undo.captured;

      // restore castling rook
      if (m.flags === 'k') {
        if (us === WHITE) { this.board[63] = 'R'; this.board[61] = null; }
        else { this.board[7] = 'r'; this.board[5] = null; }
      } else if (m.flags === 'q') {
        if (us === WHITE) { this.board[56] = 'R'; this.board[59] = null; }
        else { this.board[0] = 'r'; this.board[3] = null; }
      }
    }

    // Public move: accepts {from,to,promo} as names or a SAN string.
    move(arg) {
      let target = null;
      const legal = this.moves();
      if (typeof arg === 'string') {
        for (const m of legal) if (this.toSan(m) === arg || this.toSan(m).replace(/[+#]/, '') === arg.replace(/[+#]/, '')) { target = m; break; }
      } else {
        const from = typeof arg.from === 'string' ? nameToSq(arg.from) : arg.from;
        const to = typeof arg.to === 'string' ? nameToSq(arg.to) : arg.to;
        for (const m of legal) {
          if (m.from === from && m.to === to && (!m.promo || !arg.promo || m.promo === arg.promo)) { target = m; break; }
        }
      }
      if (!target) return null;
      const san = this.toSan(target);
      this._make(target);
      return { from: sqName(target.from), to: sqName(target.to), promo: target.promo || null, san, flags: target.flags };
    }

    undo() {
      if (!this.history.length) return;
      this._unmake();
    }

    toSan(m) {
      if (m.flags === 'k') return this._suffix('O-O', m);
      if (m.flags === 'q') return this._suffix('O-O-O', m);
      const piece = this.board[m.from];
      const pt = piece.toUpperCase();
      let san = '';
      const isCap = m.flags === 'c' || m.flags === 'cp' || m.flags === 'e';
      if (pt === 'P') {
        if (isCap) san += 'abcdefgh'[fileOf(m.from)] + 'x';
        san += sqName(m.to);
        if (m.promo) san += '=' + m.promo.toUpperCase();
      } else {
        san += pt;
        // disambiguation
        const others = this.moves().filter(x =>
          x.to === m.to && x.from !== m.from && this.board[x.from] && this.board[x.from].toUpperCase() === pt);
        if (others.length) {
          const sameFile = others.some(o => fileOf(o.from) === fileOf(m.from));
          const sameRank = others.some(o => rankOf(o.from) === rankOf(m.from));
          if (!sameFile) san += 'abcdefgh'[fileOf(m.from)];
          else if (!sameRank) san += (8 - rankOf(m.from));
          else san += sqName(m.from);
        }
        if (isCap) san += 'x';
        san += sqName(m.to);
      }
      return this._suffix(san, m);
    }

    _suffix(san, m) {
      this._make(m);
      if (this.inCheck(this.turn)) san += this.moves().length ? '+' : '#';
      this._unmake();
      return san;
    }

    isCheckmate() { return this.inCheck() && this.moves().length === 0; }
    isStalemate() { return !this.inCheck() && this.moves().length === 0; }
    isInsufficientMaterial() {
      const pieces = this.board.filter(Boolean).map(p => p.toUpperCase());
      const nonKings = pieces.filter(p => p !== 'K');
      if (nonKings.length === 0) return true;
      if (nonKings.length === 1 && (nonKings[0] === 'N' || nonKings[0] === 'B')) return true;
      if (nonKings.every(p => p === 'B')) {
        // all bishops same color = draw (rough)
        return true;
      }
      return false;
    }
    isDraw() {
      return this.isStalemate() || this.halfmove >= 100 || this.isInsufficientMaterial();
    }
    isGameOver() { return this.isCheckmate() || this.isDraw(); }

    result() {
      if (this.isCheckmate()) return this.turn === WHITE ? '0-1' : '1-0';
      if (this.isDraw()) return '1/2-1/2';
      return null;
    }
  }

  Chess.WHITE = WHITE;
  Chess.BLACK = BLACK;
  Chess.START_FEN = START_FEN;
  Chess.sqName = sqName;
  Chess.nameToSq = nameToSq;
  Chess.fileOf = fileOf;
  Chess.rankOf = rankOf;
  Chess.colorOf = colorOf;

  root.Chess = Chess;
})(typeof window !== 'undefined' ? window : globalThis);
