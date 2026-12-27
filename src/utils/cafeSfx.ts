let sharedCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedCtx) {
    sharedCtx = new AudioCtx();
  }
  if (sharedCtx.state === 'suspended') {
    void sharedCtx.resume().catch(() => {});
  }
  return sharedCtx;
}

function playTone(
  ctx: AudioContext,
  freq: number,
  startOffset: number,
  duration: number,
  gainPeak: number,
  type: OscillatorType = 'sine',
): void {
  const now = ctx.currentTime + startOffset;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

export function playCafeBell(muted: boolean): void {
  if (muted) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  playTone(ctx, 1046.5, 0, 0.28, 0.06, 'triangle');
  playTone(ctx, 1567.98, 0.02, 0.36, 0.03, 'sine');
}

export function playOrderCorrect(muted: boolean, combo: number): void {
  if (muted) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  const boost = Math.min(combo, 6) * 24;
  playTone(ctx, 523.25 + boost, 0, 0.14, 0.06, 'triangle');
  playTone(ctx, 659.25 + boost, 0.075, 0.2, 0.065, 'triangle');
}

export function playOrderWrong(muted: boolean): void {
  if (muted) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  playTone(ctx, 260, 0, 0.16, 0.06, 'sawtooth');
  playTone(ctx, 196, 0.08, 0.22, 0.055, 'triangle');
}

export function playShiftComplete(muted: boolean): void {
  if (muted) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  playTone(ctx, 523.25, 0, 0.16, 0.06, 'triangle');
  playTone(ctx, 659.25, 0.09, 0.16, 0.06, 'triangle');
  playTone(ctx, 783.99, 0.18, 0.26, 0.065, 'triangle');
  playTone(ctx, 1046.5, 0.29, 0.42, 0.06, 'sine');
}
