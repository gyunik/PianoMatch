import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { LogOut, Moon, Sun, Volume2, VolumeX } from 'lucide-react';
import type { PlayerScorePayload, PlayerState } from '@shared/protocol';
import { pianoAudio } from '../audio/pianoAudio';
import {
  drawMusicalNoteFigure,
  drawStaffBeam,
  drawTrebleClef,
  getNoteFigure,
} from '../canvas/noteRenderer';
import { KEY_BY_MIDI, PIANO_KEYS } from '../data/pianoKeys';
import type { SongDef } from '../data/songs';
import {
  buildStaffBeamGroups,
  getTrebleStaffPosition,
  staffStepToY,
  TREBLE_STAFF_LINE_STEPS,
  type GameMode,
} from '../data/staffLayout';
import { useMidiInput } from '../hooks/useMidiInput';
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
  gameMode: GameMode;
  stageAppearance: 'dark' | 'light';
  showKeyHints: boolean;
  players?: PlayerState[];
  localPlayerId?: string;
  isMultiplayer: boolean;
  onToggleNotation: () => void;
  onToggleGameMode: () => void;
  onToggleStageAppearance: () => void;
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
  beats: number;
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
const STAFF_PX_PER_BEAT = 124;
const PERFECT_WINDOW_MS = 105;
const GOOD_WINDOW_MS = 210;
const MISS_AFTER_MS = 230;

function getComboMultiplier(combo: number): number {
  if (combo >= 20) return 3;
  if (combo >= 10) return 2;
  if (combo >= 5) return 1.5;
  return 1;
}

function getStaffGeometry(
  width: number,
  height: number,
  bpm: number,
  speedMultiplier: number
) {
  const hitLineX = Math.max(145, Math.min(230, width * 0.22));
  const clefX = Math.max(44, hitLineX * 0.34);
  const fadeLeftX = clefX + 32;
  const staffCenterY = height * 0.52;
  const stepPx = Math.max(7.5, Math.min(15.5, height * 0.056));
  const pxPerMs = (STAFF_PX_PER_BEAT * bpm * speedMultiplier) / 60000;
  return { hitLineX, clefX, fadeLeftX, staffCenterY, stepPx, pxPerMs };
}

export const FallingNotesGame: React.FC<FallingNotesGameProps> = ({
  song,
  speedMultiplier,
  notationMode,
  pianoTheme,
  gameMode,
  stageAppearance,
  showKeyHints,
  players,
  localPlayerId,
  isMultiplayer,
  onToggleNotation,
  onToggleGameMode,
  onToggleStageAppearance,
  onCyclePianoTheme,
  onScoreUpdate,
  onFinish,
  onExit,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageContainerRef = useRef<HTMLDivElement | null>(null);
  const activeNotesRef = useRef<Set<number>>(new Set());
  const pianoThemeRef = useRef<PianoTheme>(pianoTheme);
  pianoThemeRef.current = pianoTheme;
  const gameModeRef = useRef<GameMode>(gameMode);
  gameModeRef.current = gameMode;
  const stageAppearanceRef = useRef<'dark' | 'light'>(stageAppearance);
  stageAppearanceRef.current = stageAppearance;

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

  // Build scaled notes, beam groups & bar lines for current song + speed
  const compiledNotes = useMemo<RuntimeNote[]>(() => {
    return song.notes.map((n) => ({
      id: n.id,
      midi: n.midi,
      timeMs: n.timeMs / speedMultiplier,
      durationMs: n.durationMs / speedMultiplier,
      beats: n.beats ?? 1,
      status: 'pending',
    }));
  }, [song, speedMultiplier]);

  const staffBeams = useMemo(() => buildStaffBeamGroups(song.notes), [song]);
  const scaledBarLinesMs = useMemo(
    () => song.barLinesMs.map((t) => t / speedMultiplier),
    [song, speedMultiplier]
  );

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
      const isStaffMode = gameModeRef.current === 'staff';
      const hitLineY = height - 18;
      const pxPerMs = hitLineY / FALL_WINDOW_MS;
      const staffGeo = getStaffGeometry(width, height, song.bpm, speedMultiplier);

      // 1. Auto-miss passed notes
      const nextHighlighted = new Set<number>();
      for (const note of sim.notes) {
        if (note.status === 'pending') {
          const delta = elapsedMs - note.timeMs;
          if (delta > MISS_AFTER_MS) {
            note.status = 'missed';
            sim.combo = 0;
            sim.missCount += 1;

            if (isStaffMode) {
              const pos = getTrebleStaffPosition(note.midi);
              const ny = staffStepToY(pos.step, staffGeo.staffCenterY, staffGeo.stepPx);
              sim.banners.push({
                text: 'MISS',
                color: '#FF4B4B',
                x: staffGeo.hitLineX,
                y: ny - 20,
                life: 0.6,
                maxLife: 0.6,
              });
            } else {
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

      const currentTheme = pianoThemeRef.current;
      const isLightMode = stageAppearanceRef.current === 'light';
      const isNeonStage = !isLightMode && currentTheme === 'neon';
      const isVintageStage = !isLightMode && currentTheme === 'vintage';

      // 2. Background, lane guides & ambient spotlight beams
      if (isLightMode) {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, width, height);
      } else {
        const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
        if (isNeonStage) {
          bgGrad.addColorStop(0, '#090C1C');
          bgGrad.addColorStop(0.55, '#171030');
          bgGrad.addColorStop(1, '#26143E');
        } else if (isVintageStage) {
          bgGrad.addColorStop(0, '#120C08');
          bgGrad.addColorStop(0.6, '#1E140C');
          bgGrad.addColorStop(1, '#2A1B10');
        } else {
          bgGrad.addColorStop(0, '#070E12');
          bgGrad.addColorStop(0.65, '#0D1920');
          bgGrad.addColorStop(1, '#12222A');
        }
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, width, height);
      }

      // Subtle background audio waveform silhouette in Neon mode
      if (isNeonStage) {
        const waveY = height * 0.56;
        const barCount = Math.floor(width / 7);
        for (let i = 0; i < barCount; i++) {
          const bx = i * 7;
          const phase = elapsedMs * 0.002 + i * 0.38;
          const amp =
            (Math.sin(phase) * 0.5 + 0.5) *
            (Math.cos(i * 0.14) * 0.5 + 0.5) *
            34;
          ctx.fillStyle =
            i % 2 === 0
              ? 'rgba(236, 72, 153, 0.11)'
              : 'rgba(34, 211, 238, 0.11)';
          ctx.fillRect(bx, waveY - amp, 3, amp * 2);
        }
      }

      if (isStaffMode) {
        const { hitLineX, clefX, fadeLeftX, staffCenterY, stepPx, pxPerMs: staffPxPerMs } =
          staffGeo;

        // Horizontal 5-line Treble Staff
        ctx.strokeStyle = isLightMode
          ? 'rgba(15, 23, 42, 0.36)'
          : isVintageStage
            ? 'rgba(253, 230, 138, 0.34)'
            : 'rgba(148, 163, 184, 0.42)';
        ctx.lineWidth = 1.4;
        for (const step of TREBLE_STAFF_LINE_STEPS) {
          const ly = staffStepToY(step, staffCenterY, stepPx);
          ctx.beginPath();
          ctx.moveTo(16, ly);
          ctx.lineTo(width - 12, ly);
          ctx.stroke();
        }

        // Measure bar lines (every 4 beats) scrolling right-to-left
        const barTopY = staffStepToY(8, staffCenterY, stepPx);
        const barBotY = staffStepToY(0, staffCenterY, stepPx);
        ctx.lineWidth = 1.6;
        for (const barMs of scaledBarLinesMs) {
          const bx = hitLineX + (barMs - elapsedMs) * staffPxPerMs;
          if (bx < fadeLeftX || bx > width + 10) continue;
          const barAlpha =
            bx < hitLineX
              ? Math.max(0, Math.min(1, (bx - fadeLeftX) / (hitLineX - fadeLeftX)))
              : 1;
          ctx.strokeStyle = isLightMode
            ? `rgba(15, 23, 42, ${0.48 * barAlpha})`
            : `rgba(148, 163, 184, ${0.46 * barAlpha})`;
          ctx.beginPath();
          ctx.moveTo(bx, barTopY);
          ctx.lineTo(bx, barBotY);
          ctx.stroke();
        }

        // Treble Clef (Clave de Sol) centered on G4 (step 2)
        const gLineY = staffStepToY(2, staffCenterY, stepPx);
        drawTrebleClef(
          ctx,
          clefX,
          gLineY,
          stepPx,
          isLightMode
            ? '#0F172A'
            : isVintageStage
              ? '#FCD34D'
              : '#E2E8F0',
          isLightMode
            ? 'transparent'
            : isVintageStage
              ? 'rgba(245, 158, 11, 0.5)'
              : 'rgba(56, 189, 248, 0.45)'
        );

        // 3. Vertical target hit line glow on the left
        const hitGlow = ctx.createLinearGradient(hitLineX - 18, 0, hitLineX + 24, 0);
        if (isVintageStage) {
          hitGlow.addColorStop(0, 'rgba(245, 158, 11, 0.08)');
          hitGlow.addColorStop(0.45, 'rgba(245, 158, 11, 0.28)');
          hitGlow.addColorStop(1, 'rgba(245, 158, 11, 0)');
        } else {
          hitGlow.addColorStop(0, 'rgba(56, 189, 248, 0.08)');
          hitGlow.addColorStop(0.45, 'rgba(56, 189, 248, 0.28)');
          hitGlow.addColorStop(1, 'rgba(56, 189, 248, 0)');
        }
        ctx.fillStyle = hitGlow;
        ctx.fillRect(hitLineX - 18, 12, 42, height - 24);

        ctx.save();
        ctx.shadowColor = isVintageStage ? '#F59E0B' : '#38BDF8';
        ctx.shadowBlur = isLightMode ? 8 : 12;
        ctx.strokeStyle = isVintageStage ? '#FCD34D' : isLightMode ? '#38BDF8' : '#7DD3FC';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(hitLineX, 14);
        ctx.lineTo(hitLineX, height - 14);
        ctx.stroke();
        ctx.restore();
      } else {
        for (const key of PIANO_KEYS) {
          const bounds = getKeyLaneBounds(key);
          const x = (bounds.leftPct / 100) * width;
          const w = (bounds.widthPct / 100) * width;
          if (!key.isBlack) {
            ctx.fillStyle = isLightMode
              ? key.whiteIndex % 2 === 0
                ? 'rgba(15, 23, 42, 0.03)'
                : 'rgba(15, 23, 42, 0.008)'
              : key.whiteIndex % 2 === 0
                ? 'rgba(255, 255, 255, 0.018)'
                : 'rgba(255, 255, 255, 0.006)';
            ctx.fillRect(x, 0, w, height);
            ctx.strokeStyle = isLightMode
              ? 'rgba(15, 23, 42, 0.09)'
              : 'rgba(255, 255, 255, 0.045)';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(x, 0);
            ctx.lineTo(x, height);
            ctx.stroke();
          }

          // Active key vertical light beam or subtle warm ambient beams on octave landmarks
          const isPressed = activeNotesRef.current.has(key.midi);
          const isAmbientBeam =
            !isLightMode &&
            !key.isBlack &&
            (key.whiteIndex === 2 || key.whiteIndex === 5 || key.whiteIndex === 8);

          if (isPressed || isAmbientBeam) {
            const cx = x + w / 2;
            const beamW = isPressed ? w * 1.15 : w * 1.5;
            const beamGrad = ctx.createLinearGradient(0, hitLineY, 0, 0);
            if (isPressed) {
              beamGrad.addColorStop(0, 'rgba(56, 189, 248, 0.34)');
              beamGrad.addColorStop(0.35, 'rgba(88, 204, 2, 0.14)');
              beamGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
            } else {
              beamGrad.addColorStop(0, 'rgba(253, 230, 138, 0.14)');
              beamGrad.addColorStop(0.45, 'rgba(253, 230, 138, 0.045)');
              beamGrad.addColorStop(1, 'rgba(253, 230, 138, 0)');
            }
            ctx.fillStyle = beamGrad;
            ctx.fillRect(cx - beamW / 2, 0, beamW, hitLineY);

            // Soft flare dot at hit line
            const flareGrad = ctx.createRadialGradient(cx, hitLineY, 0, cx, hitLineY, w * 0.65);
            flareGrad.addColorStop(
              0,
              isPressed ? 'rgba(186, 230, 253, 0.75)' : 'rgba(254, 243, 199, 0.45)'
            );
            flareGrad.addColorStop(1, 'rgba(254, 243, 199, 0)');
            ctx.fillStyle = flareGrad;
            ctx.beginPath();
            ctx.arc(cx, hitLineY, w * 0.65, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        // 3. Target hit line glow
        const glowGrad = ctx.createLinearGradient(0, hitLineY - 24, 0, hitLineY + 12);
        if (isVintageStage) {
          glowGrad.addColorStop(0, 'rgba(245, 158, 11, 0)');
          glowGrad.addColorStop(0.72, 'rgba(245, 158, 11, 0.22)');
          glowGrad.addColorStop(1, 'rgba(245, 158, 11, 0.36)');
        } else {
          glowGrad.addColorStop(0, 'rgba(56, 189, 248, 0)');
          glowGrad.addColorStop(0.72, 'rgba(56, 189, 248, 0.2)');
          glowGrad.addColorStop(1, 'rgba(56, 189, 248, 0.35)');
        }
        ctx.fillStyle = glowGrad;
        ctx.fillRect(0, hitLineY - 24, width, 36);

        ctx.save();
        ctx.shadowColor = isVintageStage ? '#F59E0B' : '#38BDF8';
        ctx.shadowBlur = isLightMode ? 6 : 10;
        ctx.strokeStyle = isVintageStage ? '#FCD34D' : isLightMode ? '#0EA5E9' : '#7DD3FC';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(0, hitLineY);
        ctx.lineTo(width, hitLineY);
        ctx.stroke();
        ctx.restore();
      }

      // 4. Musical note figures (Cascade or Treble Staff)
      if (isStaffMode) {
        const { hitLineX, fadeLeftX, staffCenterY, stepPx, pxPerMs: staffPxPerMs } =
          staffGeo;
        const rx = Math.max(11, Math.min(21, stepPx * 1.4));
        const ry = Math.max(8, Math.min(15, stepPx * 0.96));
        const minBeamStemH = Math.max(30, rx * 2.45);

        type VisibleStaffNote = {
          note: RuntimeNote;
          headX: number;
          headY: number;
          stemX: number;
          alpha: number;
          stemDirection: 'up' | 'down';
          isSharp: boolean;
          ledgerSteps: number[];
          rawLabel: string;
          isBlack: boolean;
          inHitZone: boolean;
          neonCyan: boolean;
          suppressFlag: boolean;
        };

        const visibleMap = new Map<string, VisibleStaffNote>();
        const visibleList: VisibleStaffNote[] = [];

        for (const note of sim.notes) {
          const timeUntilHit = note.timeMs - elapsedMs;
          const headX = hitLineX + timeUntilHit * staffPxPerMs;
          if (headX < fadeLeftX - 16 || headX > width + 60) continue;

          const keyDef = KEY_BY_MIDI.get(note.midi);
          if (!keyDef) continue;

          const alpha =
            headX < hitLineX
              ? Math.max(0, Math.min(1, (headX - fadeLeftX) / (hitLineX - fadeLeftX)))
              : 1;
          if (alpha <= 0.02) continue;

          const staffPos = getTrebleStaffPosition(note.midi);
          const beamMeta = staffBeams.byNoteId.get(note.id);
          const stemDirection = beamMeta
            ? beamMeta.stemDirection
            : staffPos.stemDirection;
          const headY = staffStepToY(staffPos.step, staffCenterY, stepPx);
          const stemX =
            stemDirection === 'up' ? headX + rx * 0.84 : headX - rx * 0.84;
          const inHitZone =
            note.status === 'pending' && Math.abs(timeUntilHit) <= GOOD_WINDOW_MS;
          const neonCyan = isNeonStage && (inHitZone || keyDef.midi % 2 === 1);
          const rawLabel =
            notationMode === 'solfege'
              ? keyDef.solfege.replace(/\d+$/, '')
              : keyDef.note.replace(/\d+$/, '');

          const item: VisibleStaffNote = {
            note,
            headX,
            headY,
            stemX,
            alpha,
            stemDirection,
            isSharp: staffPos.isSharp,
            ledgerSteps: staffPos.ledgerSteps,
            rawLabel,
            isBlack: keyDef.isBlack,
            inHitZone,
            neonCyan,
            suppressFlag: Boolean(beamMeta),
          };
          visibleMap.set(note.id, item);
          visibleList.push(item);
        }

        // Compute shared stem endpoint Y for beamed groups and render beams
        const customStemEndById = new Map<string, number>();
        const beamBarsToDraw: Array<{
          x1: number;
          y1: number;
          x2: number;
          y2: number;
          stemDirection: 'up' | 'down';
          beamCount: 1 | 2;
          color: string;
          glowColor: string;
          alpha: number;
        }> = [];

        for (const group of staffBeams.groups) {
          const members = group.noteIds
            .map((id) => visibleMap.get(id))
            .filter((m): m is VisibleStaffNote => Boolean(m));
          if (members.length < 2) {
            for (const m of members) m.suppressFlag = false;
            continue;
          }

          const first = members[0];
          const last = members[members.length - 1];
          const isUp = group.stemDirection === 'up';

          const rawY1 = isUp
            ? first.headY - ry * 0.22 - minBeamStemH
            : first.headY + ry * 0.22 + minBeamStemH;
          const rawY2 = isUp
            ? last.headY - ry * 0.22 - minBeamStemH
            : last.headY + ry * 0.22 + minBeamStemH;

          // Keep beam slope gentle and ensure every intermediate stem clears its notehead
          const midY = (rawY1 + rawY2) / 2;
          const halfDiff = Math.max(-10, Math.min(10, (rawY2 - rawY1) / 2));
          let y1 = midY - halfDiff;
          let y2 = midY + halfDiff;

          const spanX = Math.max(1, last.stemX - first.stemX);
          let shift = 0;
          for (const m of members) {
            const t = (m.stemX - first.stemX) / spanX;
            const lineY = y1 + (y2 - y1) * t;
            if (isUp) {
              const requiredMaxY = m.headY - ry * 0.22 - minBeamStemH;
              if (lineY > requiredMaxY) {
                shift = Math.min(shift, requiredMaxY - lineY);
              }
            } else {
              const requiredMinY = m.headY + ry * 0.22 + minBeamStemH;
              if (lineY < requiredMinY) {
                shift = Math.max(shift, requiredMinY - lineY);
              }
            }
          }
          y1 += shift;
          y2 += shift;

          for (const m of members) {
            const t = (m.stemX - first.stemX) / spanX;
            customStemEndById.set(m.note.id, y1 + (y2 - y1) * t);
          }

          const allHit = members.every((m) => m.note.status === 'hit');
          const anyMissed = members.some((m) => m.note.status === 'missed');
          const groupAlpha = Math.min(...members.map((m) => m.alpha));
          const beamColor = isLightMode
            ? allHit
              ? '#16A34A'
              : anyMissed
                ? '#E11D48'
                : '#0F172A'
            : allHit
              ? '#86EFAC'
              : anyMissed
                ? '#FDA4AF'
                : '#BAE6FD';
          const beamGlow = isLightMode
            ? 'transparent'
            : allHit
              ? 'rgba(88, 204, 2, 0.85)'
              : anyMissed
                ? 'rgba(244, 63, 94, 0.75)'
                : 'rgba(56, 189, 248, 0.75)';

          beamBarsToDraw.push({
            x1: first.stemX,
            y1,
            x2: last.stemX,
            y2,
            stemDirection: group.stemDirection,
            beamCount: group.beamCount,
            color: beamColor,
            glowColor: beamGlow,
            alpha: groupAlpha,
          });
        }

        // Draw ledger lines + notes
        for (const item of visibleList) {
          const { note, headX, headY, ledgerSteps, alpha } = item;
          const isMissed = note.status === 'missed';
          const figure = getNoteFigure(note.beats);

          if (ledgerSteps.length > 0) {
            ctx.save();
            ctx.globalAlpha = alpha;
            ctx.strokeStyle = isLightMode
              ? isMissed
                ? 'rgba(225, 29, 72, 0.75)'
                : note.status === 'hit'
                  ? 'rgba(22, 163, 74, 0.8)'
                  : 'rgba(15, 23, 42, 0.75)'
              : isMissed
                ? 'rgba(253, 164, 175, 0.7)'
                : note.status === 'hit'
                  ? 'rgba(134, 239, 172, 0.8)'
                  : 'rgba(203, 213, 225, 0.75)';
            ctx.lineWidth = 1.6;
            for (const ledgerStep of ledgerSteps) {
              const ly = staffStepToY(ledgerStep, staffCenterY, stepPx);
              ctx.beginPath();
              ctx.moveTo(headX - rx * 1.45, ly);
              ctx.lineTo(headX + rx * 1.45, ly);
              ctx.stroke();
            }
            ctx.restore();
          }

          drawMusicalNoteFigure({
            ctx,
            headX,
            headY,
            rx,
            ry,
            figure,
            stemDirection: item.stemDirection,
            label: item.rawLabel.replace('#', ''),
            status: note.status,
            isStaffStyle: true,
            isLightMode,
            suppressFlag: item.suppressFlag,
            customStemEndY: customStemEndById.get(note.id),
            alpha,
            isMissed,
            isBlack: item.isBlack,
            inHitZone: item.inHitZone,
            isNeonStage,
            isVintageStage,
            neonCyan: item.neonCyan,
            showSharpSymbol: item.isSharp,
            drawTrailDirection: 'none',
          });
        }

        // Draw connecting beam bars on top of stems
        for (const beam of beamBarsToDraw) {
          drawStaffBeam({
            ctx,
            ...beam,
          });
        }
      } else {
        for (const note of sim.notes) {
          if (note.status === 'hit') continue;
          const timeUntilHit = note.timeMs - elapsedMs;
          if (timeUntilHit > FALL_WINDOW_MS + 350) continue;
          if (timeUntilHit < -note.durationMs - 400) continue;

          const keyDef = KEY_BY_MIDI.get(note.midi);
          if (!keyDef) continue;

          const figure = getNoteFigure(note.beats);
          const isMissed = note.status === 'missed';
          const isBlack = keyDef.isBlack;
          const inHitZone = !isMissed && Math.abs(timeUntilHit) <= GOOD_WINDOW_MS;
          const neonCyan = isNeonStage && (inHitZone || keyDef.midi % 2 === 1);
          const rawLabel =
            notationMode === 'solfege'
              ? keyDef.solfege.replace(/\d+$/, '')
              : keyDef.note.replace(/\d+$/, '');

          const bounds = getKeyLaneBounds(keyDef);
          const pad = keyDef.isBlack ? 1.5 : 3;
          const x = (bounds.leftPct / 100) * width + pad;
          const w = Math.max(14, (bounds.widthPct / 100) * width - pad * 2);

          const bottomY = hitLineY - timeUntilHit * pxPerMs;
          const rx = Math.max(11, Math.min(24, w * 0.44));
          const ry = rx * 0.74;
          const hasStem = figure !== 'whole';
          const headX = x + w / 2 - (hasStem ? rx * 0.14 : 0);
          const headY = bottomY - ry;

          drawMusicalNoteFigure({
            ctx,
            headX,
            headY,
            rx,
            ry,
            figure,
            stemDirection: 'up',
            label: rawLabel,
            status: note.status,
            isLightMode,
            isMissed,
            isBlack,
            inHitZone,
            isNeonStage,
            isVintageStage,
            neonCyan,
            showSharpSymbol: false,
            drawTrailDirection: isLightMode ? 'none' : 'up',
          });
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
  }, [
    compiledNotes,
    notationMode,
    scaledBarLinesMs,
    song.bpm,
    song.durationMs,
    speedMultiplier,
    staffBeams,
  ]);

  const handleNoteOn = useCallback((midi: number, velocity = 0.9) => {
    void pianoAudio.unlock();
    pianoAudio.noteOn(midi, velocity);
    activeNotesRef.current.add(midi);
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
      let cx: number;
      let cy: number;
      if (gameModeRef.current === 'staff') {
        const staffGeo = getStaffGeometry(
          rect.width,
          rect.height,
          song.bpm,
          speedMultiplier
        );
        const pos = getTrebleStaffPosition(midi);
        cx = staffGeo.hitLineX;
        cy = staffStepToY(pos.step, staffGeo.staffCenterY, staffGeo.stepPx);
      } else {
        const bounds = getKeyLaneBounds(keyDef);
        cx = ((bounds.leftPct + bounds.widthPct / 2) / 100) * rect.width;
        cy = rect.height - 22;
      }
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
  }, [song.bpm, speedMultiplier]);

  const handleNoteOff = useCallback((midi: number) => {
    pianoAudio.noteOff(midi);
    activeNotesRef.current.delete(midi);
    setActiveNotes((prev) => {
      if (!prev.has(midi)) return prev;
      const next = new Set(prev);
      next.delete(midi);
      return next;
    });
  }, []);

  const midiStatus = useMidiInput({
    enabled: true,
    onNoteOn: handleNoteOn,
    onNoteOff: handleNoteOff,
  });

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
      <header className="flex flex-wrap items-center justify-between gap-2 md:gap-3 px-3 md:px-5 py-2 md:py-2.5 bg-[#1A2B32] border-b-2 border-[#233741]">
        <div className="flex items-center gap-2 md:gap-3 min-w-0">
          <button
            type="button"
            onClick={onExit}
            className="flex items-center gap-1.5 px-2.5 md:px-3.5 py-1.5 md:py-2 rounded-xl bg-[#233741] hover:bg-[#2C4552] text-slate-200 text-xs md:text-sm font-extrabold border-b-2 border-[#0F191E] active:translate-y-[1px]"
          >
            <LogOut className="w-3.5 h-3.5 md:w-4 md:h-4" />
            <span className="hidden sm:inline">Salir</span>
          </button>

          <div className="min-w-0">
            <div className="text-sm sm:text-base md:text-lg font-black text-white truncate leading-tight">
              {song.title}
            </div>
            <div className="text-[11px] md:text-xs font-bold text-slate-400">
              {song.difficulty} · {Math.round(song.bpm * speedMultiplier)} BPM
            </div>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="hidden md:flex flex-1 max-w-sm items-center gap-2.5 mx-3">
          <div className="w-full h-3 md:h-3.5 bg-[#0F191E] rounded-full overflow-hidden border border-[#2A414D]">
            <div
              className="h-full bg-[#58CC02] transition-all duration-150 rounded-full"
              style={{ width: `${Math.round(hudStats.progress * 100)}%` }}
            />
          </div>
          <span className="text-xs md:text-sm font-extrabold text-slate-300 w-10 text-right">
            {Math.round(hudStats.progress * 100)}%
          </span>
        </div>

        {/* Score, Combo & Controls */}
        <div className="flex items-center gap-2 md:gap-2.5">
          <div className="flex items-center gap-2.5 md:gap-3 px-3 md:px-3.5 py-1 md:py-1.5 rounded-xl bg-[#0F191E] border border-[#233741]">
            <div className="text-right">
              <div className="text-[10px] md:text-[11px] uppercase font-extrabold text-slate-400 leading-none">
                Puntos
              </div>
              <div className="text-sm sm:text-base md:text-lg font-black text-[#FFC800] leading-tight">
                {hudStats.score.toLocaleString()}
              </div>
            </div>
            <div className="h-6 md:h-7 w-px bg-[#233741]" />
            <div className="text-right">
              <div className="text-[10px] md:text-[11px] uppercase font-extrabold text-slate-400 leading-none">
                Racha
              </div>
              <div className="text-sm sm:text-base md:text-lg font-black text-[#58CC02] leading-tight">
                {hudStats.combo}x
                {multiplier > 1 && (
                  <span className="ml-1 text-[10px] md:text-xs text-[#1CB0F6]">
                    ({multiplier}×)
                  </span>
                )}
              </div>
            </div>
          </div>

          {midiStatus.deviceNames.length > 0 && (
            <div
              className="hidden sm:flex items-center gap-1.5 px-2.5 md:px-3 py-1.5 md:py-2 rounded-xl bg-[#58CC02]/15 border border-[#58CC02]/40 text-[#58CC02] text-xs md:text-sm font-extrabold max-w-[165px]"
              title={`Piano USB conectado: ${midiStatus.deviceNames.join(', ')}`}
            >
              <span>🎹</span>
              <span className="truncate">{midiStatus.deviceNames[0]}</span>
            </div>
          )}

          <button
            type="button"
            onClick={onToggleGameMode}
            className="px-2.5 md:px-3.5 py-1.5 md:py-2 rounded-xl bg-[#233741] hover:bg-[#2C4552] text-xs md:text-sm font-extrabold text-emerald-300 border-b-2 border-[#0F191E]"
            title="Cambiar entre Modo Cascada y Modo Pentagrama"
          >
            {gameMode === 'staff' ? '🎼 Pentagrama' : '🎹 Cascada'}
          </button>

          <button
            type="button"
            onClick={onToggleStageAppearance}
            className={`flex items-center gap-1.5 px-2.5 md:px-3.5 py-1.5 md:py-2 rounded-xl text-xs md:text-sm font-extrabold border-b-2 border-[#0F191E] transition-colors ${
              stageAppearance === 'light'
                ? 'bg-slate-100 hover:bg-white text-slate-900'
                : 'bg-[#233741] hover:bg-[#2C4552] text-amber-200'
            }`}
            title="Cambiar entre Dark Mode y Light Mode (pentagrama blanco tradicional)"
          >
            {stageAppearance === 'light' ? (
              <>
                <Sun className="w-3.5 h-3.5 md:w-4 md:h-4 text-amber-500" />
                <span className="hidden sm:inline">Claro</span>
              </>
            ) : (
              <>
                <Moon className="w-3.5 h-3.5 md:w-4 md:h-4 text-sky-300" />
                <span className="hidden sm:inline">Oscuro</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onCyclePianoTheme}
            className="px-2.5 md:px-3.5 py-1.5 md:py-2 rounded-xl bg-[#233741] hover:bg-[#2C4552] text-xs md:text-sm font-extrabold text-amber-200 border-b-2 border-[#0F191E]"
            title="Cambiar estilo del teclado"
          >
            {currentThemeMeta.emoji} <span className="hidden sm:inline">{currentThemeMeta.shortLabel}</span>
          </button>

          <button
            type="button"
            onClick={onToggleNotation}
            className="px-2.5 md:px-3.5 py-1.5 md:py-2 rounded-xl bg-[#233741] hover:bg-[#2C4552] text-xs md:text-sm font-extrabold text-sky-300 border-b-2 border-[#0F191E]"
            title="Cambiar notación Do-Re-Mi / C-D-E"
          >
            {notationMode === 'solfege' ? 'Do Re Mi' : 'C D E'}
          </button>

          <button
            type="button"
            onClick={toggleMute}
            className="p-2 md:p-2.5 rounded-xl bg-[#233741] hover:bg-[#2C4552] text-slate-200 border-b-2 border-[#0F191E]"
            aria-label={muted ? 'Activar sonido' : 'Silenciar'}
          >
            {muted ? (
              <VolumeX className="w-4 h-4 md:w-5 md:h-5 text-rose-400" />
            ) : (
              <Volume2 className="w-4 h-4 md:w-5 md:h-5 text-[#58CC02]" />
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
      <div ref={stageContainerRef} className="relative flex-1 min-h-[140px] w-full">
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
