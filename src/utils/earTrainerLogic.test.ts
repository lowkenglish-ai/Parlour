import test from 'node:test';
import assert from 'node:assert/strict';
import { ENGLISH_PHONEMES } from '../data/phonetics';
import {
  applyAnswerToLifetimeStats,
  buildMinimalPairPool,
  collectEarTrainerWordSlots,
  computeEarTrainerStats,
  createEarTrainerRound,
  createEmptyLifetimeStats,
  evaluateEarAnswer,
  filterMinimalPairs,
  findPairForPhonemeId,
  getOptionSpec,
  getTargetWordSpec,
} from './earTrainerLogic';
import {
  ANY_VOICE_SCOPE,
  buildManualAudioRecordKey,
  buildPhonemePairSlot,
  buildPhonemeWordSlot,
} from './manualAudioStore';
import type { ManualAudioMeta } from '../types/language';

function createSeededRng(seed = 42): () => number {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

function makeFakeMeta(slotKey: string): ManualAudioMeta {
  return {
    key: buildManualAudioRecordKey(slotKey, ANY_VOICE_SCOPE),
    slotKey,
    voiceScope: ANY_VOICE_SCOPE,
    category: 'phoneme-word',
    label: slotKey,
    fileName: 'clip.mp3',
    mimeType: 'audio/mpeg',
    sizeBytes: 12000,
    updatedAt: '2026-12-01T00:00:00.000Z',
    storage: 'cloud',
  };
}

test('buildMinimalPairPool extracts and deduplicates symmetrical pairs from ENGLISH_PHONEMES', () => {
  const pool = buildMinimalPairPool(ENGLISH_PHONEMES);

  const rawWithMinimalPairs = ENGLISH_PHONEMES.filter((p) => Boolean(p.minimalPair)).length;
  // Catalog has 29 base minimalPair entries (5 symmetrical duplicates -> 24 base pairs) + 51 curated extra pairs -> 75 unique pairs
  assert.equal(rawWithMinimalPairs, 29);
  assert.equal(pool.length, 75);

  const unorderedKeys = pool.map((item) =>
    [item.wordA.toLowerCase(), item.wordB.toLowerCase()].sort().join('::'),
  );
  assert.equal(new Set(unorderedKeys).size, pool.length, 'No duplicate unordered minimal pairs');

  const sheepShip = pool.find((p) => p.phonemeId === 'v-i-long');
  assert.ok(sheepShip);
  assert.equal(sheepShip.wordA, 'sheep');
  assert.equal(sheepShip.wordB, 'ship');
  assert.equal(sheepShip.contrastLabel, '/iː/ vs /ɪ/');
  assert.equal(sheepShip.isSpanishTrap, true);

  // Symmetrical duplicate phonemes (e.g. c-v for very/berry, c-eth for they/day) still resolve cleanly
  const viaV = findPairForPhonemeId(pool, 'c-v');
  assert.ok(viaV);
  assert.equal(viaV.phonemeId, 'c-b');
  assert.ok(viaV.aliasPhonemeIds.includes('c-v'));

  const viaEth = findPairForPhonemeId(pool, 'c-eth');
  assert.ok(viaEth);
  assert.equal(viaEth.phonemeId, 'c-d');
});

test('buildMinimalPairPool resolves official manual word and pair clips across phonemes', () => {
  const sheepSlot = buildPhonemeWordSlot('v-i-long', 'sheep');
  const verySlot = buildPhonemeWordSlot('c-v', 'very');
  const pairSlot = buildPhonemePairSlot('c-b');

  const index: Record<string, ManualAudioMeta> = {
    [buildManualAudioRecordKey(sheepSlot, ANY_VOICE_SCOPE)]: makeFakeMeta(sheepSlot),
    [buildManualAudioRecordKey(verySlot, ANY_VOICE_SCOPE)]: makeFakeMeta(verySlot),
    [buildManualAudioRecordKey(pairSlot, ANY_VOICE_SCOPE)]: makeFakeMeta(pairSlot),
  };

  const pool = buildMinimalPairPool(ENGLISH_PHONEMES, index, 'Kore');
  const sheepPair = pool.find((p) => p.phonemeId === 'v-i-long');
  assert.ok(sheepPair);
  assert.equal(sheepPair.hasOfficialWordA, true);
  assert.equal(sheepPair.hasOfficialWordB, false);

  // berry / very belongs to c-b after dedup, yet wordB ("very") should still resolve c-v's official clip!
  const berryVery = pool.find((p) => p.phonemeId === 'c-b');
  assert.ok(berryVery);
  assert.equal(berryVery.wordB, 'very');
  assert.equal(berryVery.wordBSlotKey, verySlot);
  assert.equal(berryVery.hasOfficialWordB, true);
  assert.equal(berryVery.hasOfficialPair, true);
});

test('filterMinimalPairs partitions tricky-es, vowels, consonants, and all accurately', () => {
  const pool = buildMinimalPairPool(ENGLISH_PHONEMES);
  const all = filterMinimalPairs(pool, 'all');
  const tricky = filterMinimalPairs(pool, 'tricky-es');
  const vowels = filterMinimalPairs(pool, 'vowels');
  const consonants = filterMinimalPairs(pool, 'consonants');

  assert.equal(all.length, 75);
  assert.ok(tricky.length >= 50 && tricky.length < all.length);
  assert.equal(vowels.length + consonants.length, all.length);
  assert.ok(vowels.every((p) => p.category === 'vowels'));
  assert.ok(consonants.every((p) => p.category === 'consonants'));
});

test('createEarTrainerRound generates deterministic round and pins focusPairId first', () => {
  const pool = buildMinimalPairPool(ENGLISH_PHONEMES);
  const round = createEarTrainerRound(pool, {
    roundSize: 10,
    focusPairId: 'c-theta',
    rng: createSeededRng(7),
  });

  assert.equal(round.length, 10);
  assert.equal(round[0].pair.phonemeId, 'c-theta');
  assert.equal(round[0].pair.wordA, 'think');
  assert.equal(round[0].pair.wordB, 'sink');

  // Revisit opposite word mid-round (index 4)
  assert.equal(round[4].pair.phonemeId, 'c-theta');
  assert.notEqual(round[4].targetSide, round[0].targetSide);

  // Target word spec matches option spec
  const target = getTargetWordSpec(round[0]);
  const option = getOptionSpec(round[0], round[0].targetSide);
  assert.deepEqual(target, option);
});

test('createEarTrainerRound builds targeted review round when prioritizePairIds is supplied', () => {
  const pool = buildMinimalPairPool(ENGLISH_PHONEMES);
  const reviewRound = createEarTrainerRound(pool, {
    prioritizePairIds: ['pair-v-i-long', 'pair-c-theta'],
    rng: createSeededRng(11),
  });

  assert.equal(reviewRound.length, 2);
  const ids = new Set(reviewRound.map((q) => q.pair.id));
  assert.deepEqual(ids, new Set(['pair-v-i-long', 'pair-c-theta']));
});

test('evaluateEarAnswer, computeEarTrainerStats, and lifetime stats track streaks and misses', () => {
  const pool = buildMinimalPairPool(ENGLISH_PHONEMES);
  const round = createEarTrainerRound(pool, { roundSize: 4, rng: createSeededRng(99) });

  const a0 = evaluateEarAnswer(round[0], round[0].targetSide, 1);
  const a1 = evaluateEarAnswer(round[1], round[1].targetSide, 0);
  const wrongSide = round[2].targetSide === 'A' ? 'B' : 'A';
  const a2 = evaluateEarAnswer(round[2], wrongSide, 2);
  const a3 = evaluateEarAnswer(round[3], round[3].targetSide, 0);

  const stats = computeEarTrainerStats([a0, a1, a2, a3]);
  assert.equal(stats.answered, 4);
  assert.equal(stats.correct, 3);
  assert.equal(stats.incorrect, 1);
  assert.equal(stats.accuracyPct, 75);
  assert.equal(stats.currentStreak, 1);
  assert.equal(stats.bestStreak, 2);
  assert.deepEqual(stats.missedPairIds, [round[2].pair.id]);

  let lifetime = createEmptyLifetimeStats();
  lifetime = applyAnswerToLifetimeStats(lifetime, a0, 1, false);
  lifetime = applyAnswerToLifetimeStats(lifetime, a1, 2, false);
  lifetime = applyAnswerToLifetimeStats(lifetime, a2, 0, false);
  lifetime = applyAnswerToLifetimeStats(lifetime, a3, 1, true);

  assert.equal(lifetime.totalAnswered, 4);
  assert.equal(lifetime.totalCorrect, 3);
  assert.equal(lifetime.bestStreak, 2);
  assert.equal(lifetime.completedRounds, 1);
  assert.equal(lifetime.missesByPairId[round[2].pair.id], 1);
});

test('collectEarTrainerWordSlots deduplicates shared pair words and reuses one uploaded clip across pairs', () => {
  const initialPool = buildMinimalPairPool(ENGLISH_PHONEMES, {}, 'Kore');
  const initialSlots = collectEarTrainerWordSlots(initialPool);

  const caughtSlot = initialSlots.find((item) => item.normalizedWord === 'caught');
  assert.ok(caughtSlot, 'Expected "caught" to exist in Ear Trainer word slots');
  assert.equal(caughtSlot.pairLabels.length, 2, 'Expected "caught" to be linked to both cot/caught and coat/caught');
  assert.equal(caughtSlot.hasOfficialAudio, false);

  const uploadedIndex: Record<string, ManualAudioMeta> = {
    [buildManualAudioRecordKey(caughtSlot.slotKey, ANY_VOICE_SCOPE)]: makeFakeMeta(caughtSlot.slotKey),
  };

  const updatedPool = buildMinimalPairPool(ENGLISH_PHONEMES, uploadedIndex, 'Kore');
  const caughtPairs = updatedPool.filter(
    (p) => p.wordA.toLowerCase() === 'caught' || p.wordB.toLowerCase() === 'caught',
  );
  assert.equal(caughtPairs.length, 2);
  for (const pair of caughtPairs) {
    assert.equal(
      pair.wordA.toLowerCase() === 'caught' ? pair.hasOfficialWordA : pair.hasOfficialWordB,
      true,
      `Expected ${pair.wordA}/${pair.wordB} to reuse single uploaded clip for "caught"`,
    );
  }
});

test('51 extra Ear Trainer pairs add 102 unique words ready for manual audio upload', () => {
  const basePool = buildMinimalPairPool(ENGLISH_PHONEMES, {}, 'Kore', []);
  const fullPool = buildMinimalPairPool(ENGLISH_PHONEMES, {}, 'Kore');

  assert.equal(basePool.length, 24);
  assert.equal(fullPool.length, 75);

  const baseWords = collectEarTrainerWordSlots(basePool);
  const fullWords = collectEarTrainerWordSlots(fullPool);
  assert.equal(fullWords.length - baseWords.length, 102, 'Expected 102 brand-new unique words');

  // Even when every base word has audio, all 102 extra words surface cleanly in Sin audio
  const baseCoveredIndex: Record<string, ManualAudioMeta> = {};
  for (const slot of baseWords) {
    baseCoveredIndex[buildManualAudioRecordKey(slot.slotKey, ANY_VOICE_SCOPE)] = makeFakeMeta(slot.slotKey);
  }
  const withBaseCovered = buildMinimalPairPool(ENGLISH_PHONEMES, baseCoveredIndex, 'Kore');
  const missing = collectEarTrainerWordSlots(withBaseCovered).filter((s) => !s.hasOfficialAudio);
  assert.equal(missing.length, 102, 'Expected 102 extra words surfaced in Sin audio');
});

