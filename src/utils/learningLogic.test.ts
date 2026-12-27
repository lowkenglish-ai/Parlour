import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildDailyPracticeSeries,
  buildPartnerSystemInstruction,
  calculateAudioRms,
  calculatePracticeStats,
  computeConsecutiveDayStreak,
  evaluateGoalMatches,
  filterPhonemes,
  filterPhrases,
  float32ToPcm16Base64,
  formatDurationClock,
  getSupportLanguageName,
  pcm16Base64ToFloat32,
  togglePhraseMastery,
  upsertPhrase,
} from './learningLogic';
import { LANGUAGE_BY_CODE, LANGUAGES, SCENARIOS, SEED_PHRASES, SEED_SESSIONS } from '../data/curriculum';
import { ENGLISH_PHONEMES } from '../data/phonetics';

test('PCM16 base64 round-trip preserves waveform within 16-bit quantization tolerance', () => {
  const original = new Float32Array([0, 0.5, -0.5, 0.95, -0.95, 0.125]);
  const encoded = float32ToPcm16Base64(original);
  const decoded = pcm16Base64ToFloat32(encoded);

  assert.equal(decoded.length, original.length);
  for (let i = 0; i < original.length; i += 1) {
    assert.ok(
      Math.abs(decoded[i] - original[i]) < 0.001,
      `sample ${i}: expected ~${original[i]}, got ${decoded[i]}`,
    );
  }
});

test('calculateAudioRms computes bounded RMS amplitude', () => {
  assert.equal(calculateAudioRms(new Float32Array([])), 0);
  assert.equal(calculateAudioRms(new Float32Array([0, 0, 0])), 0);
  const half = calculateAudioRms(new Float32Array([0.5, -0.5, 0.5, -0.5]));
  assert.ok(Math.abs(half - 0.5) < 0.0001);
});

test('buildPartnerSystemInstruction embeds language, CEFR level, persona, and US/UK accent for English-only and Spanish-only modes', () => {
  assert.deepEqual(
    LANGUAGES.map((l) => l.code),
    ['en', 'es'],
  );

  const promptEnUs = buildPartnerSystemInstruction({
    language: LANGUAGE_BY_CODE.en,
    level: 'B1',
    scenario: SCENARIOS[0],
    correctionMode: 'gentle',
    voiceName: 'Kore',
  });
  assert.match(promptEnUs, /Maya/);
  assert.match(promptEnUs, /English/);
  assert.match(promptEnUs, /American English/i);
  assert.match(promptEnUs, /Spanish clarification/);

  const promptEnUk = buildPartnerSystemInstruction({
    language: LANGUAGE_BY_CODE.en,
    level: 'A2',
    scenario: SCENARIOS[0],
    correctionMode: 'detailed',
    voiceName: 'KoreUK',
  });
  assert.match(promptEnUk, /British English/i);
  assert.match(promptEnUk, /Spanish clarification/);

  const promptEs = buildPartnerSystemInstruction({
    language: LANGUAGE_BY_CODE.es,
    level: 'B1',
    scenario: SCENARIOS[0],
    correctionMode: 'gentle',
  });

  assert.match(promptEs, /Lucía/);
  assert.match(promptEs, /Spanish/);
  assert.match(promptEs, /B1/);
  assert.match(promptEs, /Barista/);
  assert.match(promptEs, /gently recast/i);
  assert.match(promptEs, /English clarification/);
  assert.doesNotMatch(promptEs, /American English|British English/i);

  assert.equal(getSupportLanguageName('en'), 'Spanish');
  assert.equal(getSupportLanguageName('es'), 'English');
});

test('evaluateGoalMatches tracks scenario goals cumulatively from learner turns in Spanish and English', () => {
  const cafe = SCENARIOS[0];
  const matchedEs = evaluateGoalMatches(cafe, [
    'Hola, quiero un café con leche de avena por favor.',
    '¿Me puedes traer la cuenta?',
  ]);
  assert.deepEqual(matchedEs, ['cafe-1', 'cafe-3']);

  const matchedEn = evaluateGoalMatches(cafe, [
    'Hi, could I get an oat milk latte and a fresh croissant?',
    'May I pay by card?',
  ]);
  assert.deepEqual(matchedEn, ['cafe-1', 'cafe-2', 'cafe-3']);
});

test('first-greetings-a1 scenario supports A1 beginner introductions and goal matching', () => {
  const beginner = SCENARIOS.find((s) => s.id === 'first-greetings-a1');
  assert.ok(beginner, 'first-greetings-a1 scenario should exist');
  assert.equal(beginner.recommendedLevel, 'A1');
  assert.equal(beginner.voiceName, 'Kore');
  assert.ok(beginner.openingLines.en.text.length > 0);
  assert.ok(beginner.openingLines.es.text.length > 0);

  const matched = evaluateGoalMatches(beginner, [
    'Hello! My name is Carlos.',
    'I am from Colombia and I live in Bogota.',
    'I like music and coffee.',
  ]);
  assert.deepEqual(matched, ['a1-1', 'a1-2', 'a1-3']);
});

test('upsertPhrase deduplicates case-insensitively and updates existing phrase metadata', () => {
  const initial = upsertPhrase([], {
    language: 'es',
    term: 'La cuenta, por favor',
    translation: 'The bill, please',
    example: 'Disculpa, ¿me traes la cuenta, por favor?',
    contextTitle: 'Cafe',
  });
  assert.equal(initial.length, 1);

  const updated = upsertPhrase(initial, {
    language: 'es',
    term: 'la cuenta, por favor',
    translation: 'The check, please',
    example: '¿Nos trae la cuenta, por favor?',
    contextTitle: 'Bistro',
  });
  assert.equal(updated.length, 1);
  assert.equal(updated[0].translation, 'The check, please');
  assert.equal(updated[0].contextTitle, 'Bistro');
});

test('togglePhraseMastery and filterPhrases work together cleanly', () => {
  const toggled = togglePhraseMastery(SEED_PHRASES, 'seed-es-2');
  const masteredEs = filterPhrases(toggled, {
    language: 'es',
    status: 'mastered',
    query: '',
  });
  assert.equal(masteredEs.length, 2);

  const searchHit = filterPhrases(toggled, {
    language: 'all',
    status: 'all',
    query: 'croissant',
  });
  assert.equal(searchHit.length, 0);

  const searchHit2 = filterPhrases(toggled, {
    language: 'all',
    status: 'all',
    query: 'recom',
  });
  assert.ok(searchHit2.length >= 2);
});

test('computeConsecutiveDayStreak counts contiguous days including yesterday grace', () => {
  const days = new Set(['2026-11-22', '2026-11-21', '2026-11-20', '2026-11-18']);
  assert.equal(computeConsecutiveDayStreak(days, '2026-11-23'), 3);
  assert.equal(computeConsecutiveDayStreak(days, '2026-11-22'), 3);
  assert.equal(computeConsecutiveDayStreak(days, '2026-11-25'), 0);
});

test('calculatePracticeStats aggregates minutes, mastered counts, and language breakdown', () => {
  const stats = calculatePracticeStats(SEED_SESSIONS, SEED_PHRASES, new Date().toISOString());
  assert.equal(stats.sessionCount, 2);
  assert.equal(stats.totalMinutes, 12);
  assert.equal(stats.totalLearnerTurns, 16);
  assert.equal(stats.masteredPhrases, 3);
  assert.equal(stats.streakDays, 2);
  assert.equal(stats.minutesByLanguage[0].language, 'en');
});

test('formatDurationClock formats mm:ss accurately', () => {
  assert.equal(formatDurationClock(0), '00:00');
  assert.equal(formatDurationClock(65), '01:05');
  assert.equal(formatDurationClock(605), '10:05');
});

test('ENGLISH_PHONEMES contains all 44 unique English IPA sounds with complete Spanish guides', () => {
  assert.equal(ENGLISH_PHONEMES.length, 44);
  const vowels = ENGLISH_PHONEMES.filter((p) => p.category === 'vowels');
  const diphthongs = ENGLISH_PHONEMES.filter((p) => p.category === 'diphthongs');
  const consonants = ENGLISH_PHONEMES.filter((p) => p.category === 'consonants');
  assert.equal(vowels.length, 12);
  assert.equal(diphthongs.length, 8);
  assert.equal(consonants.length, 24);

  const ids = new Set(ENGLISH_PHONEMES.map((p) => p.id));
  const symbols = new Set(ENGLISH_PHONEMES.map((p) => p.symbol));
  assert.equal(ids.size, 44);
  assert.equal(symbols.size, 44);

  for (const phoneme of ENGLISH_PHONEMES) {
    assert.ok(phoneme.spanishGuide.trim().length > 0, `Missing spanishGuide for ${phoneme.id}`);
    assert.ok(phoneme.mouthPosition.trim().length > 10, `Missing mouthPosition for ${phoneme.id}`);
    assert.ok(
      phoneme.spanishSpeakerTip.trim().length > 10,
      `Missing spanishSpeakerTip for ${phoneme.id}`,
    );
    assert.ok(phoneme.examples.length >= 3, `Expected at least 3 examples for ${phoneme.id}`);
    const exampleTongues = new Set<string>();
    for (const ex of phoneme.examples) {
      assert.ok(
        ex.tonguePosition.trim().length > 20,
        `Missing or too short tonguePosition for ${phoneme.id}:${ex.word}`,
      );
      exampleTongues.add(ex.tonguePosition.trim());
    }
    assert.equal(
      exampleTongues.size,
      phoneme.examples.length,
      `Expected distinct tonguePosition per example word in ${phoneme.id}`,
    );
    if (phoneme.minimalPair) {
      assert.ok(
        phoneme.minimalPair.tonguePositionA.trim().length > 15,
        `Missing minimalPair tonguePositionA for ${phoneme.id}`,
      );
      assert.ok(
        phoneme.minimalPair.tonguePositionB.trim().length > 15,
        `Missing minimalPair tonguePositionB for ${phoneme.id}`,
      );
      assert.notEqual(
        phoneme.minimalPair.tonguePositionA.trim(),
        phoneme.minimalPair.tonguePositionB.trim(),
        `Expected contrasting tongue positions in minimalPair for ${phoneme.id}`,
      );
    }
    assert.ok(phoneme.spokenDrill.trim().length > 0, `Missing spokenDrill for ${phoneme.id}`);
  }
});

test('filterPhonemes filters accurately by category and search query', () => {
  assert.equal(filterPhonemes(ENGLISH_PHONEMES, { category: 'vowels', query: '' }).length, 12);
  assert.equal(filterPhonemes(ENGLISH_PHONEMES, { category: 'diphthongs', query: '' }).length, 8);
  assert.equal(filterPhonemes(ENGLISH_PHONEMES, { category: 'consonants', query: '' }).length, 24);

  const theta = filterPhonemes(ENGLISH_PHONEMES, { category: 'all', query: 'θ' });
  assert.ok(theta.some((p) => p.symbol === 'θ'));
  assert.equal(theta[0].symbol, 'θ');

  const sheepMatch = filterPhonemes(ENGLISH_PHONEMES, { category: 'all', query: 'sheep' });
  assert.ok(sheepMatch.some((p) => p.symbol === 'iː'));

  const thMatches = filterPhonemes(ENGLISH_PHONEMES, { category: 'consonants', query: 'th' });
  assert.ok(thMatches.some((p) => p.symbol === 'θ'));
  assert.ok(thMatches.some((p) => p.symbol === 'ð'));
});

test('buildDailyPracticeSeries aggregates daily minutes, cumulative totals, and streak continuity', () => {
  const mkSession = (id: string, dateIso: string, durationSeconds: number) => ({
    id,
    dateIso,
    language: 'en' as const,
    level: 'B1' as const,
    scenarioTitle: 'Café',
    durationSeconds,
    learnerTurns: 5,
    goalsCompleted: 2,
    goalsTotal: 3,
    reviewSummary: 'Buen progreso',
    takeaways: [],
  });

  // 5-day window ending 2026-11-24 => 20, 21, 22, 23, 24
  // Include a session on Nov 19 (pre-window) to verify streak carries into Nov 20
  const sessions = [
    mkSession('s0', '2026-11-19T10:00:00.000Z', 300),
    mkSession('s1', '2026-11-20T09:00:00.000Z', 180),
    mkSession('s2', '2026-11-20T18:00:00.000Z', 240), // same day -> 7 min total, 2 sessions
    // Nov 21 missed -> streak resets to 0
    mkSession('s3', '2026-11-22T12:00:00.000Z', 300), // 5 min, streak 1
    mkSession('s4', '2026-11-23T12:00:00.000Z', 360), // 6 min, streak 2
    mkSession('s5', '2026-11-24T12:00:00.000Z', 420), // 7 min, streak 3
  ];

  const series = buildDailyPracticeSeries(sessions, 5, '2026-11-24T15:00:00.000Z');
  assert.equal(series.points.length, 5);
  assert.equal(series.activeDays, 4);
  assert.equal(series.totalWindowMinutes, 25);
  assert.equal(series.bestStreakInWindow, 3);

  // Nov 20 carries streak from Nov 19 -> streakDay 2, 7 min, 2 sessions
  assert.equal(series.points[0].dateYmd, '2026-11-20');
  assert.equal(series.points[0].minutes, 7);
  assert.equal(series.points[0].sessions, 2);
  assert.equal(series.points[0].streakDay, 2);
  assert.equal(series.points[0].cumulativeMinutes, 7);

  // Nov 21 missed -> 0 min, streak resets to 0
  assert.equal(series.points[1].minutes, 0);
  assert.equal(series.points[1].streakDay, 0);
  assert.equal(series.points[1].cumulativeMinutes, 7);

  // Nov 24 -> 7 min, cumulative 25, streak 3
  assert.equal(series.points[4].dateYmd, '2026-11-24');
  assert.equal(series.points[4].shortLabel, '24 nov');
  assert.equal(series.points[4].minutes, 7);
  assert.equal(series.points[4].cumulativeMinutes, 25);
  assert.equal(series.points[4].streakDay, 3);

  // Empty sessions produce zeroed window cleanly
  const empty = buildDailyPracticeSeries([], 7, '2026-11-24T15:00:00.000Z');
  assert.equal(empty.points.length, 7);
  assert.equal(empty.activeDays, 0);
  assert.equal(empty.totalWindowMinutes, 0);
});

