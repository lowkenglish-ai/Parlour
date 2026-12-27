import type { ManualAudioMeta, PhonemeCategory, PhonemeEntry } from '../types/language';
import {
  EXTRA_EAR_TRAINER_PAIRS,
  type ExtraEarTrainerPairSpec,
} from '../data/earTrainerExtraPairs';
import {
  buildPhonemePairSlot,
  buildPhonemeWordSlot,
  resolveManualClipMeta,
} from './manualAudioStore';

export type EarTrainerCategory = 'tricky-es' | 'all' | 'vowels' | 'consonants';
export type MinimalPairSide = 'A' | 'B';

export interface MinimalPairItem {
  id: string;
  phonemeId: string;
  aliasPhonemeIds: string[];
  symbol: string;
  contrastLabel: string;
  category: 'vowels' | 'consonants';
  sourceCategory: PhonemeCategory;
  isSpanishTrap: boolean;
  wordA: string;
  ipaA: string;
  meaningA: string;
  wordASlotKey: string;
  hasOfficialWordA: boolean;
  wordB: string;
  ipaB: string;
  meaningB: string;
  wordBSlotKey: string;
  hasOfficialWordB: boolean;
  pairSlotKey: string;
  hasOfficialPair: boolean;
  tipEs: string;
  mouthPositionEs: string;
}

export interface EarTrainerQuestion {
  id: string;
  pair: MinimalPairItem;
  targetSide: MinimalPairSide;
  optionOrder: [MinimalPairSide, MinimalPairSide];
}

export interface EarTrainerAnswerRecord {
  questionId: string;
  pairId: string;
  targetSide: MinimalPairSide;
  chosenSide: MinimalPairSide;
  correct: boolean;
  replays: number;
}

export interface EarTrainerSessionStats {
  answered: number;
  correct: number;
  incorrect: number;
  accuracyPct: number;
  currentStreak: number;
  bestStreak: number;
  missedPairIds: string[];
}

export interface EarTrainerLifetimeStats {
  totalAnswered: number;
  totalCorrect: number;
  bestStreak: number;
  completedRounds: number;
  missesByPairId: Record<string, number>;
}

const EAR_TRAINER_STORAGE_KEY = 'parlour_ear_trainer_stats_v1';

/**
 * Explicit IPA contrast tags keyed by primary phoneme ID so the UI always shows
 * the exact pair of sounds being distinguished (e.g. "/iː/ vs /ɪ/").
 */
const PHONEME_CONTRAST_LABELS: Record<string, string> = {
  'v-i-long': '/iː/ vs /ɪ/',
  'v-i-short': '/ɪ/ vs /iː/',
  'v-e': '/e/ vs /æ/',
  'v-ae': '/æ/ vs /e/',
  'v-wedge': '/ʌ/ vs /æ/',
  'v-a-long': '/ɑː/ vs /æ/',
  'v-o-short': '/ɒ/ vs /ɔː/',
  'v-o-long': '/ɔː/ vs /ɜːr/',
  'v-u-short': '/ʊ/ vs /uː/',
  'v-u-long': '/uː/ vs /ʊ/',
  'v-er-long': '/ɜːr/ vs /ɔː/',
  'd-ei': '/eɪ/ vs /e/',
  'd-ou': '/oʊ/ vs /ɔː/',
  'c-p': '/p/ vs /b/',
  'c-b': '/b/ vs /v/',
  'c-t': '/t/ vs /d/',
  'c-d': '/d/ vs /ð/',
  'c-v': '/v/ vs /b/',
  'c-theta': '/θ/ vs /s/',
  'c-eth': '/ð/ vs /d/',
  'c-s': '/s/ vs /z/',
  'c-z': '/z/ vs /s/',
  'c-sh': '/ʃ/ vs /tʃ/',
  'c-ch': '/tʃ/ vs /ʃ/',
  'c-dj': '/dʒ/ vs /j/',
  'c-n': '/n/ vs /ŋ/',
  'c-ng': '/ŋ/ vs /n/',
  'c-r': '/r/ vs /l/',
  'c-j': '/j/ vs /dʒ/',
};

/**
 * Classic minimal-pair contrasts that pose the highest listening difficulty
 * for native Spanish speakers learning American English.
 */
const SPANISH_TRAP_PHONEME_IDS = new Set<string>([
  'v-i-long', // sheep / ship
  'v-i-short', // live / leave
  'v-e', // bed / bad
  'v-ae', // man / men
  'v-wedge', // cup / cap
  'v-u-short', // full / fool
  'v-o-long', // walk / work
  'c-b', // berry / very
  'c-v', // very / berry
  'c-d', // day / they
  'c-eth', // they / day
  'c-theta', // think / sink
  'c-s', // sip / zip
  'c-z', // eyes / ice
  'c-sh', // share / chair
  'c-ch', // cheap / sheep
  'c-dj', // jet / yet
  'c-j', // yet / jet
  'c-n', // sin / sing
  'c-ng', // sing / sin
]);

function normalizeWord(word: string): string {
  return word.trim().toLowerCase();
}

function makeUnorderedPairKey(wordA: string, wordB: string): string {
  const [first, second] = [normalizeWord(wordA), normalizeWord(wordB)].sort();
  return `${first}::${second}`;
}

/**
 * Builds a lookup of every example word across all 44 phonemes to its candidate
 * `phoneme-word:${phonemeId}:${word}` slot keys, so official uploaded clips can
 * be reused seamlessly inside minimal-pair ear drills.
 */
function buildWordSlotLookup(
  phonemes: PhonemeEntry[],
  extraPairs: ExtraEarTrainerPairSpec[] = EXTRA_EAR_TRAINER_PAIRS,
): Map<string, string[]> {
  const map = new Map<string, string[]>();
  const addSlot = (rawWord: string, slot: string) => {
    const key = normalizeWord(rawWord);
    const existing = map.get(key);
    if (existing) {
      if (!existing.includes(slot)) existing.push(slot);
    } else {
      map.set(key, [slot]);
    }
  };

  for (const phoneme of phonemes) {
    for (const ex of phoneme.examples) {
      addSlot(ex.word, buildPhonemeWordSlot(phoneme.id, ex.word));
    }
  }
  for (const phoneme of phonemes) {
    if (!phoneme.minimalPair) continue;
    addSlot(
      phoneme.minimalPair.wordA,
      buildPhonemeWordSlot(phoneme.id, phoneme.minimalPair.wordA),
    );
    addSlot(
      phoneme.minimalPair.wordB,
      buildPhonemeWordSlot(phoneme.id, phoneme.minimalPair.wordB),
    );
  }
  for (const extra of extraPairs) {
    addSlot(extra.wordA, buildPhonemeWordSlot(extra.phonemeId, extra.wordA));
    addSlot(extra.wordB, buildPhonemeWordSlot(extra.phonemeId, extra.wordB));
  }
  return map;
}

function resolveWordSlotForPair(
  word: string,
  primaryPhonemeId: string,
  wordLookup: Map<string, string[]>,
  manualAudioIndex: Record<string, ManualAudioMeta>,
  activeVoiceId?: string,
): { slotKey: string; hasOfficialAudio: boolean } {
  const normalized = normalizeWord(word);
  const candidates: string[] = [];
  const primarySlot = buildPhonemeWordSlot(primaryPhonemeId, normalized);
  candidates.push(primarySlot);

  const exampleSlots = wordLookup.get(normalized) ?? [];
  for (const slot of exampleSlots) {
    if (!candidates.includes(slot)) candidates.push(slot);
  }

  for (const slot of candidates) {
    const meta = resolveManualClipMeta(manualAudioIndex, slot, activeVoiceId);
    if (meta) {
      return { slotKey: meta.slotKey, hasOfficialAudio: true };
    }
  }

  return {
    slotKey: exampleSlots[0] ?? primarySlot,
    hasOfficialAudio: false,
  };
}

/**
 * Extracts and deduplicates all minimal pairs from the phonetics catalog,
 * enriching them with contrast labels, Spanish-trap flags, and official audio
 * slot resolution.
 */
export function buildMinimalPairPool(
  phonemes: PhonemeEntry[],
  manualAudioIndex: Record<string, ManualAudioMeta> = {},
  activeVoiceId?: string,
  extraPairs: ExtraEarTrainerPairSpec[] = EXTRA_EAR_TRAINER_PAIRS,
): MinimalPairItem[] {
  const wordLookup = buildWordSlotLookup(phonemes, extraPairs);
  const pairByDedupKey = new Map<string, MinimalPairItem>();
  const items: MinimalPairItem[] = [];

  for (const phoneme of phonemes) {
    if (!phoneme.minimalPair) continue;
    const { wordA, ipaA, meaningA, wordB, ipaB, meaningB } = phoneme.minimalPair;
    const dedupKey = makeUnorderedPairKey(wordA, wordB);
    const existing = pairByDedupKey.get(dedupKey);
    if (existing) {
      if (!existing.aliasPhonemeIds.includes(phoneme.id)) {
        existing.aliasPhonemeIds.push(phoneme.id);
      }
      continue;
    }

    const resolvedA = resolveWordSlotForPair(
      wordA,
      phoneme.id,
      wordLookup,
      manualAudioIndex,
      activeVoiceId,
    );
    const resolvedB = resolveWordSlotForPair(
      wordB,
      phoneme.id,
      wordLookup,
      manualAudioIndex,
      activeVoiceId,
    );
    const pairSlotKey = buildPhonemePairSlot(phoneme.id);
    const hasOfficialPair = Boolean(
      resolveManualClipMeta(manualAudioIndex, pairSlotKey, activeVoiceId),
    );

    const item: MinimalPairItem = {
      id: `pair-${phoneme.id}`,
      phonemeId: phoneme.id,
      aliasPhonemeIds: [phoneme.id],
      symbol: phoneme.symbol,
      contrastLabel: PHONEME_CONTRAST_LABELS[phoneme.id] ?? `/${phoneme.symbol}/`,
      category: phoneme.category === 'consonants' ? 'consonants' : 'vowels',
      sourceCategory: phoneme.category,
      isSpanishTrap: SPANISH_TRAP_PHONEME_IDS.has(phoneme.id),
      wordA,
      ipaA,
      meaningA,
      wordASlotKey: resolvedA.slotKey,
      hasOfficialWordA: resolvedA.hasOfficialAudio,
      wordB,
      ipaB,
      meaningB,
      wordBSlotKey: resolvedB.slotKey,
      hasOfficialWordB: resolvedB.hasOfficialAudio,
      pairSlotKey,
      hasOfficialPair,
      tipEs: phoneme.spanishSpeakerTip,
      mouthPositionEs: phoneme.mouthPosition,
    };

    pairByDedupKey.set(dedupKey, item);
    items.push(item);
  }

  for (const extra of extraPairs) {
    const dedupKey = makeUnorderedPairKey(extra.wordA, extra.wordB);
    if (pairByDedupKey.has(dedupKey)) continue;

    const resolvedA = resolveWordSlotForPair(
      extra.wordA,
      extra.phonemeId,
      wordLookup,
      manualAudioIndex,
      activeVoiceId,
    );
    const resolvedB = resolveWordSlotForPair(
      extra.wordB,
      extra.phonemeId,
      wordLookup,
      manualAudioIndex,
      activeVoiceId,
    );
    const pairSlotKey = buildPhonemePairSlot(extra.id);
    const hasOfficialPair = Boolean(
      resolveManualClipMeta(manualAudioIndex, pairSlotKey, activeVoiceId),
    );

    const item: MinimalPairItem = {
      id: extra.id,
      phonemeId: extra.phonemeId,
      aliasPhonemeIds: [extra.phonemeId],
      symbol: extra.symbol,
      contrastLabel: extra.contrastLabel,
      category: extra.category,
      sourceCategory: extra.sourceCategory,
      isSpanishTrap: extra.isSpanishTrap,
      wordA: extra.wordA,
      ipaA: extra.ipaA,
      meaningA: extra.meaningA,
      wordASlotKey: resolvedA.slotKey,
      hasOfficialWordA: resolvedA.hasOfficialAudio,
      wordB: extra.wordB,
      ipaB: extra.ipaB,
      meaningB: extra.meaningB,
      wordBSlotKey: resolvedB.slotKey,
      hasOfficialWordB: resolvedB.hasOfficialAudio,
      pairSlotKey,
      hasOfficialPair,
      tipEs: extra.tipEs,
      mouthPositionEs: extra.mouthPositionEs,
    };

    pairByDedupKey.set(dedupKey, item);
    items.push(item);
  }

  return items;
}

export interface EarTrainerWordSlot {
  word: string;
  normalizedWord: string;
  ipa: string;
  meaning: string;
  slotKey: string;
  hasOfficialAudio: boolean;
  contrastLabel: string;
  pairLabels: string[];
  phonemeId: string;
}

/**
 * Extracts every unique individual word used inside the Ear Trainer minimal-pair
 * quiz (deduplicating words shared across pairs such as "caught" or "sheep"),
 * preserving the exact canonical `slotKey` that playback resolves.
 */
export function collectEarTrainerWordSlots(pool: MinimalPairItem[]): EarTrainerWordSlot[] {
  const byWord = new Map<string, EarTrainerWordSlot>();

  const register = (
    pair: MinimalPairItem,
    word: string,
    ipa: string,
    meaning: string,
    slotKey: string,
    hasOfficialAudio: boolean,
  ) => {
    const normalizedWord = normalizeWord(word);
    const pairLabel = `${pair.wordA} / ${pair.wordB}`;
    const existing = byWord.get(normalizedWord);
    if (existing) {
      if (!existing.pairLabels.includes(pairLabel)) {
        existing.pairLabels.push(pairLabel);
      }
      if (!existing.hasOfficialAudio && hasOfficialAudio) {
        existing.hasOfficialAudio = true;
        existing.slotKey = slotKey;
      }
      return;
    }

    byWord.set(normalizedWord, {
      word,
      normalizedWord,
      ipa,
      meaning,
      slotKey,
      hasOfficialAudio,
      contrastLabel: pair.contrastLabel,
      pairLabels: [pairLabel],
      phonemeId: pair.phonemeId,
    });
  };

  for (const pair of pool) {
    register(pair, pair.wordA, pair.ipaA, pair.meaningA, pair.wordASlotKey, pair.hasOfficialWordA);
    register(pair, pair.wordB, pair.ipaB, pair.meaningB, pair.wordBSlotKey, pair.hasOfficialWordB);
  }

  return Array.from(byWord.values());
}

export function findPairForPhonemeId(
  pool: MinimalPairItem[],
  phonemeOrPairId: string,
): MinimalPairItem | undefined {
  return pool.find(
    (item) =>
      item.id === phonemeOrPairId ||
      item.phonemeId === phonemeOrPairId ||
      item.aliasPhonemeIds.includes(phonemeOrPairId),
  );
}

export function filterMinimalPairs(
  pool: MinimalPairItem[],
  category: EarTrainerCategory,
): MinimalPairItem[] {
  if (category === 'all') return pool;
  if (category === 'tricky-es') return pool.filter((item) => item.isSpanishTrap);
  return pool.filter((item) => item.category === category);
}

function shuffleArray<T>(items: T[], rng: () => number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

function buildQuestionFromPair(
  pair: MinimalPairItem,
  index: number,
  rng: () => number,
  forcedSide?: MinimalPairSide,
): EarTrainerQuestion {
  const targetSide: MinimalPairSide = forcedSide ?? (rng() < 0.5 ? 'A' : 'B');
  const optionOrder: [MinimalPairSide, MinimalPairSide] =
    rng() < 0.5 ? ['A', 'B'] : ['B', 'A'];
  return {
    id: `q-${index}-${pair.id}`,
    pair,
    targetSide,
    optionOrder,
  };
}

export interface CreateEarRoundOptions {
  roundSize?: number;
  focusPairId?: string | null;
  prioritizePairIds?: string[];
  rng?: () => number;
}

/**
 * Creates a balanced ear-training round from the active pair pool.
 * - If `focusPairId` is provided, places that contrast first (and optionally
 *   revisits the opposite word later in the round for retention).
 * - If `prioritizePairIds` is provided (e.g. reviewing missed contrasts), drills
 *   those pairs directly so the learner gets immediate targeted practice.
 */
export function createEarTrainerRound(
  pool: MinimalPairItem[],
  options: CreateEarRoundOptions = {},
): EarTrainerQuestion[] {
  if (pool.length === 0) return [];
  const rng = options.rng ?? Math.random;
  const requestedSize = Math.max(1, options.roundSize ?? 10);

  if (options.prioritizePairIds && options.prioritizePairIds.length > 0) {
    const uniquePriority = Array.from(new Set(options.prioritizePairIds));
    const matched = uniquePriority
      .map((id) => pool.find((p) => p.id === id))
      .filter((item): item is MinimalPairItem => Boolean(item));
    if (matched.length > 0) {
      const shuffled = shuffleArray(matched, rng);
      return shuffled.map((pair, idx) => buildQuestionFromPair(pair, idx, rng));
    }
  }

  const targetCount = Math.min(requestedSize, Math.max(pool.length, Math.min(requestedSize, 10)));
  const selectedPairs: { pair: MinimalPairItem; forcedSide?: MinimalPairSide }[] = [];

  const focusPair = options.focusPairId
    ? findPairForPhonemeId(pool, options.focusPairId)
    : undefined;

  let firstFocusSide: MinimalPairSide | undefined;
  if (focusPair) {
    firstFocusSide = rng() < 0.5 ? 'A' : 'B';
    selectedPairs.push({ pair: focusPair, forcedSide: firstFocusSide });
  }

  const remainingPool = focusPair ? pool.filter((p) => p.id !== focusPair.id) : pool;
  const shuffledRemaining = shuffleArray(remainingPool, rng);

  for (const pair of shuffledRemaining) {
    if (selectedPairs.length >= targetCount) break;
    selectedPairs.push({ pair });
  }

  // If the user focused a specific pair and we have a multi-question round, revisit the
  // contrasting opposite word halfway through to reinforce discrimination.
  if (focusPair && firstFocusSide && selectedPairs.length >= 6) {
    const oppositeSide: MinimalPairSide = firstFocusSide === 'A' ? 'B' : 'A';
    const insertIdx = Math.min(4, selectedPairs.length - 1);
    selectedPairs[insertIdx] = { pair: focusPair, forcedSide: oppositeSide };
  }

  // If pool is smaller than requestedSize (e.g. single-pair drill), pad with alternating sides
  // up to min(requestedSize, pool.length * 2) while avoiding identical back-to-back targets.
  const maxAllowed = Math.min(requestedSize, pool.length * 2);
  let cycleIdx = 0;
  while (selectedPairs.length < maxAllowed) {
    const candidate = pool[cycleIdx % pool.length];
    const prev = selectedPairs[selectedPairs.length - 1];
    const forcedSide: MinimalPairSide =
      prev?.pair.id === candidate.id && prev.forcedSide === 'A' ? 'B' : 'A';
    selectedPairs.push({ pair: candidate, forcedSide });
    cycleIdx += 1;
  }

  return selectedPairs.map((entry, idx) =>
    buildQuestionFromPair(entry.pair, idx, rng, entry.forcedSide),
  );
}

export interface EarWordOptionSpec {
  side: MinimalPairSide;
  word: string;
  ipa: string;
  meaning: string;
  slotKey: string;
  hasOfficialAudio: boolean;
}

export function getOptionSpec(
  question: EarTrainerQuestion,
  side: MinimalPairSide,
): EarWordOptionSpec {
  const { pair } = question;
  if (side === 'A') {
    return {
      side: 'A',
      word: pair.wordA,
      ipa: pair.ipaA,
      meaning: pair.meaningA,
      slotKey: pair.wordASlotKey,
      hasOfficialAudio: pair.hasOfficialWordA,
    };
  }
  return {
    side: 'B',
    word: pair.wordB,
    ipa: pair.ipaB,
    meaning: pair.meaningB,
    slotKey: pair.wordBSlotKey,
    hasOfficialAudio: pair.hasOfficialWordB,
  };
}

export function getTargetWordSpec(question: EarTrainerQuestion): EarWordOptionSpec {
  return getOptionSpec(question, question.targetSide);
}

export function evaluateEarAnswer(
  question: EarTrainerQuestion,
  chosenSide: MinimalPairSide,
  replays = 0,
): EarTrainerAnswerRecord {
  return {
    questionId: question.id,
    pairId: question.pair.id,
    targetSide: question.targetSide,
    chosenSide,
    correct: chosenSide === question.targetSide,
    replays: Math.max(0, replays),
  };
}

export function computeEarTrainerStats(
  answers: EarTrainerAnswerRecord[],
): EarTrainerSessionStats {
  let correct = 0;
  let currentStreak = 0;
  let bestStreak = 0;
  const missedSet = new Set<string>();

  for (const ans of answers) {
    if (ans.correct) {
      correct += 1;
      currentStreak += 1;
      if (currentStreak > bestStreak) bestStreak = currentStreak;
    } else {
      currentStreak = 0;
      missedSet.add(ans.pairId);
    }
  }

  const answered = answers.length;
  const incorrect = answered - correct;
  const accuracyPct = answered === 0 ? 0 : Math.round((correct / answered) * 100);

  return {
    answered,
    correct,
    incorrect,
    accuracyPct,
    currentStreak,
    bestStreak,
    missedPairIds: Array.from(missedSet),
  };
}

export function createEmptyLifetimeStats(): EarTrainerLifetimeStats {
  return {
    totalAnswered: 0,
    totalCorrect: 0,
    bestStreak: 0,
    completedRounds: 0,
    missesByPairId: {},
  };
}

export function loadEarTrainerLifetimeStats(): EarTrainerLifetimeStats {
  if (typeof window === 'undefined') return createEmptyLifetimeStats();
  try {
    const raw = window.localStorage.getItem(EAR_TRAINER_STORAGE_KEY);
    if (!raw) return createEmptyLifetimeStats();
    const parsed = JSON.parse(raw) as Partial<EarTrainerLifetimeStats>;
    return {
      totalAnswered: Number.isFinite(parsed.totalAnswered) ? Math.max(0, Number(parsed.totalAnswered)) : 0,
      totalCorrect: Number.isFinite(parsed.totalCorrect) ? Math.max(0, Number(parsed.totalCorrect)) : 0,
      bestStreak: Number.isFinite(parsed.bestStreak) ? Math.max(0, Number(parsed.bestStreak)) : 0,
      completedRounds: Number.isFinite(parsed.completedRounds)
        ? Math.max(0, Number(parsed.completedRounds))
        : 0,
      missesByPairId:
        parsed.missesByPairId && typeof parsed.missesByPairId === 'object'
          ? { ...parsed.missesByPairId }
          : {},
    };
  } catch {
    return createEmptyLifetimeStats();
  }
}

export function saveEarTrainerLifetimeStats(stats: EarTrainerLifetimeStats): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(EAR_TRAINER_STORAGE_KEY, JSON.stringify(stats));
  } catch {
    // Ignore storage quota / private mode errors
  }
}

export function applyAnswerToLifetimeStats(
  prev: EarTrainerLifetimeStats,
  answer: EarTrainerAnswerRecord,
  sessionCurrentStreak: number,
  isRoundComplete: boolean,
): EarTrainerLifetimeStats {
  const missesByPairId = { ...prev.missesByPairId };
  if (!answer.correct) {
    missesByPairId[answer.pairId] = (missesByPairId[answer.pairId] ?? 0) + 1;
  } else if (missesByPairId[answer.pairId] && missesByPairId[answer.pairId] > 1) {
    missesByPairId[answer.pairId] -= 1;
  } else if (missesByPairId[answer.pairId] === 1) {
    delete missesByPairId[answer.pairId];
  }

  return {
    totalAnswered: prev.totalAnswered + 1,
    totalCorrect: prev.totalCorrect + (answer.correct ? 1 : 0),
    bestStreak: Math.max(prev.bestStreak, sessionCurrentStreak),
    completedRounds: prev.completedRounds + (isRoundComplete ? 1 : 0),
    missesByPairId,
  };
}
