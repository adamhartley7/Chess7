/* engine-worker.js — runs the chess AI off the main thread so the UI stays buttery smooth. */
importScripts('chess.js', 'ai.js');

self.onmessage = function (e) {
  const { id, cmd, fen, level, depth } = e.data;
  try {
    if (cmd === 'bestmove') {
      const move = self.ChessAI.bestMove(fen, level);
      self.postMessage({ id, cmd, move });
    } else if (cmd === 'analyze') {
      const res = self.ChessAI.analyze(fen, depth || 3);
      self.postMessage({ id, cmd, result: res });
    }
  } catch (err) {
    self.postMessage({ id, cmd, error: String(err && err.message || err) });
  }
};
