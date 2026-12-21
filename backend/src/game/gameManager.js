import { Chess } from 'chess.js';

export const TIME_CONTROLS = {
  bullet: { id: 'bullet', label: '1+0 Bullet', initialMs: 60_000, incrementMs: 0 },
  blitz3: { id: 'blitz3', label: '3+2 Blitz', initialMs: 180_000, incrementMs: 2_000 },
  blitz5: { id: 'blitz5', label: '5+0 Blitz', initialMs: 300_000, incrementMs: 0 },
  rapid: { id: 'rapid', label: '10+0 Rapid', initialMs: 600_000, incrementMs: 0 },
  unlimited: { id: 'unlimited', label: 'Unlimited', initialMs: null, incrementMs: 0 },
};

function generateRoomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

export class GameManager {
  constructor() {
    this.rooms = new Map();
    this.socketToRoom = new Map();
    this.matchmakingQueue = []; // [{ socketId, name, timeControlId, joinedAt }]
  }

  createRoom({ socketId, name, timeControlId = 'rapid', preferredColor = 'random', isPrivate = true }) {
    // Leave any previous room or queue
    this.leaveQueue(socketId);
    this.cleanupSocketRoom(socketId);

    let roomId = generateRoomCode();
    while (this.rooms.has(roomId)) {
      roomId = generateRoomCode();
    }

    const tc = TIME_CONTROLS[timeControlId] || TIME_CONTROLS.rapid;
    let hostColor = preferredColor;
    if (hostColor === 'random') {
      hostColor = Math.random() < 0.5 ? 'w' : 'b';
    }

    const room = {
      id: roomId,
      isPrivate,
      timeControl: tc,
      chess: new Chess(),
      players: {
        w: hostColor === 'w' ? { socketId, name: name || 'Player 1', connected: true } : null,
        b: hostColor === 'b' ? { socketId, name: name || 'Player 1', connected: true } : null,
      },
      status: 'waiting', // waiting | active | finished
      winner: null, // 'w' | 'b' | 'draw' | null
      endReason: null,
      lastMove: null,
      clocks: tc.initialMs !== null ? { w: tc.initialMs, b: tc.initialMs } : null,
      lastTickAt: null,
      drawOfferFrom: null, // 'w' | 'b' | null
      rematchVotes: new Set(),
      chat: [],
      createdAt: Date.now(),
    };

    this.rooms.set(roomId, room);
    this.socketToRoom.set(socketId, roomId);
    return { room, color: hostColor };
  }

  joinRoom({ roomId, socketId, name }) {
    const normalizedId = (roomId || '').trim().toUpperCase();
    const room = this.rooms.get(normalizedId);
    if (!room) {
      return { error: 'Room not found. Double-check the room code.' };
    }

    // Check if already in room
    const existingColor = this.getPlayerColor(room, socketId);
    if (existingColor) {
      return { room, color: existingColor, rejoined: true };
    }

    const openColor = !room.players.w ? 'w' : !room.players.b ? 'b' : null;
    if (!openColor) {
      return { error: 'This room is already full.' };
    }

    this.leaveQueue(socketId);
    this.cleanupSocketRoom(socketId);

    room.players[openColor] = { socketId, name: name || 'Player 2', connected: true };
    room.status = 'active';
    room.lastTickAt = Date.now();
    this.socketToRoom.set(socketId, room.id);

    room.chat.push({
      id: `${Date.now()}-${Math.random()}`,
      system: true,
      text: `${name || 'Opponent'} joined the game. Good luck!`,
      timestamp: Date.now(),
    });

    return { room, color: openColor };
  }

  enqueueMatchmaking({ socketId, name, timeControlId = 'rapid' }) {
    this.leaveQueue(socketId);
    this.cleanupSocketRoom(socketId);

    const tc = TIME_CONTROLS[timeControlId] || TIME_CONTROLS.rapid;
    // Try to find a waiting player with the same time control
    const matchIndex = this.matchmakingQueue.findIndex(
      (entry) => entry.timeControlId === tc.id && entry.socketId !== socketId
    );

    if (matchIndex !== -1) {
      const opponent = this.matchmakingQueue.splice(matchIndex, 1)[0];
      const { room, color: oppColor } = this.createRoom({
        socketId: opponent.socketId,
        name: opponent.name,
        timeControlId: tc.id,
        preferredColor: 'random',
        isPrivate: false,
      });

      const { color: myColor } = this.joinRoom({
        roomId: room.id,
        socketId,
        name: name || 'Player',
      });

      return {
        matched: true,
        room,
        players: [
          { socketId: opponent.socketId, color: oppColor },
          { socketId, color: myColor },
        ],
      };
    }

    this.matchmakingQueue.push({
      socketId,
      name: name || 'Player',
      timeControlId: tc.id,
      joinedAt: Date.now(),
    });

    return { matched: false, timeControl: tc };
  }

  leaveQueue(socketId) {
    this.matchmakingQueue = this.matchmakingQueue.filter((e) => e.socketId !== socketId);
  }

  getPlayerColor(room, socketId) {
    if (room.players.w?.socketId === socketId) return 'w';
    if (room.players.b?.socketId === socketId) return 'b';
    return null;
  }

  getRoomBySocket(socketId) {
    const roomId = this.socketToRoom.get(socketId);
    if (!roomId) return null;
    return this.rooms.get(roomId) || null;
  }

  updateClock(room) {
    if (room.status !== 'active' || !room.clocks || !room.lastTickAt) return null;
    const now = Date.now();
    const elapsed = now - room.lastTickAt;
    room.lastTickAt = now;

    const turn = room.chess.turn();
    room.clocks[turn] = Math.max(0, room.clocks[turn] - elapsed);

    if (room.clocks[turn] === 0) {
      room.status = 'finished';
      room.winner = turn === 'w' ? 'b' : 'w';
      room.endReason = 'Time expired';
      return { timedOut: true, loser: turn };
    }
    return { timedOut: false };
  }

  makeMove({ roomId, socketId, from, to, promotion }) {
    const room = this.rooms.get(roomId);
    if (!room) return { error: 'Room not found.' };
    if (room.status !== 'active') return { error: 'Game is not active.' };

    const playerColor = this.getPlayerColor(room, socketId);
    if (!playerColor) return { error: 'You are not a player in this game.' };
    if (room.chess.turn() !== playerColor) return { error: 'Not your turn.' };

    // Update clock before applying move
    const clockResult = this.updateClock(room);
    if (clockResult?.timedOut) {
      return { room, timedOut: true };
    }

    let move;
    try {
      move = room.chess.move({
        from,
        to,
        promotion: promotion || 'q',
      });
    } catch {
      return { error: 'Illegal move.' };
    }

    if (!move) return { error: 'Illegal move.' };

    // Apply time increment to the player who just moved
    if (room.clocks && room.timeControl.incrementMs > 0) {
      room.clocks[playerColor] += room.timeControl.incrementMs;
    }

    room.lastMove = { from: move.from, to: move.to, san: move.san, color: move.color };
    room.drawOfferFrom = null;
    room.lastTickAt = Date.now();

    // Check game end conditions
    if (room.chess.isCheckmate()) {
      room.status = 'finished';
      room.winner = playerColor;
      room.endReason = 'Checkmate';
    } else if (room.chess.isStalemate()) {
      room.status = 'finished';
      room.winner = 'draw';
      room.endReason = 'Stalemate';
    } else if (room.chess.isInsufficientMaterial()) {
      room.status = 'finished';
      room.winner = 'draw';
      room.endReason = 'Insufficient material';
    } else if (room.chess.isThreefoldRepetition()) {
      room.status = 'finished';
      room.winner = 'draw';
      room.endReason = 'Threefold repetition';
    } else if (room.chess.isDraw()) {
      room.status = 'finished';
      room.winner = 'draw';
      room.endReason = '50-move rule draw';
    }

    return { room, move };
  }

  resign({ roomId, socketId }) {
    const room = this.rooms.get(roomId);
    if (!room || room.status !== 'active') return null;
    const color = this.getPlayerColor(room, socketId);
    if (!color) return null;

    this.updateClock(room);
    room.status = 'finished';
    room.winner = color === 'w' ? 'b' : 'w';
    room.endReason = `${color === 'w' ? 'White' : 'Black'} resigned`;
    room.drawOfferFrom = null;
    return room;
  }

  offerDraw({ roomId, socketId }) {
    const room = this.rooms.get(roomId);
    if (!room || room.status !== 'active') return null;
    const color = this.getPlayerColor(room, socketId);
    if (!color) return null;

    room.drawOfferFrom = color;
    return { room, from: color };
  }

  respondDraw({ roomId, socketId, accept }) {
    const room = this.rooms.get(roomId);
    if (!room || room.status !== 'active' || !room.drawOfferFrom) return null;
    const color = this.getPlayerColor(room, socketId);
    if (!color || color === room.drawOfferFrom) return null;

    if (accept) {
      this.updateClock(room);
      room.status = 'finished';
      room.winner = 'draw';
      room.endReason = 'Draw by agreement';
    }
    room.drawOfferFrom = null;
    return { room, accepted: accept };
  }

  requestRematch({ roomId, socketId }) {
    const room = this.rooms.get(roomId);
    if (!room || room.status !== 'finished') return null;
    const color = this.getPlayerColor(room, socketId);
    if (!color) return null;

    room.rematchVotes.add(color);
    if (room.rematchVotes.size === 2) {
      // Swap colors for rematch
      const prevWhite = room.players.w;
      const prevBlack = room.players.b;
      room.players.w = prevBlack;
      room.players.b = prevWhite;
      room.chess = new Chess();
      room.status = 'active';
      room.winner = null;
      room.endReason = null;
      room.lastMove = null;
      room.drawOfferFrom = null;
      room.rematchVotes.clear();
      room.clocks =
        room.timeControl.initialMs !== null
          ? { w: room.timeControl.initialMs, b: room.timeControl.initialMs }
          : null;
      room.lastTickAt = Date.now();
      room.chat.push({
        id: `${Date.now()}-${Math.random()}`,
        system: true,
        text: 'Rematch started! Colors have been swapped.',
        timestamp: Date.now(),
      });
      return { room, started: true };
    }

    return { room, started: false, from: color };
  }

  addChatMessage({ roomId, socketId, text }) {
    const room = this.rooms.get(roomId);
    if (!room) return null;
    const color = this.getPlayerColor(room, socketId);
    if (!color) return null;

    const cleanText = String(text || '').trim().slice(0, 240);
    if (!cleanText) return null;

    const message = {
      id: `${Date.now()}-${Math.random()}`,
      system: false,
      color,
      sender: room.players[color]?.name || (color === 'w' ? 'White' : 'Black'),
      text: cleanText,
      timestamp: Date.now(),
    };
    room.chat.push(message);
    if (room.chat.length > 100) room.chat.shift();
    return { room, message };
  }

  handleDisconnect(socketId) {
    this.leaveQueue(socketId);
    const roomId = this.socketToRoom.get(socketId);
    if (!roomId) return null;
    const room = this.rooms.get(roomId);
    this.socketToRoom.delete(socketId);
    if (!room) return null;

    const color = this.getPlayerColor(room, socketId);
    if (!color) return null;

    room.players[color].connected = false;
    if (room.status === 'active') {
      room.status = 'finished';
      room.winner = color === 'w' ? 'b' : 'w';
      room.endReason = `${color === 'w' ? 'White' : 'Black'} disconnected`;
      room.chat.push({
        id: `${Date.now()}-${Math.random()}`,
        system: true,
        text: `${room.players[color].name} disconnected.`,
        timestamp: Date.now(),
      });
    }

    // Delete empty rooms
    const anyConnected = room.players.w?.connected || room.players.b?.connected;
    if (!anyConnected) {
      this.rooms.delete(roomId);
      return null;
    }

    return room;
  }

  cleanupSocketRoom(socketId) {
    const prevRoomId = this.socketToRoom.get(socketId);
    if (prevRoomId) {
      this.handleDisconnect(socketId);
    }
  }

  tickAllClocks() {
    const timedOutRooms = [];
    for (const room of this.rooms.values()) {
      if (room.status === 'active' && room.clocks) {
        const res = this.updateClock(room);
        if (res?.timedOut) {
          timedOutRooms.push(room);
        }
      }
    }
    return timedOutRooms;
  }

  serializeRoom(room) {
    return {
      id: room.id,
      isPrivate: room.isPrivate,
      timeControl: room.timeControl,
      fen: room.chess.fen(),
      pgn: room.chess.pgn(),
      history: room.chess.history({ verbose: true }),
      turn: room.chess.turn(),
      inCheck: room.chess.isCheck(),
      players: {
        w: room.players.w ? { name: room.players.w.name, connected: room.players.w.connected } : null,
        b: room.players.b ? { name: room.players.b.name, connected: room.players.b.connected } : null,
      },
      status: room.status,
      winner: room.winner,
      endReason: room.endReason,
      lastMove: room.lastMove,
      clocks: room.clocks ? { ...room.clocks } : null,
      drawOfferFrom: room.drawOfferFrom,
      rematchVotes: Array.from(room.rematchVotes),
      chat: room.chat.slice(-50),
    };
  }

  getStats() {
    return {
      activeRooms: this.rooms.size,
      queueSize: this.matchmakingQueue.length,
    };
  }
}
