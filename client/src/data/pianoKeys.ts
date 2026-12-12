export interface PianoKeyDef {
  midi: number;
  note: string;
  solfege: string;
  isBlack: boolean;
  keyboardKey: string;
  keyboardLabel: string;
  /** Index among the 14 white keys (0..13), or for black keys, the left white-key index */
  whiteIndex: number;
}

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const SOLFEGE_NAMES = [
  'Do',
  'Do#',
  'Re',
  'Re#',
  'Mi',
  'Fa',
  'Fa#',
  'Sol',
  'Sol#',
  'La',
  'La#',
  'Si',
];

// Universal 2-octave keyboard layout (works on both Spanish/LatAm and US QWERTY)
const KEYBOARD_BINDINGS: Record<number, { code: string; label: string }> = {
  60: { code: 'KeyZ', label: 'Z' },
  61: { code: 'KeyS', label: 'S' },
  62: { code: 'KeyX', label: 'X' },
  63: { code: 'KeyD', label: 'D' },
  64: { code: 'KeyC', label: 'C' },
  65: { code: 'KeyV', label: 'V' },
  66: { code: 'KeyG', label: 'G' },
  67: { code: 'KeyB', label: 'B' },
  68: { code: 'KeyH', label: 'H' },
  69: { code: 'KeyN', label: 'N' },
  70: { code: 'KeyJ', label: 'J' },
  71: { code: 'KeyM', label: 'M' },

  72: { code: 'KeyQ', label: 'Q' },
  73: { code: 'Digit2', label: '2' },
  74: { code: 'KeyW', label: 'W' },
  75: { code: 'Digit3', label: '3' },
  76: { code: 'KeyE', label: 'E' },
  77: { code: 'KeyR', label: 'R' },
  78: { code: 'Digit5', label: '5' },
  79: { code: 'KeyT', label: 'T' },
  80: { code: 'Digit6', label: '6' },
  81: { code: 'KeyY', label: 'Y' },
  82: { code: 'Digit7', label: '7' },
  83: { code: 'KeyU', label: 'U' },
};

export const MIN_MIDI = 60; // C4
export const MAX_MIDI = 83; // B5

function buildPianoKeys(): PianoKeyDef[] {
  const keys: PianoKeyDef[] = [];
  let whiteCounter = -1;

  for (let midi = MIN_MIDI; midi <= MAX_MIDI; midi++) {
    const pitchClass = midi % 12;
    const octave = Math.floor(midi / 12) - 1;
    const name = NOTE_NAMES[pitchClass];
    const isBlack = name.includes('#');
    if (!isBlack) {
      whiteCounter += 1;
    }

    const binding = KEYBOARD_BINDINGS[midi];
    keys.push({
      midi,
      note: `${name}${octave}`,
      solfege: `${SOLFEGE_NAMES[pitchClass]}${octave}`,
      isBlack,
      keyboardKey: binding.code,
      keyboardLabel: binding.label,
      whiteIndex: whiteCounter,
    });
  }

  return keys;
}

export const PIANO_KEYS: PianoKeyDef[] = buildPianoKeys();
export const WHITE_KEYS = PIANO_KEYS.filter((k) => !k.isBlack);
export const BLACK_KEYS = PIANO_KEYS.filter((k) => k.isBlack);
export const KEY_BY_MIDI = new Map(PIANO_KEYS.map((k) => [k.midi, k]));
export const KEY_BY_CODE = new Map(PIANO_KEYS.map((k) => [k.keyboardKey, k]));

export function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}
