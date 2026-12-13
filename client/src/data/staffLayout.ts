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

export interface StaffBeamGroup {
  id: string;
  noteIds: string[];
  stemDirection: 'up' | 'down';
  beamCount: 1 | 2;
}

export interface NoteBeamMeta {
  groupId: string;
  stemDirection: 'up' | 'down';
}

export interface StaffBeamData {
  byNoteId: Map<string, NoteBeamMeta>;
  groups: StaffBeamGroup[];
}

/**
 * Groups consecutive eighth/sixteenth notes that fall within the same beat
 * so they render with shared beams (corcheas agrupadas) like a real score.
 */
export function buildStaffBeamGroups(
  notes: ReadonlyArray<{
    id: string;
    midi: number;
    beatStart: number;
    beats: number;
  }>
): StaffBeamData {
  const byNoteId = new Map<string, NoteBeamMeta>();
  const groups: StaffBeamGroup[] = [];

  let currentRun: Array<{
    id: string;
    step: number;
    beatStart: number;
    beats: number;
  }> = [];

  const flushRun = () => {
    if (currentRun.length >= 2) {
      let minStep = Infinity;
      let maxStep = -Infinity;
      let allSixteenth = true;
      for (const item of currentRun) {
        if (item.step < minStep) minStep = item.step;
        if (item.step > maxStep) maxStep = item.step;
        if (item.beats >= 0.45) allSixteenth = false;
      }

      const stemDirection: 'up' | 'down' =
        maxStep - 4 > 4 - minStep ? 'down' : 'up';
      const groupId = `beam-${currentRun[0].id}`;
      const noteIds = currentRun.map((n) => n.id);

      groups.push({
        id: groupId,
        noteIds,
        stemDirection,
        beamCount: allSixteenth ? 2 : 1,
      });

      for (const id of noteIds) {
        byNoteId.set(id, { groupId, stemDirection });
      }
    }
    currentRun = [];
  };

  for (const note of notes) {
    const isBeamable = note.beats < 0.85;
    if (!isBeamable) {
      flushRun();
      continue;
    }

    const pos = getTrebleStaffPosition(note.midi);
    const prev = currentRun[currentRun.length - 1];
    if (prev) {
      const sameBeat =
        Math.floor(prev.beatStart + 0.001) ===
        Math.floor(note.beatStart + 0.001);
      const contiguous =
        Math.abs(prev.beatStart + prev.beats - note.beatStart) < 0.025;
      if (!sameBeat || !contiguous) {
        flushRun();
      }
    }

    currentRun.push({
      id: note.id,
      step: pos.step,
      beatStart: note.beatStart,
      beats: note.beats,
    });
  }

  flushRun();
  return { byNoteId, groups };
}
