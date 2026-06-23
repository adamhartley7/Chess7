// Chess7 — interactive chess board view.
// Renders a position, supports click-to-move and drag-and-drop, animates moves,
// draws highlights & arrows, and shows a promotion picker. Framework-free.

import { pieceSvg } from './pieces.js';
import { applyTheme } from './themes.js';

const FILES = 'abcdefgh';
const ANIM_MS = { off: 0, fast: 120, normal: 220, slow: 380 };

export class Board {
  constructor(container, opts = {}) {
    this.container = container;
    this.settings = opts.settings;
    this.orientation = opts.orientation || 'w';
    this.onMove = opts.onMove || (() => {}); // ({from,to,promotion}) => bool
    this.getLegalDests = opts.getLegalDests || (() => []); // (square) => [squares]
    this.interactive = opts.interactive !== false;

    this.selected = null;
    this.lastMove = null; // {from,to}
    this.checkSquare = null;
    this.position = {}; // square -> {type,color}
    this.dragging = null;
    this.arrows = [];
    this.pendingPromotion = null;

    this._build();
  }

  _build() {
    this.container.classList.add('chessboard');
    this.container.innerHTML = '';

    this.squaresLayer = document.createElement('div');
    this.squaresLayer.className = 'squares-layer';
    this.piecesLayer = document.createElement('div');
    this.piecesLayer.className = 'pieces-layer';
    this.overlay = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    this.overlay.setAttribute('class', 'arrow-layer');
    this.overlay.setAttribute('viewBox', '0 0 8 8');
    this.overlay.setAttribute('preserveAspectRatio', 'none');
    this.promoLayer = document.createElement('div');
    this.promoLayer.className = 'promo-layer';

    this.container.appendChild(this.squaresLayer);
    this.container.appendChild(this.overlay);
    this.container.appendChild(this.piecesLayer);
    this.container.appendChild(this.promoLayer);

    this._buildSquares();
    applyTheme(this.container, this.settings);

    // Pointer interactions on the board container.
    this.container.addEventListener('pointerdown', (e) => this._onPointerDown(e));
    window.addEventListener('pointermove', (e) => this._onPointerMove(e));
    window.addEventListener('pointerup', (e) => this._onPointerUp(e));
  }

  _buildSquares() {
    this.squaresLayer.innerHTML = '';
    for (let r = 0; r < 8; r++) {
      for (let f = 0; f < 8; f++) {
        const sq = document.createElement('div');
        const square = this._coords(r, f);
        const isLight = (r + f) % 2 === 0;
        sq.className = `square ${isLight ? 'light' : 'dark'}`;
        sq.dataset.square = square;
        // Coordinate labels.
        if (this.settings.showCoordinates) {
          if (f === 0) {
            const rl = document.createElement('span');
            rl.className = 'coord rank';
            rl.textContent = square[1];
            sq.appendChild(rl);
          }
          if (r === 7) {
            const fl = document.createElement('span');
            fl.className = 'coord file';
            fl.textContent = square[0];
            sq.appendChild(fl);
          }
        }
        this.squaresLayer.appendChild(sq);
      }
    }
  }

  // Visual (row,col from top-left) -> algebraic, honoring orientation.
  _coords(r, f) {
    if (this.orientation === 'w') {
      return FILES[f] + (8 - r);
    }
    return FILES[7 - f] + (r + 1);
  }

  // algebraic -> {row,col} in current orientation.
  _rc(square) {
    const file = FILES.indexOf(square[0]);
    const rank = parseInt(square[1], 10);
    if (this.orientation === 'w') {
      return { row: 8 - rank, col: file };
    }
    return { row: rank - 1, col: 7 - file };
  }

  setOrientation(o) {
    this.orientation = o;
    this._buildSquares();
    this.render(this.position, { instant: true });
    this._drawHighlights();
    this.drawArrows(this.arrows);
  }

  refreshSettings(settings) {
    this.settings = settings;
    applyTheme(this.container, settings);
    this._buildSquares();
    this.render(this.position, { instant: true });
    this._drawHighlights();
  }

  // position: map of square -> {type,color}; or pass a Chess board2d.
  setPositionFromGame(game, { lastMove = null, animate = true } = {}) {
    const pos = {};
    for (const row of game.board2d()) {
      for (const cell of row) {
        if (cell) pos[cell.square] = { type: cell.type, color: cell.color };
      }
    }
    this.lastMove = lastMove;
    this.checkSquare = null;
    if (game.inCheck()) {
      const color = game.turn();
      // find king square
      for (const [sq, p] of Object.entries(pos)) {
        if (p.type === 'k' && p.color === color) {
          this.checkSquare = sq;
          break;
        }
      }
    }
    this.render(pos, { instant: !animate });
    this._drawHighlights();
  }

  render(position, { instant = false } = {}) {
    const speed = this.settings.animationSpeed || 'normal';
    const dur = instant ? 0 : ANIM_MS[speed] ?? 220;
    const prev = this.position;
    this.position = { ...position };

    // Reconcile: reuse existing piece elements where possible for animation.
    const existing = {};
    this.piecesLayer.querySelectorAll('.piece').forEach((el) => {
      existing[el.dataset.square] = el;
    });

    // Detect single-piece moves to animate sliding.
    const newSquares = new Set(Object.keys(position));
    const oldSquares = new Set(Object.keys(prev));

    // Remove pieces no longer present (unless they moved — handled below).
    // First, compute simple from->to for animation when lastMove is set.
    const moveMap = {};
    if (!instant && this.lastMove) {
      moveMap[this.lastMove.from] = this.lastMove.to;
    }

    // Clear and rebuild, but animate the last move's piece if applicable.
    this.piecesLayer.innerHTML = '';
    for (const square of newSquares) {
      const p = position[square];
      const el = this._makePiece(square, p);
      this.piecesLayer.appendChild(el);
      // Animate the piece that just arrived via lastMove.
      if (dur > 0 && this.lastMove && this.lastMove.to === square && prev[this.lastMove.from]) {
        const fromRC = this._rc(this.lastMove.from);
        const toRC = this._rc(square);
        const dx = (fromRC.col - toRC.col) * 100;
        const dy = (fromRC.row - toRC.row) * 100;
        el.style.transition = 'none';
        el.style.transform = `translate(${dx}%, ${dy}%)`;
        requestAnimationFrame(() => {
          el.style.transition = `transform ${dur}ms cubic-bezier(.2,.9,.3,1)`;
          el.style.transform = 'translate(0,0)';
        });
      }
    }
  }

  _makePiece(square, p) {
    const { row, col } = this._rc(square);
    const el = document.createElement('div');
    el.className = `piece ${p.color}${p.type}`;
    el.dataset.square = square;
    el.style.left = col * 12.5 + '%';
    el.style.top = row * 12.5 + '%';
    el.innerHTML = pieceSvg(p.color, p.type, this.settings.pieceSet);
    return el;
  }

  _placePieceEl(el, square) {
    const { row, col } = this._rc(square);
    el.dataset.square = square;
    el.style.left = col * 12.5 + '%';
    el.style.top = row * 12.5 + '%';
  }

  // --- Highlights -----------------------------------------------------------
  _clearHints() {
    this.squaresLayer.querySelectorAll('.square').forEach((sq) => {
      sq.classList.remove('hint', 'hint-capture', 'selected', 'last-from', 'last-to', 'in-check');
    });
  }

  _drawHighlights() {
    this._clearHints();
    const map = {};
    this.squaresLayer.querySelectorAll('.square').forEach((sq) => {
      map[sq.dataset.square] = sq;
    });
    if (this.settings.highlightLast && this.lastMove) {
      map[this.lastMove.from]?.classList.add('last-from');
      map[this.lastMove.to]?.classList.add('last-to');
    }
    if (this.checkSquare) map[this.checkSquare]?.classList.add('in-check');
    if (this.selected) {
      map[this.selected]?.classList.add('selected');
      if (this.settings.highlightMoves) {
        for (const dest of this.getLegalDests(this.selected)) {
          const cell = map[dest];
          if (!cell) continue;
          cell.classList.add(this.position[dest] ? 'hint-capture' : 'hint');
        }
      }
    }
  }

  select(square) {
    this.selected = square;
    this._drawHighlights();
  }

  clearSelection() {
    this.selected = null;
    this._drawHighlights();
  }

  // --- Arrows (analysis/hints) ----------------------------------------------
  drawArrows(arrows) {
    this.arrows = arrows || [];
    this.overlay.innerHTML = '';
    const defs = document.createElementNS('http://www.w3.org/2000/svg', 'defs');
    this.overlay.appendChild(defs);
    let idn = 0;
    for (const a of this.arrows) {
      const from = this._rc(a.from);
      const to = this._rc(a.to);
      const x1 = from.col + 0.5;
      const y1 = from.row + 0.5;
      const x2 = to.col + 0.5;
      const y2 = to.row + 0.5;
      const color = a.color || 'rgba(255,170,0,.8)';
      const markerId = `ah${idn++}`;
      const marker = document.createElementNS('http://www.w3.org/2000/svg', 'marker');
      marker.setAttribute('id', markerId);
      marker.setAttribute('markerWidth', '3');
      marker.setAttribute('markerHeight', '3');
      marker.setAttribute('refX', '1.6');
      marker.setAttribute('refY', '1.5');
      marker.setAttribute('orient', 'auto');
      marker.innerHTML = `<path d="M0,0 L3,1.5 L0,3 z" fill="${color}"/>`;
      defs.appendChild(marker);

      // shorten the line so the arrowhead sits on the target square
      const dx = x2 - x1;
      const dy = y2 - y1;
      const len = Math.hypot(dx, dy) || 1;
      const shrink = 0.32;
      const ex = x2 - (dx / len) * shrink;
      const ey = y2 - (dy / len) * shrink;
      const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      line.setAttribute('x1', x1);
      line.setAttribute('y1', y1);
      line.setAttribute('x2', ex);
      line.setAttribute('y2', ey);
      line.setAttribute('stroke', color);
      line.setAttribute('stroke-width', '0.16');
      line.setAttribute('stroke-linecap', 'round');
      line.setAttribute('marker-end', `url(#${markerId})`);
      line.setAttribute('opacity', '0.9');
      this.overlay.appendChild(line);
    }
  }

  clearArrows() {
    this.drawArrows([]);
  }

  // --- Pointer / interaction ------------------------------------------------
  _squareFromEvent(e) {
    const rect = this.container.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    if (x < 0 || y < 0 || x > rect.width || y > rect.height) return null;
    const col = Math.floor((x / rect.width) * 8);
    const row = Math.floor((y / rect.height) * 8);
    return this._coords(row, col);
  }

  _onPointerDown(e) {
    if (!this.interactive || this.pendingPromotion) return;
    const square = this._squareFromEvent(e);
    if (!square) return;
    const piece = this.position[square];

    if (this.selected && this.selected !== square) {
      // Attempt a move from selected to clicked square.
      const dests = this.getLegalDests(this.selected);
      if (dests.includes(square)) {
        this._tryMove(this.selected, square);
        return;
      }
    }

    if (piece) {
      this.select(square);
      // Begin drag.
      const el = this.piecesLayer.querySelector(`.piece[data-square="${square}"]`);
      if (el) {
        this.dragging = { square, el, startX: e.clientX, startY: e.clientY, moved: false };
        el.classList.add('dragging');
        this._moveDragEl(e);
      }
      e.preventDefault();
    } else {
      this.clearSelection();
    }
  }

  _onPointerMove(e) {
    if (!this.dragging) return;
    this.dragging.moved = true;
    this._moveDragEl(e);
  }

  _moveDragEl(e) {
    const rect = this.container.getBoundingClientRect();
    const size = rect.width / 8;
    const x = e.clientX - rect.left - size / 2;
    const y = e.clientY - rect.top - size / 2;
    const el = this.dragging.el;
    el.style.left = '0%';
    el.style.top = '0%';
    el.style.transform = `translate(${x}px, ${y}px)`;
    el.style.transition = 'none';
    el.style.zIndex = 30;
  }

  _onPointerUp(e) {
    if (!this.dragging) return;
    const drag = this.dragging;
    this.dragging = null;
    drag.el.classList.remove('dragging');
    drag.el.style.zIndex = '';
    drag.el.style.transform = '';

    const target = this._squareFromEvent(e);
    if (drag.moved && target && target !== drag.square) {
      const dests = this.getLegalDests(drag.square);
      if (dests.includes(target)) {
        this._tryMove(drag.square, target);
        return;
      }
      // snap back
      this._placePieceEl(drag.el, drag.square);
    } else {
      this._placePieceEl(drag.el, drag.square);
    }
    this._drawHighlights();
  }

  async _tryMove(from, to) {
    // Promotion?
    const piece = this.position[from];
    const toRank = to[1];
    if (piece && piece.type === 'p' && (toRank === '8' || toRank === '1')) {
      const promo = await this._askPromotion(piece.color, to);
      if (!promo) {
        this.clearSelection();
        this.render(this.position, { instant: true });
        return;
      }
      this.clearSelection();
      this.onMove({ from, to, promotion: promo });
      return;
    }
    this.clearSelection();
    this.onMove({ from, to });
  }

  _askPromotion(color, square) {
    return new Promise((resolve) => {
      this.pendingPromotion = true;
      const { col } = this._rc(square);
      const fromTop = this._rc(square).row === 0;
      this.promoLayer.innerHTML = '';
      const box = document.createElement('div');
      box.className = 'promo-box';
      box.style.left = col * 12.5 + '%';
      box.style[fromTop ? 'top' : 'bottom'] = '0';
      ['q', 'n', 'r', 'b'].forEach((t) => {
        const opt = document.createElement('div');
        opt.className = 'promo-opt';
        opt.innerHTML = pieceSvg(color, t, this.settings.pieceSet);
        opt.addEventListener('pointerdown', (ev) => {
          ev.stopPropagation();
          cleanup();
          resolve(t);
        });
        box.appendChild(opt);
      });
      const cancel = document.createElement('div');
      cancel.className = 'promo-cancel';
      cancel.textContent = '✕';
      cancel.addEventListener('pointerdown', (ev) => {
        ev.stopPropagation();
        cleanup();
        resolve(null);
      });
      box.appendChild(cancel);
      this.promoLayer.appendChild(box);
      this.promoLayer.classList.add('active');

      const cleanup = () => {
        this.pendingPromotion = false;
        this.promoLayer.classList.remove('active');
        this.promoLayer.innerHTML = '';
      };
    });
  }

  setInteractive(v) {
    this.interactive = v;
  }

  // Brief shake on the king when an illegal move into check is attempted, etc.
  shakeCheck() {
    if (!this.checkSquare) return;
    const cell = this.squaresLayer.querySelector(`.square[data-square="${this.checkSquare}"]`);
    if (cell) {
      cell.classList.remove('shake');
      void cell.offsetWidth;
      cell.classList.add('shake');
    }
  }
}
