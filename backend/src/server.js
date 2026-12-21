import http from 'node:http';
import express from 'express';
import cors from 'cors';
import { Server } from 'socket.io';
import { GameManager, TIME_CONTROLS } from './game/gameManager.js';
import { registerGameSockets } from './socket/gameSocket.js';

const PORT = process.env.PORT || 3001;
const ALLOWED_ORIGIN = process.env.CLIENT_ORIGIN || '*';

const app = express();
app.use(cors({ origin: ALLOWED_ORIGIN }));
app.use(express.json());

const gameManager = new GameManager();

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', uptime: process.uptime() });
});

app.get('/api/stats', (_req, res) => {
  res.json({
    onlinePlayers: io.engine.clientsCount,
    timeControls: Object.values(TIME_CONTROLS),
    ...gameManager.getStats(),
  });
});

const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: ALLOWED_ORIGIN,
    methods: ['GET', 'POST'],
  },
});

registerGameSockets(io, gameManager);

server.listen(PORT, () => {
  console.log(`Chess Arena server listening on http://localhost:${PORT}`);
});
