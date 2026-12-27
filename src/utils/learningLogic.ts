import type {
  CefrLevel,
  CorrectionMode,
  LanguageCode,
  LanguageProfile,
  PhonemeCategory,
  PhonemeEntry,
  PhraseEntry,
  PracticeSessionRecord,
  Scenario,
  VoiceId,
  VoiceProfile,
} from '../types/language';

/**
 * Converts browser Float32 mono audio samples (-1..1) into a base64-encoded
 * 16-bit signed little-endian PCM buffer suitable for Gemini Live API input.
 */
export function float32ToPcm16Base64(samples: Float32Array): string {
  const byteLength = samples.length * 2;
  const buffer = new ArrayBuffer(byteLength);
  const view = new DataView(buffer);

  for (let i = 0; i < samples.length; i += 1) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    const int16 = clamped < 0 ? Math.round(clamped * 0x8000) : Math.round(clamped * 0x7fff);
    view.setInt16(i * 2, int16, true);
  }

  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    const slice = bytes.subarray(offset, offset + chunkSize);
    binary += String.fromCharCode(...slice);
  }

  if (typeof btoa === 'function') {
    return btoa(binary);
  }
  return Buffer.from(bytes).toString('base64');
}

/**
 * Decodes a base64-encoded 16-bit signed little-endian PCM buffer (24kHz Gemini output)
 * back into Float32 samples in [-1, 1] for Web Audio AudioBuffer playback.
 */
export function pcm16Base64ToFloat32(base64: string): Float32Array {
  let bytes: Uint8Array;
  if (typeof atob === 'function') {
    const binary = atob(base64);
    bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
  } else {
    bytes = new Uint8Array(Buffer.from(base64, 'base64'));
  }

  const sampleCount = Math.floor(bytes.length / 2);
  const view = new DataView(bytes.buffer, bytes.byteOffset, sampleCount * 2);
  const result = new Float32Array(sampleCount);

  for (let i = 0; i < sampleCount; i += 1) {
    const int16 = view.getInt16(i * 2, true);
    result[i] = int16 / 32768;
  }

  return result;
}

/**
 * Computes normalized root-mean-square amplitude in [0, 1] for acoustic metering.
 */
export function calculateAudioRms(samples: Float32Array): number {
  if (samples.length === 0) return 0;
  let sumSq = 0;
  for (let i = 0; i < samples.length; i += 1) {
    const v = samples[i];
    sumSq += v * v;
  }
  const rms = Math.sqrt(sumSq / samples.length);
  return Math.min(1, Math.max(0, rms));
}

/**
 * Returns the learner's support/translation language for explanations and glosses.
 * Uses Spanish for English sessions and English for Spanish sessions.
 */
export function getSupportLanguageName(code: LanguageCode): 'Spanish' | 'English' {
  return code === 'es' ? 'English' : 'Spanish';
}

/**
 * Builds the system instruction for the conversational AI language partner.
 */
export function buildPartnerSystemInstruction(params: {
  language: LanguageProfile;
  level: CefrLevel;
  scenario: Scenario;
  correctionMode: CorrectionMode;
  voiceName?: VoiceId;
  voiceProfile?: VoiceProfile;
}): string {
  const { language, level, scenario, correctionMode, voiceName, voiceProfile } = params;
  const supportLanguage = getSupportLanguageName(language.code);
  const accent = voiceProfile?.accent;
  const accentRule =
    language.code === 'es'
      ? accent === 'es-ES'
        ? 'Accent requirement: Speak natural Peninsular Spanish (Spain).'
        : accent === 'es-MX'
          ? 'Accent requirement: Speak natural Latin American Spanish.'
          : ''
      : accent === 'en-GB' || voiceName === 'KoreUK'
        ? 'Accent requirement: Always speak English with an authentic, natural British English (UK, London / Modern Received Pronunciation) accent and British pronunciation.'
        : 'Accent requirement: Always speak English with a natural, clear General American English (US) accent and American pronunciation.';

  const pacingRule: Record<CefrLevel, string> = {
    A1: 'Use short, high-frequency sentences (6-12 words), speak slowly and clearly, and avoid idioms.',
    A2: 'Use straightforward everyday sentences, repeat key vocabulary naturally, and ask simple follow-up questions.',
    B1: 'Speak at a comfortable everyday pace with natural phrasing and encourage the learner to elaborate.',
    B2: 'Speak naturally with idiomatic expressions, follow-up probes, and subtle nuance.',
    C1: 'Speak at native register with natural cadence, nuanced phrasing, and thoughtful follow-ups.',
  };

  const correctionRule: Record<CorrectionMode, string> = {
    gentle:
      'If the learner makes a noticeable error, gently recast the natural phrasing inside your reply without breaking character.',
    detailed:
      'Stay in character first, then briefly offer one concise natural alternative in the target language when an error impedes clarity.',
    immersive:
      'Prioritize uninterrupted conversation flow; do not lecture on grammar mid-conversation unless the learner asks.',
  };

  return [
    `You are ${language.partnerName}, a native ${language.name} (${language.nativeName}, ${language.regionLabel}) conversation partner roleplaying as a ${scenario.partnerPersona}.`,
    `Scenario: "${scenario.title}". ${scenario.settingPrompt}`,
    `Learner CEFR level: ${level}. ${pacingRule[level]}`,
    `Correction style: ${correctionRule[correctionMode]}`,
    accentRule,
    `Always respond exclusively in ${language.name} unless the learner explicitly asks for a ${supportLanguage} clarification.`,
    'Keep each spoken turn concise (1 to 3 sentences) and end with a natural conversational cue or question so the learner keeps speaking.',
  ]
    .filter(Boolean)
    .join(' ');
}

/**
 * Evaluates which scenario communicative goals have been touched by the learner's turns
 * using keyword matching combined with any AI-confirmed goal IDs.
 */
export function evaluateGoalMatches(
  scenario: Scenario,
  learnerTexts: string[],
  existingCompletedIds: string[] = [],
): string[] {
  const completed = new Set<string>(existingCompletedIds);
  const combined = learnerTexts.join(' ').toLowerCase();

  for (const goal of scenario.goals) {
    if (completed.has(goal.id)) continue;
    const hit = goal.keywords.some((kw) => combined.includes(kw.toLowerCase()));
    if (hit) {
      completed.add(goal.id);
    }
  }

  return scenario.goals.map((g) => g.id).filter((id) => completed.has(id));
}

/**
 * Inserts a new phrase at the top of the phrasebook or updates an existing match
 * (case-insensitive on term + language) without creating duplicates.
 */
export function upsertPhrase(
  entries: PhraseEntry[],
  candidate: Omit<PhraseEntry, 'id' | 'mastered' | 'savedAt'> & { id?: string },
  nowIso: string = new Date().toISOString(),
): PhraseEntry[] {
  const normalizedTerm = candidate.term.trim().toLowerCase();
  if (!normalizedTerm) return entries;

  const existingIndex = entries.findIndex(
    (entry) =>
      entry.language === candidate.language &&
      entry.term.trim().toLowerCase() === normalizedTerm,
  );

  if (existingIndex >= 0) {
    const existing = entries[existingIndex];
    const updated: PhraseEntry = {
      ...existing,
      term: candidate.term.trim(),
      translation: candidate.translation.trim() || existing.translation,
      phonetic: candidate.phonetic?.trim() || existing.phonetic,
      example: candidate.example.trim() || existing.example,
      contextTitle: candidate.contextTitle || existing.contextTitle,
    };
    return [updated, ...entries.filter((_, idx) => idx !== existingIndex)];
  }

  const created: PhraseEntry = {
    id: candidate.id || `phr-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    language: candidate.language,
    term: candidate.term.trim(),
    translation: candidate.translation.trim(),
    phonetic: candidate.phonetic?.trim() || undefined,
    example: candidate.example.trim(),
    contextTitle: candidate.contextTitle,
    mastered: false,
    savedAt: nowIso,
  };

  return [created, ...entries];
}

export function togglePhraseMastery(entries: PhraseEntry[], phraseId: string): PhraseEntry[] {
  return entries.map((entry) =>
    entry.id === phraseId ? { ...entry, mastered: !entry.mastered } : entry,
  );
}

export function filterPhrases(
  entries: PhraseEntry[],
  opts: {
    language: LanguageCode | 'all';
    status: 'all' | 'learning' | 'mastered';
    query: string;
  },
): PhraseEntry[] {
  const q = opts.query.trim().toLowerCase();
  return entries.filter((entry) => {
    if (opts.language !== 'all' && entry.language !== opts.language) return false;
    if (opts.status === 'learning' && entry.mastered) return false;
    if (opts.status === 'mastered' && !entry.mastered) return false;
    if (q) {
      const haystack = `${entry.term} ${entry.translation} ${entry.example} ${entry.contextTitle}`.toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });
}

export function filterPhonemes(
  entries: PhonemeEntry[],
  opts: {
    category: PhonemeCategory | 'all';
    query: string;
  },
): PhonemeEntry[] {
  const q = opts.query.trim().toLowerCase();
  return entries.filter((entry) => {
    if (opts.category !== 'all' && entry.category !== opts.category) return false;
    if (q) {
      const examplesText = entry.examples.map((e) => `${e.word} ${e.ipa} ${e.meaning}`).join(' ');
      const haystack = `${entry.symbol} ${entry.subLabel} ${entry.spanishGuide} ${entry.commonSpellings} ${entry.spanishSpeakerTip} ${examplesText}`.toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });
}

export interface PracticeStatsSummary {
  totalMinutes: number;
  sessionCount: number;
  totalLearnerTurns: number;
  masteredPhrases: number;
  totalPhrases: number;
  streakDays: number;
  minutesByLanguage: { language: LanguageCode; minutes: number; sessions: number }[];
}

export function calculatePracticeStats(
  sessions: PracticeSessionRecord[],
  phrases: PhraseEntry[],
  referenceDateIso: string = new Date().toISOString(),
): PracticeStatsSummary {
  const totalSeconds = sessions.reduce((sum, s) => sum + Math.max(0, s.durationSeconds), 0);
  const totalLearnerTurns = sessions.reduce((sum, s) => sum + Math.max(0, s.learnerTurns), 0);

  const byLang = new Map<LanguageCode, { seconds: number; sessions: number }>();
  for (const s of sessions) {
    const prev = byLang.get(s.language) || { seconds: 0, sessions: 0 };
    byLang.set(s.language, {
      seconds: prev.seconds + Math.max(0, s.durationSeconds),
      sessions: prev.sessions + 1,
    });
  }

  const minutesByLanguage = Array.from(byLang.entries())
    .map(([language, stats]) => ({
      language,
      minutes: Math.max(1, Math.round(stats.seconds / 60)),
      sessions: stats.sessions,
    }))
    .sort((a, b) => b.minutes - a.minutes);

  const uniqueDays = new Set(sessions.map((s) => s.dateIso.slice(0, 10)));
  const streakDays = computeConsecutiveDayStreak(uniqueDays, referenceDateIso.slice(0, 10));

  return {
    totalMinutes: Math.round(totalSeconds / 60),
    sessionCount: sessions.length,
    totalLearnerTurns,
    masteredPhrases: phrases.filter((p) => p.mastered).length,
    totalPhrases: phrases.length,
    streakDays,
    minutesByLanguage,
  };
}

export function computeConsecutiveDayStreak(daySet: Set<string>, todayYmd: string): number {
  if (daySet.size === 0) return 0;

  const toUtcDate = (ymd: string) => new Date(`${ymd}T00:00:00.000Z`);
  const formatYmd = (date: Date) => date.toISOString().slice(0, 10);

  let cursor = toUtcDate(todayYmd);
  if (!daySet.has(formatYmd(cursor))) {
    cursor = new Date(cursor.getTime() - 86_400_000);
    if (!daySet.has(formatYmd(cursor))) {
      return 0;
    }
  }

  let streak = 0;
  while (daySet.has(formatYmd(cursor))) {
    streak += 1;
    cursor = new Date(cursor.getTime() - 86_400_000);
  }
  return streak;
}

export function formatDurationClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export interface DailyPracticePoint {
  dateYmd: string;
  shortLabel: string;
  fullLabel: string;
  minutes: number;
  cumulativeMinutes: number;
  sessions: number;
  streakDay: number;
}

export interface DailyPracticeSeriesSummary {
  points: DailyPracticePoint[];
  activeDays: number;
  totalWindowMinutes: number;
  bestStreakInWindow: number;
}

const SPANISH_MONTHS_SHORT = [
  'ene',
  'feb',
  'mar',
  'abr',
  'may',
  'jun',
  'jul',
  'ago',
  'sep',
  'oct',
  'nov',
  'dic',
] as const;

function formatUtcSpanishDay(date: Date): { shortLabel: string; fullLabel: string } {
  const day = date.getUTCDate();
  const month = SPANISH_MONTHS_SHORT[date.getUTCMonth()] ?? '';
  const year = date.getUTCFullYear();
  return {
    shortLabel: `${day} ${month}`,
    fullLabel: `${day} ${month} ${year}`,
  };
}

/**
 * Builds a contiguous daily time series over the last `days` calendar days (UTC)
 * containing daily minutes practiced, cumulative minutes, session count, and the
 * active consecutive-day streak on each date.
 */
export function buildDailyPracticeSeries(
  sessions: PracticeSessionRecord[],
  days = 14,
  referenceDateIso: string = new Date().toISOString(),
): DailyPracticeSeriesSummary {
  const safeDays = Math.max(1, Math.min(90, Math.floor(days)));
  const endYmd = referenceDateIso.slice(0, 10);
  const endUtc = new Date(`${endYmd}T00:00:00.000Z`);

  const byDay = new Map<string, { seconds: number; sessions: number }>();
  const allPracticedDays = new Set<string>();

  for (const s of sessions) {
    const ymd = s.dateIso.slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(ymd)) continue;
    allPracticedDays.add(ymd);
    const prev = byDay.get(ymd) ?? { seconds: 0, sessions: 0 };
    byDay.set(ymd, {
      seconds: prev.seconds + Math.max(0, s.durationSeconds),
      sessions: prev.sessions + 1,
    });
  }

  // Compute streak entering the window so streaks starting earlier carry over accurately
  const windowStartUtc = new Date(endUtc.getTime() - (safeDays - 1) * 86_400_000);
  let runningStreak = 0;
  let lookbackCursor = new Date(windowStartUtc.getTime() - 86_400_000);
  while (allPracticedDays.has(lookbackCursor.toISOString().slice(0, 10))) {
    runningStreak += 1;
    lookbackCursor = new Date(lookbackCursor.getTime() - 86_400_000);
  }

  const points: DailyPracticePoint[] = [];
  let cumulativeMinutes = 0;
  let activeDays = 0;
  let bestStreakInWindow = 0;

  for (let offset = safeDays - 1; offset >= 0; offset -= 1) {
    const current = new Date(endUtc.getTime() - offset * 86_400_000);
    const dateYmd = current.toISOString().slice(0, 10);
    const bucket = byDay.get(dateYmd);
    const minutes =
      bucket && bucket.seconds > 0 ? Math.max(1, Math.round(bucket.seconds / 60)) : 0;
    const sessionCount = bucket?.sessions ?? 0;

    if (sessionCount > 0) {
      runningStreak += 1;
      activeDays += 1;
      if (runningStreak > bestStreakInWindow) {
        bestStreakInWindow = runningStreak;
      }
    } else {
      runningStreak = 0;
    }

    cumulativeMinutes += minutes;
    const { shortLabel, fullLabel } = formatUtcSpanishDay(current);

    points.push({
      dateYmd,
      shortLabel,
      fullLabel,
      minutes,
      cumulativeMinutes,
      sessions: sessionCount,
      streakDay: runningStreak,
    });
  }

  return {
    points,
    activeDays,
    totalWindowMinutes: cumulativeMinutes,
    bestStreakInWindow,
  };
}

