export type GameMode = 'cascade' | 'staff';

export interface StaffPosition {
  /** Diatonic step relative to E4 (bottom treble staff line = 0). */
  step: number;
  isSharp: boolean;
  stemDirection: 'up' | 'down';
  /** Even step indices where ledger lines must be drawn for this note. */
  ledgerSteps: number[];
}

// Pitch class (0..11) -> [diatonic offset within octave (0..6), isSharp]
const PITCH_CLASS_TO_DIATONIC: ReadonlyArray<[number, boolean]> = [
  [0, false], // C
  [0, true],  // C#
  [1, false], // D
  [1, true],  // D#
  [2, false], // E
  [3, false], // F
  [3, true],  // F#
  [4, false], // G
  [4, true],  // G#
  [5, false], // A
  [5, true],  // A#
  [6, false], // B
];

export const TREBLE_STAFF_LINE_STEPS = [0, 2, 4, 6, 8] as const;

/**
 * Maps a MIDI note (e.g. 60 = C4 .. 83 = B5) to its treble-clef staff position.
 * E4 (MIDI 64) sits on step 0 (bottom line); F5 (MIDI 77) sits on step 8 (top line).
 */
export function getTrebleStaffPosition(midi: number): StaffPosition {
  const octave = Math.floor(midi / 12) - 1;
  const pitchClass = ((midi % 12) + 12) % 12;
  const [diatonicInOctave, isSharp] = PITCH_CLASS_TO_DIATONIC[pitchClass];

  // C4 = octave 4, diatonic 0 -> E4 is octave 4, diatonic 2 -> subtract 2
  const step = (octave - 4) * 7 + diatonicInOctave - 2;
  const stemDirection: 'up' | 'down' = step > 4 ? 'down' : 'up';

  const ledgerSteps: number[] = [];
  if (step <= -2) {
    for (let s = -2; s >= step; s -= 2) {
      ledgerSteps.push(s);
    }
  } else if (step >= 10) {
    for (let s = 10; s <= step; s += 2) {
      ledgerSteps.push(s);
    }
  }

  return {
    step,
    isSharp,
    stemDirection,
    ledgerSteps,
  };
}

/**
 * Converts a diatonic staff step into a canvas Y coordinate.
 * step 4 (B4, middle line) sits at staffCenterY; each step moves by stepPx.
 */
export function staffStepToY(
  step: number,
  staffCenterY: number,
  stepPx: number
): number {
  return staffCenterY - (step - 4) * stepPx;
}
