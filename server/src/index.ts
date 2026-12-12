import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cors from 'cors';
import express from 'express';
import { Server } from 'socket.io';
import type {
  ClientToServerEvents,
  ServerToClientEvents,
} from '../../shared/protocol.js';
import { RoomManager } from './rooms.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT ?? 3001);

const app = express();
app.use(cors());
app.use(express.json());

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'pianomatch-server' });
});

// Serve built React app in production when available
const candidateDistPaths = [
  path.resolve(__dirname, '../../../../client/dist'),
  path.resolve(__dirname, '../../../client/dist'),
];
const clientDistPath = candidateDistPaths.find((p) => fs.existsSync(p));
if (clientDistPath) {
  app.use(express.static(clientDistPath));
  app.get('*', (_req, res) => {
    res.sendFile(path.join(clientDistPath, 'index.html'));
  });
}

const httpServer = http.createServer(app);
const io = new Server<ClientToServerEvents, ServerToClientEvents>(httpServer, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST'],
  },
});

const rooms = new RoomManager();

io.on('connection', (socket) => {
  socket.on('room:create', ({ playerName, songId }, ack) => {
    const room = rooms.createRoom(socket.id, playerName, songId);
    socket.join(room.code);
    const publicRoom = rooms.toPublicRoom(room);
    ack({ ok: true, room: publicRoom, playerId: socket.id });
    io.to(room.code).emit('room:state', publicRoom);
  });

  socket.on('room:join', ({ code, playerName }, ack) => {
    const result = rooms.joinRoom(socket.id, code, playerName);
    if (!result.ok) {
      ack({ ok: false, error: result.error });
      return;
    }
    socket.join(result.room.code);
    const publicRoom = rooms.toPublicRoom(result.room);
    ack({ ok: true, room: publicRoom, playerId: socket.id });
    io.to(result.room.code).emit('room:state', publicRoom);
  });

  socket.on('room:leave', () => {
    const previous = rooms.getRoomBySocket(socket.id);
    const prevCode = previous?.code;
    const updated = rooms.leaveRoom(socket.id);
    if (prevCode) {
      socket.leave(prevCode);
    }
    if (updated) {
      io.to(updated.code).emit('room:state', rooms.toPublicRoom(updated));
    }
  });

  socket.on('room:selectSong', ({ songId, speedMultiplier }) => {
    const updated = rooms.selectSong(socket.id, songId, speedMultiplier);
    if (updated) {
      io.to(updated.code).emit('room:state', rooms.toPublicRoom(updated));
    }
  });

  socket.on('room:toggleReady', () => {
    const updated = rooms.toggleReady(socket.id);
    if (updated) {
      io.to(updated.code).emit('room:state', rooms.toPublicRoom(updated));
    }
  });

  socket.on('room:start', () => {
    const room = rooms.getRoomBySocket(socket.id);
    if (!room || room.status !== 'lobby') return;
    const player = room.players.find((p) => p.id === socket.id);
    if (!player?.isHost) return;

    const allReady = room.players.every((p) => p.isHost || p.ready);
    if (!allReady) {
      socket.emit('room:error', {
        message: 'Esperando a que todos los jugadores marquen "Listo".',
      });
      return;
    }

    rooms.resetScoresForMatch(room);
    room.status = 'countdown';
    io.to(room.code).emit('room:state', rooms.toPublicRoom(room));

    const countdownSeconds = 3;
    io.to(room.code).emit('game:countdown', {
      seconds: countdownSeconds,
      songId: room.songId,
      speedMultiplier: room.speedMultiplier,
    });

    if (room.countdownTimer) clearTimeout(room.countdownTimer);
    room.countdownTimer = setTimeout(() => {
      room.countdownTimer = undefined;
      if (room.players.length === 0) return;
      room.status = 'playing';
      io.to(room.code).emit('room:state', rooms.toPublicRoom(room));
      io.to(room.code).emit('game:begin', {
        songId: room.songId,
        speedMultiplier: room.speedMultiplier,
      });
    }, countdownSeconds * 1000);
  });

  socket.on('game:scoreUpdate', (payload) => {
    const updated = rooms.updateScore(socket.id, payload);
    if (updated) {
      io.to(updated.code).emit('room:state', rooms.toPublicRoom(updated));
    }
  });

  socket.on('room:backToLobby', () => {
    const updated = rooms.backToLobby(socket.id);
    if (updated) {
      io.to(updated.code).emit('room:state', rooms.toPublicRoom(updated));
    }
  });

  socket.on('disconnect', () => {
    const updated = rooms.leaveRoom(socket.id);
    if (updated) {
      io.to(updated.code).emit('room:state', rooms.toPublicRoom(updated));
    }
  });
});

httpServer.listen(PORT, '0.0.0.0', () => {
  console.log(`PianoMatch server listening on http://0.0.0.0:${PORT}`);
});
