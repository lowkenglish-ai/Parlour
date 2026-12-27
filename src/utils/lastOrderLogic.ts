import {
  DIFFICULTY_CONFIGS,
  LAST_ORDER_DIALOGUES,
  type LastOrderDialogue,
  type LastOrderDifficulty,
} from '../data/lastOrderDialogues';

export const SHIFT_DURATION_SECONDS = 90;
export const MAX_LIVES = 3;
export const STORAGE_LAST_ORDER = 'parlour_last_order_v1';

export type GamePhase = 'title' | 'playing' | 'feedback' | 'paused' | 'gameover';

export interface ShuffledRound {
  dialogue: LastOrderDialogue;
  options: [string, string, string];
  correctIndex: 0 | 1 | 2;
}

export interface LastOrderProgress {
  bestTips: Record<LastOrderDifficulty, number>;
  seenIds: string[];
  totalShiftsPlayed: number;
}

export interface LastOrderRunSummary {
  difficulty: LastOrderDifficulty;
  tips: number;
  bestBefore: number;
  isNewRecord: boolean;
  served: number;
  correct: number;
  wrong: number;
  maxCombo: number;
  accuracyPercent: number;
  reason: 'shift-complete' | 'out-of-lives';
  missedDialogues: LastOrderDialogue[];
}

export function createEmptyLastOrderProgress(): LastOrderProgress {
  return {
    bestTips: { a1a2: 0, b1b2: 0, c1: 0 },
    seenIds: [],
    totalShiftsPlayed: 0,
  };
}

export function loadLastOrderProgress(): LastOrderProgress {
  if (typeof window === 'undefined') return createEmptyLastOrderProgress();
  try {
    const raw = window.localStorage.getItem(STORAGE_LAST_ORDER);
    if (!raw) return createEmptyLastOrderProgress();
    const parsed = JSON.parse(raw) as Partial<LastOrderProgress>;
    return {
      bestTips: {
        a1a2: Math.max(0, Math.round(Number(parsed.bestTips?.a1a2) || 0)),
        b1b2: Math.max(0, Math.round(Number(parsed.bestTips?.b1b2) || 0)),
        c1: Math.max(0, Math.round(Number(parsed.bestTips?.c1) || 0)),
      },
      seenIds: Array.isArray(parsed.seenIds)
        ? Array.from(new Set(parsed.seenIds.filter((id): id is string => typeof id === 'string')))
        : [],
      totalShiftsPlayed: Math.max(0, Math.round(Number(parsed.totalShiftsPlayed) || 0)),
    };
  } catch {
    return createEmptyLastOrderProgress();
  }
}

export function saveLastOrderProgress(progress: LastOrderProgress): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_LAST_ORDER, JSON.stringify(progress));
  } catch {
    // ignore storage quota errors
  }
}

export function recordSeenDialogue(progress: LastOrderProgress, id: string): LastOrderProgress {
  if (progress.seenIds.includes(id)) return progress;
  return {
    ...progress,
    seenIds: [...progress.seenIds, id],
  };
}

export function finalizeShiftProgress(
  progress: LastOrderProgress,
  difficulty: LastOrderDifficulty,
  tips: number,
): { next: LastOrderProgress; isNewRecord: boolean; bestBefore: number } {
  const safeTips = Math.max(0, Math.round(tips));
  const bestBefore = progress.bestTips[difficulty] ?? 0;
  const isNewRecord = safeTips > bestBefore;
  return {
    next: {
      ...progress,
      bestTips: {
        ...progress.bestTips,
        [difficulty]: isNewRecord ? safeTips : bestBefore,
      },
      totalShiftsPlayed: progress.totalShiftsPlayed + 1,
    },
    isNewRecord,
    bestBefore,
  };
}

export function getDialoguesForDifficulty(difficulty: LastOrderDifficulty): LastOrderDialogue[] {
  return LAST_ORDER_DIALOGUES.filter((d) => d.difficulty === difficulty);
}

export function shuffleArray<T>(items: T[], rng: () => number = Math.random): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

export function buildShuffledRound(
  dialogue: LastOrderDialogue,
  rng: () => number = Math.random,
): ShuffledRound {
  const indexed = dialogue.options.map((text, idx) => ({
    text,
    isCorrect: idx === dialogue.correctIndex,
  }));
  const mixed = shuffleArray(indexed, rng);
  const correctIdx = mixed.findIndex((item) => item.isCorrect) as 0 | 1 | 2;
  return {
    dialogue,
    options: [mixed[0].text, mixed[1].text, mixed[2].text],
    correctIndex: correctIdx,
  };
}

export function buildDeckForShift(
  difficulty: LastOrderDifficulty,
  rng: () => number = Math.random,
): LastOrderDialogue[] {
  const pool = getDialoguesForDifficulty(difficulty);
  return shuffleArray(pool, rng);
}

export function getComboMultiplier(combo: number): number {
  if (combo >= 6) return 3;
  if (combo >= 3) return 2;
  return 1;
}

export function calculateTipEarned(
  difficulty: LastOrderDifficulty,
  comboAfterAnswer: number,
  patienceRatio: number,
): number {
  const base = DIFFICULTY_CONFIGS[difficulty].baseTip;
  const multiplier = getComboMultiplier(comboAfterAnswer);
  const speedBonus = patienceRatio >= 0.55 ? 2 : patienceRatio >= 0.25 ? 1 : 0;
  return base * multiplier + speedBonus;
}

export function formatShiftClock(seconds: number): string {
  const clamped = Math.max(0, Math.ceil(seconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function getPatienceStatus(ratio: number): {
  label: string;
  tone: 'calm' | 'hurry' | 'critical';
} {
  if (ratio > 0.5) return { label: 'Tranquilo', tone: 'calm' };
  if (ratio > 0.24) return { label: 'Apurado', tone: 'hurry' };
  return { label: '¡Se va!', tone: 'critical' };
}

export function computeAccuracyPercent(correct: number, total: number): number {
  if (total <= 0) return 0;
  return Math.round((correct / total) * 100);
}

export type LastOrderKeyAction =
  | { type: 'answer'; index: 0 | 1 | 2 }
  | { type: 'replay'; slow: boolean }
  | { type: 'start-or-continue' }
  | { type: 'toggle-pause' }
  | { type: 'toggle-mute' }
  | { type: 'toggle-subtitles' }
  | { type: 'restart' };

export function resolveLastOrderKeyAction(
  key: string,
  phase: GamePhase,
): LastOrderKeyAction | null {
  const lower = key.toLowerCase();

  if (phase === 'title') {
    if (key === 'Enter' || key === ' ') {
      return { type: 'start-or-continue' };
    }
    return null;
  }

  if (phase === 'gameover') {
    if (key === 'Enter' || key === ' ') {
      return { type: 'start-or-continue' };
    }
    return null;
  }

  if (phase === 'paused') {
    if (key === 'Escape' || lower === 'p' || key === 'Enter') {
      return { type: 'toggle-pause' };
    }
    if (lower === 'r') return { type: 'restart' };
    if (lower === 'm') return { type: 'toggle-mute' };
    return null;
  }

  if (phase === 'feedback') {
    if (key === 'Enter') return { type: 'start-or-continue' };
    if (key === ' ') return { type: 'replay', slow: false };
    if (lower === 's') return { type: 'replay', slow: true };
    if (key === 'Escape' || lower === 'p') return { type: 'toggle-pause' };
    return null;
  }

  // phase === 'playing'
  if (key === '1') return { type: 'answer', index: 0 };
  if (key === '2') return { type: 'answer', index: 1 };
  if (key === '3') return { type: 'answer', index: 2 };
  if (key === ' ') return { type: 'replay', slow: false };
  if (lower === 's') return { type: 'replay', slow: true };
  if (lower === 'h') return { type: 'toggle-subtitles' };
  if (lower === 'm') return { type: 'toggle-mute' };
  if (key === 'Escape' || lower === 'p') return { type: 'toggle-pause' };
  if (lower === 'r') return { type: 'restart' };

  return null;
}
