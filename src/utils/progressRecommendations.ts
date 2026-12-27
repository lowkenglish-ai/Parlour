import type { PhrasalVerbEntry } from '../data/phrasalVerbs';
import type { ShadowingAttemptRecord, ShadowingDrillItem } from '../data/shadowing';
import type { PhonemeEntry } from '../types/language';
import type { EarTrainerLifetimeStats, MinimalPairItem } from './earTrainerLogic';

export type TodayFocusRecommendation =
  | {
      id: string;
      kind: 'ear-pair';
      title: string;
      subtitle: string;
      actionLabel: string;
      tone: 'neutral' | 'accent';
      pairId: string;
      phonemeId: string;
    }
  | {
      id: string;
      kind: 'phoneme';
      title: string;
      subtitle: string;
      actionLabel: string;
      tone: 'neutral' | 'accent';
      phonemeId: string;
    }
  | {
      id: string;
      kind: 'shadowing';
      title: string;
      subtitle: string;
      actionLabel: string;
      tone: 'neutral' | 'accent';
      drillId: string;
    }
  | {
      id: string;
      kind: 'phrasal';
      title: string;
      subtitle: string;
      actionLabel: string;
      tone: 'neutral' | 'accent';
      phrasalId: string;
    };

const PRIORITY_SPANISH_PHONEME_IDS = [
  'v-i-long',
  'v-i-short',
  'v-ae',
  'v-wedge',
  'v-er-long',
  'v-schwa',
  'c-theta',
  'c-eth',
  'c-v',
  'c-sh',
  'c-dj',
  'c-ng',
] as const;

export function pickWeakestMinimalPair(
  minimalPairs: MinimalPairItem[],
  earStats: EarTrainerLifetimeStats,
): { pair: MinimalPairItem; misses: number } | null {
  const byId = new Map(minimalPairs.map((pair) => [pair.id, pair]));
  const ranked = Object.entries(earStats.missesByPairId)
    .filter(([, misses]) => Number.isFinite(misses) && misses > 0)
    .sort((a, b) => b[1] - a[1]);

  for (const [pairId, misses] of ranked) {
    const pair = byId.get(pairId);
    if (pair) {
      return { pair, misses };
    }
  }
  return null;
}

export function pickNextPhonemeToPractice(
  phonemes: PhonemeEntry[],
  masteredPhonemeIds: Iterable<string>,
): PhonemeEntry | null {
  const masteredSet = new Set(masteredPhonemeIds);
  const byId = new Map(phonemes.map((p) => [p.id, p]));

  for (const priorityId of PRIORITY_SPANISH_PHONEME_IDS) {
    const candidate = byId.get(priorityId);
    if (candidate && !masteredSet.has(candidate.id)) {
      return candidate;
    }
  }

  return phonemes.find((p) => !masteredSet.has(p.id)) ?? null;
}

export function pickNextShadowingDrill(
  drills: ShadowingDrillItem[],
  history: ShadowingAttemptRecord[],
): ShadowingDrillItem | null {
  if (drills.length === 0) return null;
  const practicedSet = new Set(history.map((item) => item.drillId));
  const nextUnpracticed = drills.find((drill) => !practicedSet.has(drill.id));
  if (nextUnpracticed) return nextUnpracticed;

  // All drills practiced at least once: pick the one practiced longest ago
  const lastPracticedById = new Map<string, string>();
  for (const item of history) {
    const prev = lastPracticedById.get(item.drillId);
    if (!prev || item.createdAt > prev) {
      lastPracticedById.set(item.drillId, item.createdAt);
    }
  }

  return [...drills].sort((a, b) => {
    const dateA = lastPracticedById.get(a.id) ?? '';
    const dateB = lastPracticedById.get(b.id) ?? '';
    return dateA.localeCompare(dateB);
  })[0];
}

export function pickNextPhrasalVerb(
  phrasalVerbs: PhrasalVerbEntry[],
  masteredPhrasalIds: Iterable<string>,
): PhrasalVerbEntry | null {
  if (phrasalVerbs.length === 0) return null;
  const masteredSet = new Set(masteredPhrasalIds);
  const figureOut = phrasalVerbs.find(
    (pv) => pv.verb.toLowerCase() === 'figure out' && !masteredSet.has(pv.id),
  );
  if (figureOut) return figureOut;
  return phrasalVerbs.find((pv) => !masteredSet.has(pv.id)) ?? phrasalVerbs[0];
}

export interface BuildRecommendationsInput {
  phonemes: PhonemeEntry[];
  masteredPhonemeIds: string[];
  minimalPairs: MinimalPairItem[];
  earStats: EarTrainerLifetimeStats;
  shadowingDrills: ShadowingDrillItem[];
  shadowingHistory: ShadowingAttemptRecord[];
  phrasalVerbs: PhrasalVerbEntry[];
  masteredPhrasalIds: string[];
}

/**
 * Generates up to 3 personalized daily focus items based on real user mistakes,
 * unmastered IPA phonemes, unpracticed shadowing drills, and pending phrasal verbs.
 */
export function buildTodayFocusRecommendations(
  input: BuildRecommendationsInput,
): TodayFocusRecommendation[] {
  const items: TodayFocusRecommendation[] = [];

  const weakestPair = pickWeakestMinimalPair(input.minimalPairs, input.earStats);
  if (weakestPair) {
    items.push({
      id: `focus-ear-${weakestPair.pair.id}`,
      kind: 'ear-pair',
      title: `${weakestPair.pair.contrastLabel} · ${weakestPair.pair.wordA} / ${weakestPair.pair.wordB}`,
      subtitle: `${weakestPair.misses} ${weakestPair.misses === 1 ? 'fallo reciente' : 'fallos recientes'} en Entrenador de oído`,
      actionLabel: 'Reforzar par',
      tone: 'neutral',
      pairId: weakestPair.pair.id,
      phonemeId: weakestPair.pair.phonemeId,
    });
  } else {
    const nextPhoneme = pickNextPhonemeToPractice(input.phonemes, input.masteredPhonemeIds);
    if (nextPhoneme) {
      const example = nextPhoneme.examples[0];
      items.push({
        id: `focus-phoneme-${nextPhoneme.id}`,
        kind: 'phoneme',
        title: `/${nextPhoneme.symbol}/ · ${nextPhoneme.spanishGuide}`,
        subtitle: example
          ? `Fonema IPA pendiente · ej. «${example.word}» ${example.ipa}`
          : 'Fonema IPA pendiente por dominar',
        actionLabel: 'Practicar',
        tone: 'neutral',
        phonemeId: nextPhoneme.id,
      });
    } else if (input.minimalPairs[0]) {
      const fallbackPair = input.minimalPairs[0];
      items.push({
        id: `focus-ear-${fallbackPair.id}`,
        kind: 'ear-pair',
        title: `${fallbackPair.contrastLabel} · ${fallbackPair.wordA} / ${fallbackPair.wordB}`,
        subtitle: 'Pon a prueba tu oído con pares mínimos US',
        actionLabel: 'Entrenar',
        tone: 'neutral',
        pairId: fallbackPair.id,
        phonemeId: fallbackPair.phonemeId,
      });
    }
  }

  const nextDrill = pickNextShadowingDrill(input.shadowingDrills, input.shadowingHistory);
  if (nextDrill) {
    items.push({
      id: `focus-shadowing-${nextDrill.id}`,
      kind: 'shadowing',
      title: `Shadowing · ${nextDrill.title}`,
      subtitle: `${nextDrill.category} · ${nextDrill.level} · «${nextDrill.text}»`,
      actionLabel: 'Practicar',
      tone: 'neutral',
      drillId: nextDrill.id,
    });
  }

  const nextPhrasal = pickNextPhrasalVerb(input.phrasalVerbs, input.masteredPhrasalIds);
  if (nextPhrasal) {
    items.push({
      id: `focus-phrasal-${nextPhrasal.id}`,
      kind: 'phrasal',
      title: `${nextPhrasal.verb} · Phrasal verb`,
      subtitle: nextPhrasal.meaningEs,
      actionLabel: 'Repasar',
      tone: 'accent',
      phrasalId: nextPhrasal.id,
    });
  }

  return items;
}
