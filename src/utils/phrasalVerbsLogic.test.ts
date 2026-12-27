import test from 'node:test';
import assert from 'node:assert/strict';
import { PHRASAL_VERBS } from '../data/phrasalVerbs';
import {
  collectPhrasalAudioStatus,
  computePhrasalVerbStats,
  filterPhrasalVerbs,
  mergePhrasalVerbCatalog,
  toggleIdInList,
} from './phrasalVerbsLogic';
import {
  ANY_VOICE_SCOPE,
  buildManualAudioRecordKey,
  buildPhrasalExampleSlot,
  buildPhrasalVerbSlot,
} from './manualAudioStore';
import type { ManualAudioMeta } from '../types/language';

test('PHRASAL_VERBS catalog has 180 unique IDs, unique verbs, complete Spanish meanings, IPA, and examples', () => {
  assert.equal(PHRASAL_VERBS.length, 180, 'Expected 180 curated phrasal verbs');
  const seen = new Set<string>();
  const seenVerbs = new Set<string>();
  for (const pv of PHRASAL_VERBS) {
    assert.ok(!seen.has(pv.id), `Duplicate phrasal verb ID: ${pv.id}`);
    seen.add(pv.id);
    const normVerb = pv.verb.trim().toLowerCase();
    assert.ok(!seenVerbs.has(normVerb), `Duplicate phrasal verb: ${pv.verb}`);
    seenVerbs.add(normVerb);
    assert.ok(pv.verb.trim().includes(' '), `Expected multi-word phrasal verb: ${pv.verb}`);
    assert.ok(pv.ipa.startsWith('/') && pv.ipa.endsWith('/'), `Invalid IPA for ${pv.verb}`);
    assert.ok(pv.meaningEs.trim().length > 0);
    assert.ok(pv.exampleEn.trim().length > 0);
    assert.ok(pv.exampleEs.trim().length > 0);
    assert.ok(pv.tipEs.trim().length > 0);
  }
});

test('filterPhrasalVerbs filters accurately by category, CEFR level, mastery status, and diacritic-insensitive search', () => {
  const mastered = new Set<string>(['pv-figure-out', 'pv-catch-up']);

  const workB1 = filterPhrasalVerbs(PHRASAL_VERBS, {
    category: 'Trabajo',
    level: 'B1',
    status: 'all',
    query: '',
    masteredIds: mastered,
  });
  assert.ok(workB1.length > 0);
  assert.ok(workB1.every((item) => item.category === 'Trabajo' && item.level === 'B1'));

  const onlyMastered = filterPhrasalVerbs(PHRASAL_VERBS, {
    category: 'all',
    level: 'all',
    status: 'mastered',
    query: '',
    masteredIds: mastered,
  });
  assert.deepEqual(
    onlyMastered.map((i) => i.id).sort(),
    ['pv-catch-up', 'pv-figure-out'],
  );

  // Diacritic-insensitive Spanish query: "dia" matches "ponerse al día"
  const spanishSearch = filterPhrasalVerbs(PHRASAL_VERBS, {
    category: 'all',
    level: 'all',
    status: 'all',
    query: 'ponerse al dia',
    masteredIds: mastered,
  });
  assert.ok(spanishSearch.some((i) => i.id === 'pv-catch-up'));

  // English phrasal verb search
  const verbSearch = filterPhrasalVerbs(PHRASAL_VERBS, {
    category: 'all',
    level: 'all',
    status: 'all',
    query: 'run out of',
    masteredIds: mastered,
  });
  assert.equal(verbSearch.length, 1);
  assert.equal(verbSearch[0].id, 'pv-run-out-of');

  // Missing-audio filter narrows strictly to verbs without full audio coverage
  const missingIds = new Set<string>(['pv-put-away', 'pv-reach-out', 'pv-pull-up']);
  const missingOnly = filterPhrasalVerbs(PHRASAL_VERBS, {
    category: 'all',
    level: 'all',
    status: 'all',
    query: '',
    masteredIds: mastered,
    onlyMissingAudio: true,
    missingAudioIds: missingIds,
  });
  assert.deepEqual(
    missingOnly.map((i) => i.id).sort(),
    ['pv-pull-up', 'pv-put-away', 'pv-reach-out'],
  );
});

test('computePhrasalVerbStats and toggleIdInList track mastery cleanly', () => {
  let ids: string[] = [];
  ids = toggleIdInList(ids, 'pv-wake-up');
  ids = toggleIdInList(ids, 'pv-check-in');
  assert.deepEqual(ids, ['pv-wake-up', 'pv-check-in']);

  const stats = computePhrasalVerbStats(PHRASAL_VERBS, new Set(ids));
  assert.equal(stats.total, PHRASAL_VERBS.length);
  assert.equal(stats.mastered, 2);
  assert.equal(stats.learning, PHRASAL_VERBS.length - 2);
  assert.equal(
    stats.byCategory.Cotidiano +
      stats.byCategory.Trabajo +
      stats.byCategory.Social +
      stats.byCategory.Viajes,
    PHRASAL_VERBS.length,
  );

  ids = toggleIdInList(ids, 'pv-wake-up');
  assert.deepEqual(ids, ['pv-check-in']);
});

test('mergePhrasalVerbCatalog places cloud-published items first and deduplicates by verb or ID', () => {
  const cloud = [
    {
      id: 'pv-cloud-chip-in',
      verb: 'chip in',
      ipa: '/tʃɪp ɪn/',
      meaningEs: 'aportar dinero o ayudar entre varios',
      category: 'Social' as const,
      level: 'B1' as const,
      structure: 'Inseparable' as const,
      exampleEn: 'Everyone chipped in ten dollars for the birthday cake.',
      exampleEs: 'Todos aportaron diez dólares para el pastel de cumpleaños.',
      tipEs: 'Muy común en inglés americano para dividir gastos o tareas.',
      updatedAt: '2026-11-26T12:00:00.000Z',
    },
    {
      id: 'pv-cloud-wake-up-custom',
      verb: 'Wake Up',
      ipa: '/weɪk ʌp/',
      meaningEs: 'despertarse (versión personalizada)',
      category: 'Cotidiano' as const,
      level: 'A1' as const,
      structure: 'Separable' as const,
      exampleEn: 'I wake up early every day.',
      exampleEs: 'Me despierto temprano todos los días.',
      tipEs: '',
      updatedAt: '2026-11-26T12:10:00.000Z',
    },
  ];

  const merged = mergePhrasalVerbCatalog(cloud, PHRASAL_VERBS);
  assert.equal(merged[0].id, 'pv-cloud-wake-up-custom');
  assert.equal(merged[0].source, 'cloud');
  assert.equal(merged[1].id, 'pv-cloud-chip-in');
  assert.equal(merged[1].source, 'cloud');
  // Deduplicated built-in "wake up" so total is built-in count + 1 net new
  assert.equal(merged.length, PHRASAL_VERBS.length + 1);
  assert.equal(
    merged.filter((item) => item.verb.toLowerCase() === 'wake up').length,
    1,
  );
});

test('collectPhrasalAudioStatus separates phrasal verbs missing verb, example, or both clips', () => {
  const sample = PHRASAL_VERBS.slice(-3); // 3 verbs -> 6 total clips
  const makeMeta = (slotKey: string, category: 'phrasal-verb' | 'phrasal-example'): ManualAudioMeta => ({
    key: buildManualAudioRecordKey(slotKey, ANY_VOICE_SCOPE),
    slotKey,
    voiceScope: ANY_VOICE_SCOPE,
    category,
    label: slotKey,
    fileName: 'clip.mp3',
    mimeType: 'audio/mpeg',
    sizeBytes: 12000,
    updatedAt: '2026-12-14T00:00:00.000Z',
    storage: 'cloud',
  });

  // sample[0]: both present; sample[1]: only verb present; sample[2]: both missing
  const v0 = buildPhrasalVerbSlot(sample[0].id);
  const e0 = buildPhrasalExampleSlot(sample[0].id);
  const v1 = buildPhrasalVerbSlot(sample[1].id);
  const index: Record<string, ManualAudioMeta> = {
    [buildManualAudioRecordKey(v0, ANY_VOICE_SCOPE)]: makeMeta(v0, 'phrasal-verb'),
    [buildManualAudioRecordKey(e0, ANY_VOICE_SCOPE)]: makeMeta(e0, 'phrasal-example'),
    [buildManualAudioRecordKey(v1, ANY_VOICE_SCOPE)]: makeMeta(v1, 'phrasal-verb'),
  };

  const summary = collectPhrasalAudioStatus(sample, index, 'Kore');
  assert.equal(summary.totalClips, 6);
  assert.equal(summary.coveredClips, 3);
  assert.equal(summary.missingClips, 3);
  assert.deepEqual(
    summary.missingRows.map((r) => [r.item.id, r.hasVerbAudio, r.hasExampleAudio, r.missingCount]),
    [
      [sample[1].id, true, false, 1],
      [sample[2].id, false, false, 2],
    ],
  );
});

