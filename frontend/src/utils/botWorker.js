import { chooseBestMove } from './botEngine.js';

self.onmessage = (event) => {
  const { id, fen, level } = event.data;
  try {
    const move = chooseBestMove(fen, level);
    self.postMessage({ id, move });
  } catch (err) {
    self.postMessage({ id, move: null, error: err?.message || 'Bot error' });
  }
};
