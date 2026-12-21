import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Chess } from 'chess.js';
import { io } from 'socket.io-client';
import {
  Bot,
  Users,
  Globe,
  RotateCcw,
  Undo2,
  FlipVertical2,
  Volume2,
  VolumeX,
  Lightbulb,
  Flag,
  Handshake,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Copy,
  Check,
  Palette,
  Send,
  Trophy,
  Sparkles,
  LogOut,
  MessageSquare,
} from 'lucide-react';
import { Chessboard } from './components/Chessboard.jsx';
import { PlayerBar } from './components/PlayerBar.jsx';
import { EvalBar } from './components/EvalBar.jsx';
import { PromotionModal } from './components/PromotionModal.jsx';
import { OnlineLobby } from './components/OnlineLobby.jsx';
import {
  BOARD_THEMES,
  BOT_LEVELS,
  TIME_CONTROLS,
  getCapturedPieces,
  groupMoves,
} from './utils/chessUtils.js';
import { evaluateBoard } from './utils/botEngine.js';
import {
  playMoveSound,
  playCaptureSound,
  playCastleSound,
  playCheckSound,
  playPromoteSound,
  playGameStartSound,
  playGameEndSound,
  setSoundEnabled,
} from './utils/sounds.js';

const SERVER_URL = import.meta.env.VITE_SERVER_URL || 'http://localhost:3001';

function createGameAtHistory(history, viewIndex) {
  const chess = new Chess();
  const limit = viewIndex === null ? history.length : Math.min(history.length, viewIndex + 1);
  for (let i = 0; i < limit; i++) {
    const m = history[i];
    if (typeof m === 'string') chess.move(m);
    else chess.move({ from: m.from, to: m.to, promotion: m.promotion || 'q' });
  }
  return chess;
}

export default function App() {
  // Mode: 'bot' | 'local' | 'online'
  const [mode, setMode] = useState('bot');

  // Settings
  const [themeId, setThemeId] = useState('emerald');
  const [soundOn, setSoundOn] = useState(true);
  const [showEval, setShowEval] = useState(true);
  const [autoFlip, setAutoFlip] = useState(false);
  const [botLevel, setBotLevel] = useState('beginner');
  const [playerSidePref, setPlayerSidePref] = useState('w'); // 'w' | 'b' | 'random'
  const [timeControlId, setTimeControlId] = useState('rapid');
  const [playerName, setPlayerName] = useState(() => {
    return localStorage.getItem('chess-arena-name') || `Player${Math.floor(Math.random() * 900 + 100)}`;
  });

  // Local / Bot game state
  const [game, setGame] = useState(() => new Chess());
  const [playerColor, setPlayerColor] = useState('w'); // user's color in bot or online mode
  const [orientation, setOrientation] = useState('w');
  const [lastMove, setLastMove] = useState(null);
  const [hintMove, setHintMove] = useState(null);
  const [viewIndex, setViewIndex] = useState(null); // null = live position
  const [pendingPromotion, setPendingPromotion] = useState(null); // { from, to, color }
  const [botThinking, setBotThinking] = useState(false);
  const [localGameOver, setLocalGameOver] = useState(null); // { winner, reason }
  const [showGameOverModal, setShowGameOverModal] = useState(false);
  const [clocks, setClocks] = useState(() => {
    const tc = TIME_CONTROLS.find((t) => t.id === 'rapid');
    return tc?.initialMs !== null ? { w: tc.initialMs, b: tc.initialMs } : null;
  });

  // Online multiplayer state
  const socketRef = useRef(null);
  const [socketConnected, setSocketConnected] = useState(false);
  const [serverStats, setServerStats] = useState({ onlinePlayers: 0, activeRooms: 0, queueSize: 0 });
  const [isSearchingMatch, setIsSearchingMatch] = useState(false);
  const [onlineRoomId, setOnlineRoomId] = useState(null);
  const [onlineState, setOnlineState] = useState(null);
  const [onlineError, setOnlineError] = useState('');
  const [chatInput, setChatInput] = useState('');
  const [rightTab, setRightTab] = useState('moves'); // 'moves' | 'chat' | 'settings'
  const [copiedType, setCopiedType] = useState(null); // 'pgn' | 'fen'

  const workerRef = useRef(null);
  const workerReqId = useRef(0);
  const prevHistoryLenRef = useRef(0);
  const movesEndRef = useRef(null);
  const chatEndRef = useRef(null);

  // Save player name
  useEffect(() => {
    localStorage.setItem('chess-arena-name', playerName);
  }, [playerName]);

  // Sync sound setting
  useEffect(() => {
    setSoundEnabled(soundOn);
  }, [soundOn]);

  // Initialize Web Worker for Bot & Hint calculations
  useEffect(() => {
    const worker = new Worker(new URL('./utils/botWorker.js', import.meta.url), {
      type: 'module',
    });
    workerRef.current = worker;
    return () => {
      worker.terminate();
      workerRef.current = null;
    };
  }, []);

  const askEngine = useCallback((fen, level) => {
    return new Promise((resolve) => {
      const worker = workerRef.current;
      if (!worker) {
        resolve(null);
        return;
      }
      const reqId = ++workerReqId.current;
      const handleMessage = (event) => {
        if (event.data.id === reqId) {
          worker.removeEventListener('message', handleMessage);
          resolve(event.data.move || null);
        }
      };
      worker.addEventListener('message', handleMessage);
      worker.postMessage({ id: reqId, fen, level });
    });
  }, []);

  // Sound helper for a move object
  const triggerMoveSound = useCallback((move, resultingChess) => {
    if (!move) return;
    if (resultingChess.isCheckmate()) {
      playCheckSound();
    } else if (resultingChess.isCheck()) {
      playCheckSound();
    } else if (move.promotion) {
      playPromoteSound();
    } else if (move.flags?.includes('k') || move.flags?.includes('q')) {
      playCastleSound();
    } else if (move.captured) {
      playCaptureSound();
    } else {
      playMoveSound();
    }
  }, []);

  // Connect Socket.IO when in online mode
  useEffect(() => {
    if (mode !== 'online') return;
    if (socketRef.current) return;

    const socket = io(SERVER_URL, {
      transports: ['websocket', 'polling'],
      reconnectionAttempts: 5,
      timeout: 4000,
    });
    socketRef.current = socket;

    socket.on('connect', () => {
      setSocketConnected(true);
      setOnlineError('');
    });

    socket.on('disconnect', () => {
      setSocketConnected(false);
    });

    socket.on('connect_error', () => {
      setSocketConnected(false);
    });

    socket.on('server-stats', (stats) => {
      setServerStats(stats);
    });

    socket.on('matchmaking-waiting', () => {
      setIsSearchingMatch(true);
      setOnlineError('');
    });

    socket.on('matchmaking-cancelled', () => {
      setIsSearchingMatch(false);
    });

    socket.on('room-error', ({ message }) => {
      setOnlineError(message);
    });

    socket.on('move-error', ({ message }) => {
      setOnlineError(message);
      setTimeout(() => setOnlineError(''), 2500);
    });

    socket.on('room-joined', ({ roomId, playerColor: assignedColor, state }) => {
      setIsSearchingMatch(false);
      setOnlineError('');
      setOnlineRoomId(roomId);
      setPlayerColor(assignedColor);
      setOrientation(assignedColor);
      setOnlineState(state);
      setViewIndex(null);
      setHintMove(null);
      setShowGameOverModal(false);
      prevHistoryLenRef.current = state.history.length;
      if (state.status === 'active') playGameStartSound();
    });

    socket.on('color-updated', ({ playerColor: newColor }) => {
      setPlayerColor(newColor);
      setOrientation(newColor);
      setShowGameOverModal(false);
      playGameStartSound();
    });

    socket.on('game-state', (state) => {
      setOnlineState((prev) => {
        const prevLen = prev?.history?.length || 0;
        if (state.history.length > prevLen && state.lastMove) {
          const temp = new Chess(state.fen);
          const verboseLast = state.history[state.history.length - 1];
          triggerMoveSound(verboseLast, temp);
        }
        return state;
      });
      setViewIndex(null);
      if (state.status === 'finished') {
        setShowGameOverModal(true);
      }
    });

    socket.on('chat-message', (msg) => {
      setOnlineState((prev) => {
        if (!prev) return prev;
        return { ...prev, chat: [...prev.chat, msg] };
      });
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
      setSocketConnected(false);
    };
  }, [mode, triggerMoveSound]);

  // Derived active game & history based on mode
  const isOnlineGameActive = mode === 'online' && onlineRoomId && onlineState && onlineState.status !== 'waiting';

  const liveChess = useMemo(() => {
    if (isOnlineGameActive) {
      return createGameAtHistory(onlineState.history, null);
    }
    return game;
  }, [isOnlineGameActive, onlineState?.history, game]);

  const historyVerbose = useMemo(() => {
    if (isOnlineGameActive) return onlineState.history;
    return game.history({ verbose: true });
  }, [isOnlineGameActive, onlineState?.history, game]);

  const displayChess = useMemo(() => {
    if (viewIndex === null) return liveChess;
    return createGameAtHistory(historyVerbose, viewIndex);
  }, [liveChess, historyVerbose, viewIndex]);

  const displayLastMove = useMemo(() => {
    if (viewIndex !== null) {
      const m = historyVerbose[viewIndex];
      return m ? { from: m.from, to: m.to } : null;
    }
    if (isOnlineGameActive) return onlineState.lastMove;
    return lastMove;
  }, [viewIndex, historyVerbose, isOnlineGameActive, onlineState?.lastMove, lastMove]);

  // Determine game over state
  const gameOverInfo = useMemo(() => {
    if (isOnlineGameActive) {
      if (onlineState.status === 'finished') {
        return {
          winner: onlineState.winner,
          reason: onlineState.endReason || 'Game finished',
        };
      }
      return null;
    }
    if (localGameOver) return localGameOver;
    if (game.isCheckmate()) {
      return { winner: game.turn() === 'w' ? 'b' : 'w', reason: 'Checkmate' };
    }
    if (game.isStalemate()) return { winner: 'draw', reason: 'Stalemate' };
    if (game.isInsufficientMaterial()) return { winner: 'draw', reason: 'Insufficient material' };
    if (game.isThreefoldRepetition()) return { winner: 'draw', reason: 'Threefold repetition' };
    if (game.isDraw()) return { winner: 'draw', reason: '50-move rule draw' };
    return null;
  }, [isOnlineGameActive, onlineState, localGameOver, game]);

  // Play end sound once when local game finishes
  useEffect(() => {
    if (!isOnlineGameActive && gameOverInfo) {
      const isWin =
        gameOverInfo.winner === 'w' ||
        gameOverInfo.winner === 'b';
      playGameEndSound(mode === 'bot' ? gameOverInfo.winner === playerColor : isWin);
      setShowGameOverModal(true);
    }
  }, [gameOverInfo?.winner, gameOverInfo?.reason, isOnlineGameActive, mode, playerColor]);

  // Clock ticker for Local & Bot modes (and smooth client interpolation for Online)
  useEffect(() => {
    if (isOnlineGameActive) {
      if (onlineState.status !== 'active' || !onlineState.clocks) return;
      const interval = setInterval(() => {
        setOnlineState((prev) => {
          if (!prev || prev.status !== 'active' || !prev.clocks) return prev;
          const turn = prev.turn;
          const next = Math.max(0, prev.clocks[turn] - 100);
          return { ...prev, clocks: { ...prev.clocks, [turn]: next } };
        });
      }, 100);
      return () => clearInterval(interval);
    }

    if (!clocks || gameOverInfo || historyVerbose.length === 0) return;
    const interval = setInterval(() => {
      const turn = game.turn();
      setClocks((prev) => {
        if (!prev) return prev;
        const nextVal = Math.max(0, prev[turn] - 100);
        if (nextVal === 0) {
          setLocalGameOver({
            winner: turn === 'w' ? 'b' : 'w',
            reason: 'Time expired',
          });
        }
        return { ...prev, [turn]: nextVal };
      });
    }, 100);
    return () => clearInterval(interval);
  }, [isOnlineGameActive, onlineState?.status, onlineState?.clocks !== null, clocks !== null, gameOverInfo, historyVerbose.length, game]);

  // Execute a move in Local/Bot mode
  const applyLocalMove = useCallback(
    (from, to, promotion = 'q') => {
      setGame((prevGame) => {
        const next = new Chess();
        for (const m of prevGame.history({ verbose: true })) {
          next.move({ from: m.from, to: m.to, promotion: m.promotion || 'q' });
        }

        let move;
        try {
          move = next.move({ from, to, promotion });
        } catch {
          return prevGame;
        }
        if (!move) return prevGame;

        setLastMove({ from: move.from, to: move.to });
        setHintMove(null);
        setViewIndex(null);
        triggerMoveSound(move, next);

        // Apply increment if any
        const tc = TIME_CONTROLS.find((t) => t.id === timeControlId);
        if (tc?.incrementMs > 0) {
          setClocks((prevClocks) => {
            if (!prevClocks) return null;
            return {
              ...prevClocks,
              [move.color]: prevClocks[move.color] + tc.incrementMs,
            };
          });
        }

        // Auto-flip in Local PvP
        if (mode === 'local' && autoFlip) {
          setOrientation(next.turn());
        }

        return next;
      });
    },
    [mode, autoFlip, timeControlId, triggerMoveSound]
  );

  // Bot turn effect
  useEffect(() => {
    if (mode !== 'bot') return;
    if (gameOverInfo) return;
    if (viewIndex !== null) return;
    const botColor = playerColor === 'w' ? 'b' : 'w';
    if (game.turn() !== botColor) return;

    let cancelled = false;
    setBotThinking(true);
    const delayMs = botLevel === 'beginner' ? 360 : botLevel === 'casual' ? 420 : 280;

    const timer = setTimeout(async () => {
      const move = await askEngine(game.fen(), botLevel);
      if (cancelled || !move) {
        setBotThinking(false);
        return;
      }
      applyLocalMove(move.from, move.to, move.promotion || 'q');
      setBotThinking(false);
    }, delayMs);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [mode, game, playerColor, botLevel, gameOverInfo, viewIndex, askEngine, applyLocalMove]);

  // Handle user move from Chessboard
  const handleBoardMove = useCallback(
    (from, to, moveObj) => {
      if (viewIndex !== null || gameOverInfo) return;

      // Check if pawn promotion
      const isPromotion =
        moveObj?.flags?.includes('p') ||
        (moveObj?.piece === 'p' && (to[1] === '8' || to[1] === '1'));

      if (isPromotion) {
        setPendingPromotion({ from, to, color: liveChess.turn() });
        return;
      }

      if (isOnlineGameActive) {
        socketRef.current?.emit('make-move', {
          roomId: onlineRoomId,
          from,
          to,
          promotion: 'q',
        });
        setHintMove(null);
      } else {
        applyLocalMove(from, to, 'q');
      }
    },
    [viewIndex, gameOverInfo, liveChess, isOnlineGameActive, onlineRoomId, applyLocalMove]
  );

  const handleSelectPromotion = (pieceType) => {
    if (!pendingPromotion) return;
    const { from, to } = pendingPromotion;
    setPendingPromotion(null);
    if (isOnlineGameActive) {
      socketRef.current?.emit('make-move', {
        roomId: onlineRoomId,
        from,
        to,
        promotion: pieceType,
      });
    } else {
      applyLocalMove(from, to, pieceType);
    }
  };

  // Start a new Local or Bot game
  const startNewGame = useCallback(
    (targetMode = mode, nextSidePref = playerSidePref, nextTcId = timeControlId) => {
      const fresh = new Chess();
      setGame(fresh);
      setLastMove(null);
      setHintMove(null);
      setViewIndex(null);
      setLocalGameOver(null);
      setShowGameOverModal(false);
      setBotThinking(false);
      setPendingPromotion(null);

      let resolvedColor = nextSidePref;
      if (targetMode === 'bot') {
        if (nextSidePref === 'random') resolvedColor = Math.random() < 0.5 ? 'w' : 'b';
        setPlayerColor(resolvedColor);
        setOrientation(resolvedColor);
      } else {
        setOrientation('w');
      }

      const tc = TIME_CONTROLS.find((t) => t.id === nextTcId);
      setClocks(tc?.initialMs !== null ? { w: tc.initialMs, b: tc.initialMs } : null);
      playGameStartSound();
    },
    [mode, playerSidePref, timeControlId]
  );

  const handleModeSwitch = (nextMode) => {
    if (nextMode === mode) return;
    if (mode === 'online' && onlineRoomId) {
      socketRef.current?.emit('leave-room');
      setOnlineRoomId(null);
      setOnlineState(null);
      setIsSearchingMatch(false);
    }
    setMode(nextMode);
    setHintMove(null);
    setViewIndex(null);
    setShowGameOverModal(false);
    if (nextMode === 'bot' || nextMode === 'local') {
      setRightTab('moves');
      startNewGame(nextMode, playerSidePref, timeControlId);
    } else {
      setRightTab('moves');
    }
  };

  const handleUndo = () => {
    if (isOnlineGameActive || botThinking) return;
    setGame((prevGame) => {
      const hist = prevGame.history({ verbose: true });
      if (hist.length === 0) return prevGame;
      const stepsBack = mode === 'bot' && hist.length >= 2 && prevGame.turn() === playerColor ? 2 : 1;
      const next = new Chess();
      const targetLen = Math.max(0, hist.length - stepsBack);
      let newLast = null;
      for (let i = 0; i < targetLen; i++) {
        const m = next.move({
          from: hist[i].from,
          to: hist[i].to,
          promotion: hist[i].promotion || 'q',
        });
        newLast = { from: m.from, to: m.to };
      }
      setLastMove(newLast);
      setLocalGameOver(null);
      setShowGameOverModal(false);
      setHintMove(null);
      setViewIndex(null);
      return next;
    });
  };

  const handleHint = async () => {
    if (isOnlineGameActive || gameOverInfo || viewIndex !== null || botThinking) return;
    const suggestion = await askEngine(game.fen(), 'club');
    if (suggestion) {
      setHintMove({ from: suggestion.from, to: suggestion.to });
    }
  };

  const handleResign = () => {
    if (gameOverInfo) return;
    if (isOnlineGameActive) {
      socketRef.current?.emit('resign', { roomId: onlineRoomId });
    } else {
      const loser = mode === 'bot' ? playerColor : game.turn();
      setLocalGameOver({
        winner: loser === 'w' ? 'b' : 'w',
        reason: `${loser === 'w' ? 'White' : 'Black'} resigned`,
      });
    }
  };

  const handleOfferDraw = () => {
    if (isOnlineGameActive && onlineState.status === 'active') {
      socketRef.current?.emit('offer-draw', { roomId: onlineRoomId });
    }
  };

  const handleRespondDraw = (accept) => {
    if (isOnlineGameActive) {
      socketRef.current?.emit('respond-draw', { roomId: onlineRoomId, accept });
    }
  };

  const handleRematch = () => {
    if (isOnlineGameActive) {
      socketRef.current?.emit('request-rematch', { roomId: onlineRoomId });
    } else {
      startNewGame();
    }
  };

  const handleSendChat = (e) => {
    e.preventDefault();
    if (!chatInput.trim() || !isOnlineGameActive) return;
    socketRef.current?.emit('send-chat', { roomId: onlineRoomId, text: chatInput });
    setChatInput('');
  };

  const handleCopy = (type) => {
    const text = type === 'pgn' ? liveChess.pgn() || '1.' : liveChess.fen();
    navigator.clipboard?.writeText(text).then(() => {
      setCopiedType(type);
      setTimeout(() => setCopiedType(null), 1600);
    });
  };

  // Auto-scroll moves list & chat
  useEffect(() => {
    movesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [historyVerbose.length]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [onlineState?.chat?.length]);

  // Keyboard navigation for move history (Left / Right arrows)
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
      if (historyVerbose.length === 0) return;

      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setViewIndex((prev) => {
          if (prev === null) return Math.max(0, historyVerbose.length - 2);
          return Math.max(-1, prev - 1);
        });
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        setViewIndex((prev) => {
          if (prev === null) return null;
          if (prev + 1 >= historyVerbose.length - 1) return null;
          return prev + 1;
        });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [historyVerbose.length]);

  // Material, captured pieces & evaluation
  const { capturedByWhite, capturedByBlack, materialDiff } = useMemo(
    () => getCapturedPieces(displayChess),
    [displayChess]
  );

  const evalScore = useMemo(() => evaluateBoard(displayChess), [displayChess]);
  const movePairs = useMemo(() => groupMoves(historyVerbose), [historyVerbose]);

  const activeClocks = isOnlineGameActive ? onlineState.clocks : clocks;

  const allowedColors = useMemo(() => {
    if (viewIndex !== null || gameOverInfo) return [];
    if (mode === 'local') return ['w', 'b'];
    return [playerColor];
  }, [viewIndex, gameOverInfo, mode, playerColor]);

  // Top & Bottom Player bar data based on orientation
  const topColor = orientation === 'w' ? 'b' : 'w';
  const bottomColor = orientation === 'w' ? 'w' : 'b';

  const getPlayerProps = (color) => {
    const isActiveTurn = !gameOverInfo && viewIndex === null && liveChess.turn() === color;
    const captured = color === 'w' ? capturedByWhite : capturedByBlack;
    const adv = color === 'w' ? Math.max(0, materialDiff) : Math.max(0, -materialDiff);
    const clockMs = activeClocks ? activeClocks[color] : null;
    const isLowTime = clockMs !== null && clockMs < 20_000;

    if (isOnlineGameActive) {
      const p = onlineState.players[color];
      const isMe = color === playerColor;
      return {
        name: p?.name || (color === 'w' ? 'White' : 'Black'),
        subtitle: isMe ? 'You' : 'Opponent',
        color,
        isBot: false,
        isActive: isActiveTurn,
        capturedPieces: captured,
        materialAdvantage: adv,
        clockMs,
        isLowTime,
        connected: p?.connected ?? false,
      };
    }

    if (mode === 'bot') {
      const isBotPlayer = color !== playerColor;
      const lvl = BOT_LEVELS.find((l) => l.id === botLevel);
      return {
        name: isBotPlayer ? `StockBot · ${lvl?.name}` : playerName,
        subtitle: isBotPlayer ? `Rating ${lvl?.rating}` : 'You',
        color,
        isBot: isBotPlayer,
        isActive: isActiveTurn,
        capturedPieces: captured,
        materialAdvantage: adv,
        clockMs,
        isLowTime,
        isThinking: isBotPlayer && botThinking,
      };
    }

    return {
      name: color === 'w' ? 'White Player' : 'Black Player',
      subtitle: 'Local Pass & Play',
      color,
      isBot: false,
      isActive: isActiveTurn,
      capturedPieces: captured,
      materialAdvantage: adv,
      clockMs,
      isLowTime,
    };
  };

  // Status banner text
  const statusText = useMemo(() => {
    if (gameOverInfo) {
      if (gameOverInfo.winner === 'draw') return `Draw · ${gameOverInfo.reason}`;
      const winName = gameOverInfo.winner === 'w' ? 'White' : 'Black';
      return `${winName} wins · ${gameOverInfo.reason}`;
    }
    if (viewIndex !== null) {
      return `Reviewing move ${Math.max(0, viewIndex + 1)} of ${historyVerbose.length}`;
    }
    if (liveChess.isCheck()) {
      return `${liveChess.turn() === 'w' ? 'White' : 'Black'} is in check!`;
    }
    if (botThinking) return 'Bot is thinking...';
    if (isOnlineGameActive) {
      return liveChess.turn() === playerColor ? 'Your turn' : "Opponent's turn";
    }
    return `${liveChess.turn() === 'w' ? 'White' : 'Black'} to move`;
  }, [gameOverInfo, viewIndex, historyVerbose.length, liveChess, botThinking, isOnlineGameActive, playerColor]);

  const showOnlineLobby = mode === 'online' && !isOnlineGameActive;

  return (
    <div className="app-shell">
      {/* Top Navbar */}
      <header className="topbar">
        <div className="brand">
          <div className="brand-logo">♟</div>
          <div>
            <h1>Chess Arena</h1>
            <span className="brand-sub">Play vs Bot · Local · Online</span>
          </div>
        </div>

        <nav className="mode-tabs" aria-label="Game Mode">
          <button
            type="button"
            className={`mode-tab ${mode === 'bot' ? 'active' : ''}`}
            onClick={() => handleModeSwitch('bot')}
          >
            <Bot size={16} />
            <span>vs Bot</span>
          </button>
          <button
            type="button"
            className={`mode-tab ${mode === 'local' ? 'active' : ''}`}
            onClick={() => handleModeSwitch('local')}
          >
            <Users size={16} />
            <span>Local PvP</span>
          </button>
          <button
            type="button"
            className={`mode-tab ${mode === 'online' ? 'active' : ''}`}
            onClick={() => handleModeSwitch('online')}
          >
            <Globe size={16} />
            <span>Online</span>
            {socketConnected && mode === 'online' && <span className="live-dot" />}
          </button>
        </nav>

        <div className="topbar-actions">
          <button
            type="button"
            className="icon-btn"
            onClick={() => setSoundOn((s) => !s)}
            title={soundOn ? 'Mute sounds' : 'Enable sounds'}
          >
            {soundOn ? <Volume2 size={18} /> : <VolumeX size={18} />}
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={() => setOrientation((o) => (o === 'w' ? 'b' : 'w'))}
            title="Flip board"
          >
            <FlipVertical2 size={18} />
          </button>
        </div>
      </header>

      {/* Main Content Grid */}
      <main className="arena-layout">
        {/* Left: Board Column */}
        <section className="board-column">
          <PlayerBar {...getPlayerProps(topColor)} />

          <div className="board-stage">
            {showEval && (
              <EvalBar
                score={evalScore}
                orientation={orientation}
                isCheckmate={displayChess.isCheckmate()}
                winner={displayChess.isCheckmate() ? (displayChess.turn() === 'w' ? 'b' : 'w') : null}
              />
            )}

            <div className="board-frame">
              <Chessboard
                chess={displayChess}
                orientation={orientation}
                themeId={themeId}
                interactive={!showOnlineLobby && !gameOverInfo && viewIndex === null}
                allowedColors={allowedColors}
                lastMove={displayLastMove}
                hintMove={hintMove}
                onMove={handleBoardMove}
              />

              {/* Draw Offer Banner (Online) */}
              {isOnlineGameActive &&
                onlineState.drawOfferFrom &&
                onlineState.drawOfferFrom !== playerColor &&
                !gameOverInfo && (
                  <div className="draw-banner">
                    <span>Opponent offered a draw</span>
                    <div className="draw-banner-actions">
                      <button
                        type="button"
                        className="btn btn-primary btn-xs"
                        onClick={() => handleRespondDraw(true)}
                      >
                        Accept
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary btn-xs"
                        onClick={() => handleRespondDraw(false)}
                      >
                        Decline
                      </button>
                    </div>
                  </div>
                )}

              {/* Game Over Modal Overlay */}
              {showGameOverModal && gameOverInfo && (
                <div className="board-overlay">
                  <div className="gameover-card">
                    <Trophy size={34} className="trophy-icon" />
                    <h2>
                      {gameOverInfo.winner === 'draw'
                        ? 'Game Drawn'
                        : mode === 'bot' || isOnlineGameActive
                        ? gameOverInfo.winner === playerColor
                          ? 'Victory!'
                          : 'Defeat'
                        : `${gameOverInfo.winner === 'w' ? 'White' : 'Black'} Wins!`}
                    </h2>
                    <p className="gameover-reason">{gameOverInfo.reason}</p>

                    <div className="gameover-actions">
                      <button type="button" className="btn btn-primary" onClick={handleRematch}>
                        <RotateCcw size={15} />
                        {isOnlineGameActive
                          ? onlineState.rematchVotes?.includes(playerColor)
                            ? 'Waiting for opponent...'
                            : 'Rematch'
                          : 'New Game'}
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary"
                        onClick={() => setShowGameOverModal(false)}
                      >
                        Review Board
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          <PlayerBar {...getPlayerProps(bottomColor)} />

          {/* Status & Quick Toolbar */}
          <div className="status-toolbar">
            <div className={`status-pill ${liveChess.isCheck() ? 'is-check' : ''} ${gameOverInfo ? 'is-over' : ''}`}>
              <span className={`turn-dot ${liveChess.turn() === 'w' ? 'white' : 'black'}`} />
              <span>{statusText}</span>
            </div>

            {onlineError && mode === 'online' && <span className="inline-error">{onlineError}</span>}
          </div>
        </section>

        {/* Right: Sidebar Panel */}
        <aside className="sidebar-panel">
          {showOnlineLobby ? (
            <OnlineLobby
              connected={socketConnected}
              serverStats={serverStats}
              playerName={playerName}
              onNameChange={setPlayerName}
              timeControlId={timeControlId}
              onTimeControlChange={setTimeControlId}
              isSearching={isSearchingMatch}
              waitingRoomId={onlineState?.status === 'waiting' ? onlineRoomId : null}
              error={onlineError}
              onFindMatch={() =>
                socketRef.current?.emit('find-match', { name: playerName, timeControlId })
              }
              onCancelMatch={() => socketRef.current?.emit('cancel-match')}
              onCreateRoom={(preferredColor) =>
                socketRef.current?.emit('create-room', {
                  name: playerName,
                  timeControlId,
                  preferredColor,
                })
              }
              onJoinRoom={(code) =>
                socketRef.current?.emit('join-room', { roomId: code, name: playerName })
              }
              onLeaveWaitingRoom={() => {
                socketRef.current?.emit('leave-room');
                setOnlineRoomId(null);
                setOnlineState(null);
              }}
            />
          ) : (
            <div className="panel-card">
              {/* Online Room Header */}
              {isOnlineGameActive && (
                <div className="room-strip">
                  <span className="room-strip-label">Room {onlineRoomId}</span>
                  <button
                    type="button"
                    className="btn-text-danger"
                    onClick={() => {
                      socketRef.current?.emit('leave-room');
                      setOnlineRoomId(null);
                      setOnlineState(null);
                    }}
                  >
                    <LogOut size={13} /> Leave
                  </button>
                </div>
              )}

              {/* Sidebar Tabs */}
              <div className="panel-tabs">
                <button
                  type="button"
                  className={`panel-tab ${rightTab === 'moves' ? 'active' : ''}`}
                  onClick={() => setRightTab('moves')}
                >
                  Moves
                </button>
                {isOnlineGameActive && (
                  <button
                    type="button"
                    className={`panel-tab ${rightTab === 'chat' ? 'active' : ''}`}
                    onClick={() => setRightTab('chat')}
                  >
                    <MessageSquare size={14} /> Chat
                  </button>
                )}
                <button
                  type="button"
                  className={`panel-tab ${rightTab === 'settings' ? 'active' : ''}`}
                  onClick={() => setRightTab('settings')}
                >
                  <Palette size={14} /> Setup
                </button>
              </div>

              {/* TAB: MOVES */}
              {rightTab === 'moves' && (
                <div className="panel-section moves-section">
                  {mode === 'bot' && (
                    <div className="bot-selector-compact">
                      <span className="micro-label">Bot Difficulty</span>
                      <div className="bot-pills">
                        {BOT_LEVELS.map((lvl) => (
                          <button
                            key={lvl.id}
                            type="button"
                            className={`bot-pill ${botLevel === lvl.id ? 'active' : ''}`}
                            onClick={() => setBotLevel(lvl.id)}
                            title={lvl.description}
                          >
                            <span className="bot-pill-name">{lvl.name}</span>
                            <span className="bot-pill-rating">{lvl.rating}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="moves-list">
                    {movePairs.length === 0 ? (
                      <div className="moves-empty">
                        <Sparkles size={20} />
                        <p>Make your first move on the board to begin.</p>
                      </div>
                    ) : (
                      movePairs.map((pair) => (
                        <div key={pair.moveNumber} className="move-row">
                          <span className="move-num">{pair.moveNumber}.</span>
                          <button
                            type="button"
                            className={`move-cell ${
                              viewIndex === pair.whiteIndex ||
                              (viewIndex === null && pair.whiteIndex === historyVerbose.length - 1)
                                ? 'current'
                                : ''
                            }`}
                            onClick={() =>
                              setViewIndex(
                                pair.whiteIndex === historyVerbose.length - 1
                                  ? null
                                  : pair.whiteIndex
                              )
                            }
                          >
                            {pair.white?.san}
                          </button>
                          {pair.black ? (
                            <button
                              type="button"
                              className={`move-cell ${
                                viewIndex === pair.blackIndex ||
                                (viewIndex === null && pair.blackIndex === historyVerbose.length - 1)
                                  ? 'current'
                                  : ''
                              }`}
                              onClick={() =>
                                setViewIndex(
                                  pair.blackIndex === historyVerbose.length - 1
                                    ? null
                                    : pair.blackIndex
                                )
                              }
                            >
                              {pair.black.san}
                            </button>
                          ) : (
                            <span className="move-cell empty" />
                          )}
                        </div>
                      ))
                    )}
                    <div ref={movesEndRef} />
                  </div>

                  {/* Move History Navigation */}
                  <div className="history-nav">
                    <button
                      type="button"
                      className="nav-btn"
                      disabled={historyVerbose.length === 0}
                      onClick={() => setViewIndex(-1)}
                      title="Start position"
                    >
                      <ChevronsLeft size={16} />
                    </button>
                    <button
                      type="button"
                      className="nav-btn"
                      disabled={historyVerbose.length === 0 || viewIndex === -1}
                      onClick={() =>
                        setViewIndex((prev) =>
                          prev === null ? Math.max(-1, historyVerbose.length - 2) : Math.max(-1, prev - 1)
                        )
                      }
                      title="Previous move"
                    >
                      <ChevronLeft size={16} />
                    </button>
                    <button
                      type="button"
                      className="nav-btn"
                      disabled={viewIndex === null}
                      onClick={() =>
                        setViewIndex((prev) =>
                          prev === null || prev + 1 >= historyVerbose.length - 1 ? null : prev + 1
                        )
                      }
                      title="Next move"
                    >
                      <ChevronRight size={16} />
                    </button>
                    <button
                      type="button"
                      className="nav-btn"
                      disabled={viewIndex === null}
                      onClick={() => setViewIndex(null)}
                      title="Current position"
                    >
                      <ChevronsRight size={16} />
                    </button>
                  </div>

                  {/* Action Controls */}
                  <div className="action-grid">
                    {!isOnlineGameActive && (
                      <>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={handleUndo}
                          disabled={historyVerbose.length === 0 || botThinking}
                        >
                          <Undo2 size={15} /> Undo
                        </button>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={handleHint}
                          disabled={Boolean(gameOverInfo) || viewIndex !== null || botThinking}
                        >
                          <Lightbulb size={15} /> Hint
                        </button>
                      </>
                    )}

                    {isOnlineGameActive && !gameOverInfo && (
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={handleOfferDraw}
                        disabled={onlineState.drawOfferFrom === playerColor}
                      >
                        <Handshake size={15} />{' '}
                        {onlineState.drawOfferFrom === playerColor ? 'Sent' : 'Draw'}
                      </button>
                    )}

                    {!gameOverInfo ? (
                      <button
                        type="button"
                        className="btn btn-danger-soft btn-sm"
                        onClick={handleResign}
                        disabled={historyVerbose.length === 0 && !isOnlineGameActive}
                      >
                        <Flag size={15} /> Resign
                      </button>
                    ) : (
                      <button type="button" className="btn btn-primary btn-sm" onClick={handleRematch}>
                        <RotateCcw size={15} /> {isOnlineGameActive ? 'Rematch' : 'New Game'}
                      </button>
                    )}

                    {!isOnlineGameActive && (
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={() => startNewGame()}
                      >
                        <RotateCcw size={15} /> New Game
                      </button>
                    )}
                  </div>

                  {/* Export PGN / FEN */}
                  <div className="export-row">
                    <button
                      type="button"
                      className="btn-ghost"
                      onClick={() => handleCopy('pgn')}
                    >
                      {copiedType === 'pgn' ? <Check size={13} /> : <Copy size={13} />}
                      {copiedType === 'pgn' ? 'Copied PGN' : 'Copy PGN'}
                    </button>
                    <button
                      type="button"
                      className="btn-ghost"
                      onClick={() => handleCopy('fen')}
                    >
                      {copiedType === 'fen' ? <Check size={13} /> : <Copy size={13} />}
                      {copiedType === 'fen' ? 'Copied FEN' : 'Copy FEN'}
                    </button>
                  </div>
                </div>
              )}

              {/* TAB: CHAT (Online Only) */}
              {rightTab === 'chat' && isOnlineGameActive && (
                <div className="panel-section chat-section">
                  <div className="chat-messages">
                    {onlineState.chat.map((msg) => (
                      <div
                        key={msg.id}
                        className={`chat-msg ${
                          msg.system
                            ? 'system'
                            : msg.color === playerColor
                            ? 'mine'
                            : 'theirs'
                        }`}
                      >
                        {!msg.system && <span className="chat-sender">{msg.sender}</span>}
                        <p>{msg.text}</p>
                      </div>
                    ))}
                    <div ref={chatEndRef} />
                  </div>
                  <form className="chat-form" onSubmit={handleSendChat}>
                    <input
                      type="text"
                      value={chatInput}
                      onChange={(e) => setChatInput(e.target.value)}
                      placeholder="Say something..."
                      className="text-input"
                      maxLength={240}
                    />
                    <button type="submit" className="btn btn-primary btn-sm" disabled={!chatInput.trim()}>
                      <Send size={15} />
                    </button>
                  </form>
                </div>
              )}

              {/* TAB: SETUP / SETTINGS */}
              {rightTab === 'settings' && (
                <div className="panel-section settings-section">
                  {!isOnlineGameActive && (
                    <>
                      <div className="form-group">
                        <label>Time Control</label>
                        <div className="tc-grid">
                          {TIME_CONTROLS.map((tc) => (
                            <button
                              key={tc.id}
                              type="button"
                              className={`tc-chip ${timeControlId === tc.id ? 'active' : ''}`}
                              onClick={() => {
                                setTimeControlId(tc.id);
                                startNewGame(mode, playerSidePref, tc.id);
                              }}
                            >
                              <span className="tc-label">{tc.label}</span>
                              <span className="tc-name">{tc.name}</span>
                            </button>
                          ))}
                        </div>
                      </div>

                      {mode === 'bot' && (
                        <div className="form-group">
                          <label>Play As</label>
                          <div className="segmented-control">
                            {[
                              { id: 'w', label: 'White' },
                              { id: 'random', label: 'Random' },
                              { id: 'b', label: 'Black' },
                            ].map((opt) => (
                              <button
                                key={opt.id}
                                type="button"
                                className={`seg-btn ${playerSidePref === opt.id ? 'active' : ''}`}
                                onClick={() => {
                                  setPlayerSidePref(opt.id);
                                  startNewGame(mode, opt.id, timeControlId);
                                }}
                              >
                                {opt.label}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </>
                  )}

                  <div className="form-group">
                    <label>Board Theme</label>
                    <div className="theme-grid">
                      {Object.values(BOARD_THEMES).map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          className={`theme-chip ${themeId === t.id ? 'active' : ''}`}
                          onClick={() => setThemeId(t.id)}
                        >
                          <span className="theme-swatch">
                            <span style={{ background: t.light }} />
                            <span style={{ background: t.dark }} />
                          </span>
                          <span>{t.name}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="toggle-list">
                    <label className="toggle-item">
                      <span>Show evaluation bar</span>
                      <input
                        type="checkbox"
                        checked={showEval}
                        onChange={(e) => setShowEval(e.target.checked)}
                      />
                    </label>
                    <label className="toggle-item">
                      <span>Sound effects</span>
                      <input
                        type="checkbox"
                        checked={soundOn}
                        onChange={(e) => setSoundOn(e.target.checked)}
                      />
                    </label>
                    {mode === 'local' && (
                      <label className="toggle-item">
                        <span>Auto-flip board on turn</span>
                        <input
                          type="checkbox"
                          checked={autoFlip}
                          onChange={(e) => setAutoFlip(e.target.checked)}
                        />
                      </label>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </aside>
      </main>

      {/* Promotion Picker Modal */}
      {pendingPromotion && (
        <PromotionModal
          color={pendingPromotion.color}
          onSelect={handleSelectPromotion}
          onCancel={() => setPendingPromotion(null)}
        />
      )}
    </div>
  );
}
