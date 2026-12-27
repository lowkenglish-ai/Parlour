import test from 'node:test';
import assert from 'node:assert/strict';
import type { ShadowingAttemptRecord } from '../data/shadowing';
import {
  mergeEarTrainerLifetimeStats,
  mergeMasteredPhonemeIds,
  mergeMasteredPhrasalIds,
  mergeShadowingHistory,
} from './progressCloudSync';

const makeAttempt = (
  overrides: Partial<ShadowingAttemptRecord> & { id: string; createdAt: string },
): ShadowingAttemptRecord => ({
  drillId: 'shad-1',
  drillTitle: 'Coffee order',
  targetText: 'Could I get an iced latte to go?',
  overallScore: 86,
  pronunciationScore: 85,
  rhythmScore: 84,
  accuracyScore: 89,
  ...overrides,
});

test('mergeMasteredPhrasalIds unions cloud and local IDs and identifies local-only items to migrate', () => {
  const result = mergeMasteredPhrasalIds(
    ['pv-figure-out', 'pv-catch-up'],
    ['pv-catch-up', 'pv-wrap-up', '  ', 'pv-wrap-up', 'pv-run-into'],
  );

  assert.deepEqual(result.merged, [
    'pv-figure-out',
    'pv-catch-up',
    'pv-wrap-up',
    'pv-run-into',
  ]);
  assert.deepEqual(result.missingInCloud, ['pv-wrap-up', 'pv-run-into']);
});

test('mergeMasteredPhrasalIds returns empty missingInCloud when cloud already has all local IDs', () => {
  const result = mergeMasteredPhrasalIds(['pv-a', 'pv-b'], ['pv-b', 'pv-a']);
  assert.deepEqual(result.merged, ['pv-a', 'pv-b']);
  assert.deepEqual(result.missingInCloud, []);
});

test('mergeMasteredPhonemeIds unions cloud and local phoneme IDs cleanly', () => {
  const result = mergeMasteredPhonemeIds(['v-i-long'], ['v-i-long', 'c-theta', 'v-ae']);
  assert.deepEqual(result.merged, ['v-i-long', 'c-theta', 'v-ae']);
  assert.deepEqual(result.missingInCloud, ['c-theta', 'v-ae']);
});

test('mergeEarTrainerLifetimeStats uploads local guest stats when cloud doc does not exist yet', () => {
  const plan = mergeEarTrainerLifetimeStats(null, {
    totalAnswered: 12,
    totalCorrect: 9,
    bestStreak: 5,
    completedRounds: 1,
    missesByPairId: { 'pair-v-i-long': 2, 'pair-c-theta': 0 },
  });

  assert.equal(plan.needsCloudUpload, true);
  assert.deepEqual(plan.merged, {
    totalAnswered: 12,
    totalCorrect: 9,
    bestStreak: 5,
    completedRounds: 1,
    missesByPairId: { 'pair-v-i-long': 2 },
  });
});

test('mergeEarTrainerLifetimeStats does not trigger upload for empty guest stats', () => {
  const plan = mergeEarTrainerLifetimeStats(null, {
    totalAnswered: 0,
    totalCorrect: 0,
    bestStreak: 0,
    completedRounds: 0,
    missesByPairId: {},
  });
  assert.equal(plan.needsCloudUpload, false);
});

test('mergeEarTrainerLifetimeStats takes max across cloud and local without double counting', () => {
  const plan = mergeEarTrainerLifetimeStats(
    {
      totalAnswered: 20,
      totalCorrect: 16,
      bestStreak: 7,
      completedRounds: 2,
      missesByPairId: { 'pair-v-i-long': 3, 'pair-c-v': 1 },
    },
    {
      totalAnswered: 15,
      totalCorrect: 12,
      bestStreak: 9,
      completedRounds: 2,
      missesByPairId: { 'pair-v-i-long': 1, 'pair-c-theta': 2 },
    },
  );

  assert.equal(plan.needsCloudUpload, true);
  assert.deepEqual(plan.merged, {
    totalAnswered: 20,
    totalCorrect: 16,
    bestStreak: 9,
    completedRounds: 2,
    missesByPairId: {
      'pair-v-i-long': 3,
      'pair-c-v': 1,
      'pair-c-theta': 2,
    },
  });
});

test('mergeShadowingHistory deduplicates by id and (drillId, createdAt), keeping cloud authoritative and sorting newest first', () => {
  const cloud = [
    makeAttempt({ id: 'att-2', drillId: 'shad-2', createdAt: '2026-05-02T10:00:00.000Z', overallScore: 91 }),
    makeAttempt({ id: 'att-1', drillId: 'shad-1', createdAt: '2026-05-01T10:00:00.000Z', overallScore: 80 }),
  ];
  const local = [
    // Exact duplicate ID
    makeAttempt({ id: 'att-1', drillId: 'shad-1', createdAt: '2026-05-01T10:00:00.000Z', overallScore: 70 }),
    // Same drillId + createdAt with different sanitized doc ID
    makeAttempt({ id: 'att_2_sanitized', drillId: 'shad-2', createdAt: '2026-05-02T10:00:00.000Z', overallScore: 91 }),
    // Genuine local-only attempt newer than cloud
    makeAttempt({ id: 'att-3', drillId: 'shad-3', createdAt: '2026-05-03T12:00:00.000Z', overallScore: 95 }),
  ];

  const result = mergeShadowingHistory(cloud, local, 80);

  assert.deepEqual(
    result.merged.map((a) => a.id),
    ['att-3', 'att-2', 'att-1'],
  );
  assert.equal(result.merged.find((a) => a.id === 'att-1')?.overallScore, 80);
  assert.deepEqual(
    result.missingInCloud.map((a) => a.id),
    ['att-3'],
  );
});

test('mergeShadowingHistory enforces maxItems cap keeping newest attempts', () => {
  const local = [
    makeAttempt({ id: 'a1', drillId: 'd1', createdAt: '2026-05-01T01:00:00.000Z' }),
    makeAttempt({ id: 'a2', drillId: 'd2', createdAt: '2026-05-02T01:00:00.000Z' }),
    makeAttempt({ id: 'a3', drillId: 'd3', createdAt: '2026-05-03T01:00:00.000Z' }),
  ];
  const result = mergeShadowingHistory([], local, 2);
  assert.deepEqual(
    result.merged.map((a) => a.id),
    ['a3', 'a2'],
  );
  assert.deepEqual(
    result.missingInCloud.map((a) => a.id),
    ['a3', 'a2'],
  );
});
