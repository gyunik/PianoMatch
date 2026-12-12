import React from 'react';
import {
  ArrowRight,
  Award,
  CheckCircle2,
  RotateCcw,
  Target,
  Trophy,
  Users,
} from 'lucide-react';
import type { PlayerScorePayload, PlayerState } from '@shared/protocol';
import { calcAccuracy } from '../data/soloProgress';
import type { SongDef } from '../data/songs';

interface ResultsViewProps {
  song: SongDef;
  isMultiplayer: boolean;
  isHost: boolean;
  players: PlayerState[];
  localPlayerId?: string;
  soloStats?: PlayerScorePayload;
  playerName: string;
  requiredAccuracy?: number;
  soloPassed?: boolean;
  nextSong?: SongDef | null;
  onReplaySolo: () => void;
  onNextSong?: () => void;
  onBackToLobby: () => void;
  onExit: () => void;
}

const MEDALS = ['🥇', '🥈', '🥉', '4°'];

export const ResultsView: React.FC<ResultsViewProps> = ({
  song,
  isMultiplayer,
  isHost,
  players,
  localPlayerId,
  soloStats,
  playerName,
  requiredAccuracy = 70,
  soloPassed,
  nextSong,
  onReplaySolo,
  onNextSong,
  onBackToLobby,
  onExit,
}) => {
  const rankedPlayers: Array<PlayerState & { isLocal: boolean }> = isMultiplayer
    ? [...players]
        .sort((a, b) => b.score - a.score)
        .map((p) => ({ ...p, isLocal: p.id === localPlayerId }))
    : [
        {
          id: 'solo',
          name: playerName || 'Vos',
          avatarColor: '#58CC02',
          avatarEmoji: '🎹',
          isHost: true,
          ready: true,
          isLocal: true,
          ...(soloStats ?? {
            score: 0,
            combo: 0,
            maxCombo: 0,
            perfectCount: 0,
            goodCount: 0,
            missCount: 0,
            progress: 1,
            finished: true,
          }),
        },
      ];

  const allFinished = !isMultiplayer || players.every((p) => p.finished);
  const soloAccuracy = !isMultiplayer ? calcAccuracy(rankedPlayers[0]) : 0;
  const didPassSolo = soloPassed ?? soloAccuracy >= requiredAccuracy;

  return (
    <div className="min-h-full w-full bg-[#131F24] px-4 py-8 flex flex-col items-center justify-center">
      <div className="w-full max-w-2xl bg-[#1A2B32] border-2 border-[#233741] rounded-3xl p-6 space-y-6 shadow-2xl">
        <div className="text-center space-y-1">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-[#FFC800]/20 text-[#FFC800] mb-2">
            <Trophy className="w-8 h-8" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-white">
            {isMultiplayer ? '¡Resultados del Duelo!' : '¡Canción Completada!'}
          </h1>
          <p className="text-sm font-bold text-slate-400">
            {song.title} · {song.difficulty}
          </p>
          {isMultiplayer && !allFinished && (
            <p className="text-xs font-extrabold text-[#1CB0F6] animate-pulse pt-1">
              Esperando a que los demás terminen sus últimas notas...
            </p>
          )}
        </div>

        <div className="space-y-3">
          {rankedPlayers.map((p, idx) => {
            const accuracy = calcAccuracy(p);
            return (
              <div
                key={p.id}
                className={`flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl border-2 ${
                  p.isLocal
                    ? 'bg-[#1D3540] border-[#1CB0F6]'
                    : 'bg-[#131F24] border-[#233741]'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="text-2xl w-8 text-center">
                    {MEDALS[idx] ?? `${idx + 1}°`}
                  </span>
                  <div
                    className="w-10 h-10 rounded-xl flex items-center justify-center text-xl shrink-0"
                    style={{ backgroundColor: `${p.avatarColor}28` }}
                  >
                    {p.avatarEmoji}
                  </div>
                  <div className="min-w-0">
                    <div className="font-black text-white text-base truncate">
                      {p.name} {p.isLocal ? '(Vos)' : ''}
                    </div>
                    <div className="text-xs font-bold text-slate-400">
                      {p.perfectCount} Perf · {p.goodCount} Bien · {p.missCount} Miss ·
                      Racha máx {p.maxCombo}x
                    </div>
                  </div>
                </div>

                <div className="text-right">
                  <div className="text-xl font-black text-[#FFC800]">
                    {p.score.toLocaleString()}
                  </div>
                  <div className="inline-flex items-center gap-1 text-xs font-extrabold text-[#58CC02]">
                    <Award className="w-3.5 h-3.5" />
                    {accuracy}% precisión
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {!isMultiplayer && (
          <div
            className={`p-4 rounded-2xl border-2 flex items-start gap-3 ${
              didPassSolo
                ? 'bg-[#58CC02]/15 border-[#58CC02]/50 text-[#D9F99D]'
                : 'bg-amber-500/15 border-amber-500/40 text-amber-200'
            }`}
          >
            {didPassSolo ? (
              <CheckCircle2 className="w-5 h-5 text-[#58CC02] shrink-0 mt-0.5" />
            ) : (
              <Target className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
            )}
            <div className="text-sm font-bold space-y-0.5">
              {didPassSolo ? (
                <>
                  <div className="font-black text-white">
                    ¡Canción superada! ({soloAccuracy}% ≥ {requiredAccuracy}%)
                  </div>
                  <div className="text-xs text-slate-300">
                    {nextSong
                      ? `Siguiente canción desbloqueada: ${nextSong.title}`
                      : `¡Completaste todas las canciones del nivel ${song.difficulty}!`}
                  </div>
                </>
              ) : (
                <>
                  <div className="font-black text-white">
                    Necesitás {requiredAccuracy}% de precisión para avanzar (lograste {soloAccuracy}%)
                  </div>
                  <div className="text-xs text-slate-300">
                    Volvé a intentarlo o ajustá la precisión mínima en el menú principal.
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          {isMultiplayer ? (
            isHost ? (
              <button
                type="button"
                onClick={onBackToLobby}
                className="flex items-center gap-2 px-6 py-3 rounded-2xl bg-[#58CC02] hover:bg-[#61E002] text-[#0F191E] font-black text-sm uppercase border-b-4 border-[#46A302] active:translate-y-[2px]"
              >
                <Users className="w-4 h-4" />
                Volver al Lobby
              </button>
            ) : (
              <div className="text-xs font-extrabold text-slate-400 px-3">
                El anfitrión puede iniciar la revancha desde el lobby
              </div>
            )
          ) : (
            <>
              {didPassSolo && nextSong && onNextSong && (
                <button
                  type="button"
                  onClick={onNextSong}
                  className="flex items-center gap-2 px-6 py-3 rounded-2xl bg-[#58CC02] hover:bg-[#61E002] text-[#0F191E] font-black text-sm uppercase border-b-4 border-[#46A302] active:translate-y-[2px]"
                >
                  Siguiente: {nextSong.title}
                  <ArrowRight className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                onClick={onReplaySolo}
                className={`flex items-center gap-2 px-6 py-3 rounded-2xl font-black text-sm uppercase border-b-4 active:translate-y-[2px] ${
                  didPassSolo && nextSong && onNextSong
                    ? 'bg-[#1CB0F6] hover:bg-[#38BDF8] text-[#0F191E] border-[#0284C7]'
                    : 'bg-[#58CC02] hover:bg-[#61E002] text-[#0F191E] border-[#46A302]'
                }`}
              >
                <RotateCcw className="w-4 h-4" />
                {didPassSolo ? 'Jugar otra vez' : 'Reintentar'}
              </button>
            </>
          )}

          <button
            type="button"
            onClick={onExit}
            className="px-5 py-3 rounded-2xl bg-[#233741] hover:bg-[#2C4552] text-slate-200 font-black text-sm uppercase border-b-4 border-[#0F191E] active:translate-y-[2px]"
          >
            Inicio
          </button>
        </div>
      </div>
    </div>
  );
};
