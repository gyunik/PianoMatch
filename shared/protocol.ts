export const MAX_PLAYERS = 4;

export type RoomStatus = 'lobby' | 'countdown' | 'playing' | 'results';

export interface PlayerScorePayload {
  score: number;
  combo: number;
  maxCombo: number;
  perfectCount: number;
  goodCount: number;
  missCount: number;
  progress: number;
  finished: boolean;
}

export interface PlayerState extends PlayerScorePayload {
  id: string;
  name: string;
  avatarColor: string;
  avatarEmoji: string;
  isHost: boolean;
  ready: boolean;
}

export interface RoomState {
  code: string;
  status: RoomStatus;
  songId: string;
  speedMultiplier: number;
  players: PlayerState[];
}

export interface RoomActionResult {
  ok: boolean;
  room?: RoomState;
  playerId?: string;
  error?: string;
}

export interface ClientToServerEvents {
  'room:create': (
    payload: { playerName: string; songId?: string },
    ack: (res: RoomActionResult) => void
  ) => void;
  'room:join': (
    payload: { code: string; playerName: string },
    ack: (res: RoomActionResult) => void
  ) => void;
  'room:leave': () => void;
  'room:selectSong': (payload: { songId: string; speedMultiplier?: number }) => void;
  'room:toggleReady': () => void;
  'room:start': () => void;
  'game:scoreUpdate': (payload: PlayerScorePayload) => void;
  'room:backToLobby': () => void;
}

export interface ServerToClientEvents {
  'room:state': (room: RoomState) => void;
  'game:countdown': (payload: {
    seconds: number;
    songId: string;
    speedMultiplier: number;
  }) => void;
  'game:begin': (payload: { songId: string; speedMultiplier: number }) => void;
  'room:error': (payload: { message: string }) => void;
}
