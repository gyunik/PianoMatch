import React, { useState } from 'react';
import {
  CheckCircle2,
  Gauge,
  Lock,
  Minus,
  Play,
  Plus,
  RotateCcw,
  Settings,
  Sparkles,
  Target,
  X,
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
  { value: 0.8, label: '0.8× Lento' },
  { value: 1, label: '1.0× Normal' },
  { value: 1.2, label: '1.2× Rápido' },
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
  const [showSettingsModal, setShowSettingsModal] = useState(false);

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
    <>
      <div className="bg-[#131F26]/95 border border-[#263B46] rounded-3xl p-4 sm:p-5 flex flex-col justify-between space-y-3 shadow-xl h-full">
        <div className="space-y-3">
          {/* Header */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#58CC02]/15 border border-[#58CC02]/30 text-[#58CC02] text-xs font-black">
              <Sparkles className="w-3.5 h-3.5" />
              MODO SOLO · 3 NIVELES
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setShowSettingsModal(true)}
                className="inline-flex items-center gap-1.5 text-[11px] font-extrabold text-slate-200 hover:text-white px-2.5 py-1.5 rounded-xl bg-[#0B1419] hover:bg-[#17262E] border border-[#263B46] transition-colors"
                title="Configurar precisión mínima y velocidad"
              >
                <Settings className="w-3.5 h-3.5 text-[#FFC800]" />
                <span>Configuraciones</span>
                <span className="text-[#FFC800]">
                  ({progress.requiredAccuracy}% · {speedMultiplier.toFixed(1)}×)
                </span>
              </button>

              <button
                type="button"
                onClick={onResetProgress}
                title="Reiniciar progreso guardado"
                className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-400 hover:text-slate-200 px-2 py-1.5 rounded-xl hover:bg-[#1E313B] transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Reiniciar</span>
              </button>
            </div>
          </div>

          <div>
            <h2 className="text-lg sm:text-xl font-black text-white leading-tight">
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
                  className={`p-2 rounded-2xl border-2 text-left transition-all ${
                    isSelected
                      ? 'bg-[#172832] shadow-md'
                      : 'bg-[#0B1419] border-[#233741] hover:border-[#34515F]'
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

          {/* 10 Songs List (shows ~3 songs without page scroll; inner scroll for all 10) */}
          <div className="max-h-[178px] overflow-y-auto pr-1 space-y-1.5">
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
                  className={`w-full text-left px-3 py-2 rounded-2xl border transition-all flex items-center justify-between gap-2.5 ${
                    !isUnlocked
                      ? 'bg-[#091014] border-[#18262E] opacity-55 cursor-not-allowed'
                      : isActive
                        ? 'bg-[#162D24] border-[#58CC02] shadow-[0_0_16px_rgba(88,204,2,0.18)]'
                        : 'bg-[#0B1419] border-[#233741] hover:border-[#34515F]'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={`w-7 h-7 rounded-xl flex items-center justify-center text-xs font-black shrink-0 ${
                        !isUnlocked
                          ? 'bg-[#152229] text-slate-500'
                          : isPassed
                            ? 'bg-[#58CC02]/20 text-[#58CC02]'
                            : isActive
                              ? 'bg-[#58CC02] text-[#0B1419]'
                              : 'bg-[#17262E] text-slate-200'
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

                  <div className="flex items-center gap-2 shrink-0">
                    {bestAcc !== undefined && (
                      <span
                        className={`px-2 py-0.5 rounded-lg text-[11px] font-black ${
                          bestAcc >= progress.requiredAccuracy
                            ? 'bg-[#58CC02]/20 text-[#58CC02]'
                            : 'bg-amber-500/20 text-amber-300'
                        }`}
                      >
                        {bestAcc}%
                      </span>
                    )}

                    {isActive && (
                      <div className="flex items-end gap-[2px] h-3.5 opacity-90">
                        {[0.45, 0.9, 0.6, 1, 0.55].map((h, i) => (
                          <span
                            key={i}
                            className="w-[2.5px] rounded-full bg-[#58CC02]"
                            style={{ height: `${Math.round(h * 13)}px` }}
                          />
                        ))}
                      </div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <button
          type="button"
          onClick={() => onStartSolo(activeSong.id)}
          className="w-full flex items-center justify-center gap-2 py-3 px-5 rounded-2xl bg-[#61E002] hover:bg-[#70F008] text-[#0B1419] font-black text-sm sm:text-base uppercase tracking-wide border-b-4 border-[#46A302] shadow-[0_0_24px_rgba(97,224,2,0.35)] active:translate-y-[2px] transition-all"
        >
          <Play className="w-5 h-5 fill-current" />
          Tocar #{activeSongNum}: {activeSong.title}
        </button>
      </div>

      {/* Settings Modal (Precisión y Velocidad) */}
      {showSettingsModal && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setShowSettingsModal(false)}
        >
          <div
            className="w-full max-w-md bg-[#131F26] border-2 border-[#2A414D] rounded-3xl p-5 space-y-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Settings className="w-5 h-5 text-[#FFC800]" />
                <h3 className="text-lg font-black text-white">
                  Configuraciones (Modo Solo)
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowSettingsModal(false)}
                className="p-1.5 rounded-xl bg-[#1A2B34] hover:bg-[#233945] text-slate-300"
                aria-label="Cerrar configuraciones"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Required accuracy */}
            <div className="bg-[#0B1419] border border-[#233741] rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-sm font-extrabold text-slate-200">
                  <Target className="w-4 h-4 text-[#FFC800]" />
                  <span>Precisión para avanzar</span>
                </div>
                <span className="px-2.5 py-0.5 rounded-lg bg-[#FFC800]/20 text-[#FFC800] text-sm font-black">
                  {progress.requiredAccuracy}%
                </span>
              </div>

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() =>
                    onChangeRequiredAccuracy(progress.requiredAccuracy - 5)
                  }
                  disabled={progress.requiredAccuracy <= MIN_REQUIRED_ACCURACY}
                  className="w-8 h-8 rounded-xl bg-[#1A2B34] hover:bg-[#243B47] disabled:opacity-40 flex items-center justify-center text-white"
                  aria-label="Reducir precisión mínima"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <input
                  type="range"
                  min={MIN_REQUIRED_ACCURACY}
                  max={MAX_REQUIRED_ACCURACY}
                  step={5}
                  value={progress.requiredAccuracy}
                  onChange={(e) =>
                    onChangeRequiredAccuracy(Number(e.target.value))
                  }
                  className="flex-1 accent-[#FFC800] cursor-pointer"
                  aria-label="Configurar porcentaje mínimo de precisión"
                />
                <button
                  type="button"
                  onClick={() =>
                    onChangeRequiredAccuracy(progress.requiredAccuracy + 5)
                  }
                  disabled={progress.requiredAccuracy >= MAX_REQUIRED_ACCURACY}
                  className="w-8 h-8 rounded-xl bg-[#1A2B34] hover:bg-[#243B47] disabled:opacity-40 flex items-center justify-center text-white"
                  aria-label="Aumentar precisión mínima"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>

              <p className="text-[11px] font-semibold text-slate-400">
                Porcentaje mínimo necesario para desbloquear la siguiente canción del nivel.
              </p>
            </div>

            {/* Speed */}
            <div className="bg-[#0B1419] border border-[#233741] rounded-2xl p-4 space-y-3">
              <div className="flex items-center gap-1.5 text-sm font-extrabold text-slate-200">
                <Gauge className="w-4 h-4 text-[#38BDF8]" />
                <span>Velocidad de las notas</span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {SPEEDS.map((sp) => {
                  const active = speedMultiplier === sp.value;
                  return (
                    <button
                      key={sp.value}
                      type="button"
                      onClick={() => onChangeSpeed(sp.value)}
                      className={`py-2 px-2 rounded-xl text-xs font-black transition-colors border ${
                        active
                          ? 'bg-[#38BDF8] text-[#0B1419] border-[#38BDF8]'
                          : 'bg-[#17262E] text-slate-300 border-[#233741] hover:text-white'
                      }`}
                    >
                      {sp.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowSettingsModal(false)}
              className="w-full py-3 rounded-2xl bg-[#58CC02] hover:bg-[#61E002] text-[#0B1419] font-black text-sm uppercase tracking-wide border-b-4 border-[#46A302] active:translate-y-[2px]"
            >
              Listo
            </button>
          </div>
        </div>
      )}
    </>
  );
};
