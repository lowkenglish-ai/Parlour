import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  Ear,
  LayoutGrid,
  Link2,
  Loader2,
  PanelRightOpen,
  Search,
  Volume2,
  X,
} from 'lucide-react';
import { ENGLISH_PHONEMES } from '../data/phonetics';
import { filterPhonemes } from '../utils/learningLogic';
import { buildMinimalPairPool, type EarTrainerLifetimeStats } from '../utils/earTrainerLogic';
import { copyTextToClipboard } from '../utils/clipboard';
import { buildAppHash } from '../utils/hashRouting';
import {
  shouldHandleKeyShortcut,
  shouldHandleSpaceShortcut,
} from '../utils/keyboardShortcuts';
import {
  buildPhonemeDrillSlot,
  buildPhonemePairSlot,
  buildPhonemeWordSlot,
  resolveManualClipMeta,
} from '../utils/manualAudioStore';
import { EarTrainerPanel } from './EarTrainerPanel';
import { PhonemeMouthDiagram } from './PhonemeMouthDiagram';
import type {
  ManualAudioMeta,
  PhonemeCategory,
  PhonemeEntry,
  VoiceId,
} from '../types/language';

interface PhoneticsViewProps {
  playingAudioId: string | null;
  selectedVoice: VoiceId;
  manualAudioIndex: Record<string, ManualAudioMeta>;
  masteredPhonemeIds: string[];
  onTogglePhonemeMastered: (phonemeId: string) => void;
  earLifetimeStats: EarTrainerLifetimeStats;
  onUpdateEarLifetimeStats: (nextStats: EarTrainerLifetimeStats) => void;
  onPlayAudio: (id: string, text: string, slow: boolean, slotKey?: string) => void;
  focusedPhonemeId?: string | null;
  onClearFocusedPhoneme?: () => void;
  requestedMode?: 'chart' | 'ear-trainer' | null;
  onClearRequestedMode?: () => void;
  focusedEarTargetId?: string | null;
  onClearFocusedEarTarget?: () => void;
  onOpenShadowing?: () => void;
  onSyncHash?: (hash: string) => void;
}

const QUICKSTART_DISMISSED_KEY = 'parlour_quickstart_dismissed_v1';

type CategoryFilter = PhonemeCategory | 'all';

const CATEGORY_META: Record<
  PhonemeCategory,
  { label: string; pluralLabel: string; description: string }
> = {
  vowels: {
    label: 'Vocal',
    pluralLabel: 'Vocales',
    description: '12 vocales puras: cortas, largas y la schwa átona',
  },
  diphthongs: {
    label: 'Diptongo',
    pluralLabel: 'Diptongos',
    description: '8 combinaciones donde la boca se desliza de una vocal a otra',
  },
  consonants: {
    label: 'Consonante',
    pluralLabel: 'Consonantes',
    description: '24 consonantes organizadas por modo de articulación y sonoridad',
  },
};

const CATEGORY_ORDER: PhonemeCategory[] = ['vowels', 'diphthongs', 'consonants'];

export function PhoneticsView({
  playingAudioId,
  selectedVoice,
  manualAudioIndex,
  masteredPhonemeIds,
  onTogglePhonemeMastered,
  earLifetimeStats,
  onUpdateEarLifetimeStats,
  onPlayAudio,
  focusedPhonemeId,
  onClearFocusedPhoneme,
  requestedMode,
  onClearRequestedMode,
  focusedEarTargetId,
  onClearFocusedEarTarget,
  onOpenShadowing,
  onSyncHash,
}: PhoneticsViewProps) {
  const [workspaceMode, setWorkspaceMode] = useState<'chart' | 'ear-trainer'>(() =>
    requestedMode ?? (focusedEarTargetId ? 'ear-trainer' : 'chart'),
  );
  const [earFocusPhonemeId, setEarFocusPhonemeId] = useState<string | null>(
    () => focusedEarTargetId ?? null,
  );
  const minimalPairCount = useMemo(
    () => buildMinimalPairPool(ENGLISH_PHONEMES).length,
    [],
  );
  const [earHeaderMetric, setEarHeaderMetric] = useState<string>(
    () => `1/10 · ${minimalPairCount} pares`,
  );
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all');
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string>(
    focusedPhonemeId || ENGLISH_PHONEMES[0].id,
  );
  const [isDrawerOpen, setIsDrawerOpen] = useState<boolean>(Boolean(focusedPhonemeId));
  const [quickStartDismissed, setQuickStartDismissed] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(QUICKSTART_DISMISSED_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [copiedPhonemeLink, setCopiedPhonemeLink] = useState(false);
  const drawerBodyRef = useRef<HTMLDivElement | null>(null);
  const copyTimerRef = useRef<number | null>(null);

  const masteredSet = useMemo(() => new Set(masteredPhonemeIds), [masteredPhonemeIds]);
  const masteredCount = useMemo(
    () => ENGLISH_PHONEMES.filter((p) => masteredSet.has(p.id)).length,
    [masteredSet],
  );

  useEffect(() => {
    if (!requestedMode) return;
    if (requestedMode === 'ear-trainer') {
      setIsDrawerOpen(false);
    }
    setWorkspaceMode(requestedMode);
    onClearRequestedMode?.();
  }, [requestedMode, onClearRequestedMode]);

  useEffect(() => {
    if (!focusedEarTargetId) return;
    setIsDrawerOpen(false);
    setWorkspaceMode('ear-trainer');
    setEarFocusPhonemeId(focusedEarTargetId);
    onClearFocusedEarTarget?.();
  }, [focusedEarTargetId, onClearFocusedEarTarget]);

  useEffect(() => {
    if (!focusedPhonemeId) return;
    const exists = ENGLISH_PHONEMES.some((p) => p.id === focusedPhonemeId);
    if (exists) {
      setWorkspaceMode('chart');
      setCategoryFilter('all');
      setQuery('');
      setSelectedId(focusedPhonemeId);
      setIsDrawerOpen(true);
    }
    onClearFocusedPhoneme?.();
  }, [focusedPhonemeId, onClearFocusedPhoneme]);

  // Reset drawer scroll position when switching phoneme or reopening
  useEffect(() => {
    if (isDrawerOpen && drawerBodyRef.current) {
      drawerBodyRef.current.scrollTop = 0;
    }
    setCopiedPhonemeLink(false);
  }, [isDrawerOpen, selectedId]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const counts = useMemo(
    () => ({
      all: ENGLISH_PHONEMES.length,
      vowels: ENGLISH_PHONEMES.filter((p) => p.category === 'vowels').length,
      diphthongs: ENGLISH_PHONEMES.filter((p) => p.category === 'diphthongs').length,
      consonants: ENGLISH_PHONEMES.filter((p) => p.category === 'consonants').length,
    }),
    [],
  );

  const visiblePhonemes = useMemo(
    () => filterPhonemes(ENGLISH_PHONEMES, { category: categoryFilter, query }),
    [categoryFilter, query],
  );

  // Keep selected phoneme valid if filters hide the previous selection
  useEffect(() => {
    if (visiblePhonemes.length === 0) return;
    const stillVisible = visiblePhonemes.some((p) => p.id === selectedId);
    if (!stillVisible) {
      setSelectedId(visiblePhonemes[0].id);
    }
  }, [selectedId, visiblePhonemes]);

  const selectedPhoneme: PhonemeEntry = useMemo(
    () =>
      visiblePhonemes.find((p) => p.id === selectedId) ??
      ENGLISH_PHONEMES.find((p) => p.id === selectedId) ??
      ENGLISH_PHONEMES[0],
    [selectedId, visiblePhonemes],
  );

  const selectedIndex = visiblePhonemes.findIndex((p) => p.id === selectedPhoneme.id);

  const handleSelectPhoneme = (phoneme: PhonemeEntry) => {
    setSelectedId(phoneme.id);
    setIsDrawerOpen(true);
  };

  const handleStep = (delta: number) => {
    if (visiblePhonemes.length === 0) return;
    const currentIdx = selectedIndex >= 0 ? selectedIndex : 0;
    const nextIdx = (currentIdx + delta + visiblePhonemes.length) % visiblePhonemes.length;
    setSelectedId(visiblePhonemes[nextIdx].id);
  };

  const groupedSections = useMemo(() => {
    const showGrouped = categoryFilter === 'all' && query.trim() === '';
    if (!showGrouped) {
      return [
        {
          id: 'filtered',
          title:
            categoryFilter === 'all'
              ? 'Resultados de búsqueda'
              : CATEGORY_META[categoryFilter].pluralLabel,
          description:
            categoryFilter === 'all'
              ? `${visiblePhonemes.length} sonido${visiblePhonemes.length === 1 ? '' : 's'} encontrado${visiblePhonemes.length === 1 ? '' : 's'}`
              : CATEGORY_META[categoryFilter].description,
          items: visiblePhonemes,
        },
      ];
    }

    return CATEGORY_ORDER.map((cat) => ({
      id: cat,
      title: CATEGORY_META[cat].pluralLabel,
      description: CATEGORY_META[cat].description,
      items: visiblePhonemes.filter((p) => p.category === cat),
    }));
  }, [categoryFilter, query, visiblePhonemes]);

  const drillSlot = buildPhonemeDrillSlot(selectedPhoneme.id);
  const pairSlot = buildPhonemePairSlot(selectedPhoneme.id);

  const drillPlayId = `phoneme-drill-${selectedPhoneme.id}`;
  const drillSlowId = `phoneme-drill-slow-${selectedPhoneme.id}`;
  const pairPlayId = `phoneme-pair-${selectedPhoneme.id}`;
  const pairSlowId = `phoneme-pair-slow-${selectedPhoneme.id}`;

  // Keep URL hash synced with current Phonetics mode / open phoneme drawer
  useEffect(() => {
    if (focusedPhonemeId || requestedMode || focusedEarTargetId || !onSyncHash) return;
    if (workspaceMode === 'ear-trainer') {
      onSyncHash(
        buildAppHash({
          tab: 'phonetics',
          phoneticsMode: 'ear-trainer',
          ...(earFocusPhonemeId ? { earTargetId: earFocusPhonemeId } : {}),
        }),
      );
      return;
    }
    onSyncHash(
      buildAppHash({
        tab: 'phonetics',
        phoneticsMode: 'chart',
        ...(isDrawerOpen ? { phonemeId: selectedPhoneme.id } : {}),
      }),
    );
  }, [
    earFocusPhonemeId,
    focusedEarTargetId,
    focusedPhonemeId,
    isDrawerOpen,
    onSyncHash,
    requestedMode,
    selectedPhoneme.id,
    workspaceMode,
  ]);

  // Desktop keyboard shortcuts for IPA Chart & Phoneme Drawer:
  // Space -> Play audio, S -> 0.8x slow audio, Left/Right -> Step phonemes, Esc -> Close drawer
  useEffect(() => {
    if (workspaceMode !== 'chart') return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && isDrawerOpen) {
        setIsDrawerOpen(false);
        return;
      }

      if (event.key === 'ArrowLeft') {
        if (!shouldHandleKeyShortcut(event) || visiblePhonemes.length <= 1) return;
        event.preventDefault();
        const currentIdx = selectedIndex >= 0 ? selectedIndex : 0;
        const nextIdx = (currentIdx - 1 + visiblePhonemes.length) % visiblePhonemes.length;
        setSelectedId(visiblePhonemes[nextIdx].id);
        return;
      }

      if (event.key === 'ArrowRight') {
        if (!shouldHandleKeyShortcut(event) || visiblePhonemes.length <= 1) return;
        event.preventDefault();
        const currentIdx = selectedIndex >= 0 ? selectedIndex : 0;
        const nextIdx = (currentIdx + 1) % visiblePhonemes.length;
        setSelectedId(visiblePhonemes[nextIdx].id);
        return;
      }

      if (event.key === ' ') {
        if (!shouldHandleSpaceShortcut(event)) return;
        event.preventDefault();
        onPlayAudio(drillPlayId, selectedPhoneme.spokenDrill, false, drillSlot);
        return;
      }

      if (event.key.toLowerCase() === 's') {
        if (!shouldHandleKeyShortcut(event)) return;
        event.preventDefault();
        onPlayAudio(drillSlowId, selectedPhoneme.spokenDrill, true, drillSlot);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    drillPlayId,
    drillSlowId,
    drillSlot,
    isDrawerOpen,
    onPlayAudio,
    selectedIndex,
    selectedPhoneme.spokenDrill,
    visiblePhonemes,
    workspaceMode,
  ]);

  const handleDismissQuickStart = () => {
    setQuickStartDismissed(true);
    try {
      window.localStorage.setItem(QUICKSTART_DISMISSED_KEY, '1');
    } catch {
      // ignore storage quota errors
    }
  };

  const handleCopyPhonemeLink = async () => {
    if (typeof window === 'undefined') return;
    const hash = buildAppHash({
      tab: 'phonetics',
      phoneticsMode: 'chart',
      phonemeId: selectedPhoneme.id,
    });
    const shareUrl = `${window.location.origin}${window.location.pathname}${hash}`;
    const copied = await copyTextToClipboard(shareUrl);
    if (copied) {
      setCopiedPhonemeLink(true);
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = window.setTimeout(() => setCopiedPhonemeLink(false), 1800);
    }
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-[#F8FAF7] text-[#191C1B]">
      <div
        className={`max-w-[1360px] mx-auto px-4 sm:px-6 ${
          workspaceMode === 'ear-trainer' ? 'py-4 sm:py-8' : 'py-8'
        }`}
      >
        {/* Header: Full Editorial Header for Tabla IPA, Compact Stitch Header for Entrenador de oído */}
        {workspaceMode === 'ear-trainer' ? (
          <section className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <h1 className="font-display text-[26px] leading-[32px] sm:text-[34px] sm:leading-[42px] font-semibold text-[#191C1B] tracking-tight">
                Entrenador de oído
              </h1>
              <span className="font-stitch-mono text-xs sm:text-sm text-[#003E1C] tabular-nums whitespace-nowrap">
                {earHeaderMetric}
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div
                role="tablist"
                aria-label="Modo de práctica de fonética"
                className="grid grid-cols-2 w-full sm:w-auto sm:inline-flex p-1 bg-[#F2F4F1] rounded-[12px] gap-1"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={false}
                  onClick={() => setWorkspaceMode('chart')}
                  className="h-9 px-3.5 text-xs font-medium rounded-[6px] text-[#414941] hover:text-[#191C1B] inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors"
                >
                  <LayoutGrid className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Tabla IPA</span>
                </button>

                <button
                  type="button"
                  role="tab"
                  aria-selected={true}
                  onClick={() => {
                    setIsDrawerOpen(false);
                    setWorkspaceMode('ear-trainer');
                  }}
                  className="h-9 px-3.5 text-xs font-medium rounded-[6px] bg-white text-[#191C1B] shadow-xs inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors"
                >
                  <Ear className="w-3.5 h-3.5 text-[#003E1C]" aria-hidden="true" />
                  <span>Entrenador ({minimalPairCount})</span>
                </button>
              </div>

              <p className="hidden sm:block text-xs text-[#414941]">
                Distingue pares mínimos del inglés americano con audio nativo.
              </p>
            </div>
          </section>
        ) : (
          <>
            <div className="pb-5 border-b border-[#DCE5DA] flex flex-col lg:flex-row lg:items-end justify-between gap-4">
              <div className="min-w-0 max-w-2xl">
                <h1 className="font-display text-[30px] sm:text-[38px] leading-[1.12] tracking-[-0.02em] font-semibold text-[#191C1B]">
                  Fonética del inglés
                </h1>
                <p className="mt-2 text-sm sm:text-[15px] text-[#414941] leading-snug">
                  <span className="font-stitch-mono tabular-nums font-medium text-[#191C1B]">
                    {counts.all}
                  </span>{' '}
                  sonidos del Alfabeto Fonético Internacional (IPA) ·{' '}
                  <span className="font-stitch-mono tabular-nums font-medium text-[#191C1B]">
                    {counts.vowels}
                  </span>{' '}
                  vocales ·{' '}
                  <span className="font-stitch-mono tabular-nums font-medium text-[#191C1B]">
                    {counts.diphthongs}
                  </span>{' '}
                  diptongos ·{' '}
                  <span className="font-stitch-mono tabular-nums font-medium text-[#191C1B]">
                    {counts.consonants}
                  </span>{' '}
                  consonantes ·{' '}
                  <span className="font-stitch-mono tabular-nums font-medium text-[#003E1C]">
                    {masteredCount}/{counts.all} dominados
                  </span>
                  .
                </p>
                <p className="mt-1 text-xs text-[#717970]">
                  Toca cualquier sonido para ver la posición de la boca, consejos para
                  hispanohablantes y escuchar ejemplos en velocidad normal o 0.8x.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setIsDrawerOpen(true)}
                className="self-start lg:self-auto h-9 px-3.5 text-xs font-semibold text-[#003E1C] bg-[#EBF5EE] border border-[#B8D9C4] hover:bg-[#DCECE2] rounded-xl inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
              >
                <PanelRightOpen className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  Abrir guía de <span className="font-stitch-mono">/{selectedPhoneme.symbol}/</span>
                </span>
              </button>
            </div>

            {/* Workspace Mode Switcher: Tabla IPA vs Entrenador de oído */}
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
              <div
                role="tablist"
                aria-label="Modo de práctica de fonética"
                className="grid grid-cols-2 w-full sm:w-auto sm:inline-flex p-1 bg-[#F2F4F1] border border-[#DCE5DA] rounded-[12px] gap-1"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={true}
                  onClick={() => setWorkspaceMode('chart')}
                  className="h-9 px-3.5 text-xs font-semibold rounded-[8px] bg-white text-[#003E1C] shadow-xs inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors"
                >
                  <LayoutGrid className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Tabla IPA ({counts.all})</span>
                </button>

                <button
                  type="button"
                  role="tab"
                  aria-selected={false}
                  onClick={() => {
                    setIsDrawerOpen(false);
                    setWorkspaceMode('ear-trainer');
                  }}
                  className="h-9 px-3.5 text-xs font-medium rounded-[8px] text-[#414941] hover:text-[#191C1B] inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors"
                >
                  <Ear className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Entrenador ({minimalPairCount})</span>
                </button>
              </div>
            </div>
          </>
        )}

        {workspaceMode === 'ear-trainer' ? (
          <EarTrainerPanel
            playingAudioId={playingAudioId}
            selectedVoice={selectedVoice}
            manualAudioIndex={manualAudioIndex}
            initialFocusPhonemeId={earFocusPhonemeId}
            onConsumeInitialFocus={() => setEarFocusPhonemeId(null)}
            lifetimeStats={earLifetimeStats}
            onUpdateLifetimeStats={onUpdateEarLifetimeStats}
            onPlayAudio={onPlayAudio}
            onHeaderMetricChange={setEarHeaderMetric}
            onInspectPhoneme={(phonemeId) => {
              setWorkspaceMode('chart');
              setCategoryFilter('all');
              setQuery('');
              setSelectedId(phonemeId);
              setIsDrawerOpen(true);
            }}
          />
        ) : (
          <>
            {/* First-Visit Quick-Start 3-Step Guide */}
            {!quickStartDismissed && (
              <section
                aria-label="Guía rápida en 3 pasos"
                className="mt-5 rounded-2xl bg-[#F2F4F1] border border-[#DCE5DA] p-4 sm:p-5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="font-display text-base sm:text-lg font-semibold text-[#191C1B]">
                      ¿Primera vez aquí? Empieza en 3 pasos
                    </h2>
                    <p className="mt-0.5 text-xs text-[#414941]">
                      Sigue este orden para entrenar oído, pronunciación y ritmo desde cero.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleDismissQuickStart}
                    aria-label="Ocultar guía de inicio rápido"
                    className="h-8 px-2.5 rounded-xl bg-white border border-[#DCE5DA] text-xs font-medium text-[#414941] hover:text-[#191C1B] hover:border-[#003E1C] inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors"
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                    <span className="hidden sm:inline">Ocultar guía</span>
                  </button>
                </div>

                <div className="mt-3.5 grid grid-cols-1 md:grid-cols-3 gap-2.5 sm:gap-3 items-stretch">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedId(ENGLISH_PHONEMES[0].id);
                      setIsDrawerOpen(true);
                    }}
                    className="h-full text-left rounded-xl bg-white border border-[#DCE5DA] hover:border-[#003E1C] p-3.5 flex flex-col justify-between gap-1.5 transition-colors"
                  >
                    <span className="font-stitch-mono text-[11px] font-medium text-[#003E1C] tabular-nums">
                      01 · Sonidos IPA
                    </span>
                    <span className="text-sm font-semibold text-[#191C1B]">
                      Explora los 44 sonidos
                    </span>
                    <span className="text-xs text-[#414941] leading-snug">
                      Mira la posición de la boca y escucha ejemplos a velocidad normal o 0.8×.
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setIsDrawerOpen(false);
                      setWorkspaceMode('ear-trainer');
                    }}
                    className="h-full text-left rounded-xl bg-white border border-[#DCE5DA] hover:border-[#003E1C] p-3.5 flex flex-col justify-between gap-1.5 transition-colors"
                  >
                    <span className="font-stitch-mono text-[11px] font-medium text-[#003E1C] tabular-nums">
                      02 · Entrenador de oído
                    </span>
                    <span className="text-sm font-semibold text-[#191C1B]">
                      Distingue pares mínimos
                    </span>
                    <span className="text-xs text-[#414941] leading-snug">
                      Entrena tu oído con contrastes reales como sheep / ship o bed / bad.
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      if (onOpenShadowing) {
                        onOpenShadowing();
                      } else {
                        setIsDrawerOpen(false);
                        setWorkspaceMode('ear-trainer');
                      }
                    }}
                    className="h-full text-left rounded-xl bg-white border border-[#DCE5DA] hover:border-[#003E1C] p-3.5 flex flex-col justify-between gap-1.5 transition-colors"
                  >
                    <span className="font-stitch-mono text-[11px] font-medium text-[#904D00] tabular-nums">
                      03 · Shadowing
                    </span>
                    <span className="text-sm font-semibold text-[#191C1B]">
                      Repite frases en voz alta
                    </span>
                    <span className="text-xs text-[#414941] leading-snug">
                      Imita el ritmo y enlaces del inglés americano frase por frase.
                    </span>
                  </button>
                </div>
              </section>
            )}

            {/* Category Filter & Search */}
            <div className="mt-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div
                role="group"
                aria-label="Filtrar por categoría fonética"
                className="inline-flex flex-wrap items-center gap-1 p-1 bg-[#F2F4F1] border border-[#DCE5DA] rounded-xl self-start"
              >
                {(
                  [
                    { id: 'all', label: `Todos (${counts.all})` },
                    { id: 'vowels', label: `Vocales (${counts.vowels})` },
                    { id: 'diphthongs', label: `Diptongos (${counts.diphthongs})` },
                    { id: 'consonants', label: `Consonantes (${counts.consonants})` },
                  ] as const
                ).map((tab) => {
                  const active = categoryFilter === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setCategoryFilter(tab.id)}
                      aria-pressed={active}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-lg whitespace-nowrap transition-colors ${
                        active
                          ? 'bg-white text-[#0E4B2B] shadow-xs'
                          : 'text-[#57544D] hover:text-[#181816]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              <div className="relative w-full md:w-80">
                <Search
                  className="w-4 h-4 text-[#6B675E] absolute left-3.5 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                />
                <label htmlFor="phonetics-search" className="sr-only">
                  Buscar sonido fonético, palabra o grafía
                </label>
                <input
                  id="phonetics-search"
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Buscar sonido, palabra o letra (th, sheep)..."
                  className="w-full h-10 pl-10 pr-3.5 text-sm bg-white border border-[#DCD8CE] rounded-xl text-[#181816] placeholder:text-[#8A857B] focus:border-[#0E4B2B] focus:outline-none"
                />
              </div>
            </div>

            {/* Full-Width Interactive 44-Sound IPA Grid */}
            <div className="mt-7 space-y-9">
              {visiblePhonemes.length === 0 ? (
                <div className="bg-white border border-[#E4E1D8] rounded-2xl p-10 text-center">
                  <p className="font-editorial text-lg font-semibold text-[#181816]">
                    No encontramos ningún sonido para «{query}»
                  </p>
                  <p className="mt-1 text-xs text-[#6B675E]">
                    Prueba con otra letra (como th, sh, ee), una palabra (sheep, think) o un símbolo IPA.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setQuery('');
                      setCategoryFilter('all');
                    }}
                    className="mt-4 h-9 px-4 text-xs font-semibold rounded-xl bg-[#0E4B2B] text-white hover:bg-[#09361F]"
                  >
                    Ver los 44 sonidos
                  </button>
                </div>
              ) : (
                groupedSections.map((section) => (
                  <section key={section.id} aria-labelledby={`phonetics-section-${section.id}`}>
                    <div className="mb-3.5 flex flex-wrap items-baseline justify-between gap-2">
                      <div>
                        <h2
                          id={`phonetics-section-${section.id}`}
                          className="font-editorial text-2xl font-semibold text-[#181816]"
                        >
                          {section.title}
                        </h2>
                        <p className="text-xs text-[#6B675E] mt-0.5">{section.description}</p>
                      </div>
                      <span className="font-mono text-xs tabular-nums text-[#6B675E]">
                        {section.items.length} sonido{section.items.length === 1 ? '' : 's'}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3">
                      {section.items.map((phoneme) => {
                        const isSelected = phoneme.id === selectedPhoneme.id;
                        const isMastered = masteredSet.has(phoneme.id);
                        const quickPlayId = `phoneme-card-${phoneme.id}`;
                        const isCardPlaying = playingAudioId === quickPlayId;
                        const primaryExample = phoneme.examples[0];
                        const cardDrillSlot = buildPhonemeDrillSlot(phoneme.id);
                        const wordSlot = buildPhonemeWordSlot(phoneme.id, primaryExample.word);
                        const wordMeta = resolveManualClipMeta(
                          manualAudioIndex,
                          wordSlot,
                          selectedVoice,
                        );
                        const cardDrillMeta = resolveManualClipMeta(
                          manualAudioIndex,
                          cardDrillSlot,
                          selectedVoice,
                        );
                        const playSlot = wordMeta ? wordSlot : cardDrillMeta ? cardDrillSlot : wordSlot;
                        const playText = wordMeta
                          ? primaryExample.word
                          : cardDrillMeta
                            ? phoneme.spokenDrill
                            : primaryExample.word;

                        return (
                          <div
                            key={phoneme.id}
                            role="button"
                            tabIndex={0}
                            onClick={() => handleSelectPhoneme(phoneme)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                handleSelectPhoneme(phoneme);
                              }
                            }}
                            aria-pressed={isSelected}
                            aria-label={`Sonido /${phoneme.symbol}/, como en ${primaryExample.word}${isMastered ? ', dominado' : ''}`}
                            className={`group rounded-2xl border p-4 text-left cursor-pointer transition-all ${
                              isSelected
                                ? 'border-[#1E5631] bg-[#1E5631] text-white shadow-sm'
                                : 'border-[#DCE5DA] bg-white hover:border-[#003E1C]/50 hover:bg-[#F2F4F1]/60'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex items-center gap-1.5 min-w-0">
                                <span
                                  className={`font-stitch-mono text-2xl font-semibold tracking-tight ${
                                    isSelected ? 'text-white' : 'text-[#191C1B]'
                                  }`}
                                >
                                  /{phoneme.symbol}/
                                </span>
                                {isMastered && (
                                  <CheckCircle2
                                    className={`w-4 h-4 shrink-0 ${
                                      isSelected ? 'text-[#B5F1BF]' : 'text-[#003E1C]'
                                    }`}
                                    aria-label="Dominado"
                                  />
                                )}
                              </div>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setSelectedId(phoneme.id);
                                  onPlayAudio(quickPlayId, playText, false, playSlot);
                                }}
                                disabled={isCardPlaying}
                                aria-label={`Escuchar ejemplo ${primaryExample.word}`}
                                title={`Escuchar "${playText}"`}
                                className={`h-8 w-8 inline-flex items-center justify-center rounded-xl shrink-0 transition-colors ${
                                  isSelected
                                    ? 'bg-white/15 text-white hover:bg-white hover:text-[#003E1C]'
                                    : 'bg-[#F2F4F1] text-[#414941] hover:bg-[#EBF5EE] hover:text-[#003E1C]'
                                }`}
                              >
                                {isCardPlaying ? (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                                ) : (
                                  <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                                )}
                              </button>
                            </div>

                            <div className="mt-2.5 flex items-baseline gap-1.5 min-w-0">
                              <span
                                className={`text-sm font-semibold truncate ${
                                  isSelected ? 'text-white' : 'text-[#191C1B]'
                                }`}
                              >
                                {primaryExample.word}
                              </span>
                              <span
                                className={`font-stitch-mono text-[11px] truncate ${
                                  isSelected ? 'text-[#B5F1BF]' : 'text-[#717970]'
                                }`}
                              >
                                {primaryExample.ipa}
                              </span>
                            </div>

                            <p
                              className={`mt-1 text-[11px] leading-snug line-clamp-2 ${
                                isSelected ? 'text-[#D8EFE0]' : 'text-[#717970]'
                              }`}
                            >
                              {phoneme.spanishGuide}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  </section>
                ))
              )}
            </div>
          </>
        )}
      </div>

      {/* Slide-Over Pronunciation Guide Drawer (Panel lateral deslizable) */}
      <div
        aria-hidden={!isDrawerOpen}
        className={`fixed inset-0 z-50 transition-opacity duration-200 ${
          isDrawerOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
      >
        {/* Backdrop */}
        <div
          onClick={() => setIsDrawerOpen(false)}
          className="absolute inset-0 bg-[#181816]/30 backdrop-blur-[1px]"
        />

        {/* Right Slide-Over Panel */}
        <aside
          role="dialog"
          aria-modal={isDrawerOpen}
          aria-label={`Guía de pronunciación para /${selectedPhoneme.symbol}/`}
          className={`fixed inset-y-0 right-0 w-full max-w-[496px] bg-white border-l border-[#E4E1D8] shadow-2xl flex flex-col transform transition-transform duration-300 ease-out ${
            isDrawerOpen ? 'translate-x-0' : 'translate-x-full'
          }`}
        >
          {/* Drawer Header */}
          <div className="p-5 sm:px-6 bg-[#FAF9F6] border-b border-[#E4E1D8] shrink-0">
            <div className="flex items-center justify-between gap-2 text-xs text-[#6B675E]">
              <span>
                {CATEGORY_META[selectedPhoneme.category].label} · {selectedPhoneme.subLabel} ·{' '}
                <span
                  className={
                    selectedPhoneme.voicing === 'Sonora'
                      ? 'text-[#0E4B2B] font-semibold'
                      : 'text-[#9A4319] font-semibold'
                  }
                >
                  {selectedPhoneme.voicing}
                </span>
              </span>

              <div className="flex items-center gap-2 shrink-0">
                {visiblePhonemes.length > 0 && selectedIndex >= 0 && (
                  <span className="font-mono tabular-nums text-[#6B675E]">
                    {selectedIndex + 1}/{visiblePhonemes.length}
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => void handleCopyPhonemeLink()}
                  aria-label={`Copiar enlace directo de /${selectedPhoneme.symbol}/`}
                  title="Copiar enlace directo"
                  className="h-8 px-2.5 rounded-xl bg-white border border-[#E4E1D8] text-[#4B4840] hover:text-[#003E1C] hover:border-[#0E4B2B] inline-flex items-center gap-1 text-xs font-medium whitespace-nowrap transition-colors"
                >
                  {copiedPhonemeLink ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#003E1C]" aria-hidden="true" />
                      <span className="text-[#003E1C]">Copiado</span>
                    </>
                  ) : (
                    <>
                      <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span className="hidden sm:inline">Copiar enlace</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setIsDrawerOpen(false)}
                  aria-label="Cerrar panel de pronunciación"
                  className="h-8 w-8 rounded-xl bg-white border border-[#E4E1D8] text-[#4B4840] hover:text-[#181816] hover:border-[#0E4B2B] inline-flex items-center justify-center transition-colors"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="mt-3 flex items-baseline gap-3 flex-wrap">
              <span className="font-mono text-4xl font-semibold text-[#181816] tracking-tight">
                /{selectedPhoneme.symbol}/
              </span>
              <span className="font-editorial text-lg font-medium text-[#0E4B2B]">
                {selectedPhoneme.spanishGuide}
              </span>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() =>
                  onPlayAudio(drillPlayId, selectedPhoneme.spokenDrill, false, drillSlot)
                }
                disabled={playingAudioId === drillPlayId}
                className="h-10 px-4 text-xs font-semibold rounded-xl bg-[#0E4B2B] text-white hover:bg-[#09361F] disabled:opacity-60 inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
              >
                {playingAudioId === drillPlayId ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span>Escuchar ejemplos</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  onPlayAudio(drillSlowId, selectedPhoneme.spokenDrill, true, drillSlot)
                }
                disabled={playingAudioId === drillSlowId}
                className="h-10 px-3.5 text-xs font-semibold rounded-xl bg-white text-[#3B3934] border border-[#DCD8CE] hover:border-[#0E4B2B] hover:text-[#0E4B2B] disabled:opacity-60 inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
              >
                {playingAudioId === drillSlowId ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                ) : null}
                <span>Lento 0.8x</span>
              </button>

              <button
                type="button"
                onClick={() => onTogglePhonemeMastered(selectedPhoneme.id)}
                aria-pressed={masteredSet.has(selectedPhoneme.id)}
                className={`h-10 px-3.5 text-xs font-semibold rounded-xl border inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                  masteredSet.has(selectedPhoneme.id)
                    ? 'bg-[#EBF5EE] text-[#003E1C] border-[#99D4A4]'
                    : 'bg-white text-[#181816] border-[#DCD8CE] hover:border-[#0E4B2B] hover:text-[#0E4B2B]'
                }`}
              >
                {masteredSet.has(selectedPhoneme.id) ? (
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                ) : (
                  <Circle className="w-3.5 h-3.5 shrink-0 text-[#717970]" aria-hidden="true" />
                )}
                <span>
                  {masteredSet.has(selectedPhoneme.id) ? 'Dominado' : 'Marcar como dominado'}
                </span>
              </button>
            </div>
          </div>

          {/* Drawer Scrollable Body */}
          <div ref={drawerBodyRef} className="flex-1 overflow-y-auto divide-y divide-[#ECEAE3]">
            {/* Articulation & Spanish Tip */}
            <div className="p-5 sm:px-6 space-y-4">
              <div>
                <h2 className="text-[11px] font-semibold uppercase tracking-wider text-[#6B675E]">
                  Cómo poner la boca y la lengua
                </h2>
                <PhonemeMouthDiagram phoneme={selectedPhoneme} />
                <p className="mt-3 text-sm leading-relaxed text-[#181816]">
                  {selectedPhoneme.mouthPosition}
                </p>
              </div>

              <div className="p-3.5 rounded-xl bg-[#FDF0E7] border border-[#F3D5C2]">
                <h2 className="text-[11px] font-semibold uppercase tracking-wider text-[#9A4319]">
                  Consejo para hispanohablantes
                </h2>
                <p className="mt-1.5 text-sm leading-relaxed text-[#5C2A12]">
                  {selectedPhoneme.spanishSpeakerTip}
                </p>
              </div>

              <div>
                <h2 className="text-[11px] font-semibold uppercase tracking-wider text-[#6B675E]">
                  Grafías más comunes
                </h2>
                <p className="mt-1 font-mono text-xs text-[#181816]">
                  {selectedPhoneme.commonSpellings}
                </p>
              </div>
            </div>

            {/* Spoken Word Examples */}
            <div className="p-5 sm:px-6">
              <h2 className="text-[11px] font-semibold uppercase tracking-wider text-[#6B675E] mb-3">
                Palabras de ejemplo
              </h2>
              <div className="divide-y divide-[#ECEAE3]">
                {selectedPhoneme.examples.map((ex) => {
                  const exSlot = buildPhonemeWordSlot(selectedPhoneme.id, ex.word);
                  const exId = `phoneme-ex-${selectedPhoneme.id}-${ex.word}`;
                  const exSlowId = `phoneme-ex-slow-${selectedPhoneme.id}-${ex.word}`;
                  return (
                    <div key={ex.word} className="py-3 first:pt-0 last:pb-0">
                      <div className="flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex items-baseline gap-2 flex-wrap">
                            <span className="text-sm font-semibold text-[#181816]">{ex.word}</span>
                            <span className="font-mono text-xs text-[#6B675E]">{ex.ipa}</span>
                          </div>
                          <p className="text-xs text-[#57544D]">{ex.meaning}</p>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => onPlayAudio(exId, ex.word, false, exSlot)}
                            disabled={playingAudioId === exId}
                            aria-label={`Escuchar ${ex.word}`}
                            className="h-8 px-2.5 text-xs font-semibold text-[#181816] hover:text-[#003E1C] bg-[#F2F4F1] border border-[#DCE5DA] hover:border-[#003E1C]/40 rounded-lg inline-flex items-center gap-1 whitespace-nowrap transition-colors"
                          >
                            {playingAudioId === exId ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                            ) : (
                              <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                            )}
                            <span>Oír</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onPlayAudio(exSlowId, ex.word, true, exSlot)}
                            disabled={playingAudioId === exSlowId}
                            aria-label={`Escuchar lento ${ex.word}`}
                            className="h-8 px-2 text-xs font-medium text-[#57544D] hover:text-[#003E1C] bg-[#F2F4F1] border border-[#DCE5DA] rounded-lg whitespace-nowrap transition-colors"
                          >
                            {playingAudioId === exSlowId ? '...' : '0.8x'}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Minimal Pair Contrast */}
            {selectedPhoneme.minimalPair && (
              <div className="p-5 sm:px-6 bg-[#FAF9F6]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-[11px] font-semibold uppercase tracking-wider text-[#6B675E]">
                    Contraste clave (par mínimo)
                  </h2>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        onPlayAudio(
                          pairPlayId,
                          `${selectedPhoneme.minimalPair!.wordA}. ${selectedPhoneme.minimalPair!.wordB}.`,
                          false,
                          pairSlot,
                        )
                      }
                      disabled={playingAudioId === pairPlayId}
                      className="h-7 px-2.5 text-xs font-semibold text-[#0E4B2B] hover:bg-[#EBF5EE] bg-white border border-[#DCD8CE] rounded-lg inline-flex items-center gap-1 whitespace-nowrap transition-colors"
                    >
                      {playingAudioId === pairPlayId ? (
                        <Loader2 className="w-3 h-3 animate-spin" aria-hidden="true" />
                      ) : (
                        <Volume2 className="w-3 h-3" aria-hidden="true" />
                      )}
                      <span>Comparar</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onPlayAudio(
                          pairSlowId,
                          `${selectedPhoneme.minimalPair!.wordA}. ${selectedPhoneme.minimalPair!.wordB}.`,
                          true,
                          pairSlot,
                        )
                      }
                      disabled={playingAudioId === pairSlowId}
                      className="h-7 px-2 text-xs font-medium text-[#57544D] hover:text-[#181816] bg-white border border-[#DCD8CE] rounded-lg whitespace-nowrap"
                    >
                      {playingAudioId === pairSlowId ? '...' : '0.8x'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setIsDrawerOpen(false);
                        setEarFocusPhonemeId(selectedPhoneme.id);
                        setWorkspaceMode('ear-trainer');
                        if (typeof window !== 'undefined') {
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }
                      }}
                      className="h-7 px-2.5 text-xs font-semibold text-white bg-[#0E4B2B] hover:bg-[#09361F] rounded-lg inline-flex items-center gap-1 whitespace-nowrap transition-colors"
                    >
                      <Ear className="w-3 h-3" aria-hidden="true" />
                      <span>Entrenar</span>
                    </button>
                  </div>
                </div>

                <div className="mt-3 grid grid-cols-2 gap-3">
                  <div className="p-3.5 rounded-xl bg-white border border-[#E4E1D8]">
                    <p className="text-sm font-semibold text-[#181816]">
                      {selectedPhoneme.minimalPair.wordA}
                    </p>
                    <p className="font-mono text-xs text-[#0E4B2B] mt-0.5">
                      {selectedPhoneme.minimalPair.ipaA}
                    </p>
                    <p className="text-xs text-[#6B675E] mt-1">
                      {selectedPhoneme.minimalPair.meaningA}
                    </p>
                  </div>
                  <div className="p-3.5 rounded-xl bg-white border border-[#E4E1D8]">
                    <p className="text-sm font-semibold text-[#181816]">
                      {selectedPhoneme.minimalPair.wordB}
                    </p>
                    <p className="font-mono text-xs text-[#57544D] mt-0.5">
                      {selectedPhoneme.minimalPair.ipaB}
                    </p>
                    <p className="text-xs text-[#6B675E] mt-1">
                      {selectedPhoneme.minimalPair.meaningB}
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Drawer Sticky Footer: Sequential Prev / Next Navigation */}
          {visiblePhonemes.length > 1 && (
            <div className="px-5 py-3.5 sm:px-6 flex items-center justify-between gap-3 bg-white border-t border-[#E4E1D8] shrink-0">
              <button
                type="button"
                onClick={() => handleStep(-1)}
                className="h-9 px-3 text-xs font-semibold text-[#3B3934] hover:text-[#0E4B2B] bg-[#F4F3EE] border border-[#E2DFD7] rounded-xl inline-flex items-center gap-1 whitespace-nowrap transition-colors"
              >
                <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Anterior</span>
              </button>
              <span className="text-xs text-[#6B675E] truncate">
                <span className="lg:hidden">
                  {selectedPhoneme.voicing === 'Sonora'
                    ? 'Cuerdas vocales vibran'
                    : 'Solo aire, sin vibración'}
                </span>
                <span className="hidden lg:inline">
                  Espacio oír · S 0.8× · ← → · Esc
                </span>
              </span>
              <button
                type="button"
                onClick={() => handleStep(1)}
                className="h-9 px-3 text-xs font-semibold text-[#3B3934] hover:text-[#0E4B2B] bg-[#F4F3EE] border border-[#E2DFD7] rounded-xl inline-flex items-center gap-1 whitespace-nowrap transition-colors"
              >
                <span>Siguiente</span>
                <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
