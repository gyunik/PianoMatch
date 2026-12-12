import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { LogOut, Volume2, VolumeX } from 'lucide-react';
import type { PlayerScorePayload, PlayerState } from '@shared/protocol';
import { pianoAudio } from '../audio/pianoAudio';
import { KEY_BY_MIDI, PIANO_KEYS } from '../data/pianoKeys';
import type { SongDef } from '../data/songs';
import {
  getKeyLaneBounds,
  PIANO_THEMES,
  PianoKeyboard,
  type NotationMode,
  type PianoTheme,
} from './PianoKeyboard';

interface FallingNotesGameProps {
  song: SongDef;
  speedMultiplier: number;
  notationMode: NotationMode;
  pianoTheme: PianoTheme;
  showKeyHints: boolean;
  players?: PlayerState[];
  localPlayerId?: string;
  isMultiplayer: boolean;
  onToggleNotation: () => void;
  onCyclePianoTheme: () => void;
  onScoreUpdate: (payload: PlayerScorePayload) => void;
  onFinish: (finalStats: PlayerScorePayload) => void;
  onExit: () => void;
}

interface RuntimeNote {
  id: string;
  midi: number;
  timeMs: number;
  durationMs: number;
  status: 'pending' | 'hit' | 'missed';
  judgment?: 'perfect' | 'good';
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  life: number;
  maxLife: number;
  size: number;
}

interface FloatingBanner {
  text: string;
  subtext?: string;
  color: string;
  x: number;
  y: number;
  life: number;
  maxLife: number;
}

const FALL_WINDOW_MS = 2200;
const PERFECT_WINDOW_MS = 95;
const GOOD_WINDOW_MS = 185;
const MISS_AFTER_MS = 200;

function getComboMultiplier(combo: number): number {
  if (combo >= 20) return 3;
  if (combo >= 10) return 2;
  if (combo >= 5) return 1.5;
  return 1;
}

export const FallingNotesGame: React.FC<FallingNotesGameProps> = ({
  song,
  speedMultiplier,
  notationMode,
  pianoTheme,
  showKeyHints,
  players,
  localPlayerId,
  isMultiplayer,
  onToggleNotation,
  onCyclePianoTheme,
  onScoreUpdate,
  onFinish,
  onExit,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageContainerRef = useRef<HTMLDivElement | null>(null);

  const [activeNotes, setActiveNotes] = useState<Set<number>>(() => new Set());
  const [highlightedNotes, setHighlightedNotes] = useState<Set<number>>(
    () => new Set()
  );
  const [muted, setMuted] = useState<boolean>(pianoAudio.isMuted());
  const [hudStats, setHudStats] = useState<PlayerScorePayload>({
    score: 0,
    combo: 0,
    maxCombo: 0,
    perfectCount: 0,
    goodCount: 0,
    missCount: 0,
    progress: 0,
    finished: false,
  });

  // Mutable simulation state for 60fps loop
  const simRef = useRef<{
    startPerfMs: number;
    notes: RuntimeNote[];
    effectiveDurationMs: number;
    score: number;
    combo: number;
    maxCombo: number;
    perfectCount: number;
    goodCount: number;
    missCount: number;
    finished: boolean;
    particles: Particle[];
    banners: FloatingBanner[];
    lastBroadcastMs: number;
  } | null>(null);

  const onScoreUpdateRef = useRef(onScoreUpdate);
  const onFinishRef = useRef(onFinish);
  onScoreUpdateRef.current = onScoreUpdate;
  onFinishRef.current = onFinish;

  // Build scaled notes for current song + speed
  const compiledNotes = useMemo<RuntimeNote[]>(() => {
    return song.notes.map((n) => ({
      id: n.id,
      midi: n.midi,
      timeMs: n.timeMs / speedMultiplier,
      durationMs: n.durationMs / speedMultiplier,
      status: 'pending',
    }));
  }, [song, speedMultiplier]);

  useEffect(() => {
    const effectiveDurationMs = song.durationMs / speedMultiplier;
    simRef.current = {
      startPerfMs: performance.now(),
      notes: compiledNotes.map((n) => ({ ...n })),
      effectiveDurationMs,
      score: 0,
      combo: 0,
      maxCombo: 0,
      perfectCount: 0,
      goodCount: 0,
      missCount: 0,
      finished: false,
      particles: [],
      banners: [],
      lastBroadcastMs: 0,
    };

    let rafId = 0;
    let lastFrameTime = performance.now();

    const emitSnapshot = (progress: number, finished: boolean) => {
      const sim = simRef.current;
      if (!sim) return;
      const payload: PlayerScorePayload = {
        score: sim.score,
        combo: sim.combo,
        maxCombo: sim.maxCombo,
        perfectCount: sim.perfectCount,
        goodCount: sim.goodCount,
        missCount: sim.missCount,
        progress,
        finished,
      };
      setHudStats(payload);
      onScoreUpdateRef.current(payload);
      if (finished) {
        pianoAudio.playVictory();
        onFinishRef.current(payload);
      }
    };

    const renderFrame = (now: number) => {
      const sim = simRef.current;
      const canvas = canvasRef.current;
      const container = stageContainerRef.current;
      if (!sim || !canvas || !container) {
        rafId = requestAnimationFrame(renderFrame);
        return;
      }

      const dtSec = Math.min(0.05, (now - lastFrameTime) / 1000);
      lastFrameTime = now;

      const dpr = window.devicePixelRatio || 1;
      const rect = container.getBoundingClientRect();
      const width = Math.max(300, Math.floor(rect.width));
      const height = Math.max(180, Math.floor(rect.height));

      if (
        canvas.width !== Math.floor(width * dpr) ||
        canvas.height !== Math.floor(height * dpr)
      ) {
        canvas.width = Math.floor(width * dpr);
        canvas.height = Math.floor(height * dpr);
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) {
        rafId = requestAnimationFrame(renderFrame);
        return;
      }

      ctx.save();
      ctx.scale(dpr, dpr);

      const elapsedMs = now - sim.startPerfMs;
      const progress = Math.min(1, Math.max(0, elapsedMs / sim.effectiveDurationMs));
      const hitLineY = height - 18;
      const pxPerMs = hitLineY / FALL_WINDOW_MS;

      // 1. Auto-miss passed notes
      const nextHighlighted = new Set<number>();
      for (const note of sim.notes) {
        if (note.status === 'pending') {
          const delta = elapsedMs - note.timeMs;
          if (delta > MISS_AFTER_MS) {
            note.status = 'missed';
            sim.combo = 0;
            sim.missCount += 1;

            const keyDef = KEY_BY_MIDI.get(note.midi);
            if (keyDef) {
              const bounds = getKeyLaneBounds(keyDef);
              const cx = ((bounds.leftPct + bounds.widthPct / 2) / 100) * width;
              sim.banners.push({
                text: 'MISS',
                color: '#FF4B4B',
                x: cx,
                y: hitLineY - 22,
                life: 0.6,
                maxLife: 0.6,
              });
            }
          } else if (delta >= -260 && delta <= 160) {
            nextHighlighted.add(note.midi);
          }
        }
      }

      setHighlightedNotes((prev) => {
        if (
          prev.size === nextHighlighted.size &&
          [...prev].every((m) => nextHighlighted.has(m))
        ) {
          return prev;
        }
        return nextHighlighted;
      });

      // 2. Background & subtle lane guides
      ctx.fillStyle = '#0F191E';
      ctx.fillRect(0, 0, width, height);

      for (const key of PIANO_KEYS) {
        const bounds = getKeyLaneBounds(key);
        const x = (bounds.leftPct / 100) * width;
        const w = (bounds.widthPct / 100) * width;
        if (!key.isBlack) {
          ctx.fillStyle =
            key.whiteIndex % 2 === 0
              ? 'rgba(255, 255, 255, 0.022)'
              : 'rgba(255, 255, 255, 0.008)';
          ctx.fillRect(x, 0, w, height);
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.045)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(x, 0);
          ctx.lineTo(x, height);
          ctx.stroke();
        }
      }

      // 3. Target hit line glow
      const glowGrad = ctx.createLinearGradient(0, hitLineY - 26, 0, hitLineY + 12);
      glowGrad.addColorStop(0, 'rgba(28, 176, 246, 0)');
      glowGrad.addColorStop(0.7, 'rgba(28, 176, 246, 0.16)');
      glowGrad.addColorStop(1, 'rgba(88, 204, 2, 0.28)');
      ctx.fillStyle = glowGrad;
      ctx.fillRect(0, hitLineY - 26, width, 38);

      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, hitLineY);
      ctx.lineTo(width, hitLineY);
      ctx.stroke();

      // 4. Falling notes
      for (const note of sim.notes) {
        if (note.status === 'hit') continue;
        const timeUntilHit = note.timeMs - elapsedMs;
        if (timeUntilHit > FALL_WINDOW_MS + 350) continue;
        if (timeUntilHit < -note.durationMs - 400) continue;

        const keyDef = KEY_BY_MIDI.get(note.midi);
        if (!keyDef) continue;

        const bounds = getKeyLaneBounds(keyDef);
        const pad = keyDef.isBlack ? 1.5 : 3;
        const x = (bounds.leftPct / 100) * width + pad;
        const w = Math.max(10, (bounds.widthPct / 100) * width - pad * 2);

        const bottomY = hitLineY - timeUntilHit * pxPerMs;
        const pillH = Math.max(26, Math.min(130, note.durationMs * pxPerMs));
        const topY = bottomY - pillH;

        const isMissed = note.status === 'missed';
        const isBlack = keyDef.isBlack;

        let mainColor = isBlack ? '#CE82FF' : '#58CC02';
        let lipColor = isBlack ? '#9333EA' : '#3F9B00';
        if (isMissed) {
          mainColor = 'rgba(255, 75, 75, 0.45)';
          lipColor = 'rgba(185, 28, 28, 0.55)';
        } else if (Math.abs(timeUntilHit) <= GOOD_WINDOW_MS) {
          mainColor = '#FFC800';
          lipColor = '#D97706';
        }

        // Rounded pill
        const r = Math.min(10, w / 2.5);
        ctx.fillStyle = mainColor;
        ctx.beginPath();
        ctx.roundRect(x, topY, w, pillH, r);
        ctx.fill();

        // Bottom 3D lip
        ctx.fillStyle = lipColor;
        ctx.beginPath();
        ctx.roundRect(x, bottomY - Math.min(7, pillH * 0.3), w, Math.min(7, pillH * 0.3), [
          0,
          0,
          r,
          r,
        ]);
        ctx.fill();

        // Label inside pill
        if (pillH >= 24 && w >= 18) {
          const label =
            notationMode === 'solfege'
              ? keyDef.solfege.replace(/\d+$/, '')
              : keyDef.note.replace(/\d+$/, '');
          ctx.fillStyle = isMissed ? '#FECACA' : '#0F191E';
          ctx.font = `800 ${w < 28 ? 10 : 12}px Nunito, sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(label, x + w / 2, bottomY - Math.min(14, pillH / 2));
        }
      }

      // 5. Particles
      for (let i = sim.particles.length - 1; i >= 0; i--) {
        const p = sim.particles[i];
        p.life -= dtSec;
        if (p.life <= 0) {
          sim.particles.splice(i, 1);
          continue;
        }
        p.x += p.vx * dtSec;
        p.y += p.vy * dtSec;
        p.vy += 260 * dtSec;
        const alpha = p.life / p.maxLife;
        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // 6. Floating banners
      for (let i = sim.banners.length - 1; i >= 0; i--) {
        const b = sim.banners[i];
        b.life -= dtSec;
        if (b.life <= 0) {
          sim.banners.splice(i, 1);
          continue;
        }
        b.y -= 36 * dtSec;
        const alpha = Math.min(1, (b.life / b.maxLife) * 1.4);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = b.color;
        ctx.font = '900 13px Nunito, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(b.text, b.x, b.y);
        if (b.subtext) {
          ctx.fillStyle = '#FFFFFF';
          ctx.font = '800 11px Nunito, sans-serif';
          ctx.fillText(b.subtext, b.x, b.y + 14);
        }
      }
      ctx.globalAlpha = 1;

      ctx.restore();

      // 7. Throttled HUD & server broadcast
      if (now - sim.lastBroadcastMs >= 180) {
        sim.lastBroadcastMs = now;
        emitSnapshot(progress, false);
      }

      // 8. Finish check
      if (!sim.finished && elapsedMs >= sim.effectiveDurationMs) {
        sim.finished = true;
        emitSnapshot(1, true);
        return;
      }

      rafId = requestAnimationFrame(renderFrame);
    };

    rafId = requestAnimationFrame(renderFrame);
    return () => {
      cancelAnimationFrame(rafId);
      pianoAudio.stopAll();
    };
  }, [compiledNotes, notationMode, song.durationMs, speedMultiplier]);

  const handleNoteOn = useCallback((midi: number) => {
    void pianoAudio.unlock();
    pianoAudio.noteOn(midi, 0.9);
    setActiveNotes((prev) => {
      const next = new Set(prev);
      next.add(midi);
      return next;
    });

    const sim = simRef.current;
    const container = stageContainerRef.current;
    if (!sim || sim.finished || !container) return;

    const elapsedMs = performance.now() - sim.startPerfMs;

    // Find closest pending note matching this MIDI within GOOD_WINDOW_MS
    let bestNote: RuntimeNote | null = null;
    let bestAbsDelta = Infinity;

    for (const note of sim.notes) {
      if (note.status !== 'pending' || note.midi !== midi) continue;
      const absDelta = Math.abs(elapsedMs - note.timeMs);
      if (absDelta <= GOOD_WINDOW_MS && absDelta < bestAbsDelta) {
        bestNote = note;
        bestAbsDelta = absDelta;
      }
    }

    if (!bestNote) return;

    const isPerfect = bestAbsDelta <= PERFECT_WINDOW_MS;
    bestNote.status = 'hit';
    bestNote.judgment = isPerfect ? 'perfect' : 'good';

    sim.combo += 1;
    sim.maxCombo = Math.max(sim.maxCombo, sim.combo);
    if (isPerfect) sim.perfectCount += 1;
    else sim.goodCount += 1;

    const mult = getComboMultiplier(sim.combo);
    const points = Math.round((isPerfect ? 100 : 60) * mult);
    sim.score += points;

    const rect = container.getBoundingClientRect();
    const keyDef = KEY_BY_MIDI.get(midi);
    if (keyDef) {
      const bounds = getKeyLaneBounds(keyDef);
      const cx = ((bounds.leftPct + bounds.widthPct / 2) / 100) * rect.width;
      const cy = rect.height - 22;
      const color = isPerfect ? '#58CC02' : '#1CB0F6';

      for (let i = 0; i < (isPerfect ? 12 : 7); i++) {
        const angle = -Math.PI + Math.random() * Math.PI;
        const speed = 70 + Math.random() * 140;
        sim.particles.push({
          x: cx,
          y: cy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 30,
          color: i % 2 === 0 ? color : '#FFC800',
          life: 0.45,
          maxLife: 0.45,
          size: isPerfect ? 4 : 3,
        });
      }

      sim.banners.push({
        text: isPerfect ? '¡PERFECTO!' : '¡BIEN!',
        subtext: `+${points}`,
        color,
        x: Math.min(rect.width - 42, Math.max(42, cx)),
        y: cy - 16,
        life: 0.65,
        maxLife: 0.65,
      });
    }

    const progress = Math.min(1, Math.max(0, elapsedMs / sim.effectiveDurationMs));
    const snapshot: PlayerScorePayload = {
      score: sim.score,
      combo: sim.combo,
      maxCombo: sim.maxCombo,
      perfectCount: sim.perfectCount,
      goodCount: sim.goodCount,
      missCount: sim.missCount,
      progress,
      finished: false,
    };
    setHudStats(snapshot);
    onScoreUpdateRef.current(snapshot);
  }, []);

  const handleNoteOff = useCallback((midi: number) => {
    pianoAudio.noteOff(midi);
    setActiveNotes((prev) => {
      if (!prev.has(midi)) return prev;
      const next = new Set(prev);
      next.delete(midi);
      return next;
    });
  }, []);

  const toggleMute = () => {
    const next = !muted;
    pianoAudio.setMuted(next);
    setMuted(next);
  };

  const sortedPlayers = useMemo(() => {
    if (!players) return [];
    return [...players].sort((a, b) => b.score - a.score);
  }, [players]);

  const multiplier = getComboMultiplier(hudStats.combo);
  const currentThemeMeta =
    PIANO_THEMES.find((t) => t.id === pianoTheme) ?? PIANO_THEMES[0];

  return (
    <div className="flex flex-col h-full w-full bg-[#131F24] overflow-hidden select-none">
      {/* Top HUD */}
      <header className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-[#1A2B32] border-b-2 border-[#233741]">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={onExit}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#233741] hover:bg-[#2C4552] text-slate-200 text-xs font-extrabold border-b-2 border-[#0F191E] active:translate-y-[1px]"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Salir</span>
          </button>

          <div className="min-w-0">
            <div className="text-sm sm:text-base font-black text-white truncate">
              {song.title}
            </div>
            <div className="text-[11px] font-bold text-slate-400">
              {song.difficulty} · {Math.round(song.bpm * speedMultiplier)} BPM
            </div>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="hidden md:flex flex-1 max-w-xs items-center gap-2 mx-2">
          <div className="w-full h-3 bg-[#0F191E] rounded-full overflow-hidden border border-[#2A414D]">
            <div
              className="h-full bg-[#58CC02] transition-all duration-150 rounded-full"
              style={{ width: `${Math.round(hudStats.progress * 100)}%` }}
            />
          </div>
          <span className="text-xs font-extrabold text-slate-300 w-9 text-right">
            {Math.round(hudStats.progress * 100)}%
          </span>
        </div>

        {/* Score, Combo & Controls */}
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-2 px-3 py-1 rounded-xl bg-[#0F191E] border border-[#233741]">
            <div className="text-right">
              <div className="text-[10px] uppercase font-extrabold text-slate-400 leading-none">
                Puntos
              </div>
              <div className="text-sm sm:text-base font-black text-[#FFC800] leading-tight">
                {hudStats.score.toLocaleString()}
              </div>
            </div>
            <div className="h-6 w-px bg-[#233741]" />
            <div className="text-right">
              <div className="text-[10px] uppercase font-extrabold text-slate-400 leading-none">
                Racha
              </div>
              <div className="text-sm sm:text-base font-black text-[#58CC02] leading-tight">
                {hudStats.combo}x
                {multiplier > 1 && (
                  <span className="ml-1 text-[10px] text-[#1CB0F6]">
                    ({multiplier}×)
                  </span>
                )}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onCyclePianoTheme}
            className="px-2.5 py-1.5 rounded-xl bg-[#233741] hover:bg-[#2C4552] text-xs font-extrabold text-amber-200 border-b-2 border-[#0F191E]"
            title="Cambiar estilo del teclado"
          >
            {currentThemeMeta.emoji} <span className="hidden sm:inline">{currentThemeMeta.shortLabel}</span>
          </button>

          <button
            type="button"
            onClick={onToggleNotation}
            className="px-2.5 py-1.5 rounded-xl bg-[#233741] hover:bg-[#2C4552] text-xs font-extrabold text-sky-300 border-b-2 border-[#0F191E]"
            title="Cambiar notación Do-Re-Mi / C-D-E"
          >
            {notationMode === 'solfege' ? 'Do Re Mi' : 'C D E'}
          </button>

          <button
            type="button"
            onClick={toggleMute}
            className="p-2 rounded-xl bg-[#233741] hover:bg-[#2C4552] text-slate-200 border-b-2 border-[#0F191E]"
            aria-label={muted ? 'Activar sonido' : 'Silenciar'}
          >
            {muted ? (
              <VolumeX className="w-4 h-4 text-rose-400" />
            ) : (
              <Volume2 className="w-4 h-4 text-[#58CC02]" />
            )}
          </button>
        </div>
      </header>

      {/* Live Multiplayer Strip (up to 4 players) */}
      {isMultiplayer && sortedPlayers.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 px-3 py-1.5 bg-[#152329] border-b border-[#233741]">
          {sortedPlayers.map((p, idx) => {
            const isMe = p.id === localPlayerId;
            return (
              <div
                key={p.id}
                className={`flex items-center justify-between gap-2 px-2.5 py-1 rounded-xl border text-xs ${
                  isMe
                    ? 'bg-[#1D3540] border-[#1CB0F6]'
                    : 'bg-[#1A2B32] border-[#233741]'
                }`}
              >
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="font-black text-slate-400">#{idx + 1}</span>
                  <span>{p.avatarEmoji}</span>
                  <span className="font-extrabold truncate text-white">
                    {p.name}
                    {isMe ? ' (Vos)' : ''}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {p.combo >= 3 && (
                    <span className="text-[10px] font-black px-1.5 py-0.5 rounded-full bg-[#58CC02]/20 text-[#58CC02]">
                      {p.combo}🔥
                    </span>
                  )}
                  <span className="font-black text-[#FFC800]">
                    {p.score.toLocaleString()}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Falling Notes Stage */}
      <div ref={stageContainerRef} className="relative flex-1 min-h-[180px] w-full">
        <canvas ref={canvasRef} className="block w-full h-full" />
      </div>

      {/* Tactile Multi-Touch + Keyboard Piano */}
      <PianoKeyboard
        activeNotes={activeNotes}
        highlightedNotes={highlightedNotes}
        notationMode={notationMode}
        showKeyHints={showKeyHints}
        theme={pianoTheme}
        onNoteOn={handleNoteOn}
        onNoteOff={handleNoteOff}
      />
    </div>
  );
};
