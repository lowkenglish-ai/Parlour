import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ADMIN_EMAIL,
  ANY_VOICE_SCOPE,
  MAX_MANUAL_AUDIO_BYTES,
  MAX_SHARED_CLOUD_AUDIO_BYTES,
  buildManualAudioRecordKey,
  buildPhonemeDrillSlot,
  buildPhonemePairSlot,
  buildPhonemeWordSlot,
  buildScenarioLineSlot,
  buildScenarioOpeningSlot,
  formatAudioDuration,
  formatFileSize,
  isAdminEmailUser,
  mergeAudioMetaIndexes,
  mergeVoiceLists,
  resolveManualClipMeta,
  toCloudClipDocId,
  validateAudioFile,
  validateSharedCloudAudioFile,
} from './manualAudioStore';
import type { ManualAudioMeta, VoiceProfile } from '../types/language';

test('manual audio slot builders produce deterministic, collision-free slot keys', () => {
  assert.equal(buildPhonemeDrillSlot('vowel-i-long'), 'phoneme-drill:vowel-i-long');
  assert.equal(buildPhonemeWordSlot('vowel-i-long', '  Sheep '), 'phoneme-word:vowel-i-long:sheep');
  assert.equal(buildPhonemePairSlot('vowel-i-long'), 'phoneme-pair:vowel-i-long');
  assert.equal(buildScenarioOpeningSlot('morning-cafe', 'en'), 'scenario-opening:morning-cafe:en');
  assert.equal(buildScenarioOpeningSlot('morning-cafe', 'es'), 'scenario-opening:morning-cafe:es');

  const lineA = buildScenarioLineSlot('morning-cafe', 'en', '  Good morning!  ');
  const lineB = buildScenarioLineSlot('morning-cafe', 'en', 'good morning!');
  const lineC = buildScenarioLineSlot('morning-cafe', 'es', 'good morning!');
  assert.equal(lineA, lineB);
  assert.notEqual(lineA, lineC);
});

test('toCloudClipDocId generates valid Firestore IDs strictly matching ^[a-zA-Z0-9_-]{1,128}$', () => {
  const idPattern = /^[a-zA-Z0-9_-]{1,128}$/;
  const idA = toCloudClipDocId('phoneme-word:vowel-i-long:sheep', ANY_VOICE_SCOPE);
  const idB = toCloudClipDocId('phoneme-word:vowel-i-long:sheep', 'KoreUK');
  const idLong = toCloudClipDocId(`scenario-line:${'a'.repeat(200)}:en:xyz`, 'custom-voice-1234567890');

  assert.match(idA, idPattern);
  assert.match(idB, idPattern);
  assert.match(idLong, idPattern);
  assert.notEqual(idA, idB);
});

test('validateAudioFile accepts MP3/WAV/M4A/OGG within 10MB and rejects empty, oversized, or non-audio files', () => {
  assert.deepEqual(
    validateAudioFile({ name: 'sheep.mp3', type: 'audio/mpeg', size: 120_000 }),
    { ok: true },
  );
  assert.deepEqual(
    validateAudioFile({ name: 'greeting.WAV', type: '', size: 512_000 }),
    { ok: true },
  );
  assert.deepEqual(
    validateAudioFile({ name: 'voice.m4a', type: 'audio/mp4', size: 1_500_000 }),
    { ok: true },
  );

  const emptyResult = validateAudioFile({ name: 'empty.mp3', type: 'audio/mpeg', size: 0 });
  assert.equal(emptyResult.ok, false);

  const bigResult = validateAudioFile({
    name: 'huge.wav',
    type: 'audio/wav',
    size: MAX_MANUAL_AUDIO_BYTES + 1,
  });
  assert.equal(bigResult.ok, false);

  const wrongType = validateAudioFile({
    name: 'notes.pdf',
    type: 'application/pdf',
    size: 5000,
  });
  assert.equal(wrongType.ok, false);
});

test('validateSharedCloudAudioFile enforces 550 KB cloud cap for Firestore Base64 safety', () => {
  assert.deepEqual(
    validateSharedCloudAudioFile({
      name: 'ok.mp3',
      type: 'audio/mpeg',
      size: MAX_SHARED_CLOUD_AUDIO_BYTES,
    }),
    { ok: true },
  );

  const tooBig = validateSharedCloudAudioFile({
    name: 'large.wav',
    type: 'audio/wav',
    size: MAX_SHARED_CLOUD_AUDIO_BYTES + 1,
  });
  assert.equal(tooBig.ok, false);
  if (!tooBig.ok) {
    assert.match(tooBig.error, /550 KB/);
  }
});

test('isAdminEmailUser strictly requires verified email matching ADMIN_EMAIL', () => {
  assert.equal(ADMIN_EMAIL, 'lowkenglish@gmail.com');
  assert.equal(isAdminEmailUser({ email: ADMIN_EMAIL, emailVerified: true }), true);
  assert.equal(isAdminEmailUser({ email: ADMIN_EMAIL.toUpperCase(), emailVerified: true }), true);
  assert.equal(isAdminEmailUser({ email: ADMIN_EMAIL, emailVerified: false }), false);
  assert.equal(isAdminEmailUser({ email: 'juangabrielrozas5@gmail.com', emailVerified: true }), false);
  assert.equal(isAdminEmailUser({ email: 'student@example.com', emailVerified: true }), false);
  assert.equal(isAdminEmailUser(null), false);
});

test('mergeAudioMetaIndexes lets local overrides win on this device while preserving cloud entries', () => {
  const slotA = buildPhonemeDrillSlot('vowel-i-long');
  const slotB = buildPhonemeDrillSlot('vowel-i-short');
  const keyA = buildManualAudioRecordKey(slotA, ANY_VOICE_SCOPE);
  const keyB = buildManualAudioRecordKey(slotB, ANY_VOICE_SCOPE);

  const cloudA: ManualAudioMeta = {
    key: keyA,
    slotKey: slotA,
    voiceScope: ANY_VOICE_SCOPE,
    category: 'phoneme-drill',
    label: 'Cloud A',
    fileName: 'cloud-a.mp3',
    mimeType: 'audio/mpeg',
    sizeBytes: 15000,
    updatedAt: '2026-11-24T00:00:00.000Z',
    cloudDocId: 'clip-a',
  };
  const cloudB: ManualAudioMeta = {
    ...cloudA,
    key: keyB,
    slotKey: slotB,
    label: 'Cloud B',
    fileName: 'cloud-b.mp3',
    cloudDocId: 'clip-b',
  };
  const localA: ManualAudioMeta = {
    ...cloudA,
    fileName: 'local-a.mp3',
    cloudDocId: undefined,
  };

  const bundledB: ManualAudioMeta = {
    ...cloudB,
    fileName: 'bundled-b.mp3',
    cloudDocId: undefined,
    staticUrl: '/audio/phrasal/bundled-b.mp3',
  };
  const slotC = buildPhonemeDrillSlot('vowel-u-long');
  const keyC = buildManualAudioRecordKey(slotC, ANY_VOICE_SCOPE);
  const bundledC: ManualAudioMeta = {
    ...bundledB,
    key: keyC,
    slotKey: slotC,
    fileName: 'bundled-c.mp3',
    staticUrl: '/audio/phrasal/bundled-c.mp3',
  };

  const merged = mergeAudioMetaIndexes(
    { [keyA]: cloudA, [keyB]: cloudB },
    { [keyA]: localA },
    { [keyB]: bundledB, [keyC]: bundledC },
  );
  assert.equal(merged[keyA].fileName, 'local-a.mp3');
  assert.equal(merged[keyA].storage, 'local');
  assert.equal(merged[keyB].fileName, 'cloud-b.mp3');
  assert.equal(merged[keyB].storage, 'cloud');
  assert.equal(merged[keyC].fileName, 'bundled-c.mp3');
  assert.equal(merged[keyC].staticUrl, '/audio/phrasal/bundled-c.mp3');
  assert.equal(merged[keyC].storage, 'cloud');
});

test('mergeVoiceLists keeps built-in first, then shared cloud voices, then deduplicated local voices', () => {
  const makeVoice = (id: string, label: string): VoiceProfile => ({
    id,
    apiVoiceName: 'Kore',
    language: 'en',
    accent: 'en-US',
    engineMode: 'hybrid',
    label,
    shortLabel: label,
    description: label,
    tone: 'female',
    stylePrompt: 'Clear voice',
  });

  const merged = mergeVoiceLists(
    [makeVoice('Kore', 'Kore US')],
    [makeVoice('shared-uk', 'Clara UK')],
    [makeVoice('shared-uk', 'Duplicate'), makeVoice('local-mx', 'Mateo MX')],
  );

  assert.deepEqual(
    merged.map((v) => `${v.id}:${v.source ?? 'builtin'}`),
    ['Kore:builtin', 'shared-uk:shared', 'local-mx:local'],
  );
});

test('resolveManualClipMeta prioritizes voice-specific clips over shared any-voice clips', () => {
  const slot = buildPhonemeDrillSlot('vowel-i-long');
  const sharedKey = buildManualAudioRecordKey(slot, ANY_VOICE_SCOPE);
  const ukKey = buildManualAudioRecordKey(slot, 'KoreUK');

  const sharedMeta: ManualAudioMeta = {
    key: sharedKey,
    slotKey: slot,
    voiceScope: ANY_VOICE_SCOPE,
    category: 'phoneme-drill',
    label: 'Shared clip',
    fileName: 'shared.mp3',
    mimeType: 'audio/mpeg',
    sizeBytes: 12000,
    durationSeconds: 1.5,
    updatedAt: '2026-11-24T00:00:00.000Z',
  };

  const ukMeta: ManualAudioMeta = {
    ...sharedMeta,
    key: ukKey,
    voiceScope: 'KoreUK',
    fileName: 'uk.wav',
    durationSeconds: 2.1,
  };

  const index = { [sharedKey]: sharedMeta, [ukKey]: ukMeta };

  assert.equal(resolveManualClipMeta(index, slot, 'KoreUK')?.fileName, 'uk.wav');
  assert.equal(resolveManualClipMeta(index, slot, 'Kore')?.fileName, 'shared.mp3');
  assert.equal(resolveManualClipMeta(index, 'missing-slot', 'Kore'), null);
});

test('resolveManualClipMeta reuses matching phoneme-word clip stored under another phoneme', () => {
  const slotCatAe = buildPhonemeWordSlot('v-ae', 'cat');
  const slotCatT = buildPhonemeWordSlot('c-t', 'cat');
  const keyCatAe = buildManualAudioRecordKey(slotCatAe, ANY_VOICE_SCOPE);

  const index: Record<string, ManualAudioMeta> = {
    [keyCatAe]: {
      key: keyCatAe,
      slotKey: slotCatAe,
      voiceScope: ANY_VOICE_SCOPE,
      category: 'phoneme-word',
      label: 'Palabra cat (/æ/)',
      fileName: 'cat.wav',
      mimeType: 'audio/wav',
      sizeBytes: 18_000,
      updatedAt: '2026-12-03T00:00:00.000Z',
      storage: 'cloud',
      cloudDocId: 'clip-cat-ae',
    },
  };

  assert.equal(resolveManualClipMeta(index, slotCatT, 'Kore')?.cloudDocId, 'clip-cat-ae');
  assert.equal(resolveManualClipMeta(index, buildPhonemeWordSlot('c-t', 'tea'), 'Kore'), null);
});

test('formatAudioDuration and formatFileSize format readable Spanish labels', () => {
  assert.equal(formatAudioDuration(2.34), '2.3 s');
  assert.equal(formatAudioDuration(75), '1:15');
  assert.equal(formatAudioDuration(undefined), 'Audio');
  assert.equal(formatFileSize(25_600), '25 KB');
  assert.equal(formatFileSize(2 * 1024 * 1024), '2.0 MB');
});
