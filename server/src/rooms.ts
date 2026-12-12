import {
  MAX_PLAYERS,
  type PlayerScorePayload,
  type PlayerState,
  type RoomState,
} from '../../shared/protocol.js';

const AVATAR_THEMES = [
  { color: '#58CC02', emoji: '🎹' },
  { color: '#1CB0F6', emoji: '🦊' },
  { color: '#CE82FF', emoji: '🦉' },
  { color: '#FF9600', emoji: '🦁' },
];

const ROOM_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export interface InternalRoom extends RoomState {
  countdownTimer?: NodeJS.Timeout;
}

export class RoomManager {
  private rooms = new Map<string, InternalRoom>();
  private socketToRoom = new Map<string, string>();

  private generateCode(): string {
    for (let attempt = 0; attempt < 100; attempt++) {
      let code = '';
      for (let i = 0; i < 4; i++) {
        code += ROOM_ALPHABET[Math.floor(Math.random() * ROOM_ALPHABET.length)];
      }
      if (!this.rooms.has(code)) {
        return code;
      }
    }
    return String(Math.floor(1000 + Math.random() * 9000));
  }

  private createPlayer(
    id: string,
    rawName: string,
    isHost: boolean,
    slotIndex: number
  ): PlayerState {
    const cleanName = rawName.trim().slice(0, 18) || `Jugador ${slotIndex + 1}`;
    const theme = AVATAR_THEMES[slotIndex % AVATAR_THEMES.length];
    return {
      id,
      name: cleanName,
      avatarColor: theme.color,
      avatarEmoji: theme.emoji,
      isHost,
      ready: isHost,
      score: 0,
      combo: 0,
      maxCombo: 0,
      perfectCount: 0,
      goodCount: 0,
      missCount: 0,
      progress: 0,
      finished: false,
    };
  }

  public toPublicRoom(room: InternalRoom): RoomState {
    return {
      code: room.code,
      status: room.status,
      songId: room.songId,
      speedMultiplier: room.speedMultiplier,
      players: room.players,
    };
  }

  public getRoomBySocket(socketId: string): InternalRoom | undefined {
    const code = this.socketToRoom.get(socketId);
    if (!code) return undefined;
    return this.rooms.get(code);
  }

  public createRoom(
    socketId: string,
    playerName: string,
    songId = 'twinkle'
  ): InternalRoom {
    this.leaveRoom(socketId);
    const code = this.generateCode();
    const host = this.createPlayer(socketId, playerName, true, 0);
    const room: InternalRoom = {
      code,
      status: 'lobby',
      songId,
      speedMultiplier: 1,
      players: [host],
    };
    this.rooms.set(code, room);
    this.socketToRoom.set(socketId, code);
    return room;
  }

  public joinRoom(
    socketId: string,
    rawCode: string,
    playerName: string
  ): { ok: true; room: InternalRoom } | { ok: false; error: string } {
    const code = rawCode.trim().toUpperCase();
    const room = this.rooms.get(code);
    if (!room) {
      return { ok: false, error: 'No encontramos una sala con ese código.' };
    }
    if (room.players.length >= MAX_PLAYERS) {
      return { ok: false, error: 'La sala ya está llena (máximo 4 jugadores).' };
    }
    if (room.status !== 'lobby') {
      return { ok: false, error: 'La partida ya comenzó. Esperá a que vuelvan al lobby.' };
    }

    this.leaveRoom(socketId);
    const usedColors = new Set(room.players.map((p) => p.avatarColor));
    let slotIndex = AVATAR_THEMES.findIndex((t) => !usedColors.has(t.color));
    if (slotIndex === -1) slotIndex = room.players.length;

    const player = this.createPlayer(socketId, playerName, false, slotIndex);
    room.players.push(player);
    this.socketToRoom.set(socketId, code);
    return { ok: true, room };
  }

  public leaveRoom(socketId: string): InternalRoom | undefined {
    const code = this.socketToRoom.get(socketId);
    if (!code) return undefined;
    this.socketToRoom.delete(socketId);

    const room = this.rooms.get(code);
    if (!room) return undefined;

    room.players = room.players.filter((p) => p.id !== socketId);
    if (room.players.length === 0) {
      if (room.countdownTimer) clearTimeout(room.countdownTimer);
      this.rooms.delete(code);
      return undefined;
    }

    if (!room.players.some((p) => p.isHost)) {
      room.players[0].isHost = true;
      room.players[0].ready = true;
    }

    if (room.status === 'playing' && room.players.every((p) => p.finished)) {
      room.status = 'results';
    }

    return room;
  }

  public selectSong(
    socketId: string,
    songId: string,
    speedMultiplier?: number
  ): InternalRoom | undefined {
    const room = this.getRoomBySocket(socketId);
    if (!room || room.status !== 'lobby') return undefined;
    const player = room.players.find((p) => p.id === socketId);
    if (!player?.isHost) return undefined;

    room.songId = songId;
    if (speedMultiplier && [0.8, 1, 1.2].includes(speedMultiplier)) {
      room.speedMultiplier = speedMultiplier;
    }
    return room;
  }

  public toggleReady(socketId: string): InternalRoom | undefined {
    const room = this.getRoomBySocket(socketId);
    if (!room || room.status !== 'lobby') return undefined;
    const player = room.players.find((p) => p.id === socketId);
    if (!player || player.isHost) return undefined;
    player.ready = !player.ready;
    return room;
  }

  public resetScoresForMatch(room: InternalRoom): void {
    for (const player of room.players) {
      player.score = 0;
      player.combo = 0;
      player.maxCombo = 0;
      player.perfectCount = 0;
      player.goodCount = 0;
      player.missCount = 0;
      player.progress = 0;
      player.finished = false;
    }
  }

  public updateScore(
    socketId: string,
    payload: PlayerScorePayload
  ): InternalRoom | undefined {
    const room = this.getRoomBySocket(socketId);
    if (!room || (room.status !== 'playing' && room.status !== 'results')) {
      return undefined;
    }
    const player = room.players.find((p) => p.id === socketId);
    if (!player) return undefined;

    player.score = Math.max(0, Math.round(payload.score));
    player.combo = Math.max(0, Math.round(payload.combo));
    player.maxCombo = Math.max(player.maxCombo, Math.round(payload.maxCombo));
    player.perfectCount = Math.max(0, Math.round(payload.perfectCount));
    player.goodCount = Math.max(0, Math.round(payload.goodCount));
    player.missCount = Math.max(0, Math.round(payload.missCount));
    player.progress = Math.min(1, Math.max(0, payload.progress));
    player.finished = Boolean(payload.finished);

    if (room.status === 'playing' && room.players.every((p) => p.finished)) {
      room.status = 'results';
    }

    return room;
  }

  public backToLobby(socketId: string): InternalRoom | undefined {
    const room = this.getRoomBySocket(socketId);
    if (!room) return undefined;
    const player = room.players.find((p) => p.id === socketId);
    if (!player?.isHost) return undefined;

    if (room.countdownTimer) {
      clearTimeout(room.countdownTimer);
      room.countdownTimer = undefined;
    }

    room.status = 'lobby';
    this.resetScoresForMatch(room);
    for (const p of room.players) {
      p.ready = p.isHost;
    }
    return room;
  }
}
