import {
  calculateAudioRms,
  float32ToPcm16Base64,
  pcm16Base64ToFloat32,
} from './learningLogic';
import { pickBestBrowserVoice } from './ttsCache';
import { computeAudioBufferNormalizationGain } from './audioNormalization';

function base64ToArrayBuffer(base64: string): ArrayBuffer {
  const binary = window.atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

export function listAvailableBrowserVoices(): Promise<SpeechSynthesisVoice[]> {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return Promise.resolve([]);
  }
  const existing = window.speechSynthesis.getVoices();
  if (existing.length > 0) {
    return Promise.resolve(existing);
  }
  return new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      window.speechSynthesis.removeEventListener?.('voiceschanged', onVoicesChanged);
      resolve(window.speechSynthesis.getVoices());
    };
    const onVoicesChanged = () => finish();
    window.speechSynthesis.addEventListener?.('voiceschanged', onVoicesChanged);
    window.setTimeout(finish, 300);
  });
}

/**
 * Manages 16kHz microphone capture, 24kHz gapless PCM playback for Gemini Live API,
 * mobile-safe AudioContext / WAV / PCM playback for TTS clips, and device voice fallback.
 */
export class LiveAudioEngine {
  private inputCtx: AudioContext | null = null;
  private outputCtx: AudioContext | null = null;
  private mediaStream: MediaStream | null = null;
  private sourceNode: MediaStreamAudioSourceNode | null = null;
  private processorNode: ScriptProcessorNode | null = null;
  private silentGain: GainNode | null = null;

  private activeSources = new Set<AudioBufferSourceNode>();
  private currentTtsSource: AudioBufferSourceNode | null = null;
  private currentTtsGain: GainNode | null = null;
  private currentWavAudio: HTMLAudioElement | null = null;
  private currentObjectUrl: string | null = null;
  private currentSpeechResolve: (() => void) | null = null;
  private currentSpeechTimer: number | null = null;
  private nextStartTime = 0;
  private isMuted = false;

  private createSafeAudioContext(preferredSampleRate?: number): AudioContext {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) {
      throw new Error('Este navegador no admite reproducción de audio web.');
    }
    if (preferredSampleRate) {
      try {
        return new AudioCtx({ sampleRate: preferredSampleRate });
      } catch {
        // Mobile Safari/older devices may reject custom sampleRate; fallback cleanly
      }
    }
    return new AudioCtx();
  }

  public async startMicrophone(
    onPcmBase64: (base64Pcm: string) => void,
    onInputLevel: (rms: number) => void,
  ): Promise<void> {
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error('El micrófono no está disponible en este navegador.');
    }

    this.mediaStream = await navigator.mediaDevices.getUserMedia({
      audio: {
        channelCount: 1,
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
    });

    this.inputCtx = this.createSafeAudioContext(16000);
    if (this.inputCtx.state === 'suspended') {
      await this.inputCtx.resume();
    }

    this.sourceNode = this.inputCtx.createMediaStreamSource(this.mediaStream);
    this.processorNode = this.inputCtx.createScriptProcessor(4096, 1, 1);
    this.silentGain = this.inputCtx.createGain();
    this.silentGain.gain.value = 0;

    this.processorNode.onaudioprocess = (event) => {
      if (this.isMuted) {
        onInputLevel(0);
        return;
      }
      const channelData = event.inputBuffer.getChannelData(0);
      const level = calculateAudioRms(channelData);
      onInputLevel(level);
      const pcmBase64 = float32ToPcm16Base64(channelData);
      onPcmBase64(pcmBase64);
    };

    this.sourceNode.connect(this.processorNode);
    this.processorNode.connect(this.silentGain);
    this.silentGain.connect(this.inputCtx.destination);
  }

  public setMuted(muted: boolean): void {
    this.isMuted = muted;
  }

  /**
   * Must be called synchronously inside a user tap/click handler BEFORE any async fetch
   * so mobile Safari and Chrome unlock AudioContext playback.
   */
  public unlockPlayback(): void {
    const ctx = this.ensureOutputContext();
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {
        // Ignore resume failure when not inside a user gesture
      });
    }
    try {
      const silentBuffer = ctx.createBuffer(1, 1, ctx.sampleRate);
      const source = ctx.createBufferSource();
      source.buffer = silentBuffer;
      source.connect(ctx.destination);
      source.start(0);
    } catch {
      // Non-fatal unlock helper
    }
  }

  public ensureOutputContext(): AudioContext {
    if (!this.outputCtx) {
      this.outputCtx = this.createSafeAudioContext(24000);
    }
    if (this.outputCtx.state === 'suspended') {
      void this.outputCtx.resume();
    }
    return this.outputCtx;
  }

  /**
   * Schedules a 24kHz PCM16 base64 chunk cleanly using a running playback cursor
   * so consecutive chunks stitch without overlap or gaps.
   */
  public enqueuePcm24k(base64Pcm: string, onOutputLevel?: (rms: number) => void): void {
    const ctx = this.ensureOutputContext();
    const samples = pcm16Base64ToFloat32(base64Pcm);
    if (samples.length === 0) return;

    if (onOutputLevel) {
      onOutputLevel(calculateAudioRms(samples));
    }

    const audioBuffer = ctx.createBuffer(1, samples.length, 24000);
    audioBuffer.copyToChannel(new Float32Array(samples), 0);

    const source = ctx.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(ctx.destination);

    const now = ctx.currentTime;
    const startAt = Math.max(now + 0.02, this.nextStartTime);
    this.nextStartTime = startAt + audioBuffer.duration;

    this.activeSources.add(source);
    source.onended = () => {
      this.activeSources.delete(source);
      if (this.activeSources.size === 0 && onOutputLevel) {
        onOutputLevel(0);
      }
    };

    source.start(startAt);
  }

  public interruptPlayback(): void {
    for (const source of this.activeSources) {
      try {
        source.stop();
      } catch {
        // Ignore already-stopped nodes
      }
    }
    this.activeSources.clear();
    if (this.outputCtx) {
      this.nextStartTime = this.outputCtx.currentTime;
    } else {
      this.nextStartTime = 0;
    }
  }

  private stopCurrentTts(): void {
    if (this.currentSpeechTimer !== null) {
      window.clearTimeout(this.currentSpeechTimer);
      this.currentSpeechTimer = null;
    }
    if (this.currentSpeechResolve) {
      const resolvePrev = this.currentSpeechResolve;
      this.currentSpeechResolve = null;
      resolvePrev();
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore speechSynthesis cancel errors
      }
    }
    if (this.currentTtsSource) {
      try {
        this.currentTtsSource.onended = null;
        this.currentTtsSource.stop();
        this.currentTtsSource.disconnect();
      } catch {
        // Ignore already-stopped nodes
      }
      this.currentTtsSource = null;
    }
    if (this.currentTtsGain) {
      try {
        this.currentTtsGain.disconnect();
      } catch {
        // Ignore already-disconnected gain node
      }
      this.currentTtsGain = null;
    }
    if (this.currentWavAudio) {
      this.currentWavAudio.pause();
      this.currentWavAudio = null;
    }
    if (this.currentObjectUrl) {
      URL.revokeObjectURL(this.currentObjectUrl);
      this.currentObjectUrl = null;
    }
  }

  /**
   * Speaks text using the device/browser's built-in Web Speech API, honoring an explicit
   * user-chosen OS voice if configured on the voice profile.
   */
  public async speakWithBrowserVoice(
    text: string,
    locale: 'en-US' | 'en-GB' | 'es-MX' | 'es-ES',
    playbackRate = 1.0,
    preferredTone?: 'female' | 'male',
    preferredVoiceName?: string,
  ): Promise<void> {
    if (
      typeof window === 'undefined' ||
      !('speechSynthesis' in window) ||
      typeof SpeechSynthesisUtterance === 'undefined'
    ) {
      throw new Error('Este navegador no tiene voz integrada disponible.');
    }

    this.stopCurrentTts();
    const voices = await listAvailableBrowserVoices();
    const chosenVoice = pickBestBrowserVoice(voices, locale, preferredTone, preferredVoiceName);

    return new Promise((resolve, reject) => {
      const utterance = new SpeechSynthesisUtterance(text.trim());
      utterance.lang = chosenVoice?.lang || locale;
      if (chosenVoice) {
        try {
          utterance.voice = chosenVoice;
        } catch {
          // Fall back cleanly to utterance.lang if browser rejects voice assignment
        }
      }
      utterance.rate = Math.min(1.5, Math.max(0.5, playbackRate));
      utterance.pitch = 1.0;

      let finished = false;
      const cleanup = () => {
        if (this.currentSpeechTimer !== null) {
          window.clearTimeout(this.currentSpeechTimer);
          this.currentSpeechTimer = null;
        }
        if (this.currentSpeechResolve === finishOk) {
          this.currentSpeechResolve = null;
        }
      };

      const finishOk = () => {
        if (finished) return;
        finished = true;
        cleanup();
        resolve();
      };

      utterance.onend = finishOk;
      utterance.onerror = (event) => {
        if (finished) return;
        // 'canceled' or 'interrupted' happens normally when the user taps another clip
        if (event.error === 'canceled' || event.error === 'interrupted') {
          finishOk();
          return;
        }
        finished = true;
        cleanup();
        reject(new Error('No se pudo reproducir la voz integrada del dispositivo.'));
      };

      this.currentSpeechResolve = finishOk;
      // Safety timeout in case mobile Safari drops onend event
      const estimatedMs = Math.max(4000, Math.min(25000, text.length * 140));
      this.currentSpeechTimer = window.setTimeout(finishOk, estimatedMs);

      try {
        window.speechSynthesis.speak(utterance);
      } catch (err) {
        finished = true;
        cleanup();
        reject(
          err instanceof Error
            ? err
            : new Error('No se pudo iniciar la voz integrada del dispositivo.'),
        );
      }
    });
  }

  /**
   * Plays TTS audio returned by /api/tts using the unlocked AudioContext so playback
   * works reliably on mobile Safari, Android Chrome, and desktop even after async fetch.
   * Handles both complete WAV containers and raw L16 PCM payloads cleanly.
   */
  public async playAudioBase64(
    base64Audio: string,
    mimeType = 'audio/wav',
    playbackRate = 1.0,
  ): Promise<void> {
    this.stopCurrentTts();
    const ctx = this.ensureOutputContext();
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }

    // Case 1: Raw PCM (e.g. audio/L16;codec=pcm;rate=24000)
    if (mimeType.toLowerCase().includes('l16') || mimeType.toLowerCase().includes('pcm')) {
      const rateMatch = /rate=(\d+)/i.exec(mimeType);
      const sampleRate = rateMatch ? Number(rateMatch[1]) : 24000;
      const samples = pcm16Base64ToFloat32(base64Audio);
      if (samples.length === 0) {
        throw new Error('No se recibió audio válido.');
      }
      const audioBuffer = ctx.createBuffer(1, samples.length, sampleRate);
      audioBuffer.copyToChannel(new Float32Array(samples), 0);
      return this.playAudioBuffer(ctx, audioBuffer, playbackRate);
    }

    // Case 2: Standard WAV/MP3/OGG container — decode via Web Audio API (mobile-safe!)
    try {
      const arrayBuffer = base64ToArrayBuffer(base64Audio);
      const audioBuffer = await ctx.decodeAudioData(arrayBuffer.slice(0));
      return await this.playAudioBuffer(ctx, audioBuffer, playbackRate);
    } catch {
      // Fallback to Blob URL in HTMLAudioElement
      const arrayBuffer = base64ToArrayBuffer(base64Audio);
      const blob = new Blob([arrayBuffer], { type: mimeType || 'audio/wav' });
      const url = URL.createObjectURL(blob);
      this.currentObjectUrl = url;
      const audio = new Audio(url);
      audio.playbackRate = playbackRate;
      this.currentWavAudio = audio;

      return new Promise((resolve, reject) => {
        audio.onended = () => {
          this.stopCurrentTts();
          resolve();
        };
        audio.onerror = () => {
          this.stopCurrentTts();
          reject(new Error('No se pudo reproducir el audio en este dispositivo.'));
        };
        void audio.play().catch((err) => {
          this.stopCurrentTts();
          reject(err);
        });
      });
    }
  }

  /**
   * Plays a manually uploaded audio Blob (MP3, WAV, M4A, OGG) at 1.0x or 0.8x speed
   * using Web Audio API first (mobile-safe) with HTMLAudioElement fallback.
   */
  public async playAudioBlob(blob: Blob, playbackRate = 1.0): Promise<void> {
    this.stopCurrentTts();
    const ctx = this.ensureOutputContext();
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }

    try {
      const arrayBuffer = await blob.arrayBuffer();
      const audioBuffer = await ctx.decodeAudioData(arrayBuffer.slice(0));
      return await this.playAudioBuffer(ctx, audioBuffer, playbackRate);
    } catch {
      const url = URL.createObjectURL(blob);
      this.currentObjectUrl = url;
      const audio = new Audio(url);
      audio.playbackRate = playbackRate;
      this.currentWavAudio = audio;

      return new Promise((resolve, reject) => {
        audio.onended = () => {
          this.stopCurrentTts();
          resolve();
        };
        audio.onerror = () => {
          this.stopCurrentTts();
          reject(new Error('No se pudo reproducir el archivo de audio subido.'));
        };
        void audio.play().catch((err) => {
          this.stopCurrentTts();
          reject(err);
        });
      });
    }
  }

  private playAudioBuffer(
    ctx: AudioContext,
    audioBuffer: AudioBuffer,
    playbackRate: number,
  ): Promise<void> {
    return new Promise((resolve) => {
      const source = ctx.createBufferSource();
      source.buffer = audioBuffer;
      source.playbackRate.value = playbackRate;

      const gainNode = ctx.createGain();
      gainNode.gain.value = computeAudioBufferNormalizationGain(audioBuffer);
      source.connect(gainNode);
      gainNode.connect(ctx.destination);

      this.currentTtsSource = source;
      this.currentTtsGain = gainNode;
      source.onended = () => {
        try {
          source.disconnect();
          gainNode.disconnect();
        } catch {
          // Ignore disconnect errors on cleanup
        }
        if (this.currentTtsSource === source) {
          this.currentTtsSource = null;
        }
        if (this.currentTtsGain === gainNode) {
          this.currentTtsGain = null;
        }
        resolve();
      };
      source.start(0);
    });
  }

  public stopMicrophone(): void {
    if (this.processorNode) {
      this.processorNode.onaudioprocess = null;
      this.processorNode.disconnect();
      this.processorNode = null;
    }
    if (this.sourceNode) {
      this.sourceNode.disconnect();
      this.sourceNode = null;
    }
    if (this.silentGain) {
      this.silentGain.disconnect();
      this.silentGain = null;
    }
    if (this.mediaStream) {
      for (const track of this.mediaStream.getTracks()) {
        track.stop();
      }
      this.mediaStream = null;
    }
    if (this.inputCtx) {
      void this.inputCtx.close();
      this.inputCtx = null;
    }
  }

  public dispose(): void {
    this.stopMicrophone();
    this.interruptPlayback();
    this.stopCurrentTts();
    if (this.outputCtx) {
      void this.outputCtx.close();
      this.outputCtx = null;
    }
  }
}
