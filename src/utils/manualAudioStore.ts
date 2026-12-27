import type {
  LanguageCode,
  ManualAudioCategory,
  ManualAudioMeta,
  VoiceProfile,
} from '../types/language';

export const MAX_MANUAL_AUDIO_BYTES = 10 * 1024 * 1024; // 10 MB per local audio clip
export const MAX_SHARED_CLOUD_AUDIO_BYTES = 550 * 1024; // 550 KB binary (~733 KB Base64, safely under Firestore 1 MB limit)
export const MAX_SHARED_CLOUD_BASE64_LENGTH = 760_000;
export const ADMIN_EMAIL = 'lowkenglish@gmail.com';
export const ANY_VOICE_SCOPE = 'any';

const DB_NAME = 'parlour_manual_audio_v1';
const DB_VERSION = 2;
const STORE_NAME = 'manual_clips';
const SHARED_CACHE_STORE = 'shared_cloud_cache';

const ACCEPTED_AUDIO_EXTENSIONS = ['.mp3', '.wav', '.m4a', '.ogg', '.webm'];
const ACCEPTED_AUDIO_MIMES = new Set([
  'audio/mpeg',
  'audio/mp3',
  'audio/wav',
  'audio/x-wav',
  'audio/wave',
  'audio/mp4',
  'audio/x-m4a',
  'audio/aac',
  'audio/ogg',
  'audio/webm',
]);

export interface LocalManualAudioRecord extends ManualAudioMeta {
  blob: Blob;
}

type StoredManualAudioRecord = LocalManualAudioRecord;

interface StoredSharedCloudCacheRecord {
  clipId: string;
  updatedAt: string;
  mimeType: string;
  blob: Blob;
}

let dbPromise: Promise<IDBDatabase | null> | null = null;

/**
 * Deterministic lightweight hash for dialogue lines so repeated lines in a scenario
 * map cleanly to the same manual audio slot key.
 */
export function hashSlotText(text: string): string {
  const normalized = text.trim().toLowerCase().replace(/\s+/g, ' ');
  let hash = 2166136261;
  for (let i = 0; i < normalized.length; i += 1) {
    hash ^= normalized.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36);
}

export function buildPhonemeDrillSlot(phonemeId: string): string {
  return `phoneme-drill:${phonemeId.trim()}`;
}

export function buildPhonemeWordSlot(phonemeId: string, word: string): string {
  return `phoneme-word:${phonemeId.trim()}:${word.trim().toLowerCase()}`;
}

export function buildPhonemePairSlot(phonemeId: string): string {
  return `phoneme-pair:${phonemeId.trim()}`;
}

export function buildScenarioOpeningSlot(scenarioId: string, language: LanguageCode): string {
  return `scenario-opening:${scenarioId.trim()}:${language}`;
}

export function buildScenarioLineSlot(
  scenarioId: string,
  language: LanguageCode,
  text: string,
): string {
  return `scenario-line:${scenarioId.trim()}:${language}:${hashSlotText(text)}`;
}

export function buildPhrasalVerbSlot(phrasalId: string): string {
  return `phrasal-verb:${phrasalId.trim()}`;
}

export function buildPhrasalExampleSlot(phrasalId: string): string {
  return `phrasal-example:${phrasalId.trim()}`;
}

export function buildManualAudioRecordKey(slotKey: string, voiceScope = ANY_VOICE_SCOPE): string {
  return `${slotKey}::${voiceScope || ANY_VOICE_SCOPE}`;
}

/**
 * Deterministic Firestore-safe document ID strictly matching ^[a-zA-Z0-9_-]{1,128}$
 * so slot keys with colons or accents never fail path variable validation.
 */
export function toCloudClipDocId(slotKey: string, voiceScope = ANY_VOICE_SCOPE): string {
  const recordKey = buildManualAudioRecordKey(slotKey, voiceScope);
  const slug = slotKey
    .replace(/[^a-zA-Z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  const voiceSlug = (voiceScope || ANY_VOICE_SCOPE)
    .replace(/[^a-zA-Z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 24);
  const digest = hashSlotText(recordKey);
  const base = `clip-${slug || 'audio'}-${voiceSlug || 'any'}-${digest}`;
  return base.slice(0, 128);
}

export function isAdminEmailUser(
  user?: { email?: string | null; emailVerified?: boolean | null } | null,
): boolean {
  return Boolean(user?.emailVerified && user.email?.trim().toLowerCase() === ADMIN_EMAIL);
}

/**
 * Merges bundled official audio metadata, shared cloud audio metadata, and local browser overrides.
 * Precedence: bundled < shared cloud < local override on this device.
 */
export function mergeAudioMetaIndexes(
  sharedIndex: Record<string, ManualAudioMeta>,
  localIndex: Record<string, ManualAudioMeta>,
  bundledIndex?: Record<string, ManualAudioMeta>,
): Record<string, ManualAudioMeta> {
  const merged: Record<string, ManualAudioMeta> = {};
  if (bundledIndex) {
    for (const [key, meta] of Object.entries(bundledIndex)) {
      merged[key] = { ...meta, storage: 'cloud' };
    }
  }
  for (const [key, meta] of Object.entries(sharedIndex)) {
    merged[key] = { ...meta, storage: 'cloud' };
  }
  for (const [key, meta] of Object.entries(localIndex)) {
    merged[key] = { ...meta, storage: 'local' };
  }
  return merged;
}

/**
 * Merges built-in voices, admin-published shared voices, and local browser-only custom voices.
 */
export function mergeVoiceLists(
  builtInVoices: VoiceProfile[],
  sharedVoices: VoiceProfile[],
  localVoices: VoiceProfile[],
): VoiceProfile[] {
  const seen = new Set<string>(builtInVoices.map((v) => v.id));
  const result: VoiceProfile[] = [...builtInVoices];

  for (const v of sharedVoices) {
    if (!v?.id || seen.has(v.id)) continue;
    seen.add(v.id);
    result.push({ ...v, isCustom: true, source: 'shared' });
  }

  for (const v of localVoices) {
    if (!v?.id || seen.has(v.id)) continue;
    seen.add(v.id);
    result.push({ ...v, isCustom: true, source: 'local' });
  }

  return result;
}

/**
 * Resolves manual audio metadata from the in-memory index, prioritizing an audio clip
 * attached specifically to the active voice and falling back to a shared ('any') clip.
 * For phoneme-word slots, also reuses an existing clip of the exact same word stored
 * under another phoneme (e.g. "cat" shared by /æ/ and /t/).
 */
export function resolveManualClipMeta(
  index: Record<string, ManualAudioMeta>,
  slotKey?: string,
  activeVoiceId?: string,
): ManualAudioMeta | null {
  if (!slotKey) return null;
  if (activeVoiceId) {
    const specific = index[buildManualAudioRecordKey(slotKey, activeVoiceId)];
    if (specific) return specific;
  }
  const shared = index[buildManualAudioRecordKey(slotKey, ANY_VOICE_SCOPE)];
  if (shared) return shared;

  if (slotKey.startsWith('phoneme-word:')) {
    const parts = slotKey.split(':');
    const normalizedWord = parts.length >= 3 ? parts.slice(2).join(':').trim().toLowerCase() : '';
    if (normalizedWord) {
      const suffix = `:${normalizedWord}`;
      let anyScopeMatch: ManualAudioMeta | null = null;
      for (const meta of Object.values(index)) {
        if (!meta?.slotKey?.startsWith('phoneme-word:') || !meta.slotKey.endsWith(suffix)) {
          continue;
        }
        if (activeVoiceId && meta.voiceScope === activeVoiceId) {
          return meta;
        }
        if (meta.voiceScope === ANY_VOICE_SCOPE && !anyScopeMatch) {
          anyScopeMatch = meta;
        }
      }
      if (anyScopeMatch) return anyScopeMatch;
    }
  }

  return null;
}

/**
 * Validates file type and size before decoding or storing in IndexedDB.
 */
export function validateAudioFile(file: {
  name: string;
  type: string;
  size: number;
}): { ok: true } | { ok: false; error: string } {
  if (!file || typeof file.size !== 'number' || file.size <= 0) {
    return { ok: false, error: 'El archivo seleccionado está vacío.' };
  }
  if (file.size > MAX_MANUAL_AUDIO_BYTES) {
    return {
      ok: false,
      error: 'El audio supera el límite de 10 MB. Comprime el archivo a MP3 o recórtalo antes de subirlo.',
    };
  }
  const lowerName = (file.name || '').toLowerCase();
  const mime = (file.type || '').toLowerCase().split(';')[0].trim();
  const hasValidExt = ACCEPTED_AUDIO_EXTENSIONS.some((ext) => lowerName.endsWith(ext));
  const hasValidMime = ACCEPTED_AUDIO_MIMES.has(mime) || mime.startsWith('audio/');

  if (!hasValidExt && !hasValidMime) {
    return {
      ok: false,
      error: 'Formato no compatible. Sube un archivo MP3, WAV, M4A u OGG.',
    };
  }
  return { ok: true };
}

/**
 * Validates that an audio file fits comfortably under Firestore's 1 MB document limit
 * after Base64 encoding (550 KB binary -> ~733 KB Base64).
 */
export function validateSharedCloudAudioFile(file: {
  name: string;
  type: string;
  size: number;
}): { ok: true } | { ok: false; error: string } {
  const baseCheck = validateAudioFile(file);
  if (!baseCheck.ok) return baseCheck;
  if (file.size > MAX_SHARED_CLOUD_AUDIO_BYTES) {
    return {
      ok: false,
      error: `Para publicarlo para todos los usuarios el archivo debe pesar 550 KB o menos (pesa ${formatFileSize(file.size)}). Comprímelo a MP3 (64-96 kbps) o desactiva «Publicar para todos» para guardarlo solo en este equipo.`,
    };
  }
  return { ok: true };
}

export function formatAudioDuration(seconds?: number): string {
  if (typeof seconds !== 'number' || !Number.isFinite(seconds) || seconds <= 0) {
    return 'Audio';
  }
  if (seconds < 60) {
    return `${seconds.toFixed(1)} s`;
  }
  const mins = Math.floor(seconds / 60);
  const secs = Math.round(seconds % 60);
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function openManualAudioDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || typeof indexedDB === 'undefined') {
    return Promise.resolve(null);
  }
  if (!dbPromise) {
    dbPromise = new Promise((resolve) => {
      try {
        const req = indexedDB.open(DB_NAME, DB_VERSION);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(STORE_NAME)) {
            const store = db.createObjectStore(STORE_NAME, { keyPath: 'key' });
            store.createIndex('slotKey', 'slotKey', { unique: false });
            store.createIndex('category', 'category', { unique: false });
          }
          if (!db.objectStoreNames.contains(SHARED_CACHE_STORE)) {
            db.createObjectStore(SHARED_CACHE_STORE, { keyPath: 'clipId' });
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

/**
 * Decodes an uploaded audio file briefly via Web Audio API to confirm browser compatibility
 * and extract its real playback duration in seconds.
 */
export async function probeAudioFileDuration(file: File): Promise<number | undefined> {
  if (typeof window === 'undefined') return undefined;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return undefined;

  let ctx: AudioContext | null = null;
  try {
    const buffer = await file.arrayBuffer();
    ctx = new AudioCtx();
    const decoded = await ctx.decodeAudioData(buffer.slice(0));
    return Number.isFinite(decoded.duration) ? decoded.duration : undefined;
  } catch {
    // Some browsers only decode certain codecs via HTMLAudioElement; let fallback proceed
    return undefined;
  } finally {
    if (ctx) {
      void ctx.close().catch(() => {
        // ignore close errors
      });
    }
  }
}

export async function listManualAudioMetadata(): Promise<Record<string, ManualAudioMeta>> {
  const db = await openManualAudioDb();
  if (!db) return {};

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => {
        const rows = (req.result as StoredManualAudioRecord[]) ?? [];
        const index: Record<string, ManualAudioMeta> = {};
        for (const row of rows) {
          if (!row?.key) continue;
          index[row.key] = {
            key: row.key,
            slotKey: row.slotKey,
            voiceScope: row.voiceScope,
            category: row.category,
            label: row.label,
            fileName: row.fileName,
            mimeType: row.mimeType,
            sizeBytes: row.sizeBytes,
            durationSeconds: row.durationSeconds,
            updatedAt: row.updatedAt,
            storage: 'local',
          };
        }
        resolve(index);
      };
      req.onerror = () => resolve({});
    } catch {
      resolve({});
    }
  });
}

export async function listAllLocalManualAudioRecords(): Promise<LocalManualAudioRecord[]> {
  const db = await openManualAudioDb();
  if (!db) return [];

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => {
        const rows = (req.result as StoredManualAudioRecord[]) ?? [];
        resolve(rows.filter((row) => Boolean(row?.key && row.slotKey && row.blob)));
      };
      req.onerror = () => resolve([]);
    } catch {
      resolve([]);
    }
  });
}

export async function saveManualAudioFile(params: {
  file: File;
  slotKey: string;
  voiceScope?: string;
  category: ManualAudioCategory;
  label: string;
}): Promise<ManualAudioMeta> {
  const check = validateAudioFile(params.file);
  if (!check.ok) {
    throw new Error(check.error);
  }

  const db = await openManualAudioDb();
  if (!db) {
    throw new Error('Tu navegador no admite almacenamiento local (IndexedDB) para audios.');
  }

  const durationSeconds = await probeAudioFileDuration(params.file);
  const voiceScope = params.voiceScope || ANY_VOICE_SCOPE;
  const key = buildManualAudioRecordKey(params.slotKey, voiceScope);
  const mimeType =
    params.file.type ||
    (params.file.name.toLowerCase().endsWith('.wav') ? 'audio/wav' : 'audio/mpeg');

  const meta: ManualAudioMeta = {
    key,
    slotKey: params.slotKey,
    voiceScope,
    category: params.category,
    label: params.label,
    fileName: params.file.name,
    mimeType,
    sizeBytes: params.file.size,
    durationSeconds,
    updatedAt: new Date().toISOString(),
    storage: 'local',
  };

  const record: StoredManualAudioRecord = {
    ...meta,
    blob: new Blob([await params.file.arrayBuffer()], { type: mimeType }),
  };

  await new Promise<void>((resolve, reject) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(new Error('No se pudo guardar el audio en el navegador.'));
    } catch {
      reject(new Error('No se pudo guardar el audio en el navegador.'));
    }
  });

  return meta;
}

async function getRecordByKey(db: IDBDatabase, key: string): Promise<StoredManualAudioRecord | null> {
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(key);
      req.onsuccess = () => resolve((req.result as StoredManualAudioRecord) ?? null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

/**
 * Fetches the highest-priority manual audio clip for a slot:
 * 1) Exact (slotKey, activeVoiceId), 2) Shared (slotKey, 'any').
 */
export async function getManualAudioClipForPlayback(
  slotKey: string,
  activeVoiceId?: string,
): Promise<{ blob: Blob; meta: ManualAudioMeta } | null> {
  const db = await openManualAudioDb();
  if (!db) return null;

  if (activeVoiceId) {
    const exact = await getRecordByKey(db, buildManualAudioRecordKey(slotKey, activeVoiceId));
    if (exact?.blob) {
      const { blob, ...meta } = exact;
      return { blob, meta };
    }
  }

  const shared = await getRecordByKey(db, buildManualAudioRecordKey(slotKey, ANY_VOICE_SCOPE));
  if (shared?.blob) {
    const { blob, ...meta } = shared;
    return { blob, meta };
  }

  return null;
}

export async function deleteManualAudioClip(key: string): Promise<void> {
  const db = await openManualAudioDb();
  if (!db) return;

  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function getCachedSharedCloudBlob(
  clipId: string,
  expectedUpdatedAt?: string,
): Promise<Blob | null> {
  const db = await openManualAudioDb();
  if (!db) return null;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(SHARED_CACHE_STORE, 'readonly');
      const req = tx.objectStore(SHARED_CACHE_STORE).get(clipId);
      req.onsuccess = () => {
        const rec = req.result as StoredSharedCloudCacheRecord | undefined;
        if (!rec?.blob) {
          resolve(null);
          return;
        }
        if (expectedUpdatedAt && rec.updatedAt && rec.updatedAt !== expectedUpdatedAt) {
          resolve(null);
          return;
        }
        resolve(rec.blob);
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function saveCachedSharedCloudBlob(
  clipId: string,
  updatedAt: string,
  blob: Blob,
  mimeType: string,
): Promise<void> {
  const db = await openManualAudioDb();
  if (!db) return;

  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(SHARED_CACHE_STORE, 'readwrite');
      const rec: StoredSharedCloudCacheRecord = {
        clipId,
        updatedAt,
        mimeType,
        blob,
      };
      tx.objectStore(SHARED_CACHE_STORE).put(rec);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function deleteCachedSharedCloudBlob(clipId: string): Promise<void> {
  const db = await openManualAudioDb();
  if (!db) return;

  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(SHARED_CACHE_STORE, 'readwrite');
      tx.objectStore(SHARED_CACHE_STORE).delete(clipId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error('No se pudo leer el archivo de audio para respaldarlo.'));
    reader.readAsDataURL(blob);
  });
}

export function base64ToBlob(base64: string, mimeType: string): Blob {
  const binary = window.atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mimeType || 'audio/mpeg' });
}

export interface VoiceAudioBackupBundle {
  version: 1;
  exportedAt: string;
  customVoices: VoiceProfile[];
  scenarioVoiceMap: Record<string, string>;
  clips: Array<ManualAudioMeta & { audioBase64: string }>;
}

export async function exportVoiceAudioBackup(params: {
  customVoices: VoiceProfile[];
  scenarioVoiceMap: Record<string, string>;
}): Promise<VoiceAudioBackupBundle> {
  const db = await openManualAudioDb();
  const clips: Array<ManualAudioMeta & { audioBase64: string }> = [];

  if (db) {
    const rows = await new Promise<StoredManualAudioRecord[]>((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const req = tx.objectStore(STORE_NAME).getAll();
        req.onsuccess = () => resolve((req.result as StoredManualAudioRecord[]) ?? []);
        req.onerror = () => resolve([]);
      } catch {
        resolve([]);
      }
    });

    for (const row of rows) {
      if (!row?.blob) continue;
      const audioBase64 = await blobToBase64(row.blob);
      const { blob: _ignored, ...meta } = row;
      clips.push({ ...meta, audioBase64 });
    }
  }

  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    customVoices: params.customVoices,
    scenarioVoiceMap: params.scenarioVoiceMap,
    clips,
  };
}

export async function importVoiceAudioBackup(
  rawJson: string,
): Promise<{
  customVoices: VoiceProfile[];
  scenarioVoiceMap: Record<string, string>;
  importedClipCount: number;
  metadataIndex: Record<string, ManualAudioMeta>;
}> {
  let parsed: Partial<VoiceAudioBackupBundle>;
  try {
    parsed = JSON.parse(rawJson) as Partial<VoiceAudioBackupBundle>;
  } catch {
    throw new Error('El archivo seleccionado no es un respaldo JSON válido de Parlour.');
  }

  if (parsed.version !== 1 || !Array.isArray(parsed.clips)) {
    throw new Error('El archivo de respaldo no tiene el formato esperado de Parlour.');
  }

  const db = await openManualAudioDb();
  let importedClipCount = 0;

  if (db && parsed.clips.length > 0) {
    for (const item of parsed.clips) {
      if (!item?.key || !item?.slotKey || !item?.audioBase64) continue;
      const blob = base64ToBlob(item.audioBase64, item.mimeType || 'audio/mpeg');
      const record: StoredManualAudioRecord = {
        key: item.key,
        slotKey: item.slotKey,
        voiceScope: item.voiceScope || ANY_VOICE_SCOPE,
        category: item.category || 'phoneme-drill',
        label: item.label || item.fileName || 'Audio importado',
        fileName: item.fileName || 'audio.mp3',
        mimeType: item.mimeType || 'audio/mpeg',
        sizeBytes: item.sizeBytes || blob.size,
        durationSeconds: item.durationSeconds,
        updatedAt: item.updatedAt || new Date().toISOString(),
        blob,
      };
      await new Promise<void>((resolve) => {
        try {
          const tx = db.transaction(STORE_NAME, 'readwrite');
          tx.objectStore(STORE_NAME).put(record);
          tx.oncomplete = () => {
            importedClipCount += 1;
            resolve();
          };
          tx.onerror = () => resolve();
        } catch {
          resolve();
        }
      });
    }
  }

  const metadataIndex = await listManualAudioMetadata();
  const customVoices = Array.isArray(parsed.customVoices) ? parsed.customVoices : [];
  const scenarioVoiceMap =
    parsed.scenarioVoiceMap && typeof parsed.scenarioVoiceMap === 'object'
      ? parsed.scenarioVoiceMap
      : {};

  return {
    customVoices,
    scenarioVoiceMap,
    importedClipCount,
    metadataIndex,
  };
}
