export const TARGET_ACTIVE_RMS_DBFS = -16.0;
export const PEAK_CEILING_DBFS = -1.0;
export const MIN_NORMALIZATION_GAIN = 0.35;
export const MAX_NORMALIZATION_GAIN = 2.5;

const TARGET_ACTIVE_RMS = Math.pow(10, TARGET_ACTIVE_RMS_DBFS / 20);
const PEAK_CEILING = Math.pow(10, PEAK_CEILING_DBFS / 20);
const SILENCE_FLOOR = 1e-4;
const ACTIVE_WINDOW_SECONDS = 0.02;

/**
 * Computes a safe linear gain factor to bring active speech RMS to a uniform
 * target loudness (-16 dBFS) while guaranteeing peaks never exceed -1 dBFS.
 * Works identically on mono and multi-channel Web Audio buffers so switching
 * between consecutive clips has consistent perceived volume with zero clipping.
 */
export function computeAudioNormalizationGain(
  channels: ReadonlyArray<Float32Array>,
  sampleRate: number,
): number {
  const numChannels = channels.length;
  const frameCount = channels[0]?.length ?? 0;
  if (numChannels === 0 || frameCount === 0) {
    return 1;
  }

  let peak = 0;
  let sumSqAll = 0;

  for (let c = 0; c < numChannels; c += 1) {
    const channel = channels[c];
    const len = Math.min(frameCount, channel.length);
    for (let i = 0; i < len; i += 1) {
      const sample = channel[i];
      const abs = Math.abs(sample);
      if (abs > peak) peak = abs;
      sumSqAll += sample * sample;
    }
  }

  if (peak <= SILENCE_FLOOR) {
    return 1;
  }

  const allRms = Math.sqrt(sumSqAll / (frameCount * numChannels));
  const safeRate = Number.isFinite(sampleRate) && sampleRate > 0 ? sampleRate : 24000;
  const windowFrames = Math.max(1, Math.round(safeRate * ACTIVE_WINDOW_SECONDS));
  const activityGate = Math.max(0.01, peak * 0.08);

  let sumSqActive = 0;
  let activeFrames = 0;

  for (let start = 0; start < frameCount; start += windowFrames) {
    const end = Math.min(frameCount, start + windowFrames);
    const span = end - start;
    let windowSq = 0;

    for (let c = 0; c < numChannels; c += 1) {
      const channel = channels[c];
      for (let i = start; i < end; i += 1) {
        const sample = channel[i];
        windowSq += sample * sample;
      }
    }

    const windowRms = Math.sqrt(windowSq / (span * numChannels));
    if (windowRms >= activityGate) {
      sumSqActive += windowSq;
      activeFrames += span;
    }
  }

  const activeRms =
    activeFrames > 0 ? Math.sqrt(sumSqActive / (activeFrames * numChannels)) : allRms;

  if (activeRms <= SILENCE_FLOOR) {
    return 1;
  }

  let gain = TARGET_ACTIVE_RMS / activeRms;
  gain = Math.max(MIN_NORMALIZATION_GAIN, Math.min(MAX_NORMALIZATION_GAIN, gain));

  if (peak * gain > PEAK_CEILING) {
    gain = PEAK_CEILING / peak;
  }

  return Number.isFinite(gain) && gain > 0 ? gain : 1;
}

export function computeAudioBufferNormalizationGain(
  audioBuffer: Pick<AudioBuffer, 'numberOfChannels' | 'sampleRate' | 'getChannelData'>,
): number {
  const numChannels = audioBuffer.numberOfChannels;
  if (numChannels <= 0) return 1;
  const channels: Float32Array[] = [];
  for (let c = 0; c < numChannels; c += 1) {
    channels.push(audioBuffer.getChannelData(c));
  }
  return computeAudioNormalizationGain(channels, audioBuffer.sampleRate);
}
