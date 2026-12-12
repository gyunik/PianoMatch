export type SongDifficulty = 'Fácil' | 'Medio' | 'Difícil';

export interface SongNote {
  id: string;
  midi: number;
  timeMs: number;
  durationMs: number;
}

export interface SongDef {
  id: string;
  title: string;
  subtitle: string;
  difficulty: SongDifficulty;
  bpm: number;
  accentColor: string;
  notes: SongNote[];
  durationMs: number;
}

type StepSpec = [note: string | null, beats: number];

const NOTE_TO_SEMITONE: Record<string, number> = {
  C: 0,
  'C#': 1,
  Db: 1,
  D: 2,
  'D#': 3,
  Eb: 3,
  E: 4,
  F: 5,
  'F#': 6,
  Gb: 6,
  G: 7,
  'G#': 8,
  Ab: 8,
  A: 9,
  'A#': 10,
  Bb: 10,
  B: 11,
};

function parseNoteToMidi(note: string): number {
  const match = /^([A-G][#b]?)(\d)$/.exec(note.trim());
  if (!match) {
    throw new Error(`Invalid note name: ${note}`);
  }
  const [, pitch, octStr] = match;
  const semitone = NOTE_TO_SEMITONE[pitch];
  const octave = Number(octStr);
  return (octave + 1) * 12 + semitone;
}

const LEAD_IN_MS = 2200;

function compileSong(
  id: string,
  title: string,
  subtitle: string,
  difficulty: SongDifficulty,
  bpm: number,
  accentColor: string,
  steps: StepSpec[]
): SongDef {
  const msPerBeat = 60000 / bpm;
  let cursorMs = LEAD_IN_MS;
  const notes: SongNote[] = [];

  steps.forEach(([noteName, beats], index) => {
    const stepMs = beats * msPerBeat;
    if (noteName !== null) {
      notes.push({
        id: `${id}-${index}`,
        midi: parseNoteToMidi(noteName),
        timeMs: Math.round(cursorMs),
        durationMs: Math.max(180, Math.round(stepMs * 0.82)),
      });
    }
    cursorMs += stepMs;
  });

  return {
    id,
    title,
    subtitle,
    difficulty,
    bpm,
    accentColor,
    notes,
    durationMs: Math.round(cursorMs + 1200),
  };
}

export const SONGS: SongDef[] = [
  compileSong(
    'twinkle',
    'Estrellita',
    'Clásico ideal para entrar en ritmo',
    'Fácil',
    92,
    '#58CC02',
    [
      ['C4', 1], ['C4', 1], ['G4', 1], ['G4', 1],
      ['A4', 1], ['A4', 1], ['G4', 2],
      ['F4', 1], ['F4', 1], ['E4', 1], ['E4', 1],
      ['D4', 1], ['D4', 1], ['C4', 2],

      ['G4', 1], ['G4', 1], ['F4', 1], ['F4', 1],
      ['E4', 1], ['E4', 1], ['D4', 2],
      ['G4', 1], ['G4', 1], ['F4', 1], ['F4', 1],
      ['E4', 1], ['E4', 1], ['D4', 2],

      ['C4', 1], ['C4', 1], ['G4', 1], ['G4', 1],
      ['A4', 1], ['A4', 1], ['G4', 2],
      ['F4', 1], ['F4', 1], ['E4', 1], ['E4', 1],
      ['D4', 1], ['D4', 1], ['C4', 2],
    ]
  ),

  compileSong(
    'ode-to-joy',
    'Himno a la Alegría',
    'Beethoven · Fluido y melódico',
    'Fácil',
    110,
    '#1CB0F6',
    [
      ['E4', 1], ['E4', 1], ['F4', 1], ['G4', 1],
      ['G4', 1], ['F4', 1], ['E4', 1], ['D4', 1],
      ['C4', 1], ['C4', 1], ['D4', 1], ['E4', 1],
      ['E4', 1.5], ['D4', 0.5], ['D4', 2],

      ['E4', 1], ['E4', 1], ['F4', 1], ['G4', 1],
      ['G4', 1], ['F4', 1], ['E4', 1], ['D4', 1],
      ['C4', 1], ['C4', 1], ['D4', 1], ['E4', 1],
      ['D4', 1.5], ['C4', 0.5], ['C4', 2],

      ['D4', 1], ['D4', 1], ['E4', 1], ['C4', 1],
      ['D4', 1], ['E4', 0.5], ['F4', 0.5], ['E4', 1], ['C4', 1],
      ['D4', 1], ['E4', 0.5], ['F4', 0.5], ['E4', 1], ['D4', 1],
      ['C4', 1], ['D4', 1], ['G4', 2],

      ['E4', 1], ['E4', 1], ['F4', 1], ['G4', 1],
      ['G4', 1], ['F4', 1], ['E4', 1], ['D4', 1],
      ['C4', 1], ['C4', 1], ['D4', 1], ['E4', 1],
      ['D4', 1.5], ['C4', 0.5], ['C4', 2],
    ]
  ),

  compileSong(
    'happy-birthday',
    'Cumpleaños Feliz',
    'Saltos de octava y tecla negra Sib',
    'Medio',
    102,
    '#FF9600',
    [
      ['C4', 0.5], ['C4', 0.5], ['D4', 1], ['C4', 1], ['F4', 1], ['E4', 2],
      ['C4', 0.5], ['C4', 0.5], ['D4', 1], ['C4', 1], ['G4', 1], ['F4', 2],
      ['C4', 0.5], ['C4', 0.5], ['C5', 1], ['A4', 1], ['F4', 1], ['E4', 1], ['D4', 2],
      ['A#4', 0.5], ['A#4', 0.5], ['A4', 1], ['F4', 1], ['G4', 1], ['F4', 2],

      [null, 1],
      ['C4', 0.5], ['C4', 0.5], ['D4', 1], ['C4', 1], ['F4', 1], ['E4', 2],
      ['C4', 0.5], ['C4', 0.5], ['D4', 1], ['C4', 1], ['G4', 1], ['F4', 2],
      ['C4', 0.5], ['C4', 0.5], ['C5', 1], ['A4', 1], ['F4', 1], ['E4', 1], ['D4', 2],
      ['A#4', 0.5], ['A#4', 0.5], ['A4', 1], ['F4', 1], ['G4', 1], ['F4', 2],
    ]
  ),

  compileSong(
    'fur-elise',
    'Para Elisa (Intro)',
    'Beethoven · Duelo veloz en 2 octavas',
    'Difícil',
    116,
    '#CE82FF',
    [
      ['E5', 0.5], ['D#5', 0.5], ['E5', 0.5], ['D#5', 0.5],
      ['E5', 0.5], ['B4', 0.5], ['D5', 0.5], ['C5', 0.5],
      ['A4', 1.5], ['C4', 0.5], ['E4', 0.5], ['A4', 0.5],
      ['B4', 1.5], ['E4', 0.5], ['G#4', 0.5], ['B4', 0.5],
      ['C5', 1.5], ['E4', 0.5],

      ['E5', 0.5], ['D#5', 0.5], ['E5', 0.5], ['D#5', 0.5],
      ['E5', 0.5], ['B4', 0.5], ['D5', 0.5], ['C5', 0.5],
      ['A4', 1.5], ['C4', 0.5], ['E4', 0.5], ['A4', 0.5],
      ['B4', 1.5], ['E4', 0.5], ['C5', 0.5], ['B4', 0.5],
      ['A4', 2],

      ['B4', 0.5], ['C5', 0.5], ['D5', 0.5], ['E5', 1.5],
      ['G4', 0.5], ['F5', 0.5], ['E5', 0.5], ['D5', 1.5],
      ['F4', 0.5], ['E5', 0.5], ['D5', 0.5], ['C5', 1.5],
      ['E4', 0.5], ['D5', 0.5], ['C5', 0.5], ['B4', 2],

      ['E5', 0.5], ['D#5', 0.5], ['E5', 0.5], ['D#5', 0.5],
      ['E5', 0.5], ['B4', 0.5], ['D5', 0.5], ['C5', 0.5],
      ['A4', 1.5], ['C4', 0.5], ['E4', 0.5], ['A4', 0.5],
      ['B4', 1.5], ['E4', 0.5], ['C5', 0.5], ['B4', 0.5],
      ['A4', 2.5],
    ]
  ),
];

export function getSongById(songId: string): SongDef {
  return SONGS.find((s) => s.id === songId) ?? SONGS[0];
}
