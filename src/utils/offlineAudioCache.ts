import type { ManualAudioMeta } from '../types/language';

export const OFFLINE_AUDIO_CACHE_NAME = 'parlour-bundled-audio-cache';

export interface BundledAudioAsset {
  url: string;
  sizeBytes: number;
  group: 'phonetics' | 'shadowing' | 'phrasal';
}

export interface OfflineAudioCacheSnapshot {
  supported: boolean;
  totalCount: number;
  totalBytes: number;
  cachedCount: number;
  cachedBytes: number;
  missingAssets: BundledAudioAsset[];
  isComplete: boolean;
}

export interface OfflineAudioDownloadProgress {
  status: 'idle' | 'checking' | 'downloading' | 'ready' | 'error';
  totalCount: number;
  totalBytes: number;
  cachedCount: number;
  cachedBytes: number;
  failedCount: number;
  errorMessage: string | null;
}

export interface MinimalCacheLike {
  keys: () => Promise<readonly { url: string }[]>;
  put: (request: string | Request, response: Response) => Promise<void>;
}

export interface MinimalCacheStorageLike {
  open: (cacheName: string) => Promise<MinimalCacheLike>;
}

function classifyAssetGroup(url: string, meta: ManualAudioMeta): BundledAudioAsset['group'] {
  if (
    meta.category === 'phoneme-drill' ||
    meta.category === 'phoneme-word' ||
    meta.category === 'phoneme-pair' ||
    url.startsWith('/audio/phonetics/')
  ) {
    return 'phonetics';
  }
  if (url.startsWith('/audio/shadowing/') || meta.slotKey.startsWith('shadowing:')) {
    return 'shadowing';
  }
  return 'phrasal';
}

const GROUP_PRIORITY: Record<BundledAudioAsset['group'], number> = {
  phonetics: 0,
  shadowing: 1,
  phrasal: 2,
};

/**
 * Extracts deduplicated, deterministically ordered local /audio/* assets from the bundled index.
 * Core IPA phonetics clips come first, followed by shadowing and phrasal verbs.
 */
export function extractBundledAudioAssets(
  index: Record<string, ManualAudioMeta>,
): BundledAudioAsset[] {
  const byUrl = new Map<string, BundledAudioAsset>();

  for (const meta of Object.values(index)) {
    const rawUrl = meta?.staticUrl?.trim();
    if (!rawUrl || !rawUrl.startsWith('/audio/')) continue;
    if (byUrl.has(rawUrl)) continue;
    byUrl.set(rawUrl, {
      url: rawUrl,
      sizeBytes: typeof meta.sizeBytes === 'number' && meta.sizeBytes > 0 ? meta.sizeBytes : 0,
      group: classifyAssetGroup(rawUrl, meta),
    });
  }

  return Array.from(byUrl.values()).sort((a, b) => {
    const groupDiff = GROUP_PRIORITY[a.group] - GROUP_PRIORITY[b.group];
    if (groupDiff !== 0) return groupDiff;
    return a.url.localeCompare(b.url);
  });
}

export function formatMegabytesLabel(bytes: number): string {
  if (bytes <= 0) return '0 MB';
  const mb = bytes / (1024 * 1024);
  if (mb < 0.1) return '<0.1 MB';
  return `${mb.toFixed(1)} MB`;
}

function normalizeCacheUrlPathname(rawUrl: string): string {
  try {
    return new URL(rawUrl, 'https://parlour.local').pathname;
  } catch {
    return rawUrl;
  }
}

export async function inspectOfflineAudioCache(
  assets: BundledAudioAsset[],
  cacheStorage: MinimalCacheStorageLike | undefined = typeof window !== 'undefined' && 'caches' in window
    ? window.caches
    : undefined,
): Promise<OfflineAudioCacheSnapshot> {
  const totalCount = assets.length;
  const totalBytes = assets.reduce((sum, item) => sum + item.sizeBytes, 0);

  if (!cacheStorage || typeof cacheStorage.open !== 'function') {
    return {
      supported: false,
      totalCount,
      totalBytes,
      cachedCount: 0,
      cachedBytes: 0,
      missingAssets: assets,
      isComplete: false,
    };
  }

  try {
    const cache = await cacheStorage.open(OFFLINE_AUDIO_CACHE_NAME);
    const keys = await cache.keys();
    const cachedPaths = new Set(keys.map((req) => normalizeCacheUrlPathname(req.url)));

    let cachedCount = 0;
    let cachedBytes = 0;
    const missingAssets: BundledAudioAsset[] = [];

    for (const asset of assets) {
      if (cachedPaths.has(asset.url)) {
        cachedCount += 1;
        cachedBytes += asset.sizeBytes;
      } else {
        missingAssets.push(asset);
      }
    }

    return {
      supported: true,
      totalCount,
      totalBytes,
      cachedCount,
      cachedBytes,
      missingAssets,
      isComplete: totalCount > 0 && missingAssets.length === 0,
    };
  } catch {
    return {
      supported: false,
      totalCount,
      totalBytes,
      cachedCount: 0,
      cachedBytes: 0,
      missingAssets: assets,
      isComplete: false,
    };
  }
}

export async function precacheBundledAudios(options: {
  assets: BundledAudioAsset[];
  concurrency?: number;
  signal?: AbortSignal;
  onProgress?: (progress: OfflineAudioDownloadProgress) => void;
  fetcher?: (input: string, init?: RequestInit) => Promise<Response>;
  cacheStorage?: MinimalCacheStorageLike;
  origin?: string;
}): Promise<OfflineAudioDownloadProgress> {
  const {
    assets,
    concurrency = 6,
    signal,
    onProgress,
    fetcher = typeof fetch === 'function' ? fetch.bind(globalThis) : undefined,
    cacheStorage = typeof window !== 'undefined' && 'caches' in window ? window.caches : undefined,
    origin = typeof window !== 'undefined' ? window.location.origin : 'https://parlour.local',
  } = options;

  const totalCount = assets.length;
  const totalBytes = assets.reduce((sum, item) => sum + item.sizeBytes, 0);

  if (!cacheStorage || typeof cacheStorage.open !== 'function' || !fetcher) {
    const unsupported: OfflineAudioDownloadProgress = {
      status: 'error',
      totalCount,
      totalBytes,
      cachedCount: 0,
      cachedBytes: 0,
      failedCount: totalCount,
      errorMessage: 'Este navegador no admite almacenamiento sin conexión para audios.',
    };
    onProgress?.(unsupported);
    return unsupported;
  }

  const initial = await inspectOfflineAudioCache(assets, cacheStorage);
  let cachedCount = initial.cachedCount;
  let cachedBytes = initial.cachedBytes;
  let failedCount = 0;

  if (initial.isComplete) {
    const ready: OfflineAudioDownloadProgress = {
      status: 'ready',
      totalCount,
      totalBytes,
      cachedCount,
      cachedBytes,
      failedCount: 0,
      errorMessage: null,
    };
    onProgress?.(ready);
    return ready;
  }

  const cache = await cacheStorage.open(OFFLINE_AUDIO_CACHE_NAME);
  const queue = [...initial.missingAssets];
  const workerCount = Math.max(1, Math.min(concurrency, queue.length));

  const emitProgress = (status: OfflineAudioDownloadProgress['status'], errorMessage: string | null = null) => {
    onProgress?.({
      status,
      totalCount,
      totalBytes,
      cachedCount,
      cachedBytes,
      failedCount,
      errorMessage,
    });
  };

  emitProgress('downloading');

  let aborted = Boolean(signal?.aborted);

  const workers = Array.from({ length: workerCount }, async () => {
    while (queue.length > 0 && !aborted) {
      if (signal?.aborted) {
        aborted = true;
        break;
      }
      const next = queue.shift();
      if (!next) break;
      try {
        const requestUrl = new URL(next.url, origin).href;
        const response = await fetcher(next.url, { signal, cache: 'no-cache' });
        if (!response || !response.ok) {
          failedCount += 1;
        } else {
          await cache.put(requestUrl, response.clone());
          cachedCount += 1;
          cachedBytes += next.sizeBytes;
        }
      } catch (err) {
        if (signal?.aborted || (err instanceof DOMException && err.name === 'AbortError')) {
          aborted = true;
          break;
        }
        failedCount += 1;
      }
      emitProgress('downloading');
    }
  });

  await Promise.all(workers);

  if (aborted) {
    const cancelled: OfflineAudioDownloadProgress = {
      status: cachedCount >= totalCount && totalCount > 0 ? 'ready' : 'idle',
      totalCount,
      totalBytes,
      cachedCount,
      cachedBytes,
      failedCount,
      errorMessage: null,
    };
    onProgress?.(cancelled);
    return cancelled;
  }

  if (failedCount > 0 || cachedCount < totalCount) {
    const errored: OfflineAudioDownloadProgress = {
      status: 'error',
      totalCount,
      totalBytes,
      cachedCount,
      cachedBytes,
      failedCount,
      errorMessage: `No se pudieron guardar ${Math.max(failedCount, totalCount - cachedCount)} audios. Revisa tu conexión e intenta de nuevo.`,
    };
    onProgress?.(errored);
    return errored;
  }

  const ready: OfflineAudioDownloadProgress = {
    status: 'ready',
    totalCount,
    totalBytes,
    cachedCount,
    cachedBytes,
    failedCount: 0,
    errorMessage: null,
  };
  onProgress?.(ready);
  return ready;
}
