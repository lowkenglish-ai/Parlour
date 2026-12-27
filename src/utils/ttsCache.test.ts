import test from 'node:test';
import assert from 'node:assert/strict';
import { SCENARIOS, VOICE_PROFILES } from '../data/curriculum';
import {
  buildTtsCacheKey,
  isTtsQuotaOrUnavailable,
  normalizeVoiceName,
  parseRetryAfterMs,
  pickBestBrowserVoice,
  resolveActiveVoice,
  resolveSpeechLocale,
  type SpeechVoiceLike,
} from './ttsCache';

test('buildTtsCacheKey normalizes whitespace, separates phonetics mode, and keeps Kore vs KoreUK distinct', () => {
  assert.equal(
    buildTtsCacheKey('Kore', '  Good morning!   Welcome in.  '),
    'Kore|conversation|Good morning! Welcome in.',
  );
  assert.equal(
    buildTtsCacheKey('KoreUK', 'see, sheep, green', 'phonetics'),
    'KoreUK|phonetics|see, sheep, green',
  );
  assert.notEqual(
    buildTtsCacheKey('Kore', 'sheep', 'phonetics'),
    buildTtsCacheKey('KoreUK', 'sheep', 'phonetics'),
  );
  assert.notEqual(
    buildTtsCacheKey('Kore', 'sheep', 'phonetics'),
    buildTtsCacheKey('Kore', 'sheep', 'conversation'),
  );
});

test('resolveActiveVoice uses scenario voice in auto mode, respects explicit overrides, and normalizes legacy voices to Kore', () => {
  assert.equal(resolveActiveVoice('auto', 'Kore', 'Kore'), 'Kore');
  assert.equal(resolveActiveVoice('auto', undefined, 'Kore'), 'Kore');
  assert.equal(resolveActiveVoice('KoreUK', 'Kore', 'Kore'), 'Kore');
  assert.equal(normalizeVoiceName('Puck'), 'Kore');
  assert.equal(normalizeVoiceName('KoreUK'), 'Kore');
});

test('VOICE_PROFILES exposes only Kore (American English), and all built-in scenarios use it', () => {
  assert.deepEqual(
    VOICE_PROFILES.map((v) => v.id),
    ['Kore'],
  );
  const validIds = new Set(VOICE_PROFILES.map((v) => v.id));
  for (const scenario of SCENARIOS) {
    assert.ok(scenario.voiceName, `Scenario ${scenario.id} should have voiceName`);
    assert.ok(validIds.has(scenario.voiceName!), `Voice ${scenario.voiceName} must be in VOICE_PROFILES`);
    assert.equal(scenario.voiceName, 'Kore');
  }
});

test('resolveSpeechLocale maps Spanish to es-ES/es-MX and English to en-US', () => {
  assert.equal(resolveSpeechLocale('es'), 'es-ES');
  assert.equal(resolveSpeechLocale('es', 'en-GB'), 'es-ES');
  assert.equal(resolveSpeechLocale('en'), 'en-US');
  assert.equal(resolveSpeechLocale('en', 'en-GB'), 'en-US');
});

test('isTtsQuotaOrUnavailable detects 429, 503, quota messages, and TTS_QUOTA_EXCEEDED code', () => {
  assert.equal(isTtsQuotaOrUnavailable(429, ''), true);
  assert.equal(isTtsQuotaOrUnavailable(503, ''), true);
  assert.equal(isTtsQuotaOrUnavailable(500, '', 'TTS_QUOTA_EXCEEDED'), true);
  assert.equal(
    isTtsQuotaOrUnavailable(
      500,
      'You exceeded your current quota, please check your plan and billing details.',
    ),
    true,
  );
  assert.equal(isTtsQuotaOrUnavailable(400, 'text is required.'), false);
});

test('parseRetryAfterMs extracts hours, minutes, and seconds from Google quota messages', () => {
  const exact = parseRetryAfterMs('Please retry in 14h30m37.455017806s.');
  const expected = Math.round((14 * 3600 + 30 * 60 + 37.455017806) * 1000);
  assert.equal(exact, expected);

  assert.equal(parseRetryAfterMs('Please retry in 12s.'), 60_000);
  assert.equal(parseRetryAfterMs('Quota exceeded', 3_600_000), 3_600_000);
});

test('pickBestBrowserVoice avoids novelty voices and matches US, UK, and Spanish voices accurately', () => {
  const voices: SpeechVoiceLike[] = [
    { name: 'Zarvox', lang: 'en-US', localService: true, default: true },
    { name: 'Samantha', lang: 'en-US', localService: true },
    { name: 'Serena', lang: 'en-GB', localService: true },
    { name: 'Daniel', lang: 'en-US', localService: true },
    { name: 'Paulina', lang: 'es-MX', localService: true },
    { name: 'Jorge', lang: 'es-MX', localService: true },
  ];

  assert.equal(pickBestBrowserVoice(voices, 'en-US', 'female')?.name, 'Samantha');
  assert.equal(pickBestBrowserVoice(voices, 'en-GB', 'female')?.name, 'Serena');
  assert.equal(pickBestBrowserVoice(voices, 'en-US', 'male')?.name, 'Daniel');
  assert.equal(pickBestBrowserVoice(voices, 'es-ES', 'female')?.name, 'Paulina');
  assert.equal(pickBestBrowserVoice(voices, 'es-ES', 'male')?.name, 'Jorge');
  assert.equal(pickBestBrowserVoice(voices, 'en-US', 'female', 'Daniel')?.name, 'Daniel');

  const missing = pickBestBrowserVoice([{ name: 'French', lang: 'fr-FR' }], 'en-US');
  assert.equal(missing, null);
});

test('resolveActiveVoice supports registered custom voice IDs and resolveSpeechLocale preserves es-MX', () => {
  const allowed = new Set(['Kore', 'custom-voice-1']);
  assert.equal(resolveActiveVoice('custom-voice-1', 'Kore', 'Kore', allowed), 'custom-voice-1');
  assert.equal(resolveActiveVoice('auto', 'custom-voice-1', 'Kore', allowed), 'custom-voice-1');
  assert.equal(resolveSpeechLocale('es', 'es-MX'), 'es-MX');
});
