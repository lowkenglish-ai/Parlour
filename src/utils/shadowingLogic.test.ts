import test from 'node:test';
import assert from 'node:assert/strict';
import { GUIDED_SHADOWING_DRILLS } from '../data/shadowing';
import { ENGLISH_PHONEMES } from '../data/phonetics';
import { PHRASAL_VERBS } from '../data/phrasalVerbs';
import {
  alignSpokenWords,
  buildShadowingCatalog,
  computeShadowingStats,
  filterShadowingDrills,
  findMatchingPhonemeId,
  getShadowingBand,
  pickSupportedRecorderMimeType,
} from './shadowingLogic';

test('GUIDED_SHADOWING_DRILLS has 60 unique American English drills with IPA, rhythm tips, and slotKeys', () => {
  assert.equal(GUIDED_SHADOWING_DRILLS.length, 60);
  const ids = new Set(GUIDED_SHADOWING_DRILLS.map((d) => d.id));
  const slotKeys = new Set(GUIDED_SHADOWING_DRILLS.map((d) => d.slotKey));
  assert.equal(ids.size, 60);
  assert.equal(slotKeys.size, 60);
  for (const drill of GUIDED_SHADOWING_DRILLS) {
    assert.ok(drill.text.length > 10, `Drill ${drill.id} has empty text`);
    assert.ok(drill.translation.length > 5, `Drill ${drill.id} has empty Spanish translation`);
    assert.ok(drill.ipa.startsWith('/') && drill.ipa.endsWith('/'), `Drill ${drill.id} has invalid IPA`);
    assert.ok(drill.rhythmTip.length > 15, `Drill ${drill.id} missing rhythmTip`);
    assert.ok(drill.focusPhonemes.length >= 2, `Drill ${drill.id} needs focusPhonemes`);
    assert.equal(drill.slotKey, `shadowing:${drill.id}`);
  }
});

test('buildShadowingCatalog combines guided drills and phrasal verbs with proper audio slotKeys', () => {
  const catalog = buildShadowingCatalog(PHRASAL_VERBS);
  const guided = catalog.filter((d) => d.source === 'guided');
  const phrasal = catalog.filter((d) => d.source === 'phrasal');

  assert.equal(guided.length, 60);
  assert.equal(phrasal.length, PHRASAL_VERBS.length);
  assert.equal(catalog.length, 60 + PHRASAL_VERBS.length);

  assert.equal(phrasal[0].slotKey, `phrasal-example:${PHRASAL_VERBS[0].id}`);
});

test('filterShadowingDrills filters by source, CEFR level, and diacritic-insensitive query', () => {
  const catalog = buildShadowingCatalog(PHRASAL_VERBS);
  const b1Guided = filterShadowingDrills(catalog, {
    source: 'guided',
    level: 'B1',
    query: '',
  });
  assert.ok(b1Guided.length >= 2);
  assert.ok(b1Guided.every((d) => d.source === 'guided' && d.level === 'B1'));

  const waterSearch = filterShadowingDrills(catalog, {
    source: 'guided',
    level: 'all',
    query: 'botella',
  });
  assert.equal(waterSearch.length, 1);
  assert.equal(waterSearch[0].id, 'sh-coffee-water');
});

test('alignSpokenWords accurately scores exact matches, near matches, and missing words', () => {
  const exact = alignSpokenWords(
    'Could I get a bottle of water, please?',
    'Could I get a bottle of water please',
  );
  assert.equal(exact.accuracyPct, 100);
  assert.ok(exact.words.every((w) => w.status === 'clear'));

  const partial = alignSpokenWords(
    'I think the meeting starts at three thirty.',
    'I sink the meeting start at three',
  );
  assert.equal(partial.words[0].status, 'clear'); // I
  assert.equal(partial.words[1].status, 'needs_work'); // think vs sink
  assert.equal(partial.words[2].status, 'clear'); // the
  assert.equal(partial.words[4].status, 'needs_work'); // starts vs start
  assert.equal(partial.words[7].status, 'missing'); // thirty
  assert.ok(partial.accuracyPct > 50 && partial.accuracyPct < 90);
});

test('findMatchingPhonemeId resolves direct IPA symbols and American English variants to ENGLISH_PHONEMES', () => {
  const symbolFor = (input: string) => {
    const id = findMatchingPhonemeId(input, ENGLISH_PHONEMES);
    return ENGLISH_PHONEMES.find((p) => p.id === id)?.symbol ?? null;
  };
  assert.equal(symbolFor('/θ/'), 'θ');
  assert.equal(symbolFor('ɪ'), 'ɪ');
  assert.equal(symbolFor('ɜːr'), 'ɜːr');
  assert.equal(symbolFor('ɜː'), 'ɜːr');
  assert.equal(symbolFor('ɹ'), 'r');
  assert.equal(symbolFor('oʊ'), 'oʊ');
  assert.equal(symbolFor('əʊ'), 'oʊ');
  assert.equal(symbolFor('ɛ'), 'e');
});

test('computeShadowingStats and getShadowingBand summarize history cleanly', () => {
  const stats = computeShadowingStats([
    {
      id: '1',
      drillId: 'sh-coffee-water',
      drillTitle: 'Agua',
      targetText: 'Could I get a bottle of water, please?',
      overallScore: 76,
      pronunciationScore: 74,
      rhythmScore: 78,
      accuracyScore: 80,
      createdAt: '2026-12-01T10:00:00Z',
    },
    {
      id: '2',
      drillId: 'sh-coffee-water',
      drillTitle: 'Agua',
      targetText: 'Could I get a bottle of water, please?',
      overallScore: 91,
      pronunciationScore: 90,
      rhythmScore: 92,
      accuracyScore: 94,
      createdAt: '2026-12-01T10:05:00Z',
    },
    {
      id: '3',
      drillId: 'sh-three-thirty',
      drillTitle: 'Three thirty',
      targetText: 'I think the meeting starts at three thirty.',
      overallScore: 67,
      pronunciationScore: 65,
      rhythmScore: 70,
      accuracyScore: 66,
      createdAt: '2026-12-01T10:10:00Z',
    },
  ]);

  assert.equal(stats.totalAttempts, 3);
  assert.equal(stats.uniqueDrillsCompleted, 2);
  assert.equal(stats.averageScore, 78);
  assert.equal(stats.bestScoreByDrill['sh-coffee-water'], 91);
  assert.equal(stats.bestScoreByDrill['sh-three-thirty'], 67);

  assert.equal(getShadowingBand(92).label, 'Excelente');
  assert.equal(getShadowingBand(78).label, 'Muy bien');
  assert.equal(getShadowingBand(60).label, 'Buen avance');
  assert.equal(getShadowingBand(40).label, 'Sigue practicando');
});

test('pickSupportedRecorderMimeType prefers webm/opus and falls back cleanly', () => {
  assert.equal(
    pickSupportedRecorderMimeType((m) => m === 'audio/webm;codecs=opus'),
    'audio/webm;codecs=opus',
  );
  assert.equal(
    pickSupportedRecorderMimeType((m) => m === 'audio/mp4'),
    'audio/mp4',
  );
  assert.equal(pickSupportedRecorderMimeType(() => false), '');
});
