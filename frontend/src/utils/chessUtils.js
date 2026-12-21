export const BOARD_THEMES = {
  emerald: {
    id: 'emerald',
    name: 'Emerald',
    light: '#eaefd9',
    dark: '#6b9463',
    highlight: 'rgba(245, 224, 92, 0.5)',
    selected: 'rgba(255, 212, 59, 0.65)',
  },
  wood: {
    id: 'wood',
    name: 'Walnut',
    light: '#f0d9b5',
    dark: '#b58863',
    highlight: 'rgba(255, 235, 100, 0.48)',
    selected: 'rgba(245, 185, 66, 0.62)',
  },
  slate: {
    id: 'slate',
    name: 'Midnight',
    light: '#d8e1eb',
    dark: '#5b708b',
    highlight: 'rgba(56, 189, 248, 0.42)',
    selected: 'rgba(56, 189, 248, 0.6)',
  },
  coral: {
    id: 'coral',
    name: 'Rosewood',
    light: '#f2dfd8',
    dark: '#9e5d52',
    highlight: 'rgba(253, 224, 71, 0.48)',
    selected: 'rgba(251, 146, 60, 0.58)',
  },
};

export const TIME_CONTROLS = [
  { id: 'bullet', label: '1+0', name: 'Bullet', initialMs: 60_000, incrementMs: 0 },
  { id: 'blitz3', label: '3+2', name: 'Blitz', initialMs: 180_000, incrementMs: 2_000 },
  { id: 'blitz5', label: '5+0', name: 'Blitz', initialMs: 300_000, incrementMs: 0 },
  { id: 'rapid', label: '10+0', name: 'Rapid', initialMs: 600_000, incrementMs: 0 },
  { id: 'unlimited', label: '∞', name: 'Unlimited', initialMs: null, incrementMs: 0 },
];

export const BOT_LEVELS = [
  {
    id: 'beginner',
    name: 'Beginner',
    rating: '~700',
    description: 'Plays decent moves with occasional mistakes.',
    badge: 'Lv. 1',
  },
  {
    id: 'casual',
    name: 'Casual',
    rating: '~1300',
    description: 'Opening book + tactical 2-ply search.',
    badge: 'Lv. 2',
  },
  {
    id: 'club',
    name: 'Club',
    rating: '~1800',
    description: 'Iterative deepening, transposition table & endgame awareness.',
    badge: 'Lv. 3',
  },
  {
    id: 'master',
    name: 'Master',
    rating: '~2200+',
    description: 'Deep 5-ply search with check extensions & quiescence.',
    badge: 'Lv. 4',
  },
];

const PIECE_VALUES = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 0,
};

const STARTING_COUNTS = { p: 8, n: 2, b: 2, r: 2, q: 1 };

export function getCapturedPieces(chess) {
  const board = chess.board();
  const current = {
    w: { p: 0, n: 0, b: 0, r: 0, q: 0 },
    b: { p: 0, n: 0, b: 0, r: 0, q: 0 },
  };

  let whiteMaterial = 0;
  let blackMaterial = 0;

  for (const row of board) {
    for (const square of row) {
      if (!square || square.type === 'k') continue;
      current[square.color][square.type] += 1;
      if (square.color === 'w') {
        whiteMaterial += PIECE_VALUES[square.type];
      } else {
        blackMaterial += PIECE_VALUES[square.type];
      }
    }
  }

  // Pieces captured BY white are missing BLACK pieces
  const capturedByWhite = [];
  const capturedByBlack = [];
  const order = ['q', 'r', 'b', 'n', 'p'];

  for (const type of order) {
    const missingBlack = Math.max(0, STARTING_COUNTS[type] - current.b[type]);
    for (let i = 0; i < missingBlack; i++) capturedByWhite.push(type);

    const missingWhite = Math.max(0, STARTING_COUNTS[type] - current.w[type]);
    for (let i = 0; i < missingWhite; i++) capturedByBlack.push(type);
  }

  return {
    capturedByWhite,
    capturedByBlack,
    materialDiff: whiteMaterial - blackMaterial, // positive means White is ahead
  };
}

export function formatClock(ms) {
  if (ms === null || ms === undefined) return '∞';
  const clamped = Math.max(0, ms);
  const totalSeconds = Math.ceil(clamped / 1000);
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  if (clamped < 10_000 && clamped > 0) {
    const tenths = Math.floor((clamped % 1000) / 100);
    return `${mins}:${String(Math.floor(clamped / 1000) % 60).padStart(2, '0')}.${tenths}`;
  }
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function groupMoves(history) {
  const pairs = [];
  for (let i = 0; i < history.length; i += 2) {
    pairs.push({
      moveNumber: Math.floor(i / 2) + 1,
      white: history[i],
      black: history[i + 1] || null,
      whiteIndex: i,
      blackIndex: i + 1,
    });
  }
  return pairs;
}

export function getKingSquare(chess, color) {
  const board = chess.board();
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (p && p.type === 'k' && p.color === color) {
        return p.square;
      }
    }
  }
  return null;
}

export const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
export const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1'];
