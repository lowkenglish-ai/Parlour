import type { CefrLevel, ManualAudioMeta } from '../types/language';
import type { PhrasalVerbCategory, PhrasalVerbEntry } from '../data/phrasalVerbs';
import {
  buildPhrasalExampleSlot,
  buildPhrasalVerbSlot,
  resolveManualClipMeta,
} from './manualAudioStore';

export type PhrasalVerbStatusFilter = 'all' | 'learning' | 'mastered';

export interface PhrasalAudioItemStatus {
  item: PhrasalVerbEntry;
  verbSlotKey: string;
  exampleSlotKey: string;
  verbMeta: ManualAudioMeta | null;
  exampleMeta: ManualAudioMeta | null;
  hasVerbAudio: boolean;
  hasExampleAudio: boolean;
  missingCount: number;
}

export interface PhrasalAudioSummary {
  rows: PhrasalAudioItemStatus[];
  missingRows: PhrasalAudioItemStatus[];
  totalClips: number;
  coveredClips: number;
  missingClips: number;
}

export interface PhrasalVerbFilterOptions {
  category: PhrasalVerbCategory | 'all';
  level: CefrLevel | 'all';
  status: PhrasalVerbStatusFilter;
  query: string;
  masteredIds: ReadonlySet<string>;
  onlyMissingAudio?: boolean;
  missingAudioIds?: ReadonlySet<string>;
}

export interface PhrasalVerbStats {
  total: number;
  mastered: number;
  learning: number;
  byCategory: Record<PhrasalVerbCategory, number>;
}

export function normalizePhrasalSearch(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/\s+/g, ' ');
}

export function filterPhrasalVerbs(
  items: PhrasalVerbEntry[],
  options: PhrasalVerbFilterOptions,
): PhrasalVerbEntry[] {
  const q = normalizePhrasalSearch(options.query);

  return items.filter((item) => {
    if (options.category !== 'all' && item.category !== options.category) {
      return false;
    }
    if (options.level !== 'all' && item.level !== options.level) {
      return false;
    }
    const isMastered = options.masteredIds.has(item.id);
    if (options.status === 'mastered' && !isMastered) {
      return false;
    }
    if (options.status === 'learning' && isMastered) {
      return false;
    }
    if (options.onlyMissingAudio && options.missingAudioIds && !options.missingAudioIds.has(item.id)) {
      return false;
    }
    if (!q) return true;

    const haystack = normalizePhrasalSearch(
      `${item.verb} ${item.meaningEs} ${item.exampleEn} ${item.exampleEs} ${item.tipEs} ${item.category} ${item.structure} ${item.level}`,
    );
    return haystack.includes(q);
  });
}

export function computePhrasalVerbStats(
  items: PhrasalVerbEntry[],
  masteredIds: ReadonlySet<string>,
): PhrasalVerbStats {
  const byCategory: Record<PhrasalVerbCategory, number> = {
    Cotidiano: 0,
    Trabajo: 0,
    Social: 0,
    Viajes: 0,
  };
  let mastered = 0;

  for (const item of items) {
    byCategory[item.category] = (byCategory[item.category] ?? 0) + 1;
    if (masteredIds.has(item.id)) {
      mastered += 1;
    }
  }

  return {
    total: items.length,
    mastered,
    learning: items.length - mastered,
    byCategory,
  };
}

export function toggleIdInList(list: string[], id: string): string[] {
  if (list.includes(id)) {
    return list.filter((item) => item !== id);
  }
  return [...list, id];
}

/**
 * Merges cloud-published phrasal verbs (shown first, newest updated first) with the built-in
 * catalog, deduplicating cleanly by ID or normalized verb string.
 */
export function mergePhrasalVerbCatalog(
  cloudItems: PhrasalVerbEntry[],
  builtInItems: PhrasalVerbEntry[],
): PhrasalVerbEntry[] {
  const sortedCloud = [...cloudItems]
    .map((item) => ({ ...item, source: 'cloud' as const }))
    .sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));

  const seenIds = new Set<string>();
  const seenVerbs = new Set<string>();
  const merged: PhrasalVerbEntry[] = [];

  for (const item of sortedCloud) {
    const verbKey = normalizePhrasalSearch(item.verb);
    if (seenIds.has(item.id) || (verbKey && seenVerbs.has(verbKey))) continue;
    seenIds.add(item.id);
    if (verbKey) seenVerbs.add(verbKey);
    merged.push(item);
  }

  for (const item of builtInItems) {
    const verbKey = normalizePhrasalSearch(item.verb);
    if (seenIds.has(item.id) || (verbKey && seenVerbs.has(verbKey))) continue;
    seenIds.add(item.id);
    if (verbKey) seenVerbs.add(verbKey);
    merged.push({ ...item, source: 'builtin' as const });
  }

  return merged;
}

/**
 * Inspects every phrasal verb in the catalog against `manualAudioIndex` and separates
 * items missing their verb clip, example clip, or both so admins can upload them directly.
 */
export function collectPhrasalAudioStatus(
  items: PhrasalVerbEntry[],
  manualAudioIndex: Record<string, ManualAudioMeta>,
  activeVoiceId = 'Kore',
): PhrasalAudioSummary {
  const rows: PhrasalAudioItemStatus[] = [];
  const missingRows: PhrasalAudioItemStatus[] = [];
  let missingClips = 0;

  for (const item of items) {
    const verbSlotKey = buildPhrasalVerbSlot(item.id);
    const exampleSlotKey = buildPhrasalExampleSlot(item.id);
    const verbMeta = resolveManualClipMeta(manualAudioIndex, verbSlotKey, activeVoiceId);
    const exampleMeta = resolveManualClipMeta(manualAudioIndex, exampleSlotKey, activeVoiceId);
    const hasVerbAudio = Boolean(verbMeta);
    const hasExampleAudio = Boolean(exampleMeta);
    const missingCount = (hasVerbAudio ? 0 : 1) + (hasExampleAudio ? 0 : 1);

    const row: PhrasalAudioItemStatus = {
      item,
      verbSlotKey,
      exampleSlotKey,
      verbMeta,
      exampleMeta,
      hasVerbAudio,
      hasExampleAudio,
      missingCount,
    };

    rows.push(row);
    if (missingCount > 0) {
      missingRows.push(row);
      missingClips += missingCount;
    }
  }

  const totalClips = items.length * 2;
  return {
    rows,
    missingRows,
    totalClips,
    coveredClips: Math.max(0, totalClips - missingClips),
    missingClips,
  };
}

