import { Chess } from 'chess.js';

const PIECE_VALUE = {
  p: 100,
  n: 325,
  b: 340,
  r: 500,
  q: 925,
  k: 20000,
};

// Piece-square tables from White's perspective (index 0 = a8, index 63 = h1)
const PST_PAWN_MG = [
   0,  0,  0,  0,  0,  0,  0,  0,
  50, 50, 50, 50, 50, 50, 50, 50,
  12, 14, 24, 34, 34, 24, 14, 12,
   6,  8, 14, 28, 28, 14,  8,  6,
   2,  4,  8, 24, 24,  8,  4,  2,
   6, -4,-10,  2,  2,-10, -4,  6,
   6, 12, 10,-22,-22, 10, 12,  6,
   0,  0,  0,  0,  0,  0,  0,  0,
];

const PST_PAWN_EG = [
   0,  0,  0,  0,  0,  0,  0,  0,
  85, 85, 85, 85, 85, 85, 85, 85,
  55, 55, 55, 55, 55, 55, 55, 55,
  35, 35, 35, 35, 35, 35, 35, 35,
  20, 20, 20, 20, 20, 20, 20, 20,
  10, 10, 10, 10, 10, 10, 10, 10,
   5,  5,  5,  5,  5,  5,  5,  5,
   0,  0,  0,  0,  0,  0,  0,  0,
];

const PST_KNIGHT = [
 -50,-40,-30,-30,-30,-30,-40,-50,
 -40,-20,  2,  4,  4,  2,-20,-40,
 -30,  4, 14, 20, 20, 14,  4,-30,
 -30,  6, 18, 24, 24, 18,  6,-30,
 -30,  4, 18, 24, 24, 18,  4,-30,
 -30,  6, 14, 18, 18, 14,  6,-30,
 -40,-20,  0,  6,  6,  0,-20,-40,
 -50,-40,-30,-30,-30,-30,-40,-50,
];

const PST_BISHOP = [
 -20,-10,-10,-10,-10,-10,-10,-20,
 -10,  4,  0,  0,  0,  0,  4,-10,
 -10,  2,  8, 12, 12,  8,  2,-10,
 -10,  6,  8, 14, 14,  8,  6,-10,
 -10,  4, 12, 14, 14, 12,  4,-10,
 -10, 12, 10, 10, 10, 10, 12,-10,
 -10,  8,  0,  2,  2,  0,  8,-10,
 -20,-10,-10,-10,-10,-10,-10,-20,
];

const PST_ROOK = [
   0,  0,  2,  6,  6,  2,  0,  0,
  10, 16, 16, 16, 16, 16, 16, 10,
  -4,  0,  0,  0,  0,  0,  0, -4,
  -4,  0,  0,  0,  0,  0,  0, -4,
  -4,  0,  0,  0,  0,  0,  0, -4,
  -4,  0,  0,  0,  0,  0,  0, -4,
  -4,  0,  0,  0,  0,  0,  0, -4,
   0,  0,  2,  8,  8,  2,  0,  0,
];

const PST_QUEEN = [
 -20,-10,-10, -5, -5,-10,-10,-20,
 -10,  0,  2,  2,  2,  2,  0,-10,
 -10,  2,  6,  6,  6,  6,  2,-10,
  -5,  0,  6,  8,  8,  6,  0, -5,
   0,  0,  6,  8,  8,  6,  0, -5,
 -10,  6,  6,  6,  6,  6,  0,-10,
 -10,  0,  5,  0,  0,  0,  0,-10,
 -20,-10,-10, -5, -5,-10,-10,-20,
];

const PST_KING_MG = [
 -30,-40,-40,-50,-50,-40,-40,-30,
 -30,-40,-40,-50,-50,-40,-40,-30,
 -30,-40,-40,-50,-50,-40,-40,-30,
 -30,-40,-40,-50,-50,-40,-40,-30,
 -20,-30,-30,-40,-40,-30,-30,-20,
 -10,-20,-20,-20,-20,-20,-20,-10,
  20, 20,  0, -4, -4,  0, 20, 20,
  22, 34, 12, -2, -2, 12, 34, 22,
];

const PST_KING_EG = [
 -50,-30,-30,-30,-30,-30,-30,-50,
 -30,-20,  0,  0,  0,  0,-20,-30,
 -30,  0, 22, 30, 30, 22,  0,-30,
 -30,  0, 30, 42, 42, 30,  0,-30,
 -30,  0, 30, 42, 42, 30,  0,-30,
 -30,  0, 22, 30, 30, 22,  0,-30,
 -30,-20,  0,  0,  0,  0,-20,-30,
 -50,-30,-30,-30,-30,-30,-30,-50,
];

const PST = {
  n: PST_KNIGHT,
  b: PST_BISHOP,
  r: PST_ROOK,
  q: PST_QUEEN,
};

// Curated strong opening book (keyed by piece placement + turn)
const OPENING_BOOK = {
  // Starting position (White)
  'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w': ['e2e4', 'd2d4', 'c2c4', 'g1f3'],
  // After 1. e4
  'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b': ['e7e5', 'c7c5', 'c7c6', 'e7e6'],
  // After 1. d4
  'rnbqkbnr/pppppppp/8/8/3P4/8/PPP1PPPP/RNBQKBNR b': ['d7d5', 'g8f6', 'e7e6'],
  // After 1. c4
  'rnbqkbnr/pppppppp/8/8/2P5/8/PP1PPPPP/RNBQKBNR b': ['e7e5', 'g8f6', 'c7c5'],
  // After 1. Nf3
  'rnbqkbnr/pppppppp/8/8/8/5N2/PPPPPPPP/RNBQKB1R b': ['d7d5', 'g8f6', 'c7c5'],
  // After 1. e4 e5
  'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w': ['g1f3', 'f1c4', 'f2f4'],
  // After 1. e4 e5 2. Nf3
  'rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R b': ['b8c6', 'g8f6'],
  // After 1. e4 e5 2. Nf3 Nc6
  'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w': ['f1b5', 'f1c4', 'd2d4'],
  // Italian Game: 1. e4 e5 2. Nf3 Nc6 3. Bc4
  'r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R b': ['f8c5', 'g8f6'],
  // Ruy Lopez: 1. e4 e5 2. Nf3 Nc6 3. Bb5
  'r1bqkbnr/pppp1ppp/2n5/1B2p3/4P3/5N2/PPPP1PPP/RNBQK2R b': ['a7a6', 'g8f6'],
  // Sicilian: 1. e4 c5
  'rnbqkbnr/pp1ppppp/8/2p5/4P3/8/PPPP1PPP/RNBQKBNR w': ['g1f3', 'b1c3'],
  // Sicilian: 1. e4 c5 2. Nf3
  'rnbqkbnr/pp1ppppp/8/2p5/4P3/5N2/PPPP1PPP/RNBQKB1R b': ['d7d6', 'b8c6', 'e7e6'],
  // Sicilian Open: 1. e4 c5 2. Nf3 d6
  'rnbqkbnr/pp2pppp/3p4/2p5/4P3/5N2/PPPP1PPP/RNBQKB1R w': ['d2d4'],
  // French: 1. e4 e6
  'rnbqkbnr/pppp1ppp/4p3/8/4P3/8/PPPP1PPP/RNBQKBNR w': ['d2d4'],
  // French: 1. e4 e6 2. d4
  'rnbqkbnr/pppp1ppp/4p3/8/3PP3/8/PPP2PPP/RNBQKBNR b': ['d7d5'],
  // Caro-Kann: 1. e4 c6
  'rnbqkbnr/pp1ppppp/2p5/8/4P3/8/PPPP1PPP/RNBQKBNR w': ['d2d4'],
  // Caro-Kann: 1. e4 c6 2. d4
  'rnbqkbnr/pp1ppppp/2p5/8/3PP3/8/PPP2PPP/RNBQKBNR b': ['d7d5'],
  // Queen's Gambit: 1. d4 d5
  'rnbqkbnr/ppp1pppp/8/3p4/3P4/8/PPP1PPPP/RNBQKBNR w': ['c2c4', 'g1f3', 'c1f4'],
  // Queen's Gambit: 1. d4 d5 2. c4
  'rnbqkbnr/ppp1pppp/8/3p4/2PP4/8/PP2PPPP/RNBQKBNR b': ['e7e6', 'c7c6', 'd5c4'],
  // Indian: 1. d4 Nf6
  'rnbqkb1r/pppppppp/5n2/8/3P4/8/PPP1PPPP/RNBQKBNR w': ['c2c4', 'g1f3', 'c1f4'],
  // Indian: 1. d4 Nf6 2. c4
  'rnbqkb1r/pppppppp/5n2/8/2PP4/8/PP2PPPP/RNBQKBNR b': ['e7e6', 'g7g6'],
};

function getBookMove(chess) {
  const parts = chess.fen().split(' ');
  const key = `${parts[0]} ${parts[1]}`;
  const candidates = OPENING_BOOK[key];
  if (!candidates || candidates.length === 0) return null;
  const pick = candidates[Math.floor(Math.random() * candidates.length)];
  const from = pick.slice(0, 2);
  const to = pick.slice(2, 4);
  const legal = chess.moves({ verbose: true }).find((m) => m.from === from && m.to === to);
  return legal || null;
}

function getTranspositionKey(chess) {
  const parts = chess.fen().split(' ');
  return `${parts[0]} ${parts[1]} ${parts[2]} ${parts[3]}`;
}

/**
 * Rich positional evaluation in centipawns from White's perspective.
 * Includes material, tapered MG/EG PST, bishop pair, pawn structure,
 * rook open files, and center control.
 */
export function evaluateBoard(chess) {
  if (chess.isCheckmate()) {
    return chess.turn() === 'w' ? -99999 : 99999;
  }
  if (chess.isDraw()) {
    return 0;
  }

  const board = chess.board();
  let score = 0;
  let phase = 0; // 0 = pure endgame, 24 = full opening/middlegame

  let whiteBishops = 0;
  let blackBishops = 0;
  const whitePawnsPerFile = [0, 0, 0, 0, 0, 0, 0, 0];
  const blackPawnsPerFile = [0, 0, 0, 0, 0, 0, 0, 0];
  const whiteMaxPawnRow = [-1, -1, -1, -1, -1, -1, -1, -1];
  const blackMinPawnRow = [8, 8, 8, 8, 8, 8, 8, 8];

  const whiteRooks = [];
  const blackRooks = [];
  let whiteKingPos = null;
  let blackKingPos = null;

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const piece = board[r][c];
      if (!piece) continue;
      const base = PIECE_VALUE[piece.type];
      const idx = piece.color === 'w' ? r * 8 + c : (7 - r) * 8 + c;

      if (piece.type === 'n' || piece.type === 'b') phase += 1;
      else if (piece.type === 'r') phase += 2;
      else if (piece.type === 'q') phase += 4;

      if (piece.type === 'p') {
        if (piece.color === 'w') {
          whitePawnsPerFile[c] += 1;
          if (r < whiteMaxPawnRow[c] || whiteMaxPawnRow[c] === -1) whiteMaxPawnRow[c] = r;
        } else {
          blackPawnsPerFile[c] += 1;
          if (r > blackMinPawnRow[c] || blackMinPawnRow[c] === 8) blackMinPawnRow[c] = r;
        }
      } else if (piece.type === 'b') {
        if (piece.color === 'w') whiteBishops += 1;
        else blackBishops += 1;
      } else if (piece.type === 'r') {
        if (piece.color === 'w') whiteRooks.push(c);
        else blackRooks.push(c);
      } else if (piece.type === 'k') {
        if (piece.color === 'w') whiteKingPos = { r, c, idx };
        else blackKingPos = { r, c, idx };
        continue;
      }

      if (piece.type !== 'p') {
        const pstVal = PST[piece.type][idx] || 0;
        score += piece.color === 'w' ? base + pstVal : -(base + pstVal);
      }
    }
  }

  const mgWeight = Math.min(1, phase / 24);
  const egWeight = 1 - mgWeight;

  // Tapered pawn & king PST evaluation
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const piece = board[r][c];
      if (!piece || piece.type !== 'p') continue;
      const idx = piece.color === 'w' ? r * 8 + c : (7 - r) * 8 + c;
      const pstVal = PST_PAWN_MG[idx] * mgWeight + PST_PAWN_EG[idx] * egWeight;
      const val = PIECE_VALUE.p + pstVal;
      score += piece.color === 'w' ? val : -val;

      // Passed pawn check
      const isWhite = piece.color === 'w';
      let passed = true;
      for (let df = -1; df <= 1; df++) {
        const f = c + df;
        if (f < 0 || f > 7) continue;
        if (isWhite) {
          if (blackMinPawnRow[f] !== 8 && blackMinPawnRow[f] < r) {
            passed = false;
            break;
          }
        } else {
          if (whiteMaxPawnRow[f] !== -1 && whiteMaxPawnRow[f] > r) {
            passed = false;
            break;
          }
        }
      }
      if (passed) {
        const rankAdv = isWhite ? 6 - r : r - 1;
        const passedBonus = [0, 12, 22, 38, 60, 95, 140][Math.max(0, Math.min(6, rankAdv))];
        score += isWhite ? passedBonus : -passedBonus;
      }
    }
  }

  if (whiteKingPos) {
    const kVal =
      PST_KING_MG[whiteKingPos.idx] * mgWeight + PST_KING_EG[whiteKingPos.idx] * egWeight;
    score += kVal;
  }
  if (blackKingPos) {
    const kVal =
      PST_KING_MG[blackKingPos.idx] * mgWeight + PST_KING_EG[blackKingPos.idx] * egWeight;
    score -= kVal;
  }

  // Bishop pair bonus
  if (whiteBishops >= 2) score += 45;
  if (blackBishops >= 2) score -= 45;

  // Pawn structure penalties (doubled & isolated pawns)
  for (let f = 0; f < 8; f++) {
    if (whitePawnsPerFile[f] > 1) score -= 18 * (whitePawnsPerFile[f] - 1);
    if (blackPawnsPerFile[f] > 1) score += 18 * (blackPawnsPerFile[f] - 1);

    const wLeft = f > 0 ? whitePawnsPerFile[f - 1] : 0;
    const wRight = f < 7 ? whitePawnsPerFile[f + 1] : 0;
    if (whitePawnsPerFile[f] > 0 && wLeft === 0 && wRight === 0) score -= 15;

    const bLeft = f > 0 ? blackPawnsPerFile[f - 1] : 0;
    const bRight = f < 7 ? blackPawnsPerFile[f + 1] : 0;
    if (blackPawnsPerFile[f] > 0 && bLeft === 0 && bRight === 0) score += 15;
  }

  // Rook open & semi-open file bonuses
  for (const f of whiteRooks) {
    if (whitePawnsPerFile[f] === 0 && blackPawnsPerFile[f] === 0) score += 26;
    else if (whitePawnsPerFile[f] === 0) score += 13;
  }
  for (const f of blackRooks) {
    if (whitePawnsPerFile[f] === 0 && blackPawnsPerFile[f] === 0) score -= 26;
    else if (blackPawnsPerFile[f] === 0) score -= 13;
  }

  return Math.round(score);
}

// Search context state (cleared per search)
const INF = 1000000;
const TT_EXACT = 0;
const TT_LOWER = 1;
const TT_UPPER = 2;

function scoreMove(move, ttMoveKey, killers, ply) {
  const key = `${move.from}${move.to}${move.promotion || ''}`;
  if (ttMoveKey && key === ttMoveKey) return 10_000_000;

  let score = 0;
  if (move.captured) {
    // MVV-LVA (Most Valuable Victim - Least Valuable Attacker)
    score += 1_000_000 + 10 * PIECE_VALUE[move.captured] - PIECE_VALUE[move.piece];
  }
  if (move.promotion) {
    score += 900_000 + PIECE_VALUE[move.promotion];
  }
  if (killers && killers[ply]) {
    if (killers[ply][0] === key) score += 800_000;
    else if (killers[ply][1] === key) score += 700_000;
  }
  if (move.san?.includes('#')) score += 20_000_000;
  else if (move.san?.includes('+')) score += 50_000;
  if (move.flags?.includes('k') || move.flags?.includes('q')) score += 40_000;
  return score;
}

function orderMoves(moves, ttMoveKey, killers, ply) {
  return moves
    .map((m) => ({ m, s: scoreMove(m, ttMoveKey, killers, ply) }))
    .sort((a, b) => b.s - a.s)
    .map((x) => x.m);
}

export function chooseBestMove(fen, level = 'beginner') {
  const chess = new Chess(fen);
  const moves = chess.moves({ verbose: true });
  if (moves.length === 0) return null;

  // Level 1: Beginner (~700) — avoids blundering hung pieces sometimes, mixes random variety
  if (level === 'beginner') {
    const maximizing = chess.turn() === 'w';
    const scored = moves.map((m) => {
      chess.move(m);
      const val = evaluateBoard(chess) + (Math.random() - 0.5) * 260;
      chess.undo();
      return { move: m, val };
    });
    scored.sort((a, b) => (maximizing ? b.val - a.val : a.val - b.val));
    const topPool = scored.slice(0, Math.min(4, scored.length));
    const pick = topPool[Math.floor(Math.random() * topPool.length)].move;
    return {
      from: pick.from,
      to: pick.to,
      promotion: pick.promotion || 'q',
      san: pick.san,
    };
  }

  // Opening book for Casual / Club / Master
  const bookMove = getBookMove(chess);
  if (bookMove) {
    return {
      from: bookMove.from,
      to: bookMove.to,
      promotion: bookMove.promotion || 'q',
      san: bookMove.san,
    };
  }

  const config = {
    casual: { maxDepth: 2, timeBudgetMs: 450, useQuiescence: false, noise: 35 },
    club: { maxDepth: 4, timeBudgetMs: 1350, useQuiescence: true, noise: 0 },
    master: { maxDepth: 5, timeBudgetMs: 2600, useQuiescence: true, noise: 0 },
  }[level] || { maxDepth: 3, timeBudgetMs: 900, useQuiescence: true, noise: 0 };

  const startTime = Date.now();
  let aborted = false;
  let nodes = 0;

  const tt = new Map();
  const killers = Array.from({ length: 32 }, () => [null, null]);

  function checkTime() {
    nodes += 1;
    if ((nodes & 255) === 0 && Date.now() - startTime >= config.timeBudgetMs) {
      aborted = true;
    }
  }

  function quiescence(alpha, beta, colorSign, depthLeft) {
    checkTime();
    if (aborted) return 0;

    if (chess.isCheckmate()) return -99999;
    if (chess.isDraw()) return 0;

    const standPat = colorSign * evaluateBoard(chess);
    if (standPat >= beta) return beta;
    if (depthLeft <= 0) return standPat;
    if (standPat > alpha) alpha = standPat;

    const tacticalMoves = chess
      .moves({ verbose: true })
      .filter((m) => m.captured || m.promotion);
    const ordered = orderMoves(tacticalMoves, null, null, 0);

    for (const move of ordered) {
      chess.move(move);
      const score = -quiescence(-beta, -alpha, -colorSign, depthLeft - 1);
      chess.undo();
      if (aborted) return 0;

      if (score >= beta) return beta;
      if (score > alpha) alpha = score;
    }
    return alpha;
  }

  function negamax(depth, alpha, beta, colorSign, ply) {
    checkTime();
    if (aborted) return 0;

    if (chess.isCheckmate()) {
      return -99999 + ply;
    }
    if (chess.isDraw()) {
      return 0;
    }

    // Check extension: search 1 ply deeper if in check (capped to avoid explosion)
    const inCheck = chess.isCheck();
    const effectiveDepth = inCheck && ply < 10 ? depth + 1 : depth;

    if (effectiveDepth <= 0) {
      return config.useQuiescence
        ? quiescence(alpha, beta, colorSign, 4)
        : colorSign * evaluateBoard(chess);
    }

    const ttKey = getTranspositionKey(chess);
    const ttEntry = tt.get(ttKey);
    let ttMoveKey = null;
    if (ttEntry) {
      ttMoveKey = ttEntry.bestMoveKey;
      if (ttEntry.depth >= effectiveDepth && ply > 0) {
        if (ttEntry.flag === TT_EXACT) return ttEntry.score;
        if (ttEntry.flag === TT_LOWER && ttEntry.score >= beta) return ttEntry.score;
        if (ttEntry.flag === TT_UPPER && ttEntry.score <= alpha) return ttEntry.score;
      }
    }

    const origAlpha = alpha;
    const legalMoves = orderMoves(chess.moves({ verbose: true }), ttMoveKey, killers, ply);
    if (legalMoves.length === 0) return 0;

    let bestScore = -INF;
    let bestMoveKey = null;

    for (const move of legalMoves) {
      const moveKey = `${move.from}${move.to}${move.promotion || ''}`;
      chess.move(move);
      const score = -negamax(effectiveDepth - 1, -beta, -alpha, -colorSign, ply + 1);
      chess.undo();

      if (aborted) return 0;

      if (score > bestScore) {
        bestScore = score;
        bestMoveKey = moveKey;
      }
      if (score > alpha) alpha = score;
      if (alpha >= beta) {
        if (!move.captured && ply < 32) {
          killers[ply][1] = killers[ply][0];
          killers[ply][0] = moveKey;
        }
        break;
      }
    }

    let flag = TT_EXACT;
    if (bestScore <= origAlpha) flag = TT_UPPER;
    else if (bestScore >= beta) flag = TT_LOWER;

    if (tt.size < 120_000) {
      tt.set(ttKey, { depth: effectiveDepth, score: bestScore, flag, bestMoveKey });
    }

    return bestScore;
  }

  const rootColorSign = chess.turn() === 'w' ? 1 : -1;
  let bestMove = moves[0];
  let bestScore = -INF;
  let prevBestKey = null;

  // Iterative deepening up to maxDepth within timeBudgetMs
  for (let depth = 1; depth <= config.maxDepth; depth++) {
    aborted = false;
    const orderedRoot = orderMoves(moves, prevBestKey, killers, 0);
    let iterBestMove = orderedRoot[0];
    let iterBestScore = -INF;
    let alpha = -INF;
    const beta = INF;

    for (const move of orderedRoot) {
      chess.move(move);
      const score = -negamax(depth - 1, -beta, -alpha, -rootColorSign, 1);
      chess.undo();

      if (aborted) break;

      const jitter = config.noise > 0 ? (Math.random() - 0.5) * config.noise : 0;
      if (score + jitter > iterBestScore) {
        iterBestScore = score + jitter;
        iterBestMove = move;
      }
      if (score > alpha) alpha = score;
    }

    if (!aborted) {
      bestMove = iterBestMove;
      bestScore = iterBestScore;
      prevBestKey = `${bestMove.from}${bestMove.to}${bestMove.promotion || ''}`;
      // Stop early if forced mate is found
      if (bestScore > 90000) break;
    } else {
      break;
    }
  }

  return {
    from: bestMove.from,
    to: bestMove.to,
    promotion: bestMove.promotion || 'q',
    san: bestMove.san,
    evaluation: bestScore * rootColorSign,
  };
}
