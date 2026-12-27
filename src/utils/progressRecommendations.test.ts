import test from 'node:test';
import assert from 'node:assert/strict';
import { ENGLISH_PHONEMES } from '../data/phonetics';
import { PHRASAL_VERBS } from '../data/phrasalVerbs';
import { GUIDED_SHADOWING_DRILLS, type ShadowingAttemptRecord } from '../data/shadowing';
import { buildMinimalPairPool, createEmptyLifetimeStats } from './earTrainerLogic';
import {
  buildTodayFocusRecommendations,
  pickNextPhonemeToPractice,
  pickNextPhrasalVerb,
  pickNextShadowingDrill,
  pickWeakestMinimalPair,
} from './progressRecommendations';

const MINIMAL_PAIRS = buildMinimalPairPool(ENGLISH_PHONEMES);

test('pickWeakestMinimalPair returns the pair with the highest miss count', () => {
  const stats = {
    totalAnswered: 14,
    totalCorrect: 9,
    bestStreak: 4,
    completedRounds: 1,
    missesByPairId: {
      'pair-v-i-long': 1,
      'pair-c-theta': 4,
      'pair-c-v': 2,
    },
  };

  const weakest = pickWeakestMinimalPair(MINIMAL_PAIRS, stats);
  assert.ok(weakest);
  assert.equal(weakest.pair.id, 'pair-c-theta');
  assert.equal(weakest.misses, 4);
});

test('pickNextPhonemeToPractice skips mastered phonemes and prioritizes Spanish traps', () => {
  const first = pickNextPhonemeToPractice(ENGLISH_PHONEMES, []);
  assert.equal(first?.id, 'v-i-long');

  const second = pickNextPhonemeToPractice(ENGLISH_PHONEMES, ['v-i-long']);
  assert.equal(second?.id, 'v-i-short');

  const noneLeft = pickNextPhonemeToPractice(
    ENGLISH_PHONEMES,
    ENGLISH_PHONEMES.map((p) => p.id),
  );
  assert.equal(noneLeft, null);
});

test('pickNextShadowingDrill selects the first unpracticed drill, then oldest practiced', () => {
  const first = pickNextShadowingDrill(GUIDED_SHADOWING_DRILLS, []);
  assert.equal(first?.id, GUIDED_SHADOWING_DRILLS[0].id);

  const history: ShadowingAttemptRecord[] = [
    {
      id: 'a1',
      drillId: GUIDED_SHADOWING_DRILLS[0].id,
      drillTitle: GUIDED_SHADOWING_DRILLS[0].title,
      targetText: GUIDED_SHADOWING_DRILLS[0].text,
      overallScore: 100,
      pronunciationScore: 100,
      rhythmScore: 100,
      accuracyScore: 100,
      createdAt: '2026-06-01T10:00:00.000Z',
    },
  ];
  const second = pickNextShadowingDrill(GUIDED_SHADOWING_DRILLS, history);
  assert.equal(second?.id, GUIDED_SHADOWING_DRILLS[1].id);
});

test('pickNextPhrasalVerb recommends figure out until mastered, then next pending verb', () => {
  const first = pickNextPhrasalVerb(PHRASAL_VERBS, []);
  assert.equal(first?.verb.toLowerCase(), 'figure out');

  const figureOut = PHRASAL_VERBS.find((pv) => pv.verb.toLowerCase() === 'figure out');
  assert.ok(figureOut);
  const next = pickNextPhrasalVerb(PHRASAL_VERBS, [figureOut.id]);
  assert.notEqual(next?.id, figureOut.id);
});

test('buildTodayFocusRecommendations surfaces real Ear Trainer misses before unmastered phonemes', () => {
  const withMisses = buildTodayFocusRecommendations({
    phonemes: ENGLISH_PHONEMES,
    masteredPhonemeIds: [],
    minimalPairs: MINIMAL_PAIRS,
    earStats: {
      totalAnswered: 10,
      totalCorrect: 7,
      bestStreak: 3,
      completedRounds: 1,
      missesByPairId: { 'pair-c-theta': 3 },
    },
    shadowingDrills: GUIDED_SHADOWING_DRILLS,
    shadowingHistory: [],
    phrasalVerbs: PHRASAL_VERBS,
    masteredPhrasalIds: [],
  });

  assert.equal(withMisses.length, 3);
  assert.equal(withMisses[0].kind, 'ear-pair');
  if (withMisses[0].kind === 'ear-pair') {
    assert.equal(withMisses[0].pairId, 'pair-c-theta');
  }
  assert.equal(withMisses[1].kind, 'shadowing');
  assert.equal(withMisses[2].kind, 'phrasal');

  const noMisses = buildTodayFocusRecommendations({
    phonemes: ENGLISH_PHONEMES,
    masteredPhonemeIds: ['v-i-long'],
    minimalPairs: MINIMAL_PAIRS,
    earStats: createEmptyLifetimeStats(),
    shadowingDrills: GUIDED_SHADOWING_DRILLS,
    shadowingHistory: [],
    phrasalVerbs: PHRASAL_VERBS,
    masteredPhrasalIds: [],
  });

  assert.equal(noMisses[0].kind, 'phoneme');
  if (noMisses[0].kind === 'phoneme') {
    assert.equal(noMisses[0].phonemeId, 'v-i-short');
  }
});
