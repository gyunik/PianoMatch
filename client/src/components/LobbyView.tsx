import React, { useState } from 'react';
import {
  Check,
  Copy,
  Crown,
  Gauge,
  LogOut,
  Music,
  Play,
  Users,
} from 'lucide-react';
import { MAX_PLAYERS, type RoomState } from '@shared/protocol';
import {
  getSongById,
  getSongsByLevel,
  SONG_LEVELS,
  type SongDifficulty,
} from '../data/songs';

interface LobbyViewProps {
  room: RoomState;
  localPlayerId: string;
  errorMsg: string | null;
  onSelectSong: (songId: string, speedMultiplier?: number) => void;
  onToggleReady: () => void;
  onStartGame: () => void;
  onLeaveRoom: () => void;
}

const SPEEDS = [
  { value: 0.8, label: '0.8× Lento' },
  { value: 1, label: '1.0× Normal' },
  { value: 1.2, label: '1.2× Rápido' },
];

export const LobbyView: React.FC<LobbyViewProps> = ({
  room,
  localPlayerId,
  errorMsg,
  onSelectSong,
  onToggleReady,
  onStartGame,
  onLeaveRoom,
}) => {
  const [copied, setCopied] = useState(false);
  const [activeLevel, setActiveLevel] = useState<SongDifficulty>(
    () => getSongById(room.songId).difficulty
  );
  const visibleSongs = getSongsByLevel(activeLevel);

  const me = room.players.find((p) => p.id === localPlayerId);
  const isHost = Boolean(me?.isHost);

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(room.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard may be blocked in non-HTTPS contexts
    }
  };

  return (
    <div className="min-h-full w-full bg-[#131F24] px-4 py-6 flex flex-col items-center">
      <div className="w-full max-w-4xl space-y-5">
        {/* Top bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 bg-[#1A2B32] border-2 border-[#233741] rounded-2xl p-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onLeaveRoom}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#233741] hover:bg-[#2C4552] text-sm font-extrabold text-slate-200 border-b-4 border-[#0F191E] active:translate-y-[2px]"
            >
              <LogOut className="w-4 h-4" />
              Salir
            </button>
            <div>
              <div className="text-xs font-extrabold uppercase tracking-wider text-slate-400">
                Sala Online ({room.players.length}/{MAX_PLAYERS})
              </div>
              <div className="flex items-center gap-2">
                <span className="text-2xl sm:text-3xl font-black tracking-widest text-[#FFC800]">
                  {room.code}
                </span>
                <button
                  type="button"
                  onClick={copyCode}
                  className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#233741] hover:bg-[#2C4552] text-xs font-extrabold text-sky-300"
                >
                  {copied ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#58CC02]" />
                      Copiado
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      Copiar
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>

          {isHost ? (
            <button
              type="button"
              onClick={onStartGame}
              className="flex items-center gap-2 px-6 py-3 rounded-2xl font-black text-base uppercase tracking-wide border-b-4 transition-all bg-[#58CC02] hover:bg-[#61E002] text-[#0F191E] border-[#46A302] active:translate-y-[2px]"
            >
              <Play className="w-5 h-5 fill-current" />
              ¡Empezar Duelo! ({room.players.length}/{MAX_PLAYERS})
            </button>
          ) : (
            <button
              type="button"
              onClick={onToggleReady}
              className={`flex items-center gap-2 px-6 py-3 rounded-2xl font-black text-base uppercase tracking-wide border-b-4 active:translate-y-[2px] ${
                me?.ready
                  ? 'bg-[#58CC02] text-[#0F191E] border-[#46A302]'
                  : 'bg-[#1CB0F6] hover:bg-[#38BDF8] text-[#0F191E] border-[#0284C7]'
              }`}
            >
              <Check className="w-5 h-5" />
              {me?.ready ? '¡Estoy Listo!' : 'Marcar Listo'}
            </button>
          )}
        </div>

        {errorMsg && (
          <div className="px-4 py-3 rounded-xl bg-rose-500/20 border border-rose-500/50 text-rose-200 text-sm font-bold">
            {errorMsg}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Players list (4 slots) */}
          <div className="lg:col-span-5 bg-[#1A2B32] border-2 border-[#233741] rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-base font-black text-white">
                <Users className="w-5 h-5 text-[#1CB0F6]" />
                Jugadores en sala
              </h2>
              <span className="text-xs font-extrabold text-slate-400">
                Máx. {MAX_PLAYERS}
              </span>
            </div>

            <div className="space-y-2.5">
              {Array.from({ length: MAX_PLAYERS }).map((_, slotIdx) => {
                const player = room.players[slotIdx];
                if (!player) {
                  return (
                    <div
                      key={`empty-${slotIdx}`}
                      className="flex items-center justify-between px-3.5 py-3 rounded-xl border-2 border-dashed border-[#2A414D] text-slate-500 text-sm font-bold"
                    >
                      <span>Espacio libre #{slotIdx + 1} (opcional)</span>
                      <span className="text-xs">Código: {room.code}</span>
                    </div>
                  );
                }

                const isMe = player.id === localPlayerId;
                return (
                  <div
                    key={player.id}
                    className={`flex items-center justify-between px-3.5 py-3 rounded-xl border-2 ${
                      isMe
                        ? 'bg-[#1D3540] border-[#1CB0F6]'
                        : 'bg-[#131F24] border-[#233741]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className="w-9 h-9 rounded-xl flex items-center justify-center text-lg shrink-0"
                        style={{ backgroundColor: `${player.avatarColor}28` }}
                      >
                        {player.avatarEmoji}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 font-black text-sm text-white truncate">
                          <span className="truncate">{player.name}</span>
                          {isMe && (
                            <span className="text-[11px] text-[#1CB0F6]">(Vos)</span>
                          )}
                          {player.isHost && (
                            <Crown className="w-3.5 h-3.5 text-[#FFC800] shrink-0" />
                          )}
                        </div>
                        <div className="text-[11px] font-bold text-slate-400">
                          {player.isHost ? 'Anfitrión' : 'Invitado'}
                        </div>
                      </div>
                    </div>

                    <span
                      className={`px-2.5 py-1 rounded-lg text-xs font-black ${
                        player.ready
                          ? 'bg-[#58CC02]/20 text-[#58CC02]'
                          : 'bg-amber-500/20 text-amber-300'
                      }`}
                    >
                      {player.ready ? 'Listo' : 'Pendiente'}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Song & speed selector */}
          <div className="lg:col-span-7 bg-[#1A2B32] border-2 border-[#233741] rounded-2xl p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-base font-black text-white">
                <Music className="w-5 h-5 text-[#58CC02]" />
                Elegir canción
              </h2>
              {!isHost && (
                <span className="text-xs font-bold text-slate-400">
                  El anfitrión elige la canción
                </span>
              )}
            </div>

            {/* Level tabs */}
            <div className="grid grid-cols-3 gap-2">
              {SONG_LEVELS.map((lvl) => {
                const active = activeLevel === lvl.id;
                return (
                  <button
                    key={lvl.id}
                    type="button"
                    onClick={() => setActiveLevel(lvl.id)}
                    className={`py-2 px-3 rounded-xl border-2 text-xs font-black transition-all ${
                      active
                        ? 'bg-[#1D3540] text-white'
                        : 'bg-[#131F24] border-[#233741] text-slate-400 hover:text-slate-200'
                    }`}
                    style={{ borderColor: active ? lvl.accentColor : undefined }}
                  >
                    {lvl.label}
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-72 overflow-y-auto pr-1">
              {visibleSongs.map((song) => {
                const selected = room.songId === song.id;
                return (
                  <button
                    key={song.id}
                    type="button"
                    disabled={!isHost}
                    onClick={() => onSelectSong(song.id, room.speedMultiplier)}
                    className={`text-left p-3.5 rounded-xl border-2 transition-all ${
                      selected
                        ? 'bg-[#1D3540] border-[#58CC02]'
                        : 'bg-[#131F24] border-[#233741] hover:border-[#34515F]'
                    } ${!isHost ? 'cursor-default' : 'cursor-pointer'}`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-black text-sm text-white">
                        {song.title}
                      </span>
                      <span
                        className="text-[11px] font-black px-2 py-0.5 rounded-full"
                        style={{
                          backgroundColor: `${song.accentColor}25`,
                          color: song.accentColor,
                        }}
                      >
                        {song.difficulty}
                      </span>
                    </div>
                    <p className="text-xs font-semibold text-slate-400 mt-1">
                      {song.subtitle}
                    </p>
                    <div className="text-[11px] font-extrabold text-slate-500 mt-2">
                      {song.bpm} BPM · {song.notes.length} notas
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Speed selector */}
            <div className="pt-2 border-t border-[#233741] flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-1.5 text-xs font-extrabold text-slate-300">
                <Gauge className="w-4 h-4 text-[#FFC800]" />
                Velocidad:
              </div>
              <div className="flex items-center gap-2">
                {SPEEDS.map((sp) => {
                  const active = room.speedMultiplier === sp.value;
                  return (
                    <button
                      key={sp.value}
                      type="button"
                      disabled={!isHost}
                      onClick={() => onSelectSong(room.songId, sp.value)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-black border-b-2 transition-all ${
                        active
                          ? 'bg-[#1CB0F6] text-[#0F191E] border-[#0284C7]'
                          : 'bg-[#131F24] text-slate-300 border-[#0D161A]'
                      } ${!isHost ? 'opacity-80 cursor-default' : ''}`}
                    >
                      {sp.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
