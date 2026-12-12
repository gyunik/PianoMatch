import React from 'react';
import {
  CheckCircle2,
  Gauge,
  Lock,
  Minus,
  Play,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Target,
} from 'lucide-react';
import {
  MAX_REQUIRED_ACCURACY,
  MIN_REQUIRED_ACCURACY,
  type SoloProgressState,
} from '../data/soloProgress';
import {
  getSongsByLevel,
  SONG_LEVELS,
  type SongDef,
  type SongDifficulty,
} from '../data/songs';

interface SoloModeCardProps {
  progress: SoloProgressState;
  selectedSongId: string;
  speedMultiplier: number;
  onSelectLevel: (level: SongDifficulty) => void;
  onSelectSong: (songId: string) => void;
  onChangeRequiredAccuracy: (value: number) => void;
  onChangeSpeed: (speed: number) => void;
  onResetProgress: () => void;
  onStartSolo: (songId: string) => void;
}

const SPEEDS = [
  { value: 0.8, label: '0.8×' },
  { value: 1, label: '1.0×' },
  { value: 1.2, label: '1.2×' },
];

export const SoloModeCard: React.FC<SoloModeCardProps> = ({
  progress,
  selectedSongId,
  speedMultiplier,
  onSelectLevel,
  onSelectSong,
  onChangeRequiredAccuracy,
  onChangeSpeed,
  onResetProgress,
  onStartSolo,
}) => {
  const activeLevelMeta =
    SONG_LEVELS.find((l) => l.id === progress.selectedLevel) ?? SONG_LEVELS[0];
  const levelSongs = getSongsByLevel(progress.selectedLevel);
  const unlockedCount = progress.unlockedCountByLevel[progress.selectedLevel] ?? 1;

  const selectedSongIndex = levelSongs.findIndex((s) => s.id === selectedSongId);
  const activeSong: SongDef =
    selectedSongIndex >= 0 && selectedSongIndex < unlockedCount
      ? levelSongs[selectedSongIndex]
      : levelSongs[Math.min(unlockedCount - 1, levelSongs.length - 1)];

  const activeSongNum =
    levelSongs.findIndex((s) => s.id === activeSong.id) + 1;

  return (
    <div className="bg-[#16232A]/95 border border-[#263B46] rounded-3xl p-5 flex flex-col justify-between space-y-4 shadow-xl">
      <div className="space-y-3.5">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#58CC02]/20 text-[#58CC02] text-xs font-black">
            <Sparkles className="w-3.5 h-3.5" />
            MODO SOLO · 3 NIVELES
          </div>

          <button
            type="button"
            onClick={onResetProgress}
            title="Reiniciar progreso guardado"
            className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-400 hover:text-slate-200 px-2 py-1 rounded-lg hover:bg-[#1E313B] transition-colors"
          >
            <RotateCcw className="w-3 h-3" />
            Reiniciar progreso
          </button>
        </div>

        <div>
          <h2 className="text-xl font-black text-white">
            Elegí nivel y canción
          </h2>
          <p className="text-xs font-semibold text-slate-400 mt-0.5">
            {activeLevelMeta.description}
          </p>
        </div>

        {/* 3 Level Tabs */}
        <div className="grid grid-cols-3 gap-2">
          {SONG_LEVELS.map((lvl) => {
            const songsInLvl = getSongsByLevel(lvl.id);
            const completedCount = songsInLvl.filter(
              (s) => progress.passedSongIds[s.id]
            ).length;
            const isSelected = progress.selectedLevel === lvl.id;

            return (
              <button
                key={lvl.id}
                type="button"
                onClick={() => onSelectLevel(lvl.id)}
                className={`p-2.5 rounded-2xl border-2 text-left transition-all ${
                  isSelected
                    ? 'bg-[#1D3540] shadow-md'
                    : 'bg-[#101B20] border-[#233741] hover:border-[#34515F]'
                }`}
                style={{
                  borderColor: isSelected ? lvl.accentColor : undefined,
                }}
              >
                <div
                  className="text-xs font-black truncate"
                  style={{ color: isSelected ? lvl.accentColor : '#E2E8F0' }}
                >
                  {lvl.label}
                </div>
                <div className="text-[11px] font-extrabold text-slate-400 mt-0.5">
                  {completedCount}/{songsInLvl.length} listas
                </div>
              </button>
            );
          })}
        </div>

        {/* Configurable Accuracy Threshold & Speed */}
        <div className="bg-[#101B20] border border-[#233741] rounded-2xl p-3 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-extrabold text-slate-200">
              <Target className="w-4 h-4 text-[#FFC800]" />
              <span>Precisión para avanzar:</span>
              <span className="px-2 py-0.5 rounded-md bg-[#FFC800]/20 text-[#FFC800] font-black">
                {progress.requiredAccuracy}%
              </span>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() =>
                  onChangeRequiredAccuracy(progress.requiredAccuracy - 5)
                }
                disabled={progress.requiredAccuracy <= MIN_REQUIRED_ACCURACY}
                className="w-7 h-7 rounded-lg bg-[#1E313B] hover:bg-[#28424F] disabled:opacity-40 flex items-center justify-center text-white"
                aria-label="Reducir precisión mínima"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() =>
                  onChangeRequiredAccuracy(progress.requiredAccuracy + 5)
                }
                disabled={progress.requiredAccuracy >= MAX_REQUIRED_ACCURACY}
                className="w-7 h-7 rounded-lg bg-[#1E313B] hover:bg-[#28424F] disabled:opacity-40 flex items-center justify-center text-white"
                aria-label="Aumentar precisión mínima"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <SlidersHorizontal className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <input
              type="range"
              min={MIN_REQUIRED_ACCURACY}
              max={MAX_REQUIRED_ACCURACY}
              step={5}
              value={progress.requiredAccuracy}
              onChange={(e) => onChangeRequiredAccuracy(Number(e.target.value))}
              className="w-full accent-[#FFC800] cursor-pointer"
              aria-label="Configurar porcentaje mínimo de precisión"
            />
          </div>

          <div className="flex items-center justify-between pt-1 border-t border-[#1D2E37]">
            <span className="flex items-center gap-1.5 text-[11px] font-extrabold text-slate-400">
              <Gauge className="w-3.5 h-3.5 text-[#1CB0F6]" />
              Velocidad
            </span>
            <div className="flex items-center gap-1.5">
              {SPEEDS.map((sp) => {
                const active = speedMultiplier === sp.value;
                return (
                  <button
                    key={sp.value}
                    type="button"
                    onClick={() => onChangeSpeed(sp.value)}
                    className={`px-2 py-0.5 rounded-lg text-[11px] font-black transition-colors ${
                      active
                        ? 'bg-[#1CB0F6] text-[#0F191E]'
                        : 'bg-[#1A2B32] text-slate-300 hover:text-white'
                    }`}
                  >
                    {sp.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* 10 Songs List */}
        <div className="max-h-64 overflow-y-auto pr-1 space-y-2">
          {levelSongs.map((song, idx) => {
            const isUnlocked = idx < unlockedCount;
            const isPassed = Boolean(progress.passedSongIds[song.id]);
            const bestAcc = progress.bestAccuracyBySong[song.id];
            const isActive = activeSong.id === song.id;

            return (
              <button
                key={song.id}
                type="button"
                disabled={!isUnlocked}
                onClick={() => onSelectSong(song.id)}
                className={`w-full text-left p-2.5 rounded-2xl border-2 transition-all flex items-center justify-between gap-2.5 ${
                  !isUnlocked
                    ? 'bg-[#0D161A] border-[#1B2B33] opacity-60 cursor-not-allowed'
                    : isActive
                    ? 'bg-[#1A3326] border-[#58CC02] shadow-[0_0_14px_rgba(88,204,2,0.2)]'
                    : 'bg-[#101B20] border-[#233741] hover:border-[#34515F]'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className={`w-8 h-8 rounded-xl flex items-center justify-center text-xs font-black shrink-0 ${
                      !isUnlocked
                        ? 'bg-[#17252C] text-slate-500'
                        : isPassed
                        ? 'bg-[#58CC02]/20 text-[#58CC02]'
                        : isActive
                        ? 'bg-[#58CC02] text-[#0F191E]'
                        : 'bg-[#1E313B] text-slate-200'
                    }`}
                  >
                    {!isUnlocked ? (
                      <Lock className="w-3.5 h-3.5" />
                    ) : isPassed ? (
                      <CheckCircle2 className="w-4 h-4" />
                    ) : (
                      String(idx + 1).padStart(2, '0')
                    )}
                  </div>

                  <div className="min-w-0">
                    <div className="font-black text-xs text-white truncate">
                      {song.title}
                    </div>
                    <div className="text-[11px] font-semibold text-slate-400 truncate">
                      {isUnlocked
                        ? `${song.bpm} BPM · ${song.notes.length} notas`
                        : `Requiere ${progress.requiredAccuracy}% en la #${idx}`}
                    </div>
                  </div>
                </div>

                {bestAcc !== undefined && (
                  <span
                    className={`px-2 py-0.5 rounded-lg text-[11px] font-black shrink-0 ${
                      bestAcc >= progress.requiredAccuracy
                        ? 'bg-[#58CC02]/20 text-[#58CC02]'
                        : 'bg-amber-500/20 text-amber-300'
                    }`}
                  >
                    {bestAcc}%
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      <button
        type="button"
        onClick={() => onStartSolo(activeSong.id)}
        className="w-full flex items-center justify-center gap-2 py-3.5 px-5 rounded-2xl bg-[#58CC02] hover:bg-[#61E002] text-[#0F191E] font-black text-sm sm:text-base uppercase tracking-wide border-b-4 border-[#46A302] shadow-[0_0_24px_rgba(88,204,2,0.3)] active:translate-y-[2px] transition-all"
      >
        <Play className="w-5 h-5 fill-current" />
        Tocar #{activeSongNum}: {activeSong.title}
      </button>
    </div>
  );
};
