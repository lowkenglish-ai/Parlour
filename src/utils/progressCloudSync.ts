import type { ShadowingAttemptRecord } from '../data/shadowing';
import type { EarTrainerLifetimeStats } from './earTrainerLogic';

export interface MasteredSyncPlan {
  merged: string[];
  missingInCloud: string[];
}

export interface ShadowingSyncPlan {
  merged: ShadowingAttemptRecord[];
  missingInCloud: ShadowingAttemptRecord[];
}

export interface EarTrainerStatsSyncPlan {
  merged: EarTrainerLifetimeStats;
  needsCloudUpload: boolean;
}

function normalizeIdList(ids: string[]): string[] {
  const seen = new Set<string>();
  const clean: string[] = [];
  for (const raw of ids) {
    if (typeof raw !== 'string') continue;
    const trimmed = raw.trim();
    if (!trimmed || seen.has(trimmed)) continue;
    seen.add(trimmed);
    clean.push(trimmed);
  }
  return clean;
}

/**
 * Merges cloud-synced mastered phrasal verb IDs with any locally mastered IDs
 * saved before sign-in, returning both the unified list and the subset that still
 * needs to be uploaded to Firestore.
 */
export function mergeMasteredPhrasalIds(
  cloudIds: string[],
  localIds: string[],
): MasteredSyncPlan {
  const cleanCloud = normalizeIdList(cloudIds);
  const cleanLocal = normalizeIdList(localIds);
  const cloudSet = new Set(cleanCloud);

  const missingInCloud: string[] = [];
  const merged = [...cleanCloud];

  for (const id of cleanLocal) {
    if (!cloudSet.has(id)) {
      missingInCloud.push(id);
      merged.push(id);
    }
  }

  return { merged, missingInCloud };
}

/**
 * Merges cloud-synced mastered IPA phoneme IDs with locally marked IDs
 * saved before sign-in, returning both the unified list and IDs to upload.
 */
export function mergeMasteredPhonemeIds(
  cloudIds: string[],
  localIds: string[],
): MasteredSyncPlan {
  return mergeMasteredPhrasalIds(cloudIds, localIds);
}

function sanitizeCount(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 0;
  return Math.max(0, Math.round(value));
}

function sanitizeMissesMap(raw: Record<string, number> | undefined): Record<string, number> {
  if (!raw || typeof raw !== 'object') return {};
  const clean: Record<string, number> = {};
  for (const [pairId, count] of Object.entries(raw)) {
    const trimmed = pairId.trim();
    const safeCount = sanitizeCount(count);
    if (!trimmed || safeCount <= 0) continue;
    clean[trimmed] = safeCount;
  }
  return clean;
}

function normalizeEarStats(stats: EarTrainerLifetimeStats): EarTrainerLifetimeStats {
  const totalAnswered = sanitizeCount(stats.totalAnswered);
  const totalCorrect = Math.min(totalAnswered, sanitizeCount(stats.totalCorrect));
  return {
    totalAnswered,
    totalCorrect,
    bestStreak: sanitizeCount(stats.bestStreak),
    completedRounds: sanitizeCount(stats.completedRounds),
    missesByPairId: sanitizeMissesMap(stats.missesByPairId),
  };
}

/**
 * Reconciles cloud-synced Ear Trainer lifetime stats with local pre-sign-in
 * stats without double-counting on repeated logins or page reloads.
 */
export function mergeEarTrainerLifetimeStats(
  cloudStats: EarTrainerLifetimeStats | null,
  localStats: EarTrainerLifetimeStats,
): EarTrainerStatsSyncPlan {
  const cleanLocal = normalizeEarStats(localStats);

  if (!cloudStats) {
    const hasLocalProgress =
      cleanLocal.totalAnswered > 0 ||
      cleanLocal.bestStreak > 0 ||
      cleanLocal.completedRounds > 0 ||
      Object.keys(cleanLocal.missesByPairId).length > 0;
    return {
      merged: cleanLocal,
      needsCloudUpload: hasLocalProgress,
    };
  }

  const cleanCloud = normalizeEarStats(cloudStats);
  const totalAnswered = Math.max(cleanCloud.totalAnswered, cleanLocal.totalAnswered);
  const totalCorrect = Math.min(
    totalAnswered,
    Math.max(cleanCloud.totalCorrect, cleanLocal.totalCorrect),
  );
  const bestStreak = Math.max(cleanCloud.bestStreak, cleanLocal.bestStreak);
  const completedRounds = Math.max(cleanCloud.completedRounds, cleanLocal.completedRounds);

  const mergedMisses: Record<string, number> = { ...cleanCloud.missesByPairId };
  let missesExceedCloud = false;

  for (const [pairId, localCount] of Object.entries(cleanLocal.missesByPairId)) {
    const cloudCount = cleanCloud.missesByPairId[pairId] ?? 0;
    if (localCount > cloudCount) {
      mergedMisses[pairId] = localCount;
      missesExceedCloud = true;
    }
  }

  const needsCloudUpload =
    totalAnswered > cleanCloud.totalAnswered ||
    totalCorrect > cleanCloud.totalCorrect ||
    bestStreak > cleanCloud.bestStreak ||
    completedRounds > cleanCloud.completedRounds ||
    missesExceedCloud;

  return {
    merged: {
      totalAnswered,
      totalCorrect,
      bestStreak,
      completedRounds,
      missesByPairId: mergedMisses,
    },
    needsCloudUpload,
  };
}

function attemptSignature(item: ShadowingAttemptRecord): string {
  return `${item.drillId.trim()}::${item.createdAt.trim()}`;
}

function sortNewestFirst(items: ShadowingAttemptRecord[]): ShadowingAttemptRecord[] {
  return [...items].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/**
 * Merges cloud-synced Shadowing attempt records with local pre-sign-in records.
 * Deduplicates by record ID and (drillId, createdAt) composite signature, keeps
 * cloud records authoritative when both exist, sorts newest-first, and enforces maxItems.
 */
export function mergeShadowingHistory(
  cloudAttempts: ShadowingAttemptRecord[],
  localAttempts: ShadowingAttemptRecord[],
  maxItems = 80,
): ShadowingSyncPlan {
  const safeCap = Math.max(1, Math.round(maxItems));
  const seenIds = new Set<string>();
  const seenSignatures = new Set<string>();
  const merged: ShadowingAttemptRecord[] = [];
  const missingInCloud: ShadowingAttemptRecord[] = [];

  for (const item of sortNewestFirst(cloudAttempts)) {
    if (!item || !item.id || !item.drillId || !item.createdAt) continue;
    const sig = attemptSignature(item);
    if (seenIds.has(item.id) || seenSignatures.has(sig)) continue;
    seenIds.add(item.id);
    seenSignatures.add(sig);
    merged.push(item);
  }

  for (const item of sortNewestFirst(localAttempts)) {
    if (!item || !item.id || !item.drillId || !item.createdAt) continue;
    const sig = attemptSignature(item);
    if (seenIds.has(item.id) || seenSignatures.has(sig)) continue;
    seenIds.add(item.id);
    seenSignatures.add(sig);
    missingInCloud.push(item);
    merged.push(item);
  }

  return {
    merged: sortNewestFirst(merged).slice(0, safeCap),
    missingInCloud: sortNewestFirst(missingInCloud).slice(0, safeCap),
  };
}
