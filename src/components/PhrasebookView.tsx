import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  Layers,
  Lightbulb,
  Link2,
  Loader2,
  Plus,
  Search,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import { LANGUAGE_BY_CODE, LANGUAGES } from '../data/curriculum';
import {
  PHRASAL_VERBS,
  PHRASAL_VERB_CATEGORIES,
  type PhrasalVerbCategory,
  type PhrasalVerbEntry,
  type PhrasalVerbStructure,
} from '../data/phrasalVerbs';
import { filterPhrases } from '../utils/learningLogic';
import { copyTextToClipboard } from '../utils/clipboard';
import { buildAppHash } from '../utils/hashRouting';
import {
  shouldHandleKeyShortcut,
  shouldHandleSpaceShortcut,
} from '../utils/keyboardShortcuts';
import {
  computePhrasalVerbStats,
  filterPhrasalVerbs,
  mergePhrasalVerbCatalog,
  type PhrasalVerbStatusFilter,
} from '../utils/phrasalVerbsLogic';
import {
  buildPhrasalExampleSlot,
  buildPhrasalVerbSlot,
} from '../utils/manualAudioStore';
import type {
  CefrLevel,
  LanguageCode,
  PhraseEntry,
  VoiceId,
} from '../types/language';

interface PhrasebookViewProps {
  phrases: PhraseEntry[];
  sharedPhrasalVerbs: PhrasalVerbEntry[];
  masteredPhrasalIds: string[];
  activeLanguage: LanguageCode;
  playingAudioId: string | null;
  isSignedIn: boolean;
  onPlayAudio: (
    id: string,
    text: string,
    language: LanguageCode,
    slow: boolean,
    overrideVoice?: VoiceId,
    slotKey?: string,
  ) => void;
  onToggleCatalogMastered: (id: string) => void;
  onToggleMastered: (id: string) => void;
  onDeletePhrase: (id: string) => void;
  onAddPhrase: (input: {
    language: LanguageCode;
    term: string;
    translation: string;
    phonetic?: string;
    example: string;
  }) => void;
  focusedPhrasalId?: string | null;
  onClearFocusedPhrasal?: () => void;
  requestedSection?: 'catalog' | 'saved' | null;
  onClearRequestedSection?: () => void;
  onSyncHash?: (hash: string) => void;
}

type SectionTab = 'catalog' | 'saved';

const STATUS_LABELS: Record<PhrasalVerbStatusFilter, string> = {
  all: 'Todos',
  learning: 'Aprendiendo',
  mastered: 'Dominados',
};

function getStructureFallbackTip(structure: PhrasalVerbStructure): string {
  if (structure === 'Separable') {
    return 'Verbo separable: cuando usas un pronombre (it, them, him), colócalo siempre en medio del verbo y la partícula.';
  }
  if (structure === '3 palabras') {
    return 'Verbo de 3 palabras: mantén las tres piezas siempre juntas seguidas directamente del objeto.';
  }
  return 'Verbo inseparable: el verbo y la partícula van siempre unidos antes del objeto o pronombre.';
}

export function PhrasebookView({
  phrases,
  sharedPhrasalVerbs,
  masteredPhrasalIds,
  activeLanguage,
  playingAudioId,
  isSignedIn,
  onPlayAudio,
  onToggleCatalogMastered,
  onToggleMastered,
  onDeletePhrase,
  onAddPhrase,
  focusedPhrasalId,
  onClearFocusedPhrasal,
  requestedSection,
  onClearRequestedSection,
  onSyncHash,
}: PhrasebookViewProps) {
  const [sectionTab, setSectionTab] = useState<SectionTab>(() =>
    focusedPhrasalId ? 'catalog' : requestedSection ?? 'catalog',
  );

  // Catalog filter state
  const [categoryFilter, setCategoryFilter] = useState<PhrasalVerbCategory | 'all'>('all');
  const [levelFilter, setLevelFilter] = useState<CefrLevel | 'all'>('all');
  const [catalogStatusFilter, setCatalogStatusFilter] = useState<PhrasalVerbStatusFilter>('all');
  const [catalogQuery, setCatalogQuery] = useState('');

  // Selected card + desktop/mobile detail drawer state
  const [selectedVerbId, setSelectedVerbId] = useState<string | null>(
    () => focusedPhrasalId ?? null,
  );
  const [desktopPanelOpen, setDesktopPanelOpen] = useState(true);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(() =>
    Boolean(focusedPhrasalId && typeof window !== 'undefined' && window.innerWidth < 1024),
  );
  const [copiedPhrasalLink, setCopiedPhrasalLink] = useState(false);
  const copyTimerRef = useRef<number | null>(null);

  // Saved personal entries state
  const [savedLangFilter, setSavedLangFilter] = useState<LanguageCode | 'all'>('all');
  const [savedStatusFilter, setSavedStatusFilter] = useState<PhrasalVerbStatusFilter>('all');
  const [savedQuery, setSavedQuery] = useState('');

  // Add personal phrase form state
  const [showAddForm, setShowAddForm] = useState(false);
  const [newLang, setNewLang] = useState<LanguageCode>('en');
  const [newTerm, setNewTerm] = useState('');
  const [newTranslation, setNewTranslation] = useState('');
  const [newExample, setNewExample] = useState('');
  const [newIpa, setNewIpa] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [noticeMessage, setNoticeMessage] = useState<string | null>(null);

  // Flashcard drill state
  const [drillOpen, setDrillOpen] = useState(false);
  const [drillIndex, setDrillIndex] = useState(0);
  const [drillRevealed, setDrillRevealed] = useState(false);

  const masteredSet = useMemo(() => new Set(masteredPhrasalIds), [masteredPhrasalIds]);

  const catalogItems = useMemo(
    () => mergePhrasalVerbCatalog(sharedPhrasalVerbs, PHRASAL_VERBS),
    [sharedPhrasalVerbs],
  );

  const catalogStats = useMemo(
    () => computePhrasalVerbStats(catalogItems, masteredSet),
    [catalogItems, masteredSet],
  );

  const visibleCatalog = useMemo(
    () =>
      filterPhrasalVerbs(catalogItems, {
        category: categoryFilter,
        level: levelFilter,
        status: catalogStatusFilter,
        query: catalogQuery,
        masteredIds: masteredSet,
      }),
    [catalogItems, categoryFilter, levelFilter, catalogStatusFilter, catalogQuery, masteredSet],
  );

  const visibleSaved = useMemo(
    () =>
      filterPhrases(phrases, {
        language: savedLangFilter,
        status: savedStatusFilter,
        query: savedQuery,
      }),
    [phrases, savedLangFilter, savedStatusFilter, savedQuery],
  );

  const savedMasteredCount = phrases.filter((p) => p.mastered).length;
  const pendingReviewCount = Math.max(0, catalogStats.total - catalogStats.mastered);

  // Resolve active selected verb from visible catalog
  const selectedIndex = useMemo(() => {
    if (visibleCatalog.length === 0) return -1;
    if (selectedVerbId) {
      const idx = visibleCatalog.findIndex((item) => item.id === selectedVerbId);
      if (idx !== -1) return idx;
    }
    return 0;
  }, [visibleCatalog, selectedVerbId]);

  const selectedItem = selectedIndex >= 0 ? visibleCatalog[selectedIndex] : null;

  useEffect(() => {
    if (!requestedSection) return;
    if (!focusedPhrasalId) {
      setSectionTab(requestedSection);
    }
    onClearRequestedSection?.();
  }, [focusedPhrasalId, onClearRequestedSection, requestedSection]);

  useEffect(() => {
    if (!focusedPhrasalId) return;
    const exists = catalogItems.some((item) => item.id === focusedPhrasalId);
    if (exists) {
      setSectionTab('catalog');
      setCategoryFilter('all');
      setLevelFilter('all');
      setCatalogStatusFilter('all');
      setCatalogQuery('');
      setSelectedVerbId(focusedPhrasalId);
      setDesktopPanelOpen(true);
      if (typeof window !== 'undefined' && window.innerWidth < 1024) {
        setMobileDrawerOpen(true);
      }
    }
    onClearFocusedPhrasal?.();
  }, [catalogItems, focusedPhrasalId, onClearFocusedPhrasal]);

  useEffect(() => {
    setCopiedPhrasalLink(false);
  }, [selectedItem?.id]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  // Close mobile drawer on Escape
  useEffect(() => {
    if (!mobileDrawerOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileDrawerOpen(false);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [mobileDrawerOpen]);

  const handleSelectVerb = (item: PhrasalVerbEntry) => {
    setSelectedVerbId(item.id);
    setDesktopPanelOpen(true);
    setMobileDrawerOpen(true);
  };

  const handleStepVerb = useCallback(
    (delta: number) => {
      if (visibleCatalog.length === 0) return;
      const baseIdx = selectedIndex >= 0 ? selectedIndex : 0;
      const nextIdx = (baseIdx + delta + visibleCatalog.length) % visibleCatalog.length;
      setSelectedVerbId(visibleCatalog[nextIdx].id);
    },
    [selectedIndex, visibleCatalog],
  );

  const toggleCatalogMastered = (id: string) => {
    onToggleCatalogMastered(id);
  };

  // Active flashcard deck matches the current tab
  const catalogDeck = visibleCatalog.length > 0 ? visibleCatalog : catalogItems;
  const savedDeck = visibleSaved.length > 0 ? visibleSaved : phrases;
  const activeCatalogCard = catalogDeck[drillIndex % Math.max(1, catalogDeck.length)];
  const activeSavedCard = savedDeck[drillIndex % Math.max(1, savedDeck.length)];
  const activeDeckLength = sectionTab === 'catalog' ? catalogDeck.length : savedDeck.length;

  // Sync URL hash with Phrasebook section & selected phrasal verb
  useEffect(() => {
    if (focusedPhrasalId || requestedSection || !onSyncHash) return;
    if (sectionTab === 'saved') {
      onSyncHash(buildAppHash({ tab: 'phrasebook', phrasebookSection: 'saved' }));
      return;
    }
    onSyncHash(
      buildAppHash({
        tab: 'phrasebook',
        phrasebookSection: 'catalog',
        ...(selectedVerbId ? { phrasalId: selectedVerbId } : {}),
      }),
    );
  }, [focusedPhrasalId, onSyncHash, requestedSection, sectionTab, selectedVerbId]);

  // Desktop keyboard shortcuts for Catalog detail & Flashcard drill:
  // Space -> Play audio, S -> 0.8x speed, Left/Right -> Step cards/verbs, Enter -> Reveal flashcard
  useEffect(() => {
    if (showAddForm) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (drillOpen && activeDeckLength > 0) {
        if (event.key === 'ArrowLeft') {
          if (!shouldHandleKeyShortcut(event)) return;
          event.preventDefault();
          setDrillIndex((i) => (i - 1 + activeDeckLength) % activeDeckLength);
          setDrillRevealed(false);
          return;
        }
        if (event.key === 'ArrowRight') {
          if (!shouldHandleKeyShortcut(event)) return;
          event.preventDefault();
          setDrillIndex((i) => (i + 1) % activeDeckLength);
          setDrillRevealed(false);
          return;
        }
        if (event.key === 'Enter' && !drillRevealed) {
          if (!shouldHandleKeyShortcut(event)) return;
          event.preventDefault();
          setDrillRevealed(true);
          return;
        }
        if (event.key === ' ') {
          if (!shouldHandleSpaceShortcut(event)) return;
          event.preventDefault();
          if (sectionTab === 'catalog' && activeCatalogCard) {
            onPlayAudio(
              `pv-drill-us-${activeCatalogCard.id}`,
              activeCatalogCard.verb,
              'en',
              false,
              'Kore',
              buildPhrasalVerbSlot(activeCatalogCard.id),
            );
          } else if (sectionTab === 'saved' && activeSavedCard) {
            onPlayAudio(
              activeSavedCard.language === 'es'
                ? `drill-${activeSavedCard.id}`
                : `drill-us-${activeSavedCard.id}`,
              activeSavedCard.term,
              activeSavedCard.language,
              false,
              activeSavedCard.language === 'es' ? undefined : 'Kore',
            );
          }
          return;
        }
        if (event.key.toLowerCase() === 's') {
          if (!shouldHandleKeyShortcut(event)) return;
          event.preventDefault();
          if (sectionTab === 'catalog' && activeCatalogCard) {
            onPlayAudio(
              `pv-drill-slow-${activeCatalogCard.id}`,
              activeCatalogCard.verb,
              'en',
              true,
              'Kore',
              buildPhrasalVerbSlot(activeCatalogCard.id),
            );
          } else if (sectionTab === 'saved' && activeSavedCard) {
            onPlayAudio(
              `drill-slow-${activeSavedCard.id}`,
              activeSavedCard.term,
              activeSavedCard.language,
              true,
            );
          }
        }
        return;
      }

      if (sectionTab === 'catalog' && selectedItem) {
        if (event.key === 'ArrowLeft' && visibleCatalog.length > 1) {
          if (!shouldHandleKeyShortcut(event)) return;
          event.preventDefault();
          handleStepVerb(-1);
          return;
        }
        if (event.key === 'ArrowRight' && visibleCatalog.length > 1) {
          if (!shouldHandleKeyShortcut(event)) return;
          event.preventDefault();
          handleStepVerb(1);
          return;
        }
        if (event.key === ' ') {
          if (!shouldHandleSpaceShortcut(event)) return;
          event.preventDefault();
          onPlayAudio(
            `pv-ex-${selectedItem.id}`,
            selectedItem.exampleEn,
            'en',
            false,
            'Kore',
            buildPhrasalExampleSlot(selectedItem.id),
          );
          return;
        }
        if (event.key.toLowerCase() === 's') {
          if (!shouldHandleKeyShortcut(event)) return;
          event.preventDefault();
          onPlayAudio(
            `pv-slow-${selectedItem.id}`,
            selectedItem.exampleEn,
            'en',
            true,
            'Kore',
            buildPhrasalExampleSlot(selectedItem.id),
          );
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    activeCatalogCard,
    activeDeckLength,
    activeSavedCard,
    drillOpen,
    drillRevealed,
    handleStepVerb,
    onPlayAudio,
    sectionTab,
    selectedItem,
    showAddForm,
    visibleCatalog.length,
  ]);

  const handleCopyPhrasalLink = async (item: PhrasalVerbEntry) => {
    if (typeof window === 'undefined') return;
    setSelectedVerbId(item.id);
    const hash = buildAppHash({
      tab: 'phrasebook',
      phrasebookSection: 'catalog',
      phrasalId: item.id,
    });
    const shareUrl = `${window.location.origin}${window.location.pathname}${hash}`;
    const copied = await copyTextToClipboard(shareUrl);
    if (copied) {
      setCopiedPhrasalLink(true);
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = window.setTimeout(() => setCopiedPhrasalLink(false), 1800);
    }
  };

  const resetFormFields = () => {
    setNewTerm('');
    setNewTranslation('');
    setNewExample('');
    setNewIpa('');
    setFormError(null);
  };

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTerm.trim() || !newTranslation.trim()) {
      setFormError('Escribe tanto el phrasal verb como su significado en español.');
      return;
    }

    const savedTerm = newTerm.trim();
    onAddPhrase({
      language: newLang,
      term: savedTerm,
      translation: newTranslation.trim(),
      phonetic: newIpa.trim() || undefined,
      example: newExample.trim() || savedTerm,
    });
    resetFormFields();
    setShowAddForm(false);
    setSectionTab('saved');
    setNoticeMessage(
      isSignedIn
        ? `«${savedTerm}» se guardó en tu nube personal.`
        : `«${savedTerm}» se guardó en este navegador. Inicia sesión con Google para sincronizarlo en la nube.`,
    );
  };

  const renderDetailCardContent = (item: PhrasalVerbEntry, isMobileSheet: boolean) => {
    const isMastered = masteredSet.has(item.id);
    const verbSlot = buildPhrasalVerbSlot(item.id);
    const exampleSlot = buildPhrasalExampleSlot(item.id);
    const isPlayingVerb = playingAudioId === `pv-us-${item.id}`;
    const isPlayingExample = playingAudioId === `pv-ex-${item.id}`;
    const isPlayingSlow = playingAudioId === `pv-slow-${item.id}`;

    return (
      <>
        {/* Drawer Header */}
        <div className="p-4 sm:p-5 bg-[#F2F4F1] border-b border-[#C0C9BE] flex flex-col gap-3 shrink-0">
          <div className="flex items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5 text-xs font-medium text-[#003E1C]">
              <span>
                {item.structure} · Nivel {item.level}
              </span>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => void handleCopyPhrasalLink(item)}
                aria-label={`Copiar enlace directo de ${item.verb}`}
                title="Copiar enlace directo"
                className="h-8 px-2.5 rounded-xl bg-white border border-[#C0C9BE] text-[#414941] hover:text-[#003E1C] hover:border-[#003E1C] inline-flex items-center gap-1 text-xs font-medium whitespace-nowrap transition-colors"
              >
                {copiedPhrasalLink ? (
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
              <span className="font-stitch-mono text-xs text-[#414941] tabular-nums ml-0.5">
                {selectedIndex + 1}/{visibleCatalog.length}
              </span>
              <button
                type="button"
                aria-label="Cerrar panel"
                onClick={() => {
                  if (isMobileSheet) {
                    setMobileDrawerOpen(false);
                  } else {
                    setDesktopPanelOpen(false);
                  }
                }}
                className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-[#F2F4F1] text-[#191C1B] hover:bg-[#E7E9E6] transition-colors"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="flex flex-col gap-1">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-[26px] sm:text-[30px] leading-[1.15] tracking-[-0.02em] font-semibold text-[#191C1B]">
                {item.verb}
              </h2>
              <button
                type="button"
                onClick={() =>
                  onPlayAudio(`pv-us-${item.id}`, item.verb, 'en', false, 'Kore', verbSlot)
                }
                disabled={isPlayingVerb}
                aria-label={`Escuchar ${item.verb} en inglés americano`}
                title={`Escuchar «${item.verb}»`}
                className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-white border border-[#C0C9BE] text-[#003E1C] hover:bg-[#ECEEEB] disabled:opacity-60 transition-colors shrink-0"
              >
                {isPlayingVerb ? (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Volume2 className="w-4 h-4" aria-hidden="true" />
                )}
              </button>
            </div>
            <p className="font-stitch-mono text-[13px] leading-snug text-[#414941]">
              {item.ipa ? `${item.ipa} · ` : ''}
              {item.meaningEs}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() =>
                onPlayAudio(`pv-ex-${item.id}`, item.exampleEn, 'en', false, 'Kore', exampleSlot)
              }
              disabled={isPlayingExample}
              className="flex-1 h-9 px-4 rounded-xl bg-[#003E1C] text-white hover:bg-[#1E5631] disabled:opacity-60 font-medium text-sm inline-flex items-center justify-center gap-2 whitespace-nowrap transition-colors"
            >
              {isPlayingExample ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <Volume2 className="w-4 h-4" aria-hidden="true" />
              )}
              <span>Escuchar ejemplo</span>
            </button>

            <button
              type="button"
              onClick={() =>
                onPlayAudio(`pv-slow-${item.id}`, item.exampleEn, 'en', true, 'Kore', exampleSlot)
              }
              disabled={isPlayingSlow}
              aria-label={`Escuchar ejemplo de ${item.verb} a velocidad lenta`}
              className="h-9 px-3.5 rounded-xl bg-white text-[#191C1B] border border-[#C0C9BE] hover:bg-[#ECEEEB] disabled:opacity-60 font-stitch-mono text-sm font-medium whitespace-nowrap transition-colors tabular-nums"
            >
              {isPlayingSlow ? '...' : '0.8x'}
            </button>
          </div>
        </div>

        {/* Drawer Body */}
        <div className="p-4 sm:p-5 flex flex-col gap-3 overflow-y-auto flex-1">

          <article className="rounded-2xl bg-[#F2F4F1] p-3.5 flex flex-col gap-1">
            <h3 className="text-[11px] font-semibold text-[#414941] uppercase tracking-[0.06em]">
              Significado y matiz
            </h3>
            <p className="text-[14px] leading-snug text-[#191C1B] font-medium">
              {item.meaningEs}
            </p>
            <p className="text-xs text-[#414941]">
              Contexto: {item.category} · Estructura {item.structure.toLowerCase()} (nivel{' '}
              {item.level}).
            </p>
          </article>

          <article className="rounded-2xl bg-[#FFEDE3] p-3.5 flex flex-col gap-1">
            <div className="flex items-center gap-1.5 text-[#4D2600]">
              <Lightbulb className="w-4 h-4 shrink-0" aria-hidden="true" />
              <h3 className="text-[11px] font-semibold uppercase tracking-[0.06em]">
                Uso y separación
              </h3>
            </div>
            <p className="text-[13px] leading-snug text-[#4D2600]">
              {item.tipEs || getStructureFallbackTip(item.structure)}
            </p>
          </article>

          <article className="rounded-2xl border border-[#C0C9BE] bg-white p-3.5 flex flex-col gap-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-[#414941] uppercase tracking-[0.06em]">
                En contexto
              </span>
              <button
                type="button"
                onClick={() =>
                  onPlayAudio(`pv-ex-${item.id}`, item.exampleEn, 'en', false, 'Kore', exampleSlot)
                }
                disabled={isPlayingExample}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#003E1C] hover:text-[#1E5631] disabled:opacity-60 transition-colors"
              >
                {isPlayingExample ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span>Oír</span>
              </button>
            </div>
            <p className="text-[15px] leading-snug font-semibold text-[#191C1B]">
              “{item.exampleEn}”
            </p>
            {item.exampleEs && (
              <p className="text-xs leading-snug text-[#414941]">{item.exampleEs}</p>
            )}
          </article>

          {/* Mastery Control */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => toggleCatalogMastered(item.id)}
              aria-pressed={isMastered}
              className={`flex-1 h-9 px-3.5 text-xs font-semibold rounded-xl border inline-flex items-center justify-center gap-2 whitespace-nowrap transition-colors ${
                isMastered
                  ? 'bg-[#EBF5EE] text-[#003E1C] border-[#99D4A4]'
                  : 'bg-white text-[#191C1B] border-[#C0C9BE] hover:bg-[#F2F4F1]'
              }`}
            >
              {isMastered ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              ) : (
                <Circle className="w-4 h-4 shrink-0 text-[#717970]" aria-hidden="true" />
              )}
              <span>{isMastered ? 'Dominado' : 'Marcar como dominado'}</span>
            </button>
          </div>
        </div>

        {/* Drawer Footer */}
        <div className="px-4 sm:px-5 py-3 bg-[#F2F4F1] border-t border-[#C0C9BE] flex items-center justify-between gap-2 shrink-0">
          <button
            type="button"
            onClick={() => handleStepVerb(-1)}
            disabled={visibleCatalog.length <= 1}
            className="inline-flex items-center gap-1 text-xs font-medium text-[#414941] hover:text-[#191C1B] disabled:opacity-40 transition-colors"
          >
            <ChevronLeft className="w-4 h-4" aria-hidden="true" />
            <span>Anterior</span>
          </button>

          <span className="text-xs font-medium text-[#003E1C] truncate">
            <span className="lg:hidden">
              {item.category} · {item.level}
            </span>
            <span className="hidden lg:inline font-normal text-[#414941]">
              Espacio oír · S 0.8× · ← → cambiar
            </span>
          </span>

          <button
            type="button"
            onClick={() => handleStepVerb(1)}
            disabled={visibleCatalog.length <= 1}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#003E1C] hover:underline disabled:opacity-40 transition-colors"
          >
            <span>Siguiente</span>
            <ChevronRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </>
    );
  };

  return (
    <div className="min-h-[calc(100vh-64px)] bg-[#F8FAF7] font-stitch text-[#191C1B]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 sm:py-6 flex flex-col gap-4 sm:gap-5">
        {/* Page Header + Progress Pill (Exact Stitch Desktop & Compact Mobile) */}
        <section className="flex flex-col lg:flex-row lg:items-end justify-between gap-3 sm:gap-5">
          <div className="flex flex-col gap-1 max-w-prose">
            <div className="flex items-baseline justify-between gap-3 lg:block">
              <h1 className="font-display text-[30px] sm:text-[38px] leading-[1.12] tracking-[-0.02em] font-semibold text-[#191C1B]">
                Phrasal verbs
              </h1>
              <span className="lg:hidden font-stitch-mono text-xs font-medium text-[#003E1C] tabular-nums shrink-0">
                {catalogStats.mastered}/{catalogStats.total} dominados
              </span>
            </div>
            <p className="text-sm sm:text-[15px] text-[#414941] leading-snug">
              {catalogStats.total} verbos compuestos esenciales con pronunciación enlazada, reglas
              de separación y ejemplos reales.
            </p>
          </div>

          {/* Progress Summary */}
          <div className="hidden sm:flex items-center gap-5 bg-[#F2F4F1] border border-[#DCE5DA] px-4 py-2 rounded-2xl shrink-0">
            <div className="flex flex-col">
              <span className="text-[11px] font-medium text-[#414941]">Dominados</span>
              <span className="font-stitch-mono text-sm font-medium text-[#003E1C] tabular-nums">
                {catalogStats.mastered}/{catalogStats.total} verbos
              </span>
            </div>
            <div className="h-7 w-px bg-[#C0C9BE]/70" aria-hidden="true" />
            <div className="flex flex-col">
              <span className="text-[11px] font-medium text-[#414941]">Por repasar</span>
              <span className="font-stitch-mono text-sm font-medium text-[#904D00] tabular-nums">
                {pendingReviewCount} pendientes
              </span>
            </div>
          </div>
        </section>

        {/* Section Sub-Navigation + Actions + Compact Cloud / Batch Audio Status Strip */}
        <section className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div
              role="tablist"
              aria-label="Secciones de Phrasal verbs"
              className="flex flex-wrap items-center gap-1 p-1 bg-[#F2F4F1] border border-[#DCE5DA] rounded-xl w-full sm:w-auto"
            >
              <button
                type="button"
                role="tab"
                aria-selected={sectionTab === 'catalog'}
                onClick={() => {
                  setSectionTab('catalog');
                  setDrillIndex(0);
                  setDrillRevealed(false);
                }}
                className={`flex-1 sm:flex-initial px-3.5 py-1.5 text-xs font-semibold rounded-lg whitespace-nowrap transition-colors ${
                  sectionTab === 'catalog'
                    ? 'bg-white text-[#003E1C] shadow-xs'
                    : 'text-[#414941] hover:text-[#191C1B]'
                }`}
              >
                Catálogo esencial ({catalogStats.total})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={sectionTab === 'saved'}
                onClick={() => {
                  setSectionTab('saved');
                  setDrillIndex(0);
                  setDrillRevealed(false);
                }}
                className={`flex-1 sm:flex-initial px-3.5 py-1.5 text-xs font-semibold rounded-lg whitespace-nowrap transition-colors ${
                  sectionTab === 'saved'
                    ? 'bg-white text-[#003E1C] shadow-xs'
                    : 'text-[#414941] hover:text-[#191C1B]'
                }`}
              >
                Mis guardados ({phrases.length})
              </button>
            </div>

            {/* Learner Actions */}
            <div className="flex flex-wrap items-center gap-2 text-xs w-full sm:w-auto">
              <button
                type="button"
                onClick={() => {
                  setDrillOpen((prev) => !prev);
                  setDrillIndex(0);
                  setDrillRevealed(false);
                }}
                disabled={activeDeckLength === 0}
                className="flex-1 sm:flex-initial h-9 px-3.5 text-xs font-semibold rounded-xl bg-[#003E1C] text-white hover:bg-[#1E5631] disabled:opacity-45 inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors"
              >
                <Layers className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{drillOpen ? 'Cerrar tarjetas' : 'Repasar con tarjetas'}</span>
              </button>

              {sectionTab === 'saved' && (
                <button
                  type="button"
                  onClick={() => {
                    if (showAddForm) {
                      resetFormFields();
                      setShowAddForm(false);
                    } else {
                      resetFormFields();
                      setNewLang(activeLanguage === 'es' ? 'en' : activeLanguage);
                      setShowAddForm(true);
                    }
                  }}
                  aria-expanded={showAddForm}
                  className="flex-1 sm:flex-initial h-9 px-3.5 text-xs font-semibold rounded-xl bg-[#F2F4F1] text-[#191C1B] border border-[#C0C9BE] hover:bg-[#ECEEEB] inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors"
                >
                  <Plus className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Agregar frase</span>
                </button>
              )}
            </div>
          </div>

          {noticeMessage && (
            <div
              role="status"
              className="bg-[#EBF5EE] border border-[#99D4A4] text-[#003E1C] rounded-xl px-4 py-2.5 flex items-center justify-between gap-3 text-xs font-medium"
            >
              <span>{noticeMessage}</span>
              <button
                type="button"
                onClick={() => setNoticeMessage(null)}
                aria-label="Cerrar aviso"
                className="text-[#003E1C] hover:opacity-75 p-0.5 rounded"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          )}
        </section>

        {/* Inline Flashcard Recall Mode */}
        {drillOpen && sectionTab === 'catalog' && activeCatalogCard && (
          <section
            aria-label="Práctica con tarjetas de phrasal verbs"
            className="bg-white border border-[#C0C9BE] rounded-2xl p-5 sm:p-8 shadow-xs"
          >
            <div className="flex items-center justify-between text-xs text-[#414941] pb-4 border-b border-[#DCE5DA]">
              <span>
                Repaso · {activeCatalogCard.category} · {activeCatalogCard.level} ·{' '}
                {activeCatalogCard.structure}
              </span>
              <span className="font-stitch-mono tabular-nums text-[#003E1C]">
                Tarjeta {(drillIndex % catalogDeck.length) + 1} de {catalogDeck.length}
              </span>
            </div>

            <div className="py-7 text-center max-w-2xl mx-auto">
              <p className="font-display text-3xl sm:text-4xl font-semibold text-[#191C1B]">
                {activeCatalogCard.verb}
              </p>
              {activeCatalogCard.ipa && (
                <p className="mt-2 font-stitch-mono text-sm text-[#414941]">
                  {activeCatalogCard.ipa}
                </p>
              )}

              <div className="mt-4 flex flex-wrap items-center justify-center gap-3 text-xs">
                <button
                  type="button"
                  onClick={() =>
                    onPlayAudio(
                      `pv-drill-us-${activeCatalogCard.id}`,
                      activeCatalogCard.verb,
                      'en',
                      false,
                      'Kore',
                      buildPhrasalVerbSlot(activeCatalogCard.id),
                    )
                  }
                  className="h-9 px-3.5 rounded-xl bg-[#003E1C] text-white hover:bg-[#1E5631] inline-flex items-center gap-1.5 font-medium transition-colors"
                >
                  <Volume2 className="w-4 h-4" aria-hidden="true" />
                  <span>Escuchar verbo</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onPlayAudio(
                      `pv-drill-slow-${activeCatalogCard.id}`,
                      activeCatalogCard.verb,
                      'en',
                      true,
                      'Kore',
                      buildPhrasalVerbSlot(activeCatalogCard.id),
                    )
                  }
                  className="h-9 px-3.5 rounded-xl bg-[#F2F4F1] border border-[#C0C9BE] text-[#191C1B] hover:bg-[#ECEEEB] font-stitch-mono font-medium transition-colors"
                >
                  Lento 0.8x
                </button>
              </div>

              {drillRevealed ? (
                <div className="mt-6 pt-6 border-t border-[#DCE5DA] space-y-2.5">
                  <p className="text-lg font-semibold text-[#191C1B]">
                    {activeCatalogCard.meaningEs}
                  </p>
                  <p className="text-sm text-[#191C1B]">“{activeCatalogCard.exampleEn}”</p>
                  <div className="flex flex-wrap items-center justify-center gap-2 pt-0.5 text-xs">
                    <button
                      type="button"
                      onClick={() =>
                        onPlayAudio(
                          `pv-drill-ex-us-${activeCatalogCard.id}`,
                          activeCatalogCard.exampleEn,
                          'en',
                          false,
                          'Kore',
                          buildPhrasalExampleSlot(activeCatalogCard.id),
                        )
                      }
                      className="h-8 px-3 rounded-lg bg-[#EBF5EE] border border-[#99D4A4] text-[#003E1C] hover:bg-[#DCEEE2] inline-flex items-center gap-1.5 font-medium transition-colors"
                    >
                      <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Escuchar ejemplo</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onPlayAudio(
                          `pv-drill-ex-slow-${activeCatalogCard.id}`,
                          activeCatalogCard.exampleEn,
                          'en',
                          true,
                          'Kore',
                          buildPhrasalExampleSlot(activeCatalogCard.id),
                        )
                      }
                      className="h-8 px-2.5 rounded-lg bg-[#F2F4F1] border border-[#C0C9BE] text-[#191C1B] hover:bg-[#ECEEEB] font-stitch-mono font-medium transition-colors"
                    >
                      0.8x
                    </button>
                  </div>
                  {activeCatalogCard.exampleEs && (
                    <p className="text-xs text-[#414941] italic">{activeCatalogCard.exampleEs}</p>
                  )}
                  {activeCatalogCard.tipEs && (
                    <p className="mt-2 inline-block px-3.5 py-2 rounded-xl bg-[#FFEDE3] text-xs text-[#4D2600] font-medium">
                      Consejo: {activeCatalogCard.tipEs}
                    </p>
                  )}
                </div>
              ) : (
                <div className="mt-6">
                  <button
                    type="button"
                    onClick={() => setDrillRevealed(true)}
                    className="h-10 px-5 text-sm font-semibold rounded-xl bg-[#1E5631] text-white hover:bg-[#003E1C] transition-colors"
                  >
                    Mostrar significado y ejemplo
                  </button>
                </div>
              )}
            </div>

            <div className="pt-4 border-t border-[#DCE5DA] flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => toggleCatalogMastered(activeCatalogCard.id)}
                className={`h-9 px-3.5 text-xs sm:text-sm font-medium rounded-xl border inline-flex items-center gap-2 transition-colors ${
                  masteredSet.has(activeCatalogCard.id)
                    ? 'bg-[#EBF5EE] text-[#003E1C] border-[#99D4A4]'
                    : 'bg-white text-[#191C1B] border-[#C0C9BE] hover:bg-[#F2F4F1]'
                }`}
              >
                {masteredSet.has(activeCatalogCard.id) ? (
                  <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <Circle className="w-4 h-4" aria-hidden="true" />
                )}
                <span>
                  {masteredSet.has(activeCatalogCard.id) ? 'Dominado' : 'Marcar como dominado'}
                </span>
              </button>

              <p className="hidden lg:block text-[11px] text-[#717970]">
                Atajos: <span className="font-stitch-mono text-[#414941]">Espacio</span> oír ·{' '}
                <span className="font-stitch-mono text-[#414941]">S</span> 0.8× ·{' '}
                <span className="font-stitch-mono text-[#414941]">← →</span> cambiar ·{' '}
                <span className="font-stitch-mono text-[#414941]">Enter</span> revelar
              </p>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setDrillIndex((i) => (i - 1 + catalogDeck.length) % catalogDeck.length);
                    setDrillRevealed(false);
                  }}
                  className="h-9 px-3.5 text-sm font-medium text-[#414941] bg-[#F2F4F1] border border-[#C0C9BE] rounded-xl hover:bg-[#ECEEEB] transition-colors"
                >
                  Anterior
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDrillIndex((i) => (i + 1) % catalogDeck.length);
                    setDrillRevealed(false);
                  }}
                  className="h-9 px-4 text-sm font-semibold text-white bg-[#003E1C] rounded-xl hover:bg-[#1E5631] transition-colors"
                >
                  Siguiente tarjeta
                </button>
              </div>
            </div>
          </section>
        )}

        {drillOpen && sectionTab === 'saved' && activeSavedCard && (
          <section
            aria-label="Práctica con tarjetas guardadas"
            className="bg-white border border-[#C0C9BE] rounded-2xl p-5 sm:p-8 shadow-xs"
          >
            <div className="flex items-center justify-between text-xs text-[#414941] pb-4 border-b border-[#DCE5DA]">
              <span>
                Repaso · {(LANGUAGE_BY_CODE[activeSavedCard.language] ?? LANGUAGE_BY_CODE.en).nativeName}{' '}
                · {activeSavedCard.contextTitle}
              </span>
              <span className="font-stitch-mono tabular-nums text-[#003E1C]">
                Tarjeta {(drillIndex % savedDeck.length) + 1} de {savedDeck.length}
              </span>
            </div>

            <div className="py-7 text-center max-w-2xl mx-auto">
              <p className="font-display text-2xl sm:text-3xl font-semibold text-[#191C1B]">
                {activeSavedCard.term}
              </p>
              {activeSavedCard.phonetic && (
                <p className="mt-2 font-stitch-mono text-sm text-[#414941]">
                  {activeSavedCard.phonetic}
                </p>
              )}

              <div className="mt-4 flex flex-wrap items-center justify-center gap-3 text-xs">
                {activeSavedCard.language === 'es' ? (
                  <button
                    type="button"
                    onClick={() =>
                      onPlayAudio(
                        `drill-${activeSavedCard.id}`,
                        activeSavedCard.term,
                        activeSavedCard.language,
                        false,
                      )
                    }
                    className="h-9 px-3.5 rounded-xl bg-[#003E1C] text-white hover:bg-[#1E5631] inline-flex items-center gap-1.5 font-medium transition-colors"
                  >
                    <Volume2 className="w-4 h-4" aria-hidden="true" />
                    <span>Escuchar ES</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() =>
                      onPlayAudio(
                        `drill-us-${activeSavedCard.id}`,
                        activeSavedCard.term,
                        'en',
                        false,
                        'Kore',
                      )
                    }
                    className="h-9 px-3.5 rounded-xl bg-[#003E1C] text-white hover:bg-[#1E5631] inline-flex items-center gap-1.5 font-medium transition-colors"
                  >
                    <Volume2 className="w-4 h-4" aria-hidden="true" />
                    <span>Escuchar US</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() =>
                    onPlayAudio(
                      `drill-slow-${activeSavedCard.id}`,
                      activeSavedCard.term,
                      activeSavedCard.language,
                      true,
                    )
                  }
                  className="h-9 px-3.5 rounded-xl bg-[#F2F4F1] border border-[#C0C9BE] text-[#191C1B] hover:bg-[#ECEEEB] font-stitch-mono font-medium transition-colors"
                >
                  Lento 0.8x
                </button>
              </div>

              {drillRevealed ? (
                <div className="mt-6 pt-6 border-t border-[#DCE5DA]">
                  <p className="text-base font-semibold text-[#191C1B]">
                    {activeSavedCard.translation}
                  </p>
                  {activeSavedCard.example && activeSavedCard.example !== activeSavedCard.term && (
                    <p className="mt-2 text-sm text-[#414941] italic">{activeSavedCard.example}</p>
                  )}
                </div>
              ) : (
                <div className="mt-6">
                  <button
                    type="button"
                    onClick={() => setDrillRevealed(true)}
                    className="h-10 px-5 text-sm font-semibold rounded-xl bg-[#1E5631] text-white hover:bg-[#003E1C] transition-colors"
                  >
                    Mostrar significado
                  </button>
                </div>
              )}
            </div>

            <div className="pt-4 border-t border-[#DCE5DA] flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => onToggleMastered(activeSavedCard.id)}
                className={`h-9 px-3.5 text-sm font-medium rounded-xl border inline-flex items-center gap-2 transition-colors ${
                  activeSavedCard.mastered
                    ? 'bg-[#EBF5EE] text-[#003E1C] border-[#99D4A4]'
                    : 'bg-white text-[#191C1B] border-[#C0C9BE] hover:bg-[#F2F4F1]'
                }`}
              >
                {activeSavedCard.mastered ? (
                  <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <Circle className="w-4 h-4" aria-hidden="true" />
                )}
                <span>{activeSavedCard.mastered ? 'Dominado' : 'Marcar como dominado'}</span>
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setDrillIndex((i) => (i - 1 + savedDeck.length) % savedDeck.length);
                    setDrillRevealed(false);
                  }}
                  className="h-9 px-3.5 text-sm font-medium text-[#414941] bg-[#F2F4F1] border border-[#C0C9BE] rounded-xl hover:bg-[#ECEEEB]"
                >
                  Anterior
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDrillIndex((i) => (i + 1) % savedDeck.length);
                    setDrillRevealed(false);
                  }}
                  className="h-9 px-4 text-sm font-semibold text-white bg-[#003E1C] rounded-xl hover:bg-[#1E5631]"
                >
                  Siguiente tarjeta
                </button>
              </div>
            </div>
          </section>
        )}

        {/* Add Personal Saved Phrase Form */}
        {showAddForm && (
          <form
            onSubmit={handleAddSubmit}
            className="bg-white border border-[#C0C9BE] rounded-2xl p-5 sm:p-6 space-y-4 shadow-xs"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[#DCE5DA]">
              <div>
                <h2 className="font-display text-xl font-semibold text-[#191C1B]">
                  Guardar nuevo phrasal verb
                </h2>
                <p className="text-xs text-[#414941] mt-0.5">
                  {isSignedIn
                    ? 'Se guardará en Firestore dentro de tu cuenta personal (Mis guardados).'
                    : 'Se guardará en este navegador. Inicia sesión con Google para sincronizarlo en la nube.'}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
              <div>
                <label htmlFor="phrase-lang" className="block text-xs font-medium text-[#414941] mb-1">
                  Idioma
                </label>
                <select
                  id="phrase-lang"
                  value={newLang}
                  onChange={(e) => setNewLang(e.target.value as LanguageCode)}
                  className="w-full h-10 px-3 text-sm bg-[#F8FAF7] border border-[#C0C9BE] rounded-xl text-[#191C1B]"
                >
                  {LANGUAGES.map((l) => (
                    <option key={l.code} value={l.code}>
                      {l.nativeName}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="phrase-term" className="block text-xs font-medium text-[#414941] mb-1">
                  Phrasal verb *
                </label>
                <input
                  id="phrase-term"
                  type="text"
                  value={newTerm}
                  onChange={(e) => setNewTerm(e.target.value)}
                  placeholder="Ej. figure out / catch up"
                  className="w-full h-10 px-3 text-sm bg-[#F8FAF7] border border-[#C0C9BE] rounded-xl text-[#191C1B]"
                />
              </div>
              <div>
                <label
                  htmlFor="phrase-translation"
                  className="block text-xs font-medium text-[#414941] mb-1"
                >
                  Significado en español *
                </label>
                <input
                  id="phrase-translation"
                  type="text"
                  value={newTranslation}
                  onChange={(e) => setNewTranslation(e.target.value)}
                  placeholder="Ej. resolver / ponerse al día"
                  className="w-full h-10 px-3 text-sm bg-[#F8FAF7] border border-[#C0C9BE] rounded-xl text-[#191C1B]"
                />
              </div>
              <div>
                <label htmlFor="phrase-ipa" className="block text-xs font-medium text-[#414941] mb-1">
                  IPA (opcional)
                </label>
                <input
                  id="phrase-ipa"
                  type="text"
                  value={newIpa}
                  onChange={(e) => setNewIpa(e.target.value)}
                  placeholder="Ej. /ˈfɪɡjər aʊt/"
                  className="w-full h-10 px-3 font-stitch-mono text-sm bg-[#F8FAF7] border border-[#C0C9BE] rounded-xl text-[#191C1B]"
                />
              </div>
              <div>
                <label
                  htmlFor="phrase-example"
                  className="block text-xs font-medium text-[#414941] mb-1"
                >
                  Oración de ejemplo (opcional)
                </label>
                <input
                  id="phrase-example"
                  type="text"
                  value={newExample}
                  onChange={(e) => setNewExample(e.target.value)}
                  placeholder="Ej. Let us figure it out together."
                  className="w-full h-10 px-3 text-sm bg-[#F8FAF7] border border-[#C0C9BE] rounded-xl text-[#191C1B]"
                />
              </div>
            </div>

            {formError && (
              <p role="alert" className="text-xs font-medium text-[#BA1A1A]">
                {formError}
              </p>
            )}

            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => {
                  resetFormFields();
                  setShowAddForm(false);
                }}
                className="h-9 px-3.5 text-sm font-medium text-[#414941] hover:text-[#191C1B]"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="h-9 px-4 text-sm font-semibold rounded-xl bg-[#003E1C] text-white hover:bg-[#1E5631] inline-flex items-center gap-2 transition-colors"
              >
                <span>{isSignedIn ? 'Guardar en mi nube' : 'Guardar en mi lista'}</span>
              </button>
            </div>
          </form>
        )}

        {/* TAB 1: CURATED PHRASAL VERBS CATALOG (Stitch Matrix + Slide-Over Detail Panel) */}
        {sectionTab === 'catalog' && (
          <>
            {/* Filter & Search Toolbar */}
            <section className="flex flex-col gap-3 border-b border-[#C0C9BE] pb-4">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                {/* Category Pills (Horizontal Scroll on Mobile, Wrap on Desktop) */}
                <div
                  role="group"
                  aria-label="Filtrar phrasal verbs por categoría"
                  className="flex items-center gap-1.5 overflow-x-auto pb-1 lg:pb-0 lg:flex-wrap no-scrollbar"
                >
                  <button
                    type="button"
                    onClick={() => setCategoryFilter('all')}
                    aria-pressed={categoryFilter === 'all'}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-colors shrink-0 ${
                      categoryFilter === 'all'
                        ? 'bg-[#003E1C] text-white'
                        : 'bg-[#F2F4F1] text-[#414941] hover:bg-[#ECEEEB]'
                    }`}
                  >
                    Todos ({catalogStats.total})
                  </button>
                  {PHRASAL_VERB_CATEGORIES.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategoryFilter(cat)}
                      aria-pressed={categoryFilter === cat}
                      className={`px-3.5 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-colors shrink-0 ${
                        categoryFilter === cat
                          ? 'bg-[#003E1C] text-white'
                          : 'bg-[#F2F4F1] text-[#414941] hover:bg-[#ECEEEB]'
                      }`}
                    >
                      {cat} ({catalogStats.byCategory[cat]})
                    </button>
                  ))}
                </div>

                {/* Search Input */}
                <div className="relative flex items-center w-full lg:w-72 shrink-0">
                  <Search
                    className="w-4 h-4 text-[#717970] absolute left-3 pointer-events-none"
                    aria-hidden="true"
                  />
                  <label htmlFor="pv-search" className="sr-only">
                    Buscar phrasal verb
                  </label>
                  <input
                    id="pv-search"
                    type="search"
                    value={catalogQuery}
                    onChange={(e) => setCatalogQuery(e.target.value)}
                    placeholder="Buscar verbo o partícula (up, out)..."
                    className="w-full h-10 pl-9 pr-3.5 text-sm bg-white border border-[#C0C9BE] rounded-xl text-[#191C1B] placeholder:text-[#717970] focus:border-[#003E1C] focus:ring-1 focus:ring-[#003E1C] focus:outline-none"
                  />
                </div>
              </div>

              {/* Secondary Status + CEFR Level Row */}
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <div
                    role="group"
                    aria-label="Filtrar por estado"
                    className="inline-flex items-center gap-1 p-1 bg-[#F2F4F1] rounded-xl"
                  >
                    {(['all', 'learning', 'mastered'] as const).map((status) => (
                      <button
                        key={status}
                        type="button"
                        onClick={() => setCatalogStatusFilter(status)}
                        aria-pressed={catalogStatusFilter === status}
                        className={`px-2.5 py-1 text-xs font-medium rounded-lg whitespace-nowrap transition-colors ${
                          catalogStatusFilter === status
                            ? 'bg-white text-[#003E1C] shadow-xs'
                            : 'text-[#414941] hover:text-[#191C1B]'
                        }`}
                      >
                        {STATUS_LABELS[status]}
                      </button>
                    ))}
                  </div>

                  <label htmlFor="pv-level-filter" className="sr-only">
                    Filtrar por nivel
                  </label>
                  <select
                    id="pv-level-filter"
                    value={levelFilter}
                    onChange={(e) => setLevelFilter(e.target.value as CefrLevel | 'all')}
                    className="h-8 px-3 text-xs font-medium bg-white border border-[#C0C9BE] rounded-xl text-[#191C1B] focus:border-[#003E1C] focus:outline-none"
                  >
                    <option value="all">Nivel: Todos</option>
                    <option value="A1">A1 Principiante</option>
                    <option value="A2">A2 Elemental</option>
                    <option value="B1">B1 Intermedio</option>
                    <option value="B2">B2 Intermedio alto</option>
                    <option value="C1">C1 Avanzado</option>
                  </select>
                </div>

                <div className="flex items-center gap-3">
                  <span className="font-stitch-mono text-xs text-[#414941] tabular-nums">
                    {visibleCatalog.length} {visibleCatalog.length === 1 ? 'verbo' : 'verbos'}
                  </span>
                  {!desktopPanelOpen && selectedItem && (
                    <button
                      type="button"
                      onClick={() => setDesktopPanelOpen(true)}
                      className="hidden lg:inline-flex items-center gap-1.5 text-xs font-semibold text-[#003E1C] hover:underline"
                    >
                      <span>Abrir ficha de «{selectedItem.verb}»</span>
                    </button>
                  )}
                </div>
              </div>
            </section>

            {/* Matrix + Sticky Right Detail Panel */}
            {visibleCatalog.length === 0 ? (
              <div className="bg-white border border-[#C0C9BE] rounded-2xl p-10 text-center">
                <p className="font-display text-lg font-semibold text-[#191C1B]">
                  No hay phrasal verbs que coincidan con este filtro
                </p>
                <p className="mt-1 text-xs text-[#414941]">
                  Prueba limpiando la búsqueda o cambiando la categoría y el nivel.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setCategoryFilter('all');
                    setLevelFilter('all');
                    setCatalogStatusFilter('all');
                    setCatalogQuery('');
                  }}
                  className="mt-4 h-9 px-4 text-xs font-semibold rounded-xl bg-[#003E1C] text-white hover:bg-[#1E5631]"
                >
                  Restablecer filtros
                </button>
              </div>
            ) : (
              <div
                className={`grid grid-cols-1 gap-6 items-start ${
                  desktopPanelOpen && selectedItem
                    ? 'lg:grid-cols-[minmax(0,1fr)_416px]'
                    : 'lg:grid-cols-1'
                }`}
              >
                {/* Phrasal Verbs Matrix */}
                <div
                  className={`grid grid-cols-1 sm:grid-cols-2 gap-3.5 items-stretch ${
                    desktopPanelOpen && selectedItem ? 'xl:grid-cols-3' : 'md:grid-cols-3 xl:grid-cols-4'
                  }`}
                >
                  {visibleCatalog.map((item) => {
                    const isSelected = selectedItem?.id === item.id;
                    const isMastered = masteredSet.has(item.id);
                    const verbSlot = buildPhrasalVerbSlot(item.id);
                    const isPlayingVerb = playingAudioId === `pv-us-${item.id}`;

                    return (
                      <div
                        key={item.id}
                        role="button"
                        tabIndex={0}
                        onClick={() => handleSelectVerb(item)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            handleSelectVerb(item);
                          }
                        }}
                        aria-pressed={isSelected}
                        className={`h-full rounded-2xl p-4 flex flex-col justify-between gap-3 cursor-pointer transition-colors ${
                          isSelected
                            ? 'bg-[#1E5631] text-[#B5F1BF] border border-[#1E5631] shadow-sm'
                            : 'bg-white border border-[#C0C9BE] text-[#191C1B] hover:bg-[#F2F4F1]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span
                            className={`font-display text-[20px] leading-[26px] font-semibold ${
                              isSelected ? 'text-white' : 'text-[#191C1B]'
                            }`}
                          >
                            {item.verb}
                          </span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedVerbId(item.id);
                              onPlayAudio(`pv-us-${item.id}`, item.verb, 'en', false, 'Kore', verbSlot);
                            }}
                            disabled={isPlayingVerb}
                            aria-label={`Escuchar ${item.verb}`}
                            title={`Escuchar «${item.verb}»`}
                            className={`w-8 h-8 rounded-xl inline-flex items-center justify-center shrink-0 transition-colors ${
                              isSelected
                                ? 'bg-white/15 text-[#B5F1BF] hover:bg-white hover:text-[#003E1C]'
                                : 'bg-[#F2F4F1] text-[#717970] hover:bg-[#EBF5EE] hover:text-[#003E1C]'
                            }`}
                          >
                            {isPlayingVerb ? (
                              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                            ) : (
                              <Volume2 className="w-4 h-4" aria-hidden="true" />
                            )}
                          </button>
                        </div>

                        <div className="flex flex-col gap-1">
                          <span
                            className={`text-sm leading-snug line-clamp-2 ${
                              isSelected ? 'text-white' : 'text-[#414941]'
                            }`}
                          >
                            {item.meaningEs}
                          </span>
                          <div className="flex items-center justify-between gap-2 pt-0.5">
                            <span
                              className={`font-stitch-mono text-xs truncate ${
                                isSelected ? 'text-[#B5F1BF]' : 'text-[#717970]'
                              }`}
                            >
                              {item.ipa || item.structure}
                            </span>
                            <div className="flex items-center gap-1.5 shrink-0">
                              {isMastered && (
                                <CheckCircle2
                                  className={`w-3.5 h-3.5 ${
                                    isSelected ? 'text-[#B5F1BF]' : 'text-[#003E1C]'
                                  }`}
                                  aria-label="Dominado"
                                />
                              )}
                              <span
                                className={`font-stitch-mono text-[11px] font-medium ${
                                  isSelected ? 'text-[#B5F1BF]' : 'text-[#003E1C]'
                                }`}
                              >
                                {item.level}
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Desktop Sticky Detail Drawer */}
                {desktopPanelOpen && selectedItem && (
                  <aside
                    aria-label={`Detalle del phrasal verb ${selectedItem.verb}`}
                    className="hidden lg:flex lg:sticky lg:top-20 rounded-[20px] bg-white border border-[#C0C9BE] shadow-xl flex-col overflow-hidden max-h-[calc(100vh-104px)]"
                  >
                    {renderDetailCardContent(selectedItem, false)}
                  </aside>
                )}
              </div>
            )}
          </>
        )}

        {/* TAB 2: PERSONAL SAVED ITEMS */}
        {sectionTab === 'saved' && (
          <>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#C0C9BE] pb-4">
              <div className="flex flex-wrap items-center gap-2.5">
                <div className="inline-flex items-center gap-1 p-1 bg-[#F2F4F1] rounded-xl">
                  {(['all', 'learning', 'mastered'] as const).map((status) => (
                    <button
                      key={status}
                      type="button"
                      onClick={() => setSavedStatusFilter(status)}
                      aria-pressed={savedStatusFilter === status}
                      className={`px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap transition-colors ${
                        savedStatusFilter === status
                          ? 'bg-white text-[#003E1C] shadow-xs'
                          : 'text-[#414941] hover:text-[#191C1B]'
                      }`}
                    >
                      {STATUS_LABELS[status]}
                    </button>
                  ))}
                </div>

                <label htmlFor="phrase-lang-filter" className="sr-only">
                  Filtrar por idioma
                </label>
                <select
                  id="phrase-lang-filter"
                  value={savedLangFilter}
                  onChange={(e) => setSavedLangFilter(e.target.value as LanguageCode | 'all')}
                  className="h-9 px-3 text-xs font-medium bg-white border border-[#C0C9BE] rounded-xl text-[#191C1B]"
                >
                  <option value="all">Todos (EN / ES)</option>
                  {LANGUAGES.map((l) => (
                    <option key={l.code} value={l.code}>
                      {l.nativeName}
                    </option>
                  ))}
                </select>
              </div>

              <div className="relative w-full sm:w-72">
                <Search
                  className="w-4 h-4 text-[#717970] absolute left-3 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                />
                <label htmlFor="phrase-search" className="sr-only">
                  Buscar en mis guardados
                </label>
                <input
                  id="phrase-search"
                  type="search"
                  value={savedQuery}
                  onChange={(e) => setSavedQuery(e.target.value)}
                  placeholder="Buscar en mis guardados..."
                  className="w-full h-9 pl-9 pr-3 text-sm bg-white border border-[#C0C9BE] rounded-xl text-[#191C1B] focus:border-[#003E1C] focus:outline-none"
                />
              </div>
            </div>

            {visibleSaved.length === 0 ? (
              <div className="bg-white border border-[#C0C9BE] rounded-2xl p-10 text-center">
                <p className="font-display text-lg font-semibold text-[#191C1B]">
                  No hay elementos guardados que coincidan con este filtro
                </p>
                <p className="mt-1 text-xs text-[#414941]">
                  Agrega un phrasal verb nuevo arriba o guarda expresiones durante tu práctica.
                </p>
              </div>
            ) : (
              <div className="bg-white border border-[#C0C9BE] rounded-2xl divide-y divide-[#DCE5DA]">
                {visibleSaved.map((entry) => {
                  const langInfo = LANGUAGE_BY_CODE[entry.language] ?? LANGUAGE_BY_CODE.en;
                  const isPlaying = playingAudioId === `pb-${entry.id}`;
                  const isPlayingUs = playingAudioId === `pb-us-${entry.id}`;
                  const isPlayingSlow = playingAudioId === `pb-slow-${entry.id}`;
                  const isPlayingCounterpart = playingAudioId === `pb-tr-${entry.id}`;
                  const counterpartLabel = entry.language === 'es' ? 'EN' : 'ES';

                  return (
                    <div
                      key={entry.id}
                      className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-[#414941]">
                          <span className="font-medium text-[#191C1B]">{langInfo.nativeName}</span>
                          <span aria-hidden="true">·</span>
                          <span>{entry.contextTitle}</span>
                          <span aria-hidden="true">·</span>
                          <span className={entry.mastered ? 'text-[#003E1C] font-medium' : ''}>
                            {entry.mastered ? 'Dominado' : 'Aprendiendo'}
                          </span>
                        </div>

                        <p className="mt-1.5 font-display text-xl font-semibold text-[#191C1B]">
                          {entry.term}
                        </p>
                        {entry.phonetic && (
                          <p className="mt-0.5 font-stitch-mono text-xs text-[#717970]">
                            {entry.phonetic}
                          </p>
                        )}
                        <p className="mt-1 text-sm text-[#414941]">{entry.translation}</p>
                        {entry.example && entry.example !== entry.term && (
                          <p className="mt-1 text-xs text-[#717970] italic">{entry.example}</p>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {entry.language === 'es' ? (
                          <button
                            type="button"
                            onClick={() => onPlayAudio(`pb-${entry.id}`, entry.term, 'es', false)}
                            disabled={isPlaying}
                            aria-label={`Escuchar ${entry.term}`}
                            className="h-9 px-3 text-xs font-medium text-[#003E1C] bg-[#F2F4F1] border border-[#C0C9BE] hover:bg-[#ECEEEB] rounded-xl inline-flex items-center gap-1.5 whitespace-nowrap"
                          >
                            {isPlaying ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                            ) : (
                              <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                            )}
                            <span>Oír ES</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() =>
                              onPlayAudio(`pb-us-${entry.id}`, entry.term, 'en', false, 'Kore')
                            }
                            disabled={isPlayingUs}
                            aria-label={`Escuchar ${entry.term} en inglés americano`}
                            className="h-9 px-3 text-xs font-medium text-[#003E1C] bg-[#F2F4F1] border border-[#C0C9BE] hover:bg-[#ECEEEB] rounded-xl inline-flex items-center gap-1.5 whitespace-nowrap"
                          >
                            {isPlayingUs ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                            ) : (
                              <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                            )}
                            <span>Oír US</span>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() =>
                            onPlayAudio(
                              `pb-tr-${entry.id}`,
                              entry.translation,
                              entry.language === 'es' ? 'en' : 'es',
                              false,
                            )
                          }
                          disabled={isPlayingCounterpart}
                          aria-label={`Escuchar traducción de ${entry.term}`}
                          className="h-9 px-2.5 text-xs font-medium text-[#414941] hover:text-[#003E1C] bg-[#F2F4F1] border border-[#C0C9BE] rounded-xl inline-flex items-center gap-1.5 whitespace-nowrap"
                        >
                          {isPlayingCounterpart ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                          ) : (
                            <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                          )}
                          <span>Oír {counterpartLabel}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            onPlayAudio(`pb-slow-${entry.id}`, entry.term, entry.language, true)
                          }
                          disabled={isPlayingSlow}
                          aria-label={`Escuchar ${entry.term} lento`}
                          className="h-9 px-2.5 font-stitch-mono text-xs font-medium text-[#414941] hover:text-[#191C1B] bg-[#F2F4F1] border border-[#C0C9BE] rounded-xl whitespace-nowrap"
                        >
                          0.8x
                        </button>

                        <button
                          type="button"
                          onClick={() => onToggleMastered(entry.id)}
                          aria-pressed={entry.mastered}
                          className={`h-9 px-3 text-xs font-medium rounded-xl border inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                            entry.mastered
                              ? 'bg-[#EBF5EE] text-[#003E1C] border-[#99D4A4]'
                              : 'bg-white text-[#414941] border-[#C0C9BE] hover:bg-[#F2F4F1]'
                          }`}
                        >
                          {entry.mastered ? (
                            <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                          ) : (
                            <Circle className="w-3.5 h-3.5" aria-hidden="true" />
                          )}
                          <span>{entry.mastered ? 'Dominado' : 'Marcar'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => onDeletePhrase(entry.id)}
                          aria-label={`Eliminar ${entry.term}`}
                          className="h-9 w-9 inline-flex items-center justify-center text-[#717970] hover:text-[#BA1A1A] hover:bg-[#FFDAD6]/40 rounded-xl transition-colors"
                        >
                          <Trash2 className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <p className="text-xs text-[#717970]">
              {savedMasteredCount} de {phrases.length} guardados marcados como dominados.
            </p>
          </>
        )}
      </div>

      {/* Mobile / Tablet Slide-Over Detail Drawer */}
      {sectionTab === 'catalog' && selectedItem && (
        <div
          aria-hidden={!mobileDrawerOpen}
          className={`lg:hidden fixed inset-0 z-50 transition-opacity duration-200 ${
            mobileDrawerOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
          }`}
        >
          <div
            onClick={() => setMobileDrawerOpen(false)}
            className="absolute inset-0 bg-[#191C1B]/35 backdrop-blur-[1px]"
          />
          <aside
            role="dialog"
            aria-modal={mobileDrawerOpen}
            aria-label={`Detalle del phrasal verb ${selectedItem.verb}`}
            className={`fixed inset-y-0 right-0 w-full max-w-[440px] bg-white border-l border-[#C0C9BE] shadow-2xl flex flex-col transform transition-transform duration-300 ease-out ${
              mobileDrawerOpen ? 'translate-x-0' : 'translate-x-full'
            }`}
          >
            {renderDetailCardContent(selectedItem, true)}
          </aside>
        </div>
      )}
    </div>
  );
}
