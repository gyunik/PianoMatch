import type { PlayerScorePayload } from '@shared/protocol';
import { getSongsByLevel, type SongDifficulty } from './songs';

export const DEFAULT_REQUIRED_ACCURACY = 70;
export const MIN_REQUIRED_ACCURACY = 10;
export const MAX_REQUIRED_ACCURACY = 100;

const STORAGE_KEY = 'pianomatch_solo_progress_v1';

export interface SoloProgressState {
  selectedLevel: SongDifficulty;
  requiredAccuracy: number;
  /** Number of songs unlocked in each level (1..10). Song index < unlockedCount is unlocked. */
  unlockedCountByLevel: Record<SongDifficulty, number>;
  /** Highest accuracy percentage achieved per songId. */
  bestAccuracyBySong: Record<string, number>;
  /** Song IDs that have been passed at least once. */
  passedSongIds: Record<string, boolean>;
}

const DEFAULT_PROGRESS: SoloProgressState = {
  selectedLevel: 'Principiante',
  requiredAccuracy: DEFAULT_REQUIRED_ACCURACY,
  unlockedCountByLevel: {
    Principiante: 1,
    Intermedio: 1,
    Avanzado: 1,
  },
  bestAccuracyBySong: {},
  passedSongIds: {},
};

export function clampRequiredAccuracy(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_REQUIRED_ACCURACY;
  return Math.min(
    MAX_REQUIRED_ACCURACY,
    Math.max(MIN_REQUIRED_ACCURACY, Math.round(value))
  );
}

export function calcAccuracy(
  p: Pick<PlayerScorePayload, 'perfectCount' | 'goodCount' | 'missCount'>
): number {
  const total = p.perfectCount + p.goodCount + p.missCount;
  if (total === 0) return 100;
  return Math.round(((p.perfectCount + p.goodCount * 0.6) / total) * 100);
}

function isValidLevel(value: unknown): value is SongDifficulty {
  return (
    value === 'Principiante' || value === 'Intermedio' || value === 'Avanzado'
  );
}

export function loadSoloProgress(): SoloProgressState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PROGRESS;
    const parsed = JSON.parse(raw) as Partial<SoloProgressState>;
    const unlocked = parsed.unlockedCountByLevel;

    return {
      selectedLevel: isValidLevel(parsed.selectedLevel)
        ? parsed.selectedLevel
        : 'Principiante',
      requiredAccuracy: clampRequiredAccuracy(
        typeof parsed.requiredAccuracy === 'number'
          ? parsed.requiredAccuracy
          : DEFAULT_REQUIRED_ACCURACY
      ),
      unlockedCountByLevel: {
        Principiante: Math.max(1, Number(unlocked?.Principiante) || 1),
        Intermedio: Math.max(1, Number(unlocked?.Intermedio) || 1),
        Avanzado: Math.max(1, Number(unlocked?.Avanzado) || 1),
      },
      bestAccuracyBySong:
        parsed.bestAccuracyBySong && typeof parsed.bestAccuracyBySong === 'object'
          ? parsed.bestAccuracyBySong
          : {},
      passedSongIds:
        parsed.passedSongIds && typeof parsed.passedSongIds === 'object'
          ? parsed.passedSongIds
          : {},
    };
  } catch {
    return DEFAULT_PROGRESS;
  }
}

export function saveSoloProgress(state: SoloProgressState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

export function recordSoloAttempt(
  prev: SoloProgressState,
  songId: string,
  level: SongDifficulty,
  accuracy: number
): { nextState: SoloProgressState; passed: boolean; unlockedNextSongId?: string } {
  const levelSongs = getSongsByLevel(level);
  const songIndex = levelSongs.findIndex((s) => s.id === songId);
  const passed = accuracy >= prev.requiredAccuracy;

  const prevBest = prev.bestAccuracyBySong[songId] ?? 0;
  const bestAccuracyBySong = {
    ...prev.bestAccuracyBySong,
    [songId]: Math.max(prevBest, accuracy),
  };

  const passedSongIds = passed
    ? { ...prev.passedSongIds, [songId]: true }
    : prev.passedSongIds;

  const currentUnlocked = prev.unlockedCountByLevel[level] ?? 1;
  let nextUnlocked = currentUnlocked;
  let unlockedNextSongId: string | undefined;

  if (passed && songIndex >= 0 && songIndex + 1 < levelSongs.length) {
    const neededUnlocked = songIndex + 2;
    if (neededUnlocked > currentUnlocked) {
      nextUnlocked = neededUnlocked;
      unlockedNextSongId = levelSongs[songIndex + 1].id;
    }
  }

  return {
    passed,
    unlockedNextSongId,
    nextState: {
      ...prev,
      unlockedCountByLevel: {
        ...prev.unlockedCountByLevel,
        [level]: nextUnlocked,
      },
      bestAccuracyBySong,
      passedSongIds,
    },
  };
}
