import test from 'node:test';
import assert from 'node:assert/strict';
import { buildAppHash, parseAppHash } from './hashRouting';

test('parseAppHash defaults to phonetics chart on empty or unknown hash', () => {
  assert.deepEqual(parseAppHash(''), { tab: 'phonetics', phoneticsMode: 'chart' });
  assert.deepEqual(parseAppHash('#'), { tab: 'phonetics', phoneticsMode: 'chart' });
  assert.deepEqual(parseAppHash('#unknown-section'), { tab: 'phonetics', phoneticsMode: 'chart' });
});

test('parseAppHash parses top-level tab hashes', () => {
  assert.deepEqual(parseAppHash('#phonetics'), { tab: 'phonetics', phoneticsMode: 'chart' });
  assert.deepEqual(parseAppHash('#shadowing'), { tab: 'shadowing' });
  assert.deepEqual(parseAppHash('#phrasebook'), {
    tab: 'phrasebook',
    phrasebookSection: 'catalog',
  });
  assert.deepEqual(parseAppHash('#game'), { tab: 'game' });
  assert.deepEqual(parseAppHash('#progress'), { tab: 'progress' });
});

test('parseAppHash parses phoneme, ear-trainer, shadowing drill, and phrasal deep-links', () => {
  assert.deepEqual(parseAppHash('#phonetics/phoneme/v-i-long'), {
    tab: 'phonetics',
    phoneticsMode: 'chart',
    phonemeId: 'v-i-long',
  });
  assert.deepEqual(parseAppHash('#phonetics/ear-trainer'), {
    tab: 'phonetics',
    phoneticsMode: 'ear-trainer',
  });
  assert.deepEqual(parseAppHash('#phonetics/ear-trainer/v-i-long'), {
    tab: 'phonetics',
    phoneticsMode: 'ear-trainer',
    earTargetId: 'v-i-long',
  });
  assert.deepEqual(parseAppHash('#shadowing/sh-coffee-water'), {
    tab: 'shadowing',
    shadowingDrillId: 'sh-coffee-water',
  });
  assert.deepEqual(parseAppHash('#phrasebook/pv-figure-out'), {
    tab: 'phrasebook',
    phrasebookSection: 'catalog',
    phrasalId: 'pv-figure-out',
  });
  assert.deepEqual(parseAppHash('#phrasebook/saved'), {
    tab: 'phrasebook',
    phrasebookSection: 'saved',
  });
});

test('buildAppHash produces round-trip deep-link hashes', () => {
  const routes = [
    { tab: 'phonetics', phoneticsMode: 'chart' } as const,
    { tab: 'phonetics', phoneticsMode: 'chart', phonemeId: 'v-ae' } as const,
    { tab: 'phonetics', phoneticsMode: 'ear-trainer' } as const,
    { tab: 'phonetics', phoneticsMode: 'ear-trainer', earTargetId: 'pair-1' } as const,
    { tab: 'shadowing', shadowingDrillId: 'sh-coffee-water' } as const,
    { tab: 'phrasebook', phrasebookSection: 'catalog', phrasalId: 'pv-wake-up' } as const,
    { tab: 'phrasebook', phrasebookSection: 'saved' } as const,
    { tab: 'game' } as const,
    { tab: 'progress' } as const,
  ];

  for (const route of routes) {
    const hash = buildAppHash(route);
    assert.deepEqual(parseAppHash(hash), route);
  }
});
