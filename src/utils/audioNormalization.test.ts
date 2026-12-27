import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeAudioNormalizationGain,
  MAX_NORMALIZATION_GAIN,
  MIN_NORMALIZATION_GAIN,
  PEAK_CEILING_DBFS,
  TARGET_ACTIVE_RMS_DBFS,
} from './audioNormalization';

function makeSineWave(amplitude: number, durationSec: number, sampleRate = 24000): Float32Array {
  const len = Math.round(durationSec * sampleRate);
  const out = new Float32Array(len);
  for (let i = 0; i < len; i += 1) {
    out[i] = amplitude * Math.sin((2 * Math.PI * 440 * i) / sampleRate);
  }
  return out;
}

function rmsDb(samples: Float32Array, gain = 1): number {
  let sumSq = 0;
  for (let i = 0; i < samples.length; i += 1) {
    const v = samples[i] * gain;
    sumSq += v * v;
  }
  return 20 * Math.log10(Math.sqrt(sumSq / samples.length));
}

test('returns unity gain for empty or silent audio', () => {
  assert.equal(computeAudioNormalizationGain([], 24000), 1);
  assert.equal(computeAudioNormalizationGain([new Float32Array(0)], 24000), 1);
  assert.equal(computeAudioNormalizationGain([new Float32Array(1000)], 24000), 1);
});

test('attenuates louder mono clip down to target active loudness (-16 dBFS)', () => {
  // Sine wave amplitude 0.2828 => RMS ~0.20 (-14 dBFS)
  const loud = makeSineWave(0.2828, 1.0, 24000);
  const gain = computeAudioNormalizationGain([loud], 24000);
  assert.ok(gain < 1, `expected attenuation, got ${gain}`);
  const afterDb = rmsDb(loud, gain);
  assert.ok(
    Math.abs(afterDb - TARGET_ACTIVE_RMS_DBFS) < 0.15,
    `expected ~${TARGET_ACTIVE_RMS_DBFS} dBFS, got ${afterDb.toFixed(2)} dBFS`,
  );
});

test('boosts quieter stereo clip up to match mono clip loudness', () => {
  // Sine wave amplitude 0.13 => RMS ~0.092 (-20.7 dBFS)
  const left = makeSineWave(0.13, 1.0, 44100);
  const right = makeSineWave(0.13, 1.0, 44100);
  const gain = computeAudioNormalizationGain([left, right], 44100);
  assert.ok(gain > 1.5, `expected boost > 1.5x, got ${gain}`);
  const afterDb = rmsDb(left, gain);
  assert.ok(
    Math.abs(afterDb - TARGET_ACTIVE_RMS_DBFS) < 0.15,
    `expected ~${TARGET_ACTIVE_RMS_DBFS} dBFS, got ${afterDb.toFixed(2)} dBFS`,
  );
});

test('ignores leading and trailing silence when measuring speech loudness', () => {
  const sr = 24000;
  const speech = makeSineWave(0.2828, 1.0, sr);
  const padded = new Float32Array(sr * 3);
  padded.set(speech, sr); // 1s silence + 1s speech + 1s silence

  const gainDry = computeAudioNormalizationGain([speech], sr);
  const gainPadded = computeAudioNormalizationGain([padded], sr);
  assert.ok(
    Math.abs(gainDry - gainPadded) < 0.02,
    `silence padding skewed gain: dry=${gainDry} vs padded=${gainPadded}`,
  );
});

test('never exceeds -1 dBFS peak ceiling on high crest-factor audio', () => {
  const sr = 24000;
  const clip = makeSineWave(0.08, 1.0, sr);
  // Inject a sharp transient spike near -2 dBFS (0.8)
  clip[1200] = 0.8;
  const gain = computeAudioNormalizationGain([clip], sr);
  const peakAfter = 0.8 * gain;
  const maxAllowedPeak = Math.pow(10, PEAK_CEILING_DBFS / 20);
  assert.ok(
    peakAfter <= maxAllowedPeak + 1e-6,
    `expected peak <= ${maxAllowedPeak}, got ${peakAfter}`,
  );
});

test('clamps extreme gain values to safe bounds', () => {
  const veryQuiet = makeSineWave(0.015, 0.5, 24000);
  const boostGain = computeAudioNormalizationGain([veryQuiet], 24000);
  assert.equal(boostGain, MAX_NORMALIZATION_GAIN);

  const veryLoud = makeSineWave(0.99, 0.5, 24000);
  const cutGain = computeAudioNormalizationGain([veryLoud], 24000);
  assert.ok(cutGain >= MIN_NORMALIZATION_GAIN && cutGain < 0.4);
});
