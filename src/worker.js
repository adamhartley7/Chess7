/*
 * worker.js — runs the chess AI off the main thread so the board stays smooth.
 */
/* global importScripts, self */
importScripts('chess.js', 'ai.js');

self.onmessage = function (e) {
  const { id, fen, depth, skill } = e.data;
  try {
    const game = new self.Chess7Engine.Chess(fen);
    const r = self.Chess7AI.bestMove(game, { depth, skill });
    const m = r.move;
    self.postMessage({
      id,
      move: m ? { from: m.from, to: m.to, promo: m.promo || null } : null,
      score: r.score, nodes: r.nodes, ms: r.ms
    });
  } catch (err) {
    self.postMessage({ id, error: String(err) });
  }
};
