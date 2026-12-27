import type { AppTab } from '../types/language';

export interface ParsedAppRoute {
  tab: AppTab;
  phoneticsMode?: 'chart' | 'ear-trainer';
  phonemeId?: string;
  earTargetId?: string;
  shadowingDrillId?: string;
  phrasalId?: string;
  phrasebookSection?: 'catalog' | 'saved';
}

const VALID_TABS = new Set<AppTab>(['phonetics', 'shadowing', 'phrasebook', 'game', 'progress']);

function safeDecode(segment: string): string {
  try {
    return decodeURIComponent(segment).trim();
  } catch {
    return segment.trim();
  }
}

export function parseAppHash(hash: string | null | undefined): ParsedAppRoute {
  if (!hash) {
    return { tab: 'phonetics', phoneticsMode: 'chart' };
  }
  const normalized = hash.replace(/^#\/?/, '').trim();
  if (!normalized) {
    return { tab: 'phonetics', phoneticsMode: 'chart' };
  }

  const parts = normalized.split('/').filter(Boolean).map(safeDecode);
  const rawTab = parts[0]?.toLowerCase() as AppTab | undefined;
  if (!rawTab || !VALID_TABS.has(rawTab)) {
    return { tab: 'phonetics', phoneticsMode: 'chart' };
  }

  if (rawTab === 'phonetics') {
    const sub = parts[1]?.toLowerCase();
    if (sub === 'ear-trainer') {
      const earTargetId = parts[2] || undefined;
      return {
        tab: 'phonetics',
        phoneticsMode: 'ear-trainer',
        ...(earTargetId ? { earTargetId } : {}),
      };
    }
    if (sub === 'phoneme' && parts[2]) {
      return {
        tab: 'phonetics',
        phoneticsMode: 'chart',
        phonemeId: parts[2],
      };
    }
    return { tab: 'phonetics', phoneticsMode: 'chart' };
  }

  if (rawTab === 'shadowing') {
    const drillId = parts[1] || undefined;
    return {
      tab: 'shadowing',
      ...(drillId ? { shadowingDrillId: drillId } : {}),
    };
  }

  if (rawTab === 'phrasebook') {
    const sub = parts[1];
    if (sub?.toLowerCase() === 'saved') {
      return { tab: 'phrasebook', phrasebookSection: 'saved' };
    }
    if (sub) {
      return { tab: 'phrasebook', phrasebookSection: 'catalog', phrasalId: sub };
    }
    return { tab: 'phrasebook', phrasebookSection: 'catalog' };
  }

  if (rawTab === 'game') {
    return { tab: 'game' };
  }

  return { tab: 'progress' };
}

export function buildAppHash(route: ParsedAppRoute): string {
  if (route.tab === 'phonetics') {
    if (route.phoneticsMode === 'ear-trainer') {
      if (route.earTargetId) {
        return `#phonetics/ear-trainer/${encodeURIComponent(route.earTargetId)}`;
      }
      return '#phonetics/ear-trainer';
    }
    if (route.phonemeId) {
      return `#phonetics/phoneme/${encodeURIComponent(route.phonemeId)}`;
    }
    return '#phonetics';
  }

  if (route.tab === 'shadowing') {
    if (route.shadowingDrillId) {
      return `#shadowing/${encodeURIComponent(route.shadowingDrillId)}`;
    }
    return '#shadowing';
  }

  if (route.tab === 'phrasebook') {
    if (route.phrasebookSection === 'saved') {
      return '#phrasebook/saved';
    }
    if (route.phrasalId) {
      return `#phrasebook/${encodeURIComponent(route.phrasalId)}`;
    }
    return '#phrasebook';
  }

  if (route.tab === 'game') {
    return '#game';
  }

  return '#progress';
}
