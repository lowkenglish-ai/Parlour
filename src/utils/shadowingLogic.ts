import {
  GUIDED_SHADOWING_DRILLS,
  type ShadowingAttemptRecord,
  type ShadowingCategory,
  type ShadowingDrillItem,
  type ShadowingSource,
  type ShadowingWordFeedback,
} from '../data/shadowing';
import type { PhrasalVerbEntry } from '../data/phrasalVerbs';
import type { CefrLevel, PhonemeEntry } from '../types/language';
import { buildPhrasalExampleSlot } from './manualAudioStore';

function normalizeDiacritics(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function normalizeEnglishToken(word: string): string {
  return word
    .toLowerCase()
    .replace(/[’`]/g, "'")
    .replace(/[^a-z0-9']/g, '')
    .replace(/^'+|'+$/g, '');
}

function mapPhrasalCategory(cat: PhrasalVerbEntry['category']): ShadowingCategory {
  if (cat === 'Trabajo') return 'Trabajo';
  if (cat === 'Viajes') return 'Viajes';
  return 'Cotidiano';
}

/**
 * Builds the shadowing library combining:
 * 1. Curated American English shadowing drills
 * 2. Phrasal verb real-life example sentences (sharing `phrasal-example:{id}` cloud audio slots)
 */
export function buildShadowingCatalog(
  phrasalVerbs: PhrasalVerbEntry[],
): ShadowingDrillItem[] {
  const phrasalItems: ShadowingDrillItem[] = phrasalVerbs.map((pv) => ({
    id: `sh-pv-${pv.id}`,
    source: 'phrasal',
    category: mapPhrasalCategory(pv.category),
    level: pv.level,
    title: `${pv.verb} · ${pv.meaningEs}`,
    text: pv.exampleEn,
    translation: pv.exampleEs,
    ipa: pv.ipa,
    rhythmTip: `Destaca la partícula del phrasal verb «${pv.verb}» con ligeramente más fuerza e intensidad. ${pv.tipEs}`,
    focusPhonemes: extractPhonemesFromIpa(pv.ipa),
    stressWords: pv.verb.split(/\s+/).filter(Boolean),
    slotKey: buildPhrasalExampleSlot(pv.id),
  }));

  return [...GUIDED_SHADOWING_DRILLS, ...phrasalItems];
}

export function extractPhonemesFromIpa(ipa: string): string[] {
  const knownMulti = ['ɜːr', 'iː', 'ɑː', 'ɔː', 'uː', 'eɪ', 'aɪ', 'ɔɪ', 'aʊ', 'oʊ', 'ɪə', 'eə', 'ʊə', 'tʃ', 'dʒ'];
  const knownSingle = ['ɪ', 'æ', 'ʌ', 'ʊ', 'ə', 'θ', 'ð', 'ʃ', 'ʒ', 'ŋ', 'ɹ'];
  const cleaned = ipa.replace(/[/[\]ˈˌ\s]/g, '');
  const found: string[] = [];

  for (const sym of [...knownMulti, ...knownSingle]) {
    if (cleaned.includes(sym) && !found.includes(sym)) {
      found.push(sym);
      if (found.length >= 4) break;
    }
  }
  return found.length > 0 ? found : ['ɪ', 'ə'];
}

export function filterShadowingDrills(
  items: ShadowingDrillItem[],
  filters: {
    source: ShadowingSource;
    level: CefrLevel | 'all';
    query: string;
  },
): ShadowingDrillItem[] {
  const normalizedQuery = normalizeDiacritics(filters.query);

  return items.filter((item) => {
    if (item.source !== filters.source) return false;
    if (filters.level !== 'all' && item.level !== filters.level) return false;
    if (!normalizedQuery) return true;

    const haystack = normalizeDiacritics(
      `${item.title} ${item.text} ${item.translation} ${item.category} ${item.rhythmTip}`,
    );
    return haystack.includes(normalizedQuery);
  });
}

/**
 * Deterministic word-by-word comparison between a target English sentence and
 * a spoken transcript, used to guarantee clean alignment even when AI output
 * omits tokens or normalizes punctuation differently.
 */
export function alignSpokenWords(
  targetText: string,
  heardText: string,
): {
  words: ShadowingWordFeedback[];
  matchedCount: number;
  totalCount: number;
  accuracyPct: number;
} {
  const rawTargetWords = targetText.trim().split(/\s+/).filter(Boolean);
  const heardTokens = heardText
    .trim()
    .split(/\s+/)
    .map(normalizeEnglishToken)
    .filter(Boolean);

  if (rawTargetWords.length === 0) {
    return { words: [], matchedCount: 0, totalCount: 0, accuracyPct: 0 };
  }

  let heardCursor = 0;
  let matchedCount = 0;
  const words: ShadowingWordFeedback[] = [];

  for (const rawWord of rawTargetWords) {
    const targetNorm = normalizeEnglishToken(rawWord);
    if (!targetNorm) {
      words.push({ word: rawWord, status: 'clear' });
      matchedCount += 1;
      continue;
    }

    // Look ahead within a small window to tolerate an inserted filler word
    let matchIdx = -1;
    const lookaheadLimit = Math.min(heardTokens.length, heardCursor + 4);
    for (let j = heardCursor; j < lookaheadLimit; j += 1) {
      if (heardTokens[j] === targetNorm) {
        matchIdx = j;
        break;
      }
    }

    if (matchIdx !== -1) {
      words.push({ word: rawWord, status: 'clear' });
      matchedCount += 1;
      heardCursor = matchIdx + 1;
      continue;
    }

    // Check near-match (e.g., plural/tense/single-char vowel slip) at current cursor
    const candidate = heardTokens[heardCursor];
    if (candidate && isNearWordMatch(targetNorm, candidate)) {
      words.push({
        word: rawWord,
        status: 'needs_work',
        tip: `Sonó parecido a «${candidate}».`,
      });
      heardCursor += 1;
      continue;
    }

    words.push({
      word: rawWord,
      status: 'missing',
      tip: 'No se distinguió con claridad en la grabación.',
    });
  }

  const accuracyPct = Math.round((matchedCount / rawTargetWords.length) * 100);
  return {
    words,
    matchedCount,
    totalCount: rawTargetWords.length,
    accuracyPct,
  };
}

function levenshteinDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  const dp: number[] = Array.from({ length: n + 1 }, (_, j) => j);

  for (let i = 1; i <= m; i += 1) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= n; j += 1) {
      const temp = dp[j];
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + cost);
      prev = temp;
    }
  }
  return dp[n];
}

function isNearWordMatch(a: string, b: string): boolean {
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > 2) return false;
  const maxLen = Math.max(a.length, b.length);
  if (maxLen < 3) return false;
  const dist = levenshteinDistance(a, b);
  return dist <= 2 && dist / maxLen <= 0.45;
}

/**
 * Finds the matching PhonemeEntry ID in ENGLISH_PHONEMES for an IPA symbol
 * returned by the AI coach or attached to a drill (handles slashes, colons, American R variants).
 */
export function findMatchingPhonemeId(
  symbol: string,
  phonemes: PhonemeEntry[],
): string | null {
  const cleaned = symbol
    .replace(/[/[\]ˈˌ\s]/g, '')
    .replace(/:/g, 'ː')
    .trim();

  if (!cleaned) return null;

  const exact = phonemes.find((p) => p.symbol === cleaned);
  if (exact) return exact.id;

  // Common American/British IPA aliases -> Parlour 44-phoneme chart symbols
  const aliasMap: Record<string, string> = {
    'ɛ': 'e',
    'ɜː': 'ɜːr',
    'ɝ': 'ɜːr',
    'ɚ': 'ə',
    'ɹ': 'r',
    'ɾ': 't',
    'əʊ': 'oʊ',
    'ɑ': 'ɑː',
    'ɔ': 'ɔː',
    'i': 'iː',
    'u': 'uː',
  };

  const mapped = aliasMap[cleaned];
  if (mapped) {
    const byAlias = phonemes.find((p) => p.symbol === mapped);
    if (byAlias) return byAlias.id;
  }

  // Fallback substring match for longer transcriptions like "θɹ"
  for (const p of phonemes) {
    if (cleaned.includes(p.symbol)) {
      return p.id;
    }
  }

  return null;
}

export interface ShadowingBandMeta {
  label: string;
  tone: 'emerald' | 'blue' | 'amber' | 'rose';
}

export function getShadowingBand(score: number): ShadowingBandMeta {
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  if (clamped >= 88) return { label: 'Excelente', tone: 'emerald' };
  if (clamped >= 72) return { label: 'Muy bien', tone: 'blue' };
  if (clamped >= 52) return { label: 'Buen avance', tone: 'amber' };
  return { label: 'Sigue practicando', tone: 'rose' };
}

export function computeShadowingStats(history: ShadowingAttemptRecord[]): {
  totalAttempts: number;
  uniqueDrillsCompleted: number;
  averageScore: number;
  bestScoreByDrill: Record<string, number>;
} {
  if (history.length === 0) {
    return {
      totalAttempts: 0,
      uniqueDrillsCompleted: 0,
      averageScore: 0,
      bestScoreByDrill: {},
    };
  }

  let sum = 0;
  const bestScoreByDrill: Record<string, number> = {};

  for (const attempt of history) {
    sum += attempt.overallScore;
    const prev = bestScoreByDrill[attempt.drillId];
    if (prev === undefined || attempt.overallScore > prev) {
      bestScoreByDrill[attempt.drillId] = attempt.overallScore;
    }
  }

  return {
    totalAttempts: history.length,
    uniqueDrillsCompleted: Object.keys(bestScoreByDrill).length,
    averageScore: Math.round(sum / history.length),
    bestScoreByDrill,
  };
}

export function pickSupportedRecorderMimeType(
  isTypeSupported?: (mime: string) => boolean,
): string {
  if (!isTypeSupported) return '';
  const preferred = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus',
  ];
  for (const mime of preferred) {
    try {
      if (isTypeSupported(mime)) return mime;
    } catch {
      // ignore unsupported checks
    }
  }
  return '';
}
