import React, { useEffect, useRef } from 'react';
import {
  BLACK_KEYS,
  KEY_BY_CODE,
  WHITE_KEYS,
  type PianoKeyDef,
} from '../data/pianoKeys';

export type NotationMode = 'solfege' | 'note';
export type PianoTheme = 'classic' | 'neon' | 'vintage' | 'futuristic' | 'duo';

export const PIANO_THEMES: Array<{
  id: PianoTheme;
  label: string;
  shortLabel: string;
  emoji: string;
}> = [
  { id: 'classic', label: 'Piano de Cola', shortLabel: 'Realista', emoji: '🎹' },
  { id: 'neon', label: 'Arcade Neón', shortLabel: 'Neón', emoji: '⚡' },
  { id: 'vintage', label: 'Sintetizador Vintage', shortLabel: 'Vintage', emoji: '🪵' },
  { id: 'futuristic', label: 'Titanio Futurista', shortLabel: 'Futurista', emoji: '🚀' },
  { id: 'duo', label: 'Duolingo Pop', shortLabel: 'Pop', emoji: '🟢' },
];

interface PianoKeyboardProps {
  activeNotes: Set<number>;
  highlightedNotes?: Set<number>;
  hitFeedbackByMidi?: Map<number, 'perfect' | 'good' | 'miss'>;
  notationMode: NotationMode;
  showKeyHints: boolean;
  theme?: PianoTheme;
  singleOctave?: boolean;
  enableKeyboardShortcuts?: boolean;
  heightClassName?: string;
  onNoteOn: (midi: number) => void;
  onNoteOff: (midi: number) => void;
}

const WHITE_COUNT = WHITE_KEYS.length; // 14

export function getKeyLaneBounds(
  key: PianoKeyDef,
  whiteCount = WHITE_COUNT
): { leftPct: number; widthPct: number } {
  const whiteWidthPct = 100 / whiteCount;
  if (!key.isBlack) {
    return {
      leftPct: key.whiteIndex * whiteWidthPct,
      widthPct: whiteWidthPct,
    };
  }
  const blackWidthPct = whiteWidthPct * 0.62;
  const centerPct = (key.whiteIndex + 1) * whiteWidthPct;
  return {
    leftPct: centerPct - blackWidthPct / 2,
    widthPct: blackWidthPct,
  };
}

export const PianoKeyboard: React.FC<PianoKeyboardProps> = ({
  activeNotes,
  highlightedNotes,
  hitFeedbackByMidi,
  notationMode,
  showKeyHints,
  theme = 'classic',
  singleOctave = false,
  enableKeyboardShortcuts = true,
  heightClassName,
  onNoteOn,
  onNoteOff,
}) => {
  const pointerToMidiRef = useRef(new Map<number, number>());
  const pressedCodesRef = useRef(new Set<string>());

  useEffect(() => {
    if (!enableKeyboardShortcuts) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }

      const keyDef = KEY_BY_CODE.get(e.code);
      if (!keyDef) return;
      if (pressedCodesRef.current.has(e.code)) return;

      pressedCodesRef.current.add(e.code);
      onNoteOn(keyDef.midi);
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      const keyDef = KEY_BY_CODE.get(e.code);
      if (!keyDef) return;
      if (!pressedCodesRef.current.has(e.code)) return;

      pressedCodesRef.current.delete(e.code);
      onNoteOff(keyDef.midi);
    };

    const handleBlur = () => {
      for (const code of pressedCodesRef.current) {
        const keyDef = KEY_BY_CODE.get(code);
        if (keyDef) onNoteOff(keyDef.midi);
      }
      pressedCodesRef.current.clear();
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleBlur);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleBlur);
    };
  }, [enableKeyboardShortcuts, onNoteOn, onNoteOff]);

  const handlePointerDown = (
    e: React.PointerEvent<HTMLButtonElement>,
    midi: number
  ) => {
    e.preventDefault();
    e.stopPropagation();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Some synthetic events may not support pointer capture
    }
    const prev = pointerToMidiRef.current.get(e.pointerId);
    if (prev !== undefined && prev !== midi) {
      onNoteOff(prev);
    }
    pointerToMidiRef.current.set(e.pointerId, midi);
    onNoteOn(midi);
  };

  const handlePointerRelease = (
    e: React.PointerEvent<HTMLButtonElement>,
    midi: number
  ) => {
    e.preventDefault();
    e.stopPropagation();
    const mapped = pointerToMidiRef.current.get(e.pointerId);
    if (mapped === midi) {
      pointerToMidiRef.current.delete(e.pointerId);
      onNoteOff(midi);
    }
  };

  const getLabel = (k: PianoKeyDef) =>
    notationMode === 'solfege' ? k.solfege : k.note;

  const containerStyle =
    theme === 'classic'
      ? 'bg-[#1B120E] border-t-4 border-[#2D1B14]'
      : theme === 'neon'
        ? 'bg-[#090B1A] border-t-[3px] border-[#22D3EE]'
        : theme === 'vintage'
          ? 'bg-[#2A160B] border-t-4 border-[#6B3A1E] border-x-[6px] border-[#5C3018]'
          : theme === 'futuristic'
            ? 'bg-[#0D1015] border-t-[3px] border-[#475569]'
            : 'bg-[#0D161A] border-t-4 border-[#233741]';

  const whiteCount = singleOctave ? 7 : WHITE_COUNT;
  const visibleWhiteKeys = singleOctave ? WHITE_KEYS.slice(0, 7) : WHITE_KEYS;
  const visibleBlackKeys = singleOctave ? BLACK_KEYS.slice(0, 5) : BLACK_KEYS;

  return (
    <div
      className={`piano-surface relative w-full ${
        heightClassName ?? 'h-32 sm:h-40 md:h-60 lg:h-[268px] max-h-[42vh]'
      } select-none overflow-hidden ${containerStyle}`}
      role="group"
      aria-label={
        singleOctave
          ? 'Vista previa interactiva de teclado de 1 octava'
          : 'Teclado de piano táctil de 2 octavas'
      }
    >
      {/* Classic grand piano red felt strip */}
      {theme === 'classic' && (
        <div className="pointer-events-none absolute top-0 left-0 right-0 h-[6px] z-20 bg-gradient-to-b from-[#7F1D1D] via-[#B91C1C] to-[#450A0A] shadow-[0_2px_4px_rgba(0,0,0,0.65)]" />
      )}

      {/* Neon LED top light bar */}
      {theme === 'neon' && (
        <div
          className="pointer-events-none absolute top-0 left-0 right-0 h-[6px] z-20 opacity-95 shadow-[0_0_14px_rgba(34,211,238,0.85)]"
          style={{
            background:
              'linear-gradient(90deg, #22D3EE 0%, #E879F9 25%, #22D3EE 50%, #EC4899 75%, #22D3EE 100%)',
          }}
        />
      )}

      {/* Vintage analog synth mini control strip */}
      {theme === 'vintage' && (
        <div className="pointer-events-none absolute top-0 left-0 right-0 h-[18px] z-20 bg-gradient-to-b from-[#231B16] to-[#140F0C] border-b border-[#F59E0B]/45 px-3 flex items-center justify-between shadow-md">
          <div className="flex items-center gap-1.5">
            <span className="w-4 h-2.5 rounded-[2px] bg-[#FEF3C7] border border-[#78350F] inline-flex items-end justify-center overflow-hidden">
              <span className="w-[1px] h-2 bg-[#B45309] rotate-12 origin-bottom" />
            </span>
            <span className="w-4 h-2.5 rounded-[2px] bg-[#FEF3C7] border border-[#78350F] inline-flex items-end justify-center overflow-hidden">
              <span className="w-[1px] h-2 bg-[#B45309] -rotate-12 origin-bottom" />
            </span>
          </div>
          <div className="hidden sm:flex items-center gap-3 text-[7px] font-black tracking-widest text-amber-200/60">
            <span>OSCILLATORS</span>
            <span>•</span>
            <span>FILTER</span>
            <span>•</span>
            <span>ENVELOPE</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-gradient-to-b from-stone-400 to-stone-700 border border-stone-900 shadow" />
            <span className="w-2.5 h-2.5 rounded-full bg-gradient-to-b from-stone-400 to-stone-700 border border-stone-900 shadow" />
            <span className="w-2.5 h-2.5 rounded-full bg-gradient-to-b from-stone-400 to-stone-700 border border-stone-900 shadow" />
          </div>
        </div>
      )}

      {/* Futuristic brushed titanium top rail with subtle LED pips */}
      {theme === 'futuristic' && (
        <div className="pointer-events-none absolute top-0 left-0 right-0 h-[7px] z-20 bg-gradient-to-b from-[#334155] to-[#0F172A] flex items-center justify-around px-4 border-b border-cyan-400/30">
          {Array.from({ length: 12 }).map((_, i) => (
            <span
              key={i}
              className={`w-2.5 h-[2px] rounded-full ${
                i % 3 === 0
                  ? 'bg-pink-400 shadow-[0_0_6px_#F472B6]'
                  : 'bg-cyan-300 shadow-[0_0_6px_#22D3EE]'
              }`}
            />
          ))}
        </div>
      )}

      {/* White keys */}
      <div className="relative flex w-full h-full">
        {visibleWhiteKeys.map((key) => {
          const isActive = activeNotes.has(key.midi);
          const isHighlighted = highlightedNotes?.has(key.midi) ?? false;
          const feedback = hitFeedbackByMidi?.get(key.midi);

          let keyClass = '';
          let hintBadgeClass = '';

          if (theme === 'classic') {
            hintBadgeClass = 'text-stone-500 font-bold';
            if (isActive) {
              keyClass =
                feedback === 'miss'
                  ? 'bg-gradient-to-b from-[#FECDD3] to-[#FDA4AF] border-r border-[#B8AA93] border-b-[3px] border-b-[#E11D48] translate-y-[4px] text-[#881337] shadow-inner'
                  : 'bg-gradient-to-b from-[#E0F2FE] via-[#BAE6FD] to-[#7DD3FC] border-r border-[#B8AA93] border-b-[3px] border-b-[#0284C7] translate-y-[4px] text-[#0C4A6E] shadow-inner';
            } else if (isHighlighted) {
              keyClass =
                'bg-gradient-to-b from-[#FEF9C3] via-[#ECFCCB] to-[#BEF264] border-r border-[#B8AA93] border-b-[8px] border-b-[#65A30D] text-[#365314] shadow-[inset_0_3px_6px_rgba(255,255,255,0.7)]';
            } else {
              keyClass =
                'bg-gradient-to-b from-[#FAF8F2] via-[#F4EFE4] to-[#E6DEC9] border-r border-[#B8AA93] border-b-[8px] border-b-[#C7BCA5] text-[#44403C] shadow-[inset_0_2px_4px_rgba(255,255,255,0.9),inset_0_-2px_5px_rgba(0,0,0,0.08)]';
            }
          } else if (theme === 'neon') {
            hintBadgeClass = 'text-slate-600 font-bold';
            if (isActive) {
              keyClass =
                feedback === 'miss'
                  ? 'bg-gradient-to-b from-[#FECDD3] to-[#FB7185] border-r border-[#94A3B8] border-b-[3px] border-b-[#E11D48] translate-y-[4px] text-[#881337] shadow-[0_0_20px_rgba(244,63,94,0.8)]'
                  : 'bg-gradient-to-b from-[#ECFEFF] via-[#A5F3FC] to-[#22D3EE] border-r border-[#94A3B8] border-b-[3px] border-b-[#0891B2] translate-y-[4px] text-[#083344] shadow-[0_0_24px_rgba(34,211,238,0.85)]';
            } else if (isHighlighted) {
              keyClass =
                'bg-gradient-to-b from-[#FAE8FF] via-[#F5D0FE] to-[#E879F9] border-r border-[#94A3B8] border-b-[7px] border-b-[#C026D3] text-[#4A044E] shadow-[inset_0_4px_12px_rgba(232,121,249,0.55)]';
            } else {
              keyClass =
                'bg-gradient-to-b from-[#F8FAFC] via-[#EEF2FF] to-[#DCE6F7] border-r border-[#94A3B8]/80 border-b-[7px] border-b-[#94A3B8] text-[#1E293B] shadow-[inset_0_6px_12px_rgba(56,189,248,0.18),inset_0_-2px_6px_rgba(30,41,59,0.12)]';
            }
          } else if (theme === 'vintage') {
            hintBadgeClass = 'text-amber-900/75 font-bold';
            if (isActive) {
              keyClass =
                feedback === 'miss'
                  ? 'bg-gradient-to-b from-[#FECDD3] to-[#FDA4AF] border-r border-[#B8A990] border-b-[3px] border-b-[#E11D48] translate-y-[4px] text-[#881337] shadow-inner'
                  : 'bg-gradient-to-b from-[#FEF3C7] via-[#FDE68A] to-[#F59E0B] border-r border-[#B8A990] border-b-[3px] border-b-[#B45309] translate-y-[4px] text-[#78350F] shadow-inner';
            } else if (isHighlighted) {
              keyClass =
                'bg-gradient-to-b from-[#FEF9C3] via-[#ECFCCB] to-[#BEF264] border-r border-[#B8A990] border-b-[8px] border-b-[#65A30D] text-[#365314]';
            } else {
              keyClass =
                'bg-gradient-to-b from-[#F5EFE0] via-[#EDE3CC] to-[#DFD0B2] border-r border-[#B8A990] border-b-[8px] border-b-[#B09B78] text-[#451A03] shadow-[inset_0_4px_8px_rgba(69,26,3,0.12)]';
            }
          } else if (theme === 'futuristic') {
            hintBadgeClass = 'text-slate-300/80 font-bold';
            if (isActive) {
              keyClass =
                feedback === 'miss'
                  ? 'bg-gradient-to-b from-[#4C0519] via-[#9F1239] to-[#E11D48] border-r border-[#334155] border-b-[3px] border-b-[#FB7185] translate-y-[4px] text-white shadow-[0_0_20px_rgba(244,63,94,0.8)]'
                  : 'bg-gradient-to-b from-[#083344] via-[#0E7490] to-[#22D3EE] border-r border-[#334155] border-b-[3px] border-b-[#67E8F9] translate-y-[4px] text-white shadow-[0_0_20px_rgba(34,211,238,0.75)]';
            } else if (isHighlighted) {
              keyClass =
                'bg-gradient-to-b from-[#064E3B] via-[#047857] to-[#10B981] border-r border-[#334155] border-b-[7px] border-b-[#34D399] text-emerald-50 shadow-[inset_0_2px_10px_rgba(52,211,153,0.45)]';
            } else {
              keyClass =
                'bg-gradient-to-b from-[#2A303B] via-[#1E232C] to-[#14181F] border-r border-[#0B0E14] border-b-[7px] border-b-[#090B10] text-slate-300 shadow-[inset_0_1px_1px_rgba(255,255,255,0.12),inset_0_-3px_6px_rgba(0,0,0,0.45)]';
            }
          } else {
            // 'duo'
            hintBadgeClass = 'bg-slate-200/80 text-slate-600 px-1.5 py-0.5 rounded';
            if (isActive) {
              keyClass =
                feedback === 'miss'
                  ? 'bg-[#FFE4E6] border-r border-[#CBD5E1] border-b-[2px] border-b-[#FB7185] translate-y-[3px] text-[#BE123C]'
                  : 'bg-[#DDF4FF] border-r border-[#CBD5E1] border-b-[2px] border-b-[#1CB0F6] translate-y-[3px] text-[#0369A1]';
            } else if (isHighlighted) {
              keyClass =
                'bg-gradient-to-b from-[#ECFCCB] to-[#BEF264] border-r border-[#CBD5E1] border-b-[6px] border-b-[#58CC02] text-[#365314]';
            } else {
              keyClass =
                'bg-gradient-to-b from-white via-[#F9FAFB] to-[#E5E7EB] border-r border-[#CBD5E1] border-b-[6px] border-b-[#CBD5E1] text-[#334155]';
            }
          }

          return (
            <button
              key={key.midi}
              type="button"
              onPointerDown={(e) => handlePointerDown(e, key.midi)}
              onPointerUp={(e) => handlePointerRelease(e, key.midi)}
              onPointerCancel={(e) => handlePointerRelease(e, key.midi)}
              className={`piano-surface relative flex-1 h-full last:border-r-0 rounded-b-xl flex flex-col items-center justify-end pb-2 sm:pb-3 transition-transform duration-75 focus:outline-none ${keyClass}`}
            >
              {showKeyHints && (
                <span
                  className={`hidden md:inline-block text-[10px] lg:text-xs font-extrabold mb-0.5 ${hintBadgeClass}`}
                >
                  {key.keyboardLabel}
                </span>
              )}
              <span className="text-[10px] sm:text-xs lg:text-sm font-extrabold tracking-tight leading-none">
                {getLabel(key)}
              </span>
            </button>
          );
        })}
      </div>

      {/* Black keys */}
      {visibleBlackKeys.map((key) => {
        const { leftPct, widthPct } = getKeyLaneBounds(key, whiteCount);
        const isActive = activeNotes.has(key.midi);
        const isHighlighted = highlightedNotes?.has(key.midi) ?? false;

        let blackClass = '';
        if (theme === 'classic') {
          if (isActive) {
            blackClass =
              'bg-gradient-to-b from-[#0284C7] via-[#0369A1] to-[#0C4A6E] border-x border-[#075985] border-b-[3px] border-b-[#082F49] translate-y-[3px] text-white shadow-[0_2px_4px_rgba(0,0,0,0.5)]';
          } else if (isHighlighted) {
            blackClass =
              'bg-gradient-to-b from-[#65A30D] via-[#4D7C0F] to-[#365314] border-x border-[#3F6212] border-b-[7px] border-b-[#1A2E05] text-white shadow-[0_5px_10px_rgba(0,0,0,0.55)]';
          } else {
            blackClass =
              'bg-gradient-to-b from-[#3A3D42] via-[#1C1E22] to-[#0B0C0E] border-x border-[#090A0C] border-b-[8px] border-b-[#030304] text-stone-300 shadow-[0_6px_10px_rgba(0,0,0,0.55),inset_0_1px_1px_rgba(255,255,255,0.22),inset_2px_0_3px_rgba(255,255,255,0.08),inset_-2px_0_3px_rgba(0,0,0,0.6)]';
          }
        } else if (theme === 'neon') {
          if (isActive) {
            blackClass =
              'bg-gradient-to-b from-[#F472B6] via-[#DB2777] to-[#831843] border-x border-[#FBCFE8] border-b-[3px] border-b-[#500724] translate-y-[3px] text-white shadow-[0_0_20px_rgba(236,72,153,0.9)]';
          } else if (isHighlighted) {
            blackClass =
              'bg-gradient-to-b from-[#22D3EE] to-[#0284C7] border-x border-[#A5F3FC] border-b-[7px] border-b-[#083344] text-white shadow-[0_0_16px_rgba(34,211,238,0.8)]';
          } else {
            blackClass =
              'bg-gradient-to-b from-[#2E344D] via-[#171B2C] to-[#0B0D18] border-x border-[#38BDF8]/35 border-b-[8px] border-b-[#05060C] text-sky-100/90 shadow-[0_6px_12px_rgba(0,0,0,0.65),inset_0_1px_1px_rgba(165,243,252,0.28),inset_2px_0_4px_rgba(232,121,249,0.18)]';
          }
        } else if (theme === 'vintage') {
          if (isActive) {
            blackClass =
              'bg-gradient-to-b from-[#D97706] via-[#B45309] to-[#78350F] border-x border-[#451A03] border-b-[3px] border-b-[#451A03] translate-y-[3px] text-amber-50';
          } else if (isHighlighted) {
            blackClass =
              'bg-gradient-to-b from-[#65A30D] to-[#365314] border-x border-[#1A2E05] border-b-[7px] border-b-[#1A2E05] text-white';
          } else {
            blackClass =
              'bg-gradient-to-b from-[#3B2F2A] via-[#201916] to-[#0E0B09] border-x border-[#0A0807] border-b-[8px] border-b-[#050403] text-amber-200/80 shadow-[0_6px_10px_rgba(0,0,0,0.6),inset_0_1px_1px_rgba(254,243,199,0.16)]';
          }
        } else if (theme === 'futuristic') {
          if (isActive) {
            blackClass =
              'bg-gradient-to-b from-[#22D3EE] via-[#0284C7] to-[#082F49] border-x border-[#67E8F9] border-b-[3px] border-b-[#083344] translate-y-[3px] text-white shadow-[0_0_18px_rgba(34,211,238,0.8)]';
          } else if (isHighlighted) {
            blackClass =
              'bg-gradient-to-b from-[#10B981] to-[#065F46] border-x border-[#6EE7B7] border-b-[7px] border-b-[#064E3B] text-white';
          } else {
            blackClass =
              'bg-gradient-to-b from-[#1A1F27] via-[#0F1218] to-[#07090C] border-x border-[#475569]/40 border-b-[8px] border-b-[#030406] text-slate-300 shadow-[0_6px_12px_rgba(0,0,0,0.75),inset_0_1px_1px_rgba(255,255,255,0.2)]';
          }
        } else {
          // 'duo'
          if (isActive) {
            blackClass =
              'bg-gradient-to-b from-[#1CB0F6] to-[#0284C7] border-x border-[#090F12] border-b-[2px] border-b-[#0369A1] translate-y-[2px] text-white';
          } else if (isHighlighted) {
            blackClass =
              'bg-gradient-to-b from-[#58CC02] to-[#3B9A00] border-x border-[#090F12] border-b-[5px] border-b-[#276800] text-white';
          } else {
            blackClass =
              'bg-gradient-to-b from-[#2A3942] to-[#131F24] border-x border-[#090F12] border-b-[5px] border-b-[#090F12] text-slate-300 shadow-lg';
          }
        }

        return (
          <button
            key={key.midi}
            type="button"
            style={{
              left: `${leftPct}%`,
              width: `${widthPct}%`,
            }}
            onPointerDown={(e) => handlePointerDown(e, key.midi)}
            onPointerUp={(e) => handlePointerRelease(e, key.midi)}
            onPointerCancel={(e) => handlePointerRelease(e, key.midi)}
            className={`piano-surface absolute top-0 h-[58%] z-10 rounded-b-lg flex flex-col items-center justify-end pb-1.5 transition-transform duration-75 focus:outline-none ${blackClass}`}
          >
            {showKeyHints && (
              <span className="hidden md:inline-block text-[9px] lg:text-[11px] font-extrabold opacity-80 leading-none mb-0.5">
                {key.keyboardLabel}
              </span>
            )}
            <span className="text-[8px] sm:text-[10px] lg:text-xs font-bold leading-none opacity-90">
              {getLabel(key).replace(/\d+$/, '')}
            </span>
          </button>
        );
      })}
    </div>
  );
};
