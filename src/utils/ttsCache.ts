import type {
  LanguageCode,
  VoiceAccent,
  VoiceId,
  VoiceName,
  VoicePreference,
} from '../types/language';

export type TtsMode = 'conversation' | 'phonetics';

export interface CachedTtsClip {
  audioBase64: string;
  mimeType: string;
}

export interface SpeechVoiceLike {
  name: string;
  lang: string;
  localService?: boolean;
  default?: boolean;
}

const DB_NAME = 'parlour_tts_cache_v3';
const STORE_NAME = 'clips';
const MAX_CACHED_CLIPS = 140;
const COOLDOWN_STORAGE_KEY = 'parlour_tts_cooldown_until_v3';
const DEFAULT_QUOTA_COOLDOWN_MS = 60 * 1000; // 1 minute short cooldown before retrying neural TTS
const MAX_COOLDOWN_MS = 24 * 60 * 60 * 1000; // cap at 24 hours

interface StoredClipRecord extends CachedTtsClip {
  key: string;
  lastUsedAt: number;
}

const memoryCache = new Map<string, CachedTtsClip>();
let dbPromise: Promise<IDBDatabase | null> | null = null;

const VALID_VOICES = new Set<string>(['Kore']);

/**
 * Normalizes any stored or legacy voice name (including legacy 'KoreUK') to 'Kore' (en-US),
 * or any registered custom voice ID when `allowedIds` is supplied.
 */
export function normalizeVoiceName(
  voice?: string | null,
  fallback: VoiceId = 'Kore',
  allowedIds?: Set<string>,
): VoiceId {
  if (voice && (VALID_VOICES.has(voice) || allowedIds?.has(voice))) {
    return voice;
  }
  return fallback as VoiceName;
}

/**
 * Resolves the effective voice for a scenario or phonetics view:
 * explicit user choice wins; otherwise uses scenario's tailored character voice,
 * falling back to the language default or Kore.
 */
export function resolveActiveVoice(
  preference: VoicePreference,
  scenarioVoice?: VoiceId,
  fallbackVoice: VoiceId = 'Kore',
  allowedIds?: Set<string>,
): VoiceId {
  if (preference !== 'auto') return normalizeVoiceName(preference, fallbackVoice, allowedIds);
  return normalizeVoiceName(
    scenarioVoice,
    normalizeVoiceName(fallbackVoice, 'Kore', allowedIds),
    allowedIds,
  );
}

/**
 * Normalizes TTS cache keys so repeated replays and slow (0.8x) playback share
 * a single generated clip instead of consuming extra daily quota, while keeping
 * phonetics pronunciation clips distinct from conversational lines.
 */
export function buildTtsCacheKey(
  voiceName: string,
  text: string,
  mode: TtsMode = 'conversation',
): string {
  const normalizedText = text.trim().replace(/\s+/g, ' ');
  return `${voiceName.trim()}|${mode}|${normalizedText}`;
}

/**
 * Resolves the BCP-47 speech locale for browser/device voice fallback.
 */
export function resolveSpeechLocale(
  langCode: LanguageCode,
  preferredAccent: VoiceAccent = 'en-US',
): VoiceAccent {
  if (langCode === 'es') {
    return preferredAccent === 'es-MX' ? 'es-MX' : 'es-ES';
  }
  return 'en-US';
}

/**
 * Detects whether a /api/tts failure indicates daily quota exhaustion or temporary
 * unavailability so the app can transparently fall back to the device voice.
 */
export function isTtsQuotaOrUnavailable(
  status: number,
  message?: string,
  code?: string,
): boolean {
  if (status === 429 || status === 503 || code === 'TTS_QUOTA_EXCEEDED') {
    return true;
  }
  const lower = (message || '').toLowerCase();
  return (
    lower.includes('quota') ||
    lower.includes('resource_exhausted') ||
    lower.includes('rate limit') ||
    lower.includes('límite') ||
    lower.includes('unavailable') ||
    lower.includes('high demand') ||
    lower.includes('muy solicitado')
  );
}

/**
 * Parses Google API retry durations such as "Please retry in 14h30m37.455s" or "retry in 59.2s"
 * into milliseconds, bounded cleanly between 1 minute and 24 hours.
 */
export function parseRetryAfterMs(
  message?: string,
  fallbackMs = DEFAULT_QUOTA_COOLDOWN_MS,
): number {
  if (!message) return fallbackMs;

  const retryChunkMatch = /retry in\s+([0-9hms.\s]+)/i.exec(message);
  const candidate = retryChunkMatch ? retryChunkMatch[1] : message;

  const hoursMatch = /(\d+(?:\.\d+)?)h/i.exec(candidate);
  const minutesMatch = /(\d+(?:\.\d+)?)m(?!s)/i.exec(candidate);
  const secondsMatch = /(\d+(?:\.\d+)?)s/i.exec(candidate);

  if (!hoursMatch && !minutesMatch && !secondsMatch) {
    return fallbackMs;
  }

  const hours = hoursMatch ? Number(hoursMatch[1]) : 0;
  const minutes = minutesMatch ? Number(minutesMatch[1]) : 0;
  const seconds = secondsMatch ? Number(secondsMatch[1]) : 0;

  const totalMs = Math.round((hours * 3600 + minutes * 60 + seconds) * 1000);
  if (!Number.isFinite(totalMs) || totalMs <= 0) {
    return fallbackMs;
  }
  return Math.min(MAX_COOLDOWN_MS, Math.max(60_000, totalMs));
}

const NOVELTY_OR_ROBOTIC_PATTERNS = [
  'espeak',
  'eloquence',
  'albert',
  'bad news',
  'bahh',
  'bells',
  'boing',
  'bubbles',
  'cellos',
  'fred',
  'good news',
  'hysterical',
  'jester',
  'organ',
  'ralph',
  'superstar',
  'trinoids',
  'whisper',
  'wobble',
  'zarvox',
];

const FEMALE_VOICE_HINTS = [
  'samantha',
  'ava',
  'allison',
  'zoe',
  'aria',
  'jenny',
  'sara',
  'serena',
  'kate',
  'martha',
  'stephanie',
  'libby',
  'sonia',
  'hazel',
  'susan',
  'amy',
  'emma',
  'paulina',
  'mónica',
  'monica',
  'elena',
  'lucía',
  'lucia',
  'sofía',
  'sofia',
  'dalia',
  'sabina',
  'helena',
  'marisol',
  'jimena',
  'female',
];

const MALE_VOICE_HINTS = [
  'daniel',
  'alex',
  'aaron',
  'arthur',
  'guy',
  'davis',
  'andrew',
  'brian',
  'jorge',
  'juan',
  'carlos',
  'diego',
  'alvaro',
  'álvaro',
  'mateo',
  'pablo',
  'male',
];

/**
 * Selects the clearest available browser/OS voice matching an optional explicit device voice name,
 * target language (English or Spanish), and optional female/male tone, penalizing novelty voices.
 */
export function pickBestBrowserVoice<T extends SpeechVoiceLike>(
  voices: T[],
  locale: string,
  preferredTone?: 'female' | 'male',
  preferredVoiceName?: string,
): T | null {
  if (!voices.length) return null;

  if (preferredVoiceName && preferredVoiceName.trim()) {
    const exactTarget = preferredVoiceName.trim().toLowerCase();
    const exactMatch = voices.find((v) => v.name.trim().toLowerCase() === exactTarget);
    if (exactMatch) return exactMatch;
  }

  const targetLang = locale.toLowerCase();
  const baseLang = targetLang.split('-')[0];

  const matching = voices.filter((v) => v.lang.toLowerCase().startsWith(baseLang));
  if (matching.length === 0) return null;

  const preferredRegions =
    baseLang === 'es'
      ? targetLang === 'es-es'
        ? ['es-es', 'es-mx', 'es-us', 'es-419']
        : ['es-mx', 'es-us', 'es-419', 'es-es']
      : targetLang === 'en-gb'
        ? ['en-gb', 'en-ie', 'en-au', 'en-us']
        : ['en-us', 'en-gb', 'en-au', 'en-ca'];

  const scoreVoice = (voice: T): number => {
    const lang = voice.lang.toLowerCase();
    const name = voice.name.toLowerCase();
    let score = 0;

    if (NOVELTY_OR_ROBOTIC_PATTERNS.some((p) => name.includes(p))) {
      score -= 80;
    }

    if (lang === targetLang) score += 32;
    if (targetLang === 'en-gb' && (name.includes('uk') || name.includes('british') || name.includes('united kingdom'))) {
      score += 14;
    }
    const regionIdx = preferredRegions.indexOf(lang);
    if (regionIdx >= 0) {
      score += 24 - regionIdx * 4;
    }

    if (
      name.includes('natural') ||
      name.includes('enhanced') ||
      name.includes('premium') ||
      name.includes('siri') ||
      name.includes('neural') ||
      name.includes('google')
    ) {
      score += 26;
    }

    if (preferredTone === 'female' && FEMALE_VOICE_HINTS.some((h) => name.includes(h))) {
      score += 18;
    } else if (preferredTone === 'male' && MALE_VOICE_HINTS.some((h) => name.includes(h))) {
      score += 18;
    } else if (
      FEMALE_VOICE_HINTS.some((h) => name.includes(h)) ||
      MALE_VOICE_HINTS.some((h) => name.includes(h))
    ) {
      score += 8;
    }

    if (voice.localService) score += 4;
    if (voice.default) score += 3;
    return score;
  };

  return [...matching].sort((a, b) => scoreVoice(b) - scoreVoice(a))[0] ?? null;
}

export function getTtsCooldownUntil(): number {
  if (typeof window === 'undefined') return 0;
  try {
    const raw = window.localStorage.getItem(COOLDOWN_STORAGE_KEY);
    if (!raw) return 0;
    const parsed = Number(raw);
    if (!Number.isFinite(parsed) || parsed <= Date.now()) {
      window.localStorage.removeItem(COOLDOWN_STORAGE_KEY);
      return 0;
    }
    return parsed;
  } catch {
    return 0;
  }
}

export function setTtsCooldownUntil(untilMs: number): void {
  if (typeof window === 'undefined') return;
  try {
    if (untilMs <= Date.now()) {
      window.localStorage.removeItem(COOLDOWN_STORAGE_KEY);
    } else {
      window.localStorage.setItem(COOLDOWN_STORAGE_KEY, String(untilMs));
    }
  } catch {
    // Ignore storage failures in restricted contexts
  }
}

export function isTtsInCooldown(): boolean {
  return getTtsCooldownUntil() > Date.now();
}

function openCacheDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || typeof indexedDB === 'undefined') {
    return Promise.resolve(null);
  }
  if (!dbPromise) {
    dbPromise = new Promise((resolve) => {
      try {
        const req = indexedDB.open(DB_NAME, 1);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(STORE_NAME)) {
            const store = db.createObjectStore(STORE_NAME, { keyPath: 'key' });
            store.createIndex('lastUsedAt', 'lastUsedAt', { unique: false });
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
  }
  return dbPromise;
}

export async function getCachedTtsClip(key: string): Promise<CachedTtsClip | null> {
  const inMemory = memoryCache.get(key);
  if (inMemory) {
    // Refresh insertion order for in-memory LRU
    memoryCache.delete(key);
    memoryCache.set(key, inMemory);
    return inMemory;
  }

  const db = await openCacheDb();
  if (!db) return null;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const getReq = store.get(key);
      getReq.onsuccess = () => {
        const record = getReq.result as StoredClipRecord | undefined;
        if (!record?.audioBase64) {
          resolve(null);
          return;
        }
        const clip: CachedTtsClip = {
          audioBase64: record.audioBase64,
          mimeType: record.mimeType || 'audio/wav',
        };
        memoryCache.set(key, clip);
        try {
          store.put({ ...record, lastUsedAt: Date.now() });
        } catch {
          // Non-fatal touch update
        }
        resolve(clip);
      };
      getReq.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function saveCachedTtsClip(key: string, clip: CachedTtsClip): Promise<void> {
  memoryCache.delete(key);
  memoryCache.set(key, clip);
  if (memoryCache.size > MAX_CACHED_CLIPS) {
    const oldestKey = memoryCache.keys().next().value;
    if (oldestKey) memoryCache.delete(oldestKey);
  }

  const db = await openCacheDb();
  if (!db) return;

  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.put({
        key,
        audioBase64: clip.audioBase64,
        mimeType: clip.mimeType,
        lastUsedAt: Date.now(),
      } satisfies StoredClipRecord);

      const countReq = store.count();
      countReq.onsuccess = () => {
        const excess = countReq.result - MAX_CACHED_CLIPS;
        if (excess <= 0) return;
        const index = store.index('lastUsedAt');
        let deleted = 0;
        const cursorReq = index.openCursor();
        cursorReq.onsuccess = () => {
          const cursor = cursorReq.result;
          if (cursor && deleted < excess) {
            cursor.delete();
            deleted += 1;
            cursor.continue();
          }
        };
      };

      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export interface StoredTtsClipSummary extends CachedTtsClip {
  key: string;
  lastUsedAt: number;
}

/**
 * Lists all previously generated neural TTS audio clips cached in this browser
 * (IndexedDB + in-memory cache) so they can be promoted to shared cloud storage.
 */
export async function listAllCachedTtsClips(): Promise<StoredTtsClipSummary[]> {
  const byKey = new Map<string, StoredTtsClipSummary>();

  for (const [key, clip] of memoryCache.entries()) {
    if (!clip?.audioBase64) continue;
    byKey.set(key, {
      key,
      audioBase64: clip.audioBase64,
      mimeType: clip.mimeType || 'audio/wav',
      lastUsedAt: Date.now(),
    });
  }

  const db = await openCacheDb();
  if (!db) return Array.from(byKey.values());

  const idbRecords = await new Promise<StoredClipRecord[]>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => resolve((req.result as StoredClipRecord[]) ?? []);
      req.onerror = () => resolve([]);
    } catch {
      resolve([]);
    }
  });

  for (const rec of idbRecords) {
    if (!rec?.key || !rec.audioBase64) continue;
    if (!byKey.has(rec.key)) {
      byKey.set(rec.key, {
        key: rec.key,
        audioBase64: rec.audioBase64,
        mimeType: rec.mimeType || 'audio/wav',
        lastUsedAt: Number(rec.lastUsedAt || 0),
      });
    }
  }

  return Array.from(byKey.values());
}

