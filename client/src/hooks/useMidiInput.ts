import { useEffect, useRef, useState } from 'react';
import { MAX_MIDI, MIN_MIDI } from '../data/pianoKeys';

export interface ParsedMidiNoteEvent {
  type: 'noteon' | 'noteoff';
  midi: number;
  velocity: number;
}

/**
 * Parses a raw MIDI channel message into a Note On or Note Off event.
 * Treats Note On with velocity 0 as Note Off per the MIDI 1.0 spec.
 */
export function parseMidiMessage(
  data: Uint8Array | ArrayLike<number> | null | undefined
): ParsedMidiNoteEvent | null {
  if (!data || data.length < 2) return null;
  const status = data[0] & 0xf0;
  const midi = data[1] & 0x7f;
  const rawVelocity = data.length >= 3 ? data[2] & 0x7f : 0;

  if (status === 0x90 && rawVelocity > 0) {
    return {
      type: 'noteon',
      midi,
      velocity: Math.max(0.2, Math.min(1, rawVelocity / 127)),
    };
  }

  if (status === 0x80 || (status === 0x90 && rawVelocity === 0)) {
    return {
      type: 'noteoff',
      midi,
      velocity: 0,
    };
  }

  return null;
}

/**
 * Folds any 88/61-key MIDI note into the playable 2-octave range [MIN_MIDI, MAX_MIDI]
 * by shifting octaves (+/- 12 semitones) so pitch class is preserved.
 */
export function foldMidiToRange(
  midi: number,
  minMidi = MIN_MIDI,
  maxMidi = MAX_MIDI
): number {
  let note = midi;
  while (note < minMidi) note += 12;
  while (note > maxMidi) note -= 12;
  return note;
}

export interface UseMidiInputOptions {
  enabled?: boolean;
  foldOctaves?: boolean;
  onNoteOn: (midi: number, velocity: number) => void;
  onNoteOff: (midi: number) => void;
}

export interface MidiInputStatus {
  supported: boolean;
  deviceNames: string[];
  error: string | null;
}

export function useMidiInput({
  enabled = true,
  foldOctaves = true,
  onNoteOn,
  onNoteOff,
}: UseMidiInputOptions): MidiInputStatus {
  const supported =
    typeof navigator !== 'undefined' &&
    typeof navigator.requestMIDIAccess === 'function';

  const [deviceNames, setDeviceNames] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);

  const onNoteOnRef = useRef(onNoteOn);
  const onNoteOffRef = useRef(onNoteOff);
  onNoteOnRef.current = onNoteOn;
  onNoteOffRef.current = onNoteOff;

  useEffect(() => {
    if (!enabled || !supported) {
      setDeviceNames([]);
      return;
    }

    let cancelled = false;
    let midiAccess: MIDIAccess | null = null;
    const attachedInputs = new Set<MIDIInput>();

    const handleMidiMessage = (event: MIDIMessageEvent) => {
      const parsed = parseMidiMessage(event.data);
      if (!parsed) return;

      const targetMidi = foldOctaves
        ? foldMidiToRange(parsed.midi)
        : parsed.midi;

      if (targetMidi < MIN_MIDI || targetMidi > MAX_MIDI) return;

      if (parsed.type === 'noteon') {
        onNoteOnRef.current(targetMidi, parsed.velocity);
      } else {
        onNoteOffRef.current(targetMidi);
      }
    };

    const syncInputs = () => {
      if (!midiAccess || cancelled) return;

      for (const prev of attachedInputs) {
        prev.onmidimessage = null;
      }
      attachedInputs.clear();

      const names: string[] = [];
      for (const input of midiAccess.inputs.values()) {
        if (input.state !== 'connected') continue;
        input.onmidimessage = handleMidiMessage;
        attachedInputs.add(input);
        names.push(input.name?.trim() || 'Piano MIDI');
      }
      setDeviceNames(names);
    };

    navigator
      .requestMIDIAccess({ sysex: false })
      .then((access) => {
        if (cancelled) return;
        midiAccess = access;
        setError(null);
        syncInputs();
        access.onstatechange = syncInputs;
      })
      .catch(() => {
        if (!cancelled) {
          setError('Permiso MIDI denegado');
        }
      });

    return () => {
      cancelled = true;
      if (midiAccess) {
        midiAccess.onstatechange = null;
      }
      for (const input of attachedInputs) {
        input.onmidimessage = null;
      }
      attachedInputs.clear();
    };
  }, [enabled, supported, foldOctaves]);

  return { supported, deviceNames, error };
}
