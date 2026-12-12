import React, { useEffect, useRef } from 'react';
import {
  BLACK_KEYS,
  KEY_BY_CODE,
  WHITE_KEYS,
  type PianoKeyDef,
} from '../data/pianoKeys';

export type NotationMode = 'solfege' | 'note';
export type PianoTheme = 'classic' | 'neon' | 'duo';

export const PIANO_THEMES: Array<{
  id: PianoTheme;
  label: string;
  shortLabel: string;
  emoji: string;
}> = [
  { id: 'classic', label: 'Piano de Cola', shortLabel: 'Realista', emoji: '🎹' },
  { id: 'neon', label: 'Arcade Neón', shortLabel: 'Neón', emoji: '⚡' },
  { id: 'duo', label: 'Duolingo Pop', shortLabel: 'Pop', emoji: '🟢' },
];

interface PianoKeyboardProps {
  activeNotes: Set<number>;
  highlightedNotes?: Set<number>;
  hitFeedbackByMidi?: Map<number, 'perfect' | 'good' | 'miss'>;
  notationMode: NotationMode;
  showKeyHints: boolean;
  theme?: PianoTheme;
  onNoteOn: (midi: number) => void;
  onNoteOff: (midi: number) => void;
}

const WHITE_COUNT = WHITE_KEYS.length; // 14

export function getKeyLaneBounds(key: PianoKeyDef): { leftPct: number; widthPct: number } {
  const whiteWidthPct = 100 / WHITE_COUNT;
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
  onNoteOn,
  onNoteOff,
}) => {
  const pointerToMidiRef = useRef(new Map<number, number>());
  const pressedCodesRef = useRef(new Set<string>());

  useEffect(() => {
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
  }, [onNoteOn, onNoteOff]);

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
        : 'bg-[#0D161A] border-t-4 border-[#233741]';

  return (
    <div
      className={`piano-surface relative w-full h-32 sm:h-40 md:h-48 select-none overflow-hidden ${containerStyle}`}
      role="group"
      aria-label="Teclado de piano táctil de 2 octavas"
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

      {/* White keys */}
      <div className="relative flex w-full h-full">
        {WHITE_KEYS.map((key) => {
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
                  className={`hidden md:inline-block text-[10px] font-extrabold mb-0.5 ${hintBadgeClass}`}
                >
                  {key.keyboardLabel}
                </span>
              )}
              <span className="text-[10px] sm:text-xs font-extrabold tracking-tight leading-none">
                {getLabel(key)}
              </span>
            </button>
          );
        })}
      </div>

      {/* Black keys */}
      {BLACK_KEYS.map((key) => {
        const { leftPct, widthPct } = getKeyLaneBounds(key);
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
              <span className="hidden md:inline-block text-[9px] font-extrabold opacity-80 leading-none mb-0.5">
                {key.keyboardLabel}
              </span>
            )}
            <span className="text-[8px] sm:text-[10px] font-bold leading-none opacity-90">
              {getLabel(key).replace(/\d+$/, '')}
            </span>
          </button>
        );
      })}
    </div>
  );
};
