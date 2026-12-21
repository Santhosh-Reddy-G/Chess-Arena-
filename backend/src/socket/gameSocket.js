export function registerGameSockets(io, gameManager) {
  function broadcastStats() {
    io.emit('server-stats', {
      onlinePlayers: io.engine.clientsCount,
      ...gameManager.getStats(),
    });
  }

  function emitRoomState(room) {
    io.to(room.id).emit('game-state', gameManager.serializeRoom(room));
  }

  io.on('connection', (socket) => {
    broadcastStats();

    socket.on('create-room', ({ name, timeControlId, preferredColor } = {}) => {
      const { room, color } = gameManager.createRoom({
        socketId: socket.id,
        name,
        timeControlId,
        preferredColor,
        isPrivate: true,
      });

      socket.join(room.id);
      socket.emit('room-joined', {
        roomId: room.id,
        playerColor: color,
        state: gameManager.serializeRoom(room),
      });
      broadcastStats();
    });

    socket.on('join-room', ({ roomId, name } = {}) => {
      const result = gameManager.joinRoom({
        roomId,
        socketId: socket.id,
        name,
      });

      if (result.error) {
        socket.emit('room-error', { message: result.error });
        return;
      }

      socket.join(result.room.id);
      socket.emit('room-joined', {
        roomId: result.room.id,
        playerColor: result.color,
        state: gameManager.serializeRoom(result.room),
      });
      emitRoomState(result.room);
      broadcastStats();
    });

    socket.on('find-match', ({ name, timeControlId } = {}) => {
      const result = gameManager.enqueueMatchmaking({
        socketId: socket.id,
        name,
        timeControlId,
      });

      if (result.matched) {
        for (const player of result.players) {
          const targetSocket = io.sockets.sockets.get(player.socketId);
          if (targetSocket) {
            targetSocket.join(result.room.id);
            targetSocket.emit('room-joined', {
              roomId: result.room.id,
              playerColor: player.color,
              state: gameManager.serializeRoom(result.room),
              matched: true,
            });
          }
        }
        emitRoomState(result.room);
      } else {
        socket.emit('matchmaking-waiting', { timeControl: result.timeControl });
      }
      broadcastStats();
    });

    socket.on('cancel-match', () => {
      gameManager.leaveQueue(socket.id);
      socket.emit('matchmaking-cancelled');
      broadcastStats();
    });

    socket.on('make-move', ({ roomId, from, to, promotion } = {}) => {
      const result = gameManager.makeMove({
        roomId,
        socketId: socket.id,
        from,
        to,
        promotion,
      });

      if (result.error) {
        socket.emit('move-error', { message: result.error });
        return;
      }

      emitRoomState(result.room);
    });

    socket.on('resign', ({ roomId } = {}) => {
      const room = gameManager.resign({ roomId, socketId: socket.id });
      if (room) emitRoomState(room);
    });

    socket.on('offer-draw', ({ roomId } = {}) => {
      const result = gameManager.offerDraw({ roomId, socketId: socket.id });
      if (result) emitRoomState(result.room);
    });

    socket.on('respond-draw', ({ roomId, accept } = {}) => {
      const result = gameManager.respondDraw({ roomId, socketId: socket.id, accept });
      if (result) emitRoomState(result.room);
    });

    socket.on('request-rematch', ({ roomId } = {}) => {
      const result = gameManager.requestRematch({ roomId, socketId: socket.id });
      if (!result) return;

      if (result.started) {
        // Send updated assigned colors because rematch swaps sides
        const whiteSocket = io.sockets.sockets.get(result.room.players.w?.socketId);
        const blackSocket = io.sockets.sockets.get(result.room.players.b?.socketId);
        if (whiteSocket) whiteSocket.emit('color-updated', { playerColor: 'w' });
        if (blackSocket) blackSocket.emit('color-updated', { playerColor: 'b' });
      }
      emitRoomState(result.room);
    });

    socket.on('send-chat', ({ roomId, text } = {}) => {
      const result = gameManager.addChatMessage({ roomId, socketId: socket.id, text });
      if (result) {
        io.to(result.room.id).emit('chat-message', result.message);
      }
    });

    socket.on('leave-room', () => {
      const room = gameManager.handleDisconnect(socket.id);
      if (room) {
        emitRoomState(room);
      }
      broadcastStats();
    });

    socket.on('disconnect', () => {
      const room = gameManager.handleDisconnect(socket.id);
      if (room) {
        emitRoomState(room);
      }
      broadcastStats();
    });
  });

  // Periodic server-side clock expiration check
  setInterval(() => {
    const timedOutRooms = gameManager.tickAllClocks();
    for (const room of timedOutRooms) {
      emitRoomState(room);
    }
  }, 500);
}
