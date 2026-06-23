/*
 * ui.js — the interactive chessboard view for Chess7.
 * Renders squares + pieces, handles click and drag moves, animates moves with
 * a FLIP transition, draws highlights/hints, and pops a promotion picker.
 * Game *state* lives elsewhere; this view asks for it via callbacks.
 */
(function (root) {
  'use strict';

  const { GLYPH, idxToAlg } = Object.assign({}, root.Chess7Themes, root.Chess7Engine);
  const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];

  class Board {
    /**
     * @param {HTMLElement} host container element
     * @param {object} opts { getGame, canMove, onMove, settings, onSquareInfo }
     */
    constructor(host, opts) {
      this.host = host;
      this.opts = opts;
      this.orientation = 'w';
      this.selected = null;
      this.legalTargets = [];
      this.lastMove = null;       // {from,to}
      this.checkSq = null;
      this.dragEl = null;
      this._build();
    }

    get settings() { return this.opts.settings; }

    _build() {
      this.host.innerHTML = '';
      this.host.classList.add('c7-board');
      this.squares = [];
      this.frag = document.createElement('div');
      this.frag.className = 'c7-grid';
      for (let i = 0; i < 64; i++) {
        const sqEl = document.createElement('div');
        sqEl.className = 'c7-sq';
        sqEl.dataset.idx = i;
        this.frag.appendChild(sqEl);
        this.squares.push(sqEl);
      }
      this.host.appendChild(this.frag);
      this.coordLayer = document.createElement('div');
      this.coordLayer.className = 'c7-coords';
      this.host.appendChild(this.coordLayer);

      this.frag.addEventListener('click', (e) => this._onClick(e));
      this.frag.addEventListener('pointerdown', (e) => this._onPointerDown(e));
    }

    setOrientation(o) { this.orientation = o; this.render(); }
    flip() { this.setOrientation(this.orientation === 'w' ? 'b' : 'w'); }

    // Map a board index to a grid cell index based on orientation.
    _cell(idx) {
      if (this.orientation === 'w') return idx;
      return 63 - idx;
    }
    _idxFromCell(cell) {
      return this.orientation === 'w' ? cell : 63 - cell;
    }

    render() {
      const game = this.opts.getGame();
      const board = game.board;
      // reset squares
      for (let cell = 0; cell < 64; cell++) {
        const idx = this._idxFromCell(cell);
        const el = this.squares[cell];
        const f = idx % 8, r = (idx / 8) | 0;
        el.className = 'c7-sq ' + (((f + r) % 2 === 0) ? 'light' : 'dark');
        el.innerHTML = '';
        el.dataset.idx = idx;
        const p = board[idx];
        if (p) el.appendChild(this._pieceEl(p));
      }
      this._decorate();
      this._coords();
    }

    _pieceEl(p) {
      const el = document.createElement('div');
      const white = p === p.toUpperCase();
      el.className = 'c7-piece ' + (white ? 'w' : 'b') + ' ps-' + (this.settings.pieceStyle || 'classic');
      el.textContent = GLYPH[p.toLowerCase()];
      el.dataset.piece = p;
      return el;
    }

    _decorate() {
      const s = this.settings;
      // last move
      if (s.showLast && this.lastMove) {
        this._mark(this.lastMove.from, 'lastmove');
        this._mark(this.lastMove.to, 'lastmove');
      }
      // check
      if (this.checkSq != null) this._mark(this.checkSq, 'incheck');
      // selection + hints
      if (this.selected != null) {
        this._mark(this.selected, 'selected');
        if (s.showHints) {
          const game = this.opts.getGame();
          for (const m of game.movesFrom(this.selected)) {
            const cell = this._cell(m.to);
            const el = this.squares[cell];
            const dot = document.createElement('div');
            dot.className = game.board[m.to] || m.flag === 'ep' ? 'c7-hint cap' : 'c7-hint';
            el.appendChild(dot);
          }
        }
      }
    }

    _mark(idx, cls) {
      const el = this.squares[this._cell(idx)];
      if (el) el.classList.add(cls);
    }

    _coords() {
      this.coordLayer.innerHTML = '';
      if (!this.settings.showCoords) return;
      for (let i = 0; i < 8; i++) {
        const file = document.createElement('span');
        file.className = 'c7-coord file';
        file.style.left = (i * 12.5 + 10.4) + '%';
        file.textContent = this.orientation === 'w' ? FILES[i] : FILES[7 - i];
        this.coordLayer.appendChild(file);
        const rank = document.createElement('span');
        rank.className = 'c7-coord rank';
        rank.style.top = (i * 12.5 + 1.5) + '%';
        rank.textContent = this.orientation === 'w' ? (8 - i) : (i + 1);
        this.coordLayer.appendChild(rank);
      }
    }

    // Called by the app after a move is made on the game state.
    applyMove(move, opts = {}) {
      this.lastMove = { from: move.from, to: move.to };
      const game = this.opts.getGame();
      this.checkSq = game.inCheck() ? game.kingIndex(game.turn) : null;
      this.selected = null;
      const animate = this.settings.animate && !opts.instant;
      if (animate) this._flip(move);
      else this.render();
    }

    // FLIP animation: render the new position, then offset the moved piece(s)
    // back to their origin and transition to zero.
    _flip(move) {
      const prevHost = this.host;
      this.render();
      const size = this.frag.clientWidth / 8;
      const movers = [[move.from, move.to]];
      if (move.flag === 'castleK') {
        const r = (move.to / 8) | 0;
        movers.push([r * 8 + 7, r * 8 + 5]);
      } else if (move.flag === 'castleQ') {
        const r = (move.to / 8) | 0;
        movers.push([r * 8 + 0, r * 8 + 3]);
      }
      for (const [from, to] of movers) {
        const cell = this._cell(to);
        const pieceEl = this.squares[cell].querySelector('.c7-piece');
        if (!pieceEl) continue;
        const dFile = (from % 8) - (to % 8);
        const dRank = ((from / 8) | 0) - ((to / 8) | 0);
        let dx = dFile * size, dy = dRank * size;
        if (this.orientation === 'b') { dx = -dx; dy = -dy; }
        pieceEl.style.transition = 'none';
        pieceEl.style.transform = `translate(${dx}px, ${dy}px)`;
        pieceEl.classList.add('moving');
        // force reflow then animate to home
        void pieceEl.offsetWidth;
        requestAnimationFrame(() => {
          const ms = this.settings.animSpeed || 180;
          pieceEl.style.transition = `transform ${ms}ms cubic-bezier(.2,.9,.3,1)`;
          pieceEl.style.transform = 'translate(0,0)';
          setTimeout(() => { pieceEl.style.transition = ''; pieceEl.classList.remove('moving'); }, ms + 30);
        });
      }
    }

    clearSelection() { this.selected = null; this.render(); }

    _onClick(e) {
      const sqEl = e.target.closest('.c7-sq');
      if (!sqEl) return;
      const idx = +sqEl.dataset.idx;
      this._handleSquare(idx);
    }

    _handleSquare(idx) {
      if (!this.opts.canMove()) return;
      const game = this.opts.getGame();
      const piece = game.board[idx];
      if (this.selected == null) {
        if (piece && this._isOwn(piece, game)) {
          this.selected = idx;
          root.Chess7Sound && Chess7Sound.play('select');
          this.render();
        }
        return;
      }
      if (idx === this.selected) { this.clearSelection(); return; }
      // try the move
      const legal = game.movesFrom(this.selected).filter(m => m.to === idx);
      if (legal.length === 0) {
        // reselect if clicking own piece
        if (piece && this._isOwn(piece, game)) { this.selected = idx; this.render(); }
        else { this.clearSelection(); }
        return;
      }
      this._commit(this.selected, idx, legal);
    }

    _commit(from, to, legal) {
      const needPromo = legal.some(m => m.promo);
      if (needPromo) {
        this._promoPicker(from, to, (choice) => {
          this.selected = null;
          this.opts.onMove(from, to, choice);
        });
      } else {
        this.selected = null;
        this.opts.onMove(from, to, null);
      }
    }

    _isOwn(piece, game) {
      const white = piece === piece.toUpperCase();
      return (white && game.turn === 'w') || (!white && game.turn === 'b');
    }

    // ---- drag support ----
    _onPointerDown(e) {
      if (e.button !== 0) return;
      const sqEl = e.target.closest('.c7-sq');
      if (!sqEl) return;
      const idx = +sqEl.dataset.idx;
      const game = this.opts.getGame();
      const piece = game.board[idx];
      if (!this.opts.canMove() || !piece || !this._isOwn(piece, game)) return;
      const pieceEl = sqEl.querySelector('.c7-piece');
      if (!pieceEl) return;

      this.selected = idx;
      this.render();
      const ghost = this.squares[this._cell(idx)].querySelector('.c7-piece');
      if (!ghost) return;

      const rect = this.frag.getBoundingClientRect();
      const size = rect.width / 8;
      let moved = false;
      ghost.classList.add('dragging');

      const move = (ev) => {
        moved = true;
        const x = ev.clientX - rect.left - size / 2;
        const y = ev.clientY - rect.top - size / 2;
        ghost.style.transform = `translate(${x - (this._cell(idx) % 8) * size}px, ${y - ((this._cell(idx) / 8 | 0)) * size}px)`;
        ghost.style.zIndex = 50;
      };
      const up = (ev) => {
        document.removeEventListener('pointermove', move);
        document.removeEventListener('pointerup', up);
        ghost.classList.remove('dragging');
        ghost.style.transform = '';
        ghost.style.zIndex = '';
        const overEl = document.elementFromPoint(ev.clientX, ev.clientY);
        const overSq = overEl && overEl.closest('.c7-sq');
        if (!moved) { return; } // treat as click (handled separately)
        if (overSq) {
          const target = +overSq.dataset.idx;
          const legal = game.movesFrom(idx).filter(m => m.to === target);
          if (legal.length) { this._commit(idx, target, legal); return; }
        }
        this.clearSelection();
      };
      document.addEventListener('pointermove', move);
      document.addEventListener('pointerup', up);
    }

    _promoPicker(from, to, cb) {
      const game = this.opts.getGame();
      const white = game.turn === 'w';
      const overlay = document.createElement('div');
      overlay.className = 'c7-promo-overlay';
      const box = document.createElement('div');
      box.className = 'c7-promo';
      box.innerHTML = '<div class="c7-promo-title">Promote to</div>';
      const row = document.createElement('div');
      row.className = 'c7-promo-row';
      for (const pc of ['q', 'r', 'b', 'n']) {
        const b = document.createElement('button');
        b.className = 'c7-promo-btn c7-piece ' + (white ? 'w' : 'b') + ' ps-' + (this.settings.pieceStyle || 'classic');
        b.textContent = GLYPH[pc];
        b.onclick = () => { overlay.remove(); cb(pc); };
        row.appendChild(b);
      }
      box.appendChild(row);
      overlay.appendChild(box);
      overlay.onclick = (e) => { if (e.target === overlay) { overlay.remove(); this.clearSelection(); } };
      this.host.appendChild(overlay);
    }

    // visual nudge for an illegal action
    shake() {
      this.host.classList.remove('c7-shake');
      void this.host.offsetWidth;
      this.host.classList.add('c7-shake');
    }

    // briefly glow a square (used for hints)
    pulse(idx, cls = 'pulse') {
      const el = this.squares[this._cell(idx)];
      if (!el) return;
      el.classList.add(cls);
      setTimeout(() => el.classList.remove(cls), 1400);
    }
  }

  root.Chess7Board = Board;
})(typeof window !== 'undefined' ? window : globalThis);
