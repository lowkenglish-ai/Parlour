import test from 'node:test';
import assert from 'node:assert/strict';
import type { ManualAudioMeta } from '../types/language';
import {
  extractBundledAudioAssets,
  formatMegabytesLabel,
  inspectOfflineAudioCache,
  precacheBundledAudios,
  type MinimalCacheStorageLike,
  type OfflineAudioDownloadProgress,
} from './offlineAudioCache';

function createSampleMeta(
  overrides: Partial<ManualAudioMeta> & { staticUrl: string; slotKey: string },
): ManualAudioMeta {
  return {
    key: `${overrides.slotKey}::any`,
    voiceScope: 'any',
    category: 'phrasal-verb',
    label: 'Sample',
    fileName: 'sample.mp3',
    mimeType: 'audio/mpeg',
    sizeBytes: 10_000,
    durationSeconds: 1.5,
    updatedAt: '2026-12-16T00:00:00.000Z',
    storage: 'cloud',
    ...overrides,
  };
}

function createMemoryCacheStorage(initialUrls: string[] = []): {
  storage: MinimalCacheStorageLike;
  storedUrls: Set<string>;
} {
  const storedUrls = new Set(initialUrls);
  const storage: MinimalCacheStorageLike = {
    async open() {
      return {
        async keys() {
          return Array.from(storedUrls).map((url) => ({ url }));
        },
        async put(req) {
          const raw = typeof req === 'string' ? req : req.url;
          storedUrls.add(raw);
        },
      };
    },
  };
  return { storage, storedUrls };
}

test('extractBundledAudioAssets deduplicates staticUrl and sorts phonetics -> shadowing -> phrasal', () => {
  const index: Record<string, ManualAudioMeta> = {
    p1: createSampleMeta({
      slotKey: 'phrasal-verb:pv-turn-up',
      category: 'phrasal-verb',
      staticUrl: '/audio/phrasal/verb-pv-turn-up.mp3',
      sizeBytes: 12000,
    }),
    s1: createSampleMeta({
      slotKey: 'shadowing:sh-three-thirty',
      category: 'scenario-line',
      staticUrl: '/audio/shadowing/sh-three-thirty.mp3',
      sizeBytes: 18000,
    }),
    ph1: createSampleMeta({
      slotKey: 'phoneme-drill:v-i-long',
      category: 'phoneme-drill',
      staticUrl: '/audio/phonetics/drill-v-i-long.mp3',
      sizeBytes: 15000,
    }),
    phDup: createSampleMeta({
      slotKey: 'phoneme-drill:v-i-long-dup',
      category: 'phoneme-drill',
      staticUrl: '/audio/phonetics/drill-v-i-long.mp3',
      sizeBytes: 15000,
    }),
    invalid: createSampleMeta({
      slotKey: 'external',
      staticUrl: 'https://example.com/other.mp3',
    }),
  };

  const assets = extractBundledAudioAssets(index);
  assert.equal(assets.length, 3);
  assert.deepEqual(
    assets.map((a) => [a.group, a.url]),
    [
      ['phonetics', '/audio/phonetics/drill-v-i-long.mp3'],
      ['shadowing', '/audio/shadowing/sh-three-thirty.mp3'],
      ['phrasal', '/audio/phrasal/verb-pv-turn-up.mp3'],
    ],
  );
  assert.equal(formatMegabytesLabel(7_444_889), '7.1 MB');
});

test('inspectOfflineAudioCache reports partial cache matches accurately', async () => {
  const assets = extractBundledAudioAssets({
    a: createSampleMeta({
      slotKey: 'phoneme-drill:v-i-long',
      category: 'phoneme-drill',
      staticUrl: '/audio/phonetics/drill-v-i-long.mp3',
      sizeBytes: 1000,
    }),
    b: createSampleMeta({
      slotKey: 'shadowing:sh-1',
      category: 'scenario-line',
      staticUrl: '/audio/shadowing/sh-1.mp3',
      sizeBytes: 2000,
    }),
  });

  const { storage } = createMemoryCacheStorage([
    'https://parlour.app/audio/phonetics/drill-v-i-long.mp3',
  ]);
  const snapshot = await inspectOfflineAudioCache(assets, storage);

  assert.equal(snapshot.supported, true);
  assert.equal(snapshot.totalCount, 2);
  assert.equal(snapshot.cachedCount, 1);
  assert.equal(snapshot.cachedBytes, 1000);
  assert.equal(snapshot.isComplete, false);
  assert.deepEqual(
    snapshot.missingAssets.map((a) => a.url),
    ['/audio/shadowing/sh-1.mp3'],
  );
});

test('precacheBundledAudios downloads missing assets, reports progress, and respects failures', async () => {
  const assets = extractBundledAudioAssets({
    a: createSampleMeta({
      slotKey: 'phoneme-drill:v-i-long',
      category: 'phoneme-drill',
      staticUrl: '/audio/phonetics/drill-v-i-long.mp3',
      sizeBytes: 1024,
    }),
    b: createSampleMeta({
      slotKey: 'shadowing:sh-1',
      category: 'scenario-line',
      staticUrl: '/audio/shadowing/sh-1.mp3',
      sizeBytes: 2048,
    }),
  });

  const { storage, storedUrls } = createMemoryCacheStorage();
  const events: OfflineAudioDownloadProgress[] = [];

  const result = await precacheBundledAudios({
    assets,
    concurrency: 2,
    cacheStorage: storage,
    origin: 'https://parlour.app',
    fetcher: async (url) => new Response(new Uint8Array([1, 2, 3]), { status: 200, headers: { 'x-url': url } }),
    onProgress: (p) => events.push({ ...p }),
  });

  assert.equal(result.status, 'ready');
  assert.equal(result.cachedCount, 2);
  assert.equal(result.failedCount, 0);
  assert.ok(storedUrls.has('https://parlour.app/audio/phonetics/drill-v-i-long.mp3'));
  assert.ok(storedUrls.has('https://parlour.app/audio/shadowing/sh-1.mp3'));
  assert.ok(events.some((e) => e.status === 'downloading'));
  assert.equal(events[events.length - 1]?.status, 'ready');

  // Verify partial error reporting when network fails on missing clip
  const { storage: failingStorage } = createMemoryCacheStorage();
  const failed = await precacheBundledAudios({
    assets,
    cacheStorage: failingStorage,
    origin: 'https://parlour.app',
    fetcher: async (url) =>
      url.includes('sh-1')
        ? new Response(null, { status: 503 })
        : new Response(new Uint8Array([1]), { status: 200 }),
  });
  assert.equal(failed.status, 'error');
  assert.equal(failed.cachedCount, 1);
  assert.equal(failed.failedCount, 1);
});

test('precacheBundledAudios stops cleanly on AbortSignal cancellation', async () => {
  const assets = extractBundledAudioAssets({
    a: createSampleMeta({
      slotKey: 'phoneme-drill:a',
      category: 'phoneme-drill',
      staticUrl: '/audio/phonetics/a.mp3',
    }),
    b: createSampleMeta({
      slotKey: 'phoneme-drill:b',
      category: 'phoneme-drill',
      staticUrl: '/audio/phonetics/b.mp3',
    }),
  });

  const controller = new AbortController();
  const { storage } = createMemoryCacheStorage();
  const result = await precacheBundledAudios({
    assets,
    concurrency: 1,
    signal: controller.signal,
    cacheStorage: storage,
    fetcher: async () => {
      controller.abort();
      throw new DOMException('Aborted', 'AbortError');
    },
  });

  assert.equal(result.status, 'idle');
  assert.equal(result.cachedCount, 0);
});
