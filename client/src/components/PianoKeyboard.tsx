import React, { useEffect, useRef } from 'react';
import {
  BLACK_KEYS,
  KEY_BY_CODE,
  WHITE_KEYS,
  type PianoKeyDef,
} from '../data/pianoKeys';

export type NotationMode = 'solfege' | 'note';

interface PianoKeyboardProps {
  activeNotes: Set<number>;
  highlightedNotes?: Set<number>;
  hitFeedbackByMidi?: Map<number, 'perfect' | 'good' | 'miss'>;
  notationMode: NotationMode;
  showKeyHints: boolean;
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

  return (
    <div
      className="piano-surface relative w-full h-36 sm:h-44 md:h-48 select-none bg-[#0D161A] border-t-4 border-[#233741] overflow-hidden"
      role="group"
      aria-label="Teclado de piano táctil de 2 octavas"
    >
      {/* White keys */}
      <div className="relative flex w-full h-full">
        {WHITE_KEYS.map((key) => {
          const isActive = activeNotes.has(key.midi);
          const isHighlighted = highlightedNotes?.has(key.midi) ?? false;
          const feedback = hitFeedbackByMidi?.get(key.midi);

          let bgClass =
            'bg-gradient-to-b from-white via-[#F9FAFB] to-[#E5E7EB] border-b-[6px] border-[#CBD5E1] text-[#334155]';
          if (isActive) {
            bgClass =
              feedback === 'miss'
                ? 'bg-[#FFE4E6] border-b-[2px] border-[#FB7185] translate-y-[3px] text-[#BE123C]'
                : 'bg-[#DDF4FF] border-b-[2px] border-[#1CB0F6] translate-y-[3px] text-[#0369A1]';
          } else if (isHighlighted) {
            bgClass =
              'bg-gradient-to-b from-[#ECFCCB] to-[#BEF264] border-b-[6px] border-[#58CC02] text-[#365314]';
          }

          return (
            <button
              key={key.midi}
              type="button"
              onPointerDown={(e) => handlePointerDown(e, key.midi)}
              onPointerUp={(e) => handlePointerRelease(e, key.midi)}
              onPointerCancel={(e) => handlePointerRelease(e, key.midi)}
              className={`piano-surface relative flex-1 h-full border-r border-[#CBD5E1] last:border-r-0 rounded-b-xl flex flex-col items-center justify-end pb-2 sm:pb-3 transition-transform duration-75 focus:outline-none ${bgClass}`}
            >
              {showKeyHints && (
                <span className="hidden md:inline-block text-[10px] font-extrabold px-1.5 py-0.5 rounded bg-slate-200/80 text-slate-600 mb-1">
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

        let blackClass =
          'bg-gradient-to-b from-[#2A3942] to-[#131F24] border-b-[5px] border-[#090F12] text-slate-300';
        if (isActive) {
          blackClass =
            'bg-gradient-to-b from-[#1CB0F6] to-[#0284C7] border-b-[2px] border-[#0369A1] translate-y-[2px] text-white';
        } else if (isHighlighted) {
          blackClass =
            'bg-gradient-to-b from-[#58CC02] to-[#3B9A00] border-b-[5px] border-[#276800] text-white';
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
            className={`piano-surface absolute top-0 h-[58%] z-10 rounded-b-lg border-x border-[#090F12] shadow-lg flex flex-col items-center justify-end pb-1.5 transition-transform duration-75 focus:outline-none ${blackClass}`}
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
