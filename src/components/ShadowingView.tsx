import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Lightbulb,
  Link2,
  Loader2,
  Play,
  Repeat,
  Search,
  Volume2,
} from 'lucide-react';
import { ENGLISH_PHONEMES } from '../data/phonetics';
import type { PhrasalVerbEntry } from '../data/phrasalVerbs';
import type {
  ShadowingAttemptRecord,
  ShadowingDrillItem,
  ShadowingSource,
} from '../data/shadowing';
import { copyTextToClipboard } from '../utils/clipboard';
import { buildAppHash } from '../utils/hashRouting';
import {
  shouldHandleKeyShortcut,
  shouldHandleSpaceShortcut,
} from '../utils/keyboardShortcuts';
import {
  buildShadowingCatalog,
  computeShadowingStats,
  filterShadowingDrills,
  findMatchingPhonemeId,
} from '../utils/shadowingLogic';
import type {
  CefrLevel,
} from '../types/language';

interface ShadowingViewProps {
  phrasalVerbs: PhrasalVerbEntry[];
  playingAudioId: string | null;
  history: ShadowingAttemptRecord[];
  onPlayAudio: (id: string, text: string, slow: boolean, slotKey?: string) => void;
  onRecordAttempt: (record: ShadowingAttemptRecord) => void;
  onOpenPhonemeInPhonetics: (phonemeId: string) => void;
  focusedDrillId?: string | null;
  onClearFocusedDrill?: () => void;
  onSyncHash?: (hash: string) => void;
}

const SOURCE_TABS: { id: ShadowingSource; label: string; shortLabel: string }[] = [
  { id: 'guided', label: 'Frases guiadas', shortLabel: 'Guiadas' },
  { id: 'phrasal', label: 'Phrasal verbs', shortLabel: 'Phrasal' },
  { id: 'custom', label: 'Frase propia', shortLabel: 'Propia' },
];

export function ShadowingView({
  phrasalVerbs,
  playingAudioId,
  history,
  onPlayAudio,
  onRecordAttempt,
  onOpenPhonemeInPhonetics,
  focusedDrillId,
  onClearFocusedDrill,
  onSyncHash,
}: ShadowingViewProps) {
  const fullCatalog = useMemo(
    () => buildShadowingCatalog(phrasalVerbs),
    [phrasalVerbs],
  );
  const initialFocusedDrill = focusedDrillId
    ? fullCatalog.find((d) => d.id === focusedDrillId)
    : undefined;

  const [source, setSource] = useState<ShadowingSource>(() =>
    initialFocusedDrill?.source === 'phrasal' ? 'phrasal' : 'guided',
  );
  const [levelFilter, setLevelFilter] = useState<CefrLevel | 'all'>('all');
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string>(
    () => initialFocusedDrill?.id || 'sh-coffee-water',
  );
  const [justMarkedId, setJustMarkedId] = useState<string | null>(null);
  const [copiedDrillLink, setCopiedDrillLink] = useState(false);

  // Custom sentence mode
  const [customText, setCustomText] = useState(
    'Could you walk me through the details before we finalize the plan?',
  );
  const [customTranslation, setCustomTranslation] = useState(
    '¿Podrías explicarme los detalles antes de cerrar el plan?',
  );

  // Playback loop mode
  const [loopActive, setLoopActive] = useState(false);
  const [loopSlow, setLoopSlow] = useState(false);
  const loopTimerRef = useRef<number | null>(null);
  const copyTimerRef = useRef<number | null>(null);
  const wasModelPlayingRef = useRef(false);
  const studioRef = useRef<HTMLElement | null>(null);

  const handleSelectDrill = (drillId: string) => {
    setSelectedId(drillId);
    if (typeof window !== 'undefined' && window.innerWidth < 1024 && studioRef.current) {
      studioRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const sourceCounts = useMemo(
    () => ({
      guided: fullCatalog.filter((d) => d.source === 'guided').length,
      phrasal: fullCatalog.filter((d) => d.source === 'phrasal').length,
    }),
    [fullCatalog],
  );

  const visibleDrills = useMemo(() => {
    if (source === 'custom') return [];
    return filterShadowingDrills(fullCatalog, { source, level: levelFilter, query });
  }, [fullCatalog, levelFilter, query, source]);

  const stats = useMemo(() => computeShadowingStats(history), [history]);

  const practicedDrillIds = useMemo(
    () => new Set(history.map((item) => item.drillId)),
    [history],
  );

  useEffect(() => {
    if (!focusedDrillId) return;
    const target = fullCatalog.find((d) => d.id === focusedDrillId);
    if (target) {
      setSource(target.source === 'phrasal' ? 'phrasal' : 'guided');
      setLevelFilter('all');
      setQuery('');
      setSelectedId(target.id);
    }
    onClearFocusedDrill?.();
  }, [focusedDrillId, fullCatalog, onClearFocusedDrill]);

  // Keep selectedId aligned with active filtered list
  useEffect(() => {
    if (source === 'custom' || visibleDrills.length === 0) return;
    const stillVisible = visibleDrills.some((d) => d.id === selectedId);
    if (!stillVisible) {
      setSelectedId(visibleDrills[0].id);
    }
  }, [selectedId, source, visibleDrills]);

  const activeDrill: ShadowingDrillItem = useMemo(() => {
    if (source === 'custom') {
      const trimmed = customText.trim() || 'Could you repeat that a bit slower, please?';
      return {
        id: 'sh-custom',
        source: 'custom',
        category: 'Ritmo y enlace',
        level: 'B1',
        title: 'Frase personalizada',
        text: trimmed,
        translation: customTranslation.trim(),
        ipa: '',
        rhythmTip:
          'Escucha primero la cadencia natural a velocidad 1.0× o 0.8×, identifica las palabras clave acentuadas y repite imitando el ritmo sin detenerte entre palabras.',
        focusPhonemes: ['ɪ', 'ð', 'θ', 'ɹ'],
        stressWords: [],
        slotKey: 'shadowing:sh-custom',
      };
    }

    return (
      visibleDrills.find((d) => d.id === selectedId) ??
      fullCatalog.find((d) => d.id === selectedId) ??
      fullCatalog[0]
    );
  }, [customText, customTranslation, fullCatalog, selectedId, source, visibleDrills]);

  const activeIndex = visibleDrills.findIndex((d) => d.id === activeDrill.id);
  const isCurrentPracticed = practicedDrillIds.has(activeDrill.id);

  const modelPlayId = `shadow-model-${activeDrill.id}`;
  const modelSlowId = `shadow-model-slow-${activeDrill.id}`;
  const isModelPlaying = playingAudioId === modelPlayId || playingAudioId === modelSlowId;

  // Reset loop & transient state when switching drills
  useEffect(() => {
    setLoopActive(false);
    setJustMarkedId(null);
    setCopiedDrillLink(false);
    if (loopTimerRef.current !== null) {
      window.clearTimeout(loopTimerRef.current);
      loopTimerRef.current = null;
    }
  }, [activeDrill.id]);

  // Clean up timers on unmount
  useEffect(() => {
    return () => {
      if (loopTimerRef.current !== null) {
        window.clearTimeout(loopTimerRef.current);
      }
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  // Continuous loop driver: replays model after 1.8s pause for hands-free shadowing
  useEffect(() => {
    if (!loopActive) {
      wasModelPlayingRef.current = isModelPlaying;
      if (loopTimerRef.current !== null) {
        window.clearTimeout(loopTimerRef.current);
        loopTimerRef.current = null;
      }
      return;
    }

    if (wasModelPlayingRef.current && !isModelPlaying) {
      loopTimerRef.current = window.setTimeout(() => {
        onPlayAudio(
          loopSlow ? modelSlowId : modelPlayId,
          activeDrill.text,
          loopSlow,
          activeDrill.slotKey,
        );
      }, 1800);
    }
    wasModelPlayingRef.current = isModelPlaying;
  }, [
    activeDrill.slotKey,
    activeDrill.text,
    isModelPlaying,
    loopActive,
    loopSlow,
    modelPlayId,
    modelSlowId,
    onPlayAudio,
  ]);

  const handleToggleLoop = () => {
    if (loopActive) {
      setLoopActive(false);
      if (loopTimerRef.current !== null) {
        window.clearTimeout(loopTimerRef.current);
        loopTimerRef.current = null;
      }
      return;
    }
    setLoopActive(true);
    if (!isModelPlaying) {
      onPlayAudio(
        loopSlow ? modelSlowId : modelPlayId,
        activeDrill.text,
        loopSlow,
        activeDrill.slotKey,
      );
    }
  };

  const handleMarkPracticed = () => {
    if (!activeDrill.text.trim()) return;
    onRecordAttempt({
      id: `sh-att-${Date.now()}`,
      drillId: activeDrill.id,
      drillTitle: activeDrill.title,
      targetText: activeDrill.text,
      overallScore: 100,
      pronunciationScore: 100,
      rhythmScore: 100,
      accuracyScore: 100,
      createdAt: new Date().toISOString(),
    });
    setJustMarkedId(activeDrill.id);
  };

  const handleStepDrill = useCallback(
    (delta: number) => {
      if (visibleDrills.length === 0) return;
      const current = activeIndex >= 0 ? activeIndex : 0;
      const nextIdx = (current + delta + visibleDrills.length) % visibleDrills.length;
      setSelectedId(visibleDrills[nextIdx].id);
    },
    [activeIndex, visibleDrills],
  );

  // Sync URL hash with current Shadowing drill
  useEffect(() => {
    if (focusedDrillId || !onSyncHash) return;
    onSyncHash(
      buildAppHash({
        tab: 'shadowing',
        ...(source !== 'custom' && activeDrill.id ? { shadowingDrillId: activeDrill.id } : {}),
      }),
    );
  }, [activeDrill.id, focusedDrillId, onSyncHash, source]);

  // Desktop keyboard shortcuts: Space -> Play model, S -> 0.8x speed, Left/Right -> Step sentence
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === ' ') {
        if (!shouldHandleSpaceShortcut(event) || !activeDrill.text.trim()) return;
        event.preventDefault();
        setLoopSlow(false);
        onPlayAudio(modelPlayId, activeDrill.text, false, activeDrill.slotKey);
        return;
      }

      if (!shouldHandleKeyShortcut(event)) return;

      if (event.key.toLowerCase() === 's' && activeDrill.text.trim()) {
        event.preventDefault();
        setLoopSlow(true);
        onPlayAudio(modelSlowId, activeDrill.text, true, activeDrill.slotKey);
        return;
      }

      if (source !== 'custom' && visibleDrills.length > 1) {
        if (event.key === 'ArrowLeft') {
          event.preventDefault();
          handleStepDrill(-1);
        } else if (event.key === 'ArrowRight') {
          event.preventDefault();
          handleStepDrill(1);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    activeDrill.slotKey,
    activeDrill.text,
    handleStepDrill,
    modelPlayId,
    modelSlowId,
    onPlayAudio,
    source,
    visibleDrills.length,
  ]);

  const handleCopyDrillLink = async () => {
    if (typeof window === 'undefined' || source === 'custom') return;
    const hash = buildAppHash({
      tab: 'shadowing',
      shadowingDrillId: activeDrill.id,
    });
    const shareUrl = `${window.location.origin}${window.location.pathname}${hash}`;
    const copied = await copyTextToClipboard(shareUrl);
    if (copied) {
      setCopiedDrillLink(true);
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = window.setTimeout(() => setCopiedDrillLink(false), 1800);
    }
  };

  const stressSet = useMemo(
    () => new Set(activeDrill.stressWords.map((w) => w.toLowerCase().replace(/[^a-z']/g, ''))),
    [activeDrill.stressWords],
  );

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-[#F8FAF7] text-[#191C1B] font-stitch">
      <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-4 sm:py-8">
        {/* Editorial Header */}
        <div className="pb-3 sm:pb-5 sm:border-b sm:border-[#C0C9BE]/70 flex flex-col lg:flex-row lg:items-end justify-between gap-3 sm:gap-4">
          <div className="min-w-0">
            <div className="flex items-center justify-between lg:justify-start gap-3">
              <h1 className="font-display text-[26px] leading-[32px] sm:text-[34px] sm:leading-[42px] font-semibold text-[#191C1B] tracking-tight">
                Shadowing
              </h1>
              <span className="lg:hidden font-stitch-mono text-xs text-[#003E1C] tabular-nums whitespace-nowrap">
                {source !== 'custom' && visibleDrills.length > 0
                  ? `${Math.max(activeIndex + 1, 1)}/${visibleDrills.length} · ${stats.uniqueDrillsCompleted} ${stats.uniqueDrillsCompleted === 1 ? 'practicada' : 'practicadas'}`
                  : `${fullCatalog.length} frases`}
              </span>
            </div>
            <p className="hidden sm:block mt-1.5 text-sm text-[#414941]">
              Escucha y repite en inglés americano ·{' '}
              <span className="font-stitch-mono tabular-nums font-medium text-[#191C1B]">
                {fullCatalog.length}
              </span>{' '}
              frases listas ·{' '}
              <span className="font-stitch-mono tabular-nums font-medium text-[#003E1C]">
                {stats.uniqueDrillsCompleted}
              </span>{' '}
              {stats.uniqueDrillsCompleted === 1 ? 'practicada' : 'practicadas'}
            </p>
          </div>

          <div className="hidden sm:flex flex-wrap items-center gap-4 text-xs text-[#414941] shrink-0">
            <span className="inline-flex items-center gap-1.5 text-[#717970] whitespace-nowrap">
              <Volume2 className="w-3.5 h-3.5 text-[#003E1C]" aria-hidden="true" />
              <span>Inglés americano</span>
            </span>
          </div>
        </div>

        {/* Source Tabs + Desktop Filters */}
        <div className="mt-1 sm:mt-5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div
            role="tablist"
            aria-label="Fuente de ejercicios de shadowing"
            className="grid grid-cols-3 sm:inline-flex items-center gap-1 p-1 bg-[#F2F4F1] rounded-[12px] w-full sm:w-auto self-start"
          >
            {SOURCE_TABS.map((tab) => {
              const active = source === tab.id;
              const count =
                tab.id === 'custom'
                  ? null
                  : tab.id === 'guided'
                    ? sourceCounts.guided
                    : sourceCounts.phrasal;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSource(tab.id)}
                  className={`h-9 px-2 sm:px-3.5 text-xs font-medium rounded-[6px] whitespace-nowrap transition-colors duration-120 ${
                    active
                      ? 'bg-white text-[#003E1C] shadow-xs'
                      : 'text-[#414941] hover:text-[#191C1B]'
                  }`}
                >
                  <span className="sm:hidden">{tab.shortLabel}</span>
                  <span className="hidden sm:inline">{tab.label}</span>
                  {count !== null ? ` (${count})` : ''}
                </button>
              );
            })}
          </div>

          {source !== 'custom' && (
            <div className="hidden lg:flex flex-wrap items-center gap-2">
              <select
                aria-label="Filtrar por nivel"
                value={levelFilter}
                onChange={(e) => setLevelFilter(e.target.value as CefrLevel | 'all')}
                className="h-9 px-3 rounded-[12px] bg-white border border-[#C0C9BE] text-xs font-medium text-[#191C1B] focus:outline-none focus:border-[#003E1C]"
              >
                <option value="all">Todos los niveles</option>
                <option value="A1">A1 Principiante</option>
                <option value="A2">A2 Elemental</option>
                <option value="B1">B1 Intermedio</option>
                <option value="B2">B2 Intermedio alto</option>
                <option value="C1">C1 Avanzado</option>
              </select>

              <div className="relative w-64">
                <Search
                  className="w-4 h-4 text-[#717970] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Buscar frase o tema..."
                  aria-label="Buscar frase de shadowing"
                  className="w-full h-9 pl-9 pr-3 rounded-[12px] bg-white border border-[#C0C9BE] text-xs text-[#191C1B] placeholder:text-[#717970] focus:outline-none focus:border-[#003E1C]"
                />
              </div>
            </div>
          )}
        </div>

        {/* Two-Zone Layout (Studio first on mobile, 4/8 split on desktop) */}
        <div className="mt-3.5 sm:mt-5 grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 items-start">
          {/* Left Zone (Desktop) / Below Studio (Mobile): Drill Queue OR Custom Composer */}
          <aside className="order-2 lg:order-1 lg:col-span-4 flex flex-col gap-2.5">
            {source === 'custom' ? (
              <div className="rounded-[20px] bg-white border border-[#C0C9BE] p-4 sm:p-5 space-y-4">
                <div>
                  <h2 className="font-display text-lg font-semibold text-[#191C1B]">
                    Tu frase en inglés
                  </h2>
                  <p className="mt-1 text-xs text-[#414941] leading-relaxed">
                    Escribe cualquier oración en inglés (de tu trabajo, una serie o una
                    presentación) para escucharla en inglés americano y repetirla en voz alta.
                  </p>
                </div>

                <div>
                  <label
                    htmlFor="shadow-custom-en"
                    className="block text-xs font-medium text-[#414941] mb-1.5"
                  >
                    Frase objetivo (inglés)
                  </label>
                  <textarea
                    id="shadow-custom-en"
                    rows={3}
                    value={customText}
                    onChange={(e) => setCustomText(e.target.value)}
                    placeholder="Ej.: I would love to catch up later this week."
                    className="w-full px-3 py-2.5 rounded-[12px] bg-[#F8FAF7] border border-[#C0C9BE] text-sm text-[#191C1B] focus:outline-none focus:border-[#003E1C]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="shadow-custom-es"
                    className="block text-xs font-medium text-[#414941] mb-1.5"
                  >
                    Traducción o nota (opcional)
                  </label>
                  <input
                    id="shadow-custom-es"
                    type="text"
                    value={customTranslation}
                    onChange={(e) => setCustomTranslation(e.target.value)}
                    placeholder="Ej.: Me encantaría ponernos al día esta semana."
                    className="w-full h-10 px-3 rounded-[12px] bg-[#F8FAF7] border border-[#C0C9BE] text-xs text-[#191C1B] focus:outline-none focus:border-[#003E1C]"
                  />
                </div>
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between gap-2 px-0.5">
                  <h2 className="text-base font-semibold text-[#191C1B]">Ejercicios disponibles</h2>
                  <span className="font-stitch-mono text-xs tabular-nums text-[#414941]">
                    {visibleDrills.length} total
                  </span>
                </div>

                {/* Mobile & Tablet Filter Bar */}
                <div className="flex lg:hidden items-center gap-2">
                  <select
                    aria-label="Filtrar ejercicios por nivel"
                    value={levelFilter}
                    onChange={(e) => setLevelFilter(e.target.value as CefrLevel | 'all')}
                    className="h-9 px-2.5 rounded-[12px] bg-white border border-[#C0C9BE] text-xs font-medium text-[#191C1B] focus:outline-none focus:border-[#003E1C] shrink-0"
                  >
                    <option value="all">Nivel: Todos</option>
                    <option value="A1">A1</option>
                    <option value="A2">A2</option>
                    <option value="B1">B1</option>
                    <option value="B2">B2</option>
                    <option value="C1">C1</option>
                  </select>

                  <div className="relative flex-1 min-w-0">
                    <Search
                      className="w-3.5 h-3.5 text-[#717970] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      type="search"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder="Buscar frase..."
                      aria-label="Buscar frase de shadowing en móvil"
                      className="w-full h-9 pl-8 pr-3 rounded-[12px] bg-white border border-[#C0C9BE] text-xs text-[#191C1B] placeholder:text-[#717970] focus:outline-none focus:border-[#003E1C]"
                    />
                  </div>
                </div>

                {visibleDrills.length === 0 ? (
                  <div className="rounded-[16px] bg-white border border-[#C0C9BE] p-6 text-center text-xs text-[#414941]">
                    No hay frases que coincidan con ese filtro. Prueba limpiar la búsqueda.
                  </div>
                ) : (
                  <div className="max-h-[560px] lg:max-h-[640px] overflow-y-auto flex flex-col gap-2 pr-0.5">
                    {visibleDrills.map((drill) => {
                      const isSelected = drill.id === activeDrill.id;
                      const isPracticed = practicedDrillIds.has(drill.id);

                      return (
                        <button
                          key={drill.id}
                          type="button"
                          onClick={() => handleSelectDrill(drill.id)}
                          className={`w-full rounded-[12px] border px-3.5 py-3 text-left transition-colors duration-120 ${
                            isSelected
                              ? 'bg-[#1E5631] border-[#1E5631] text-white'
                              : 'bg-white border-[#C0C9BE] text-[#191C1B] hover:border-[#003E1C] hover:bg-[#F2F4F1]/60'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 text-[11px]">
                            <span
                              className={`truncate ${
                                isSelected ? 'text-[#B5F1BF]' : 'text-[#414941]'
                              }`}
                            >
                              <span
                                className={`font-stitch-mono font-medium ${
                                  isSelected ? 'text-white' : 'text-[#003E1C]'
                                }`}
                              >
                                {drill.level}
                              </span>{' '}
                              · {drill.category}
                            </span>
                            {isPracticed && (
                              <CheckCircle2
                                className={`w-3.5 h-3.5 shrink-0 ${
                                  isSelected ? 'text-[#B5F1BF]' : 'text-[#003E1C]'
                                }`}
                                aria-label="Frase practicada"
                              />
                            )}
                          </div>
                          <p
                            className={`mt-1 text-sm leading-snug line-clamp-2 ${
                              isSelected ? 'font-semibold text-white' : 'font-medium text-[#191C1B]'
                            }`}
                          >
                            “{drill.text}”
                          </p>
                          <p
                            className={`mt-0.5 text-xs truncate ${
                              isSelected ? 'text-[#B5F1BF]/90' : 'text-[#717970]'
                            }`}
                          >
                            {drill.title}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                )}
              </>
            )}
          </aside>

          {/* Right Zone (Desktop) / Top Zone (Mobile): Active Shadowing Studio */}
          <section
            ref={studioRef}
            aria-label="Estudio de shadowing"
            className="order-1 lg:order-2 lg:col-span-8 rounded-[20px] bg-white border border-[#C0C9BE] p-4 sm:p-6 space-y-4 sm:space-y-5"
          >
            {/* Studio Top Meta + Prev/Next */}
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#ECEEEB]">
              <div className="text-xs text-[#414941] flex items-center gap-1.5 sm:gap-2 min-w-0 truncate">
                <span className="font-stitch-mono font-medium text-[#003E1C] uppercase tracking-wider shrink-0">
                  {activeDrill.level}
                </span>
                <span aria-hidden="true" className="text-[#C0C9BE] shrink-0">
                  ·
                </span>
                <span className="truncate font-medium text-[#191C1B] sm:font-normal sm:text-[#414941]">
                  {activeDrill.category}
                </span>
                <span aria-hidden="true" className="hidden sm:inline text-[#C0C9BE] shrink-0">
                  ·
                </span>
                <span className="hidden sm:inline font-medium text-[#191C1B] truncate">
                  {activeDrill.title}
                </span>
              </div>

              {source !== 'custom' && visibleDrills.length > 0 && (
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => void handleCopyDrillLink()}
                    aria-label="Copiar enlace de esta frase"
                    title="Copiar enlace directo"
                    className="h-8 px-2.5 inline-flex items-center justify-center gap-1 rounded-[10px] border border-[#C0C9BE] bg-white text-[#414941] hover:text-[#003E1C] hover:border-[#003E1C] text-xs font-medium whitespace-nowrap transition-colors"
                  >
                    {copiedDrillLink ? (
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
                  {visibleDrills.length > 1 && (
                    <>
                      <span className="hidden sm:inline text-xs font-stitch-mono tabular-nums text-[#717970] mx-0.5">
                        {activeIndex + 1}/{visibleDrills.length}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleStepDrill(-1)}
                        aria-label="Frase anterior"
                        className="h-8 w-8 inline-flex items-center justify-center rounded-[10px] border border-[#C0C9BE] bg-[#F2F4F1] text-[#191C1B] hover:border-[#003E1C] transition-colors"
                      >
                        <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleStepDrill(1)}
                        aria-label="Siguiente frase"
                        className="h-8 w-8 inline-flex items-center justify-center rounded-[10px] border border-[#C0C9BE] bg-[#F2F4F1] text-[#191C1B] hover:border-[#003E1C] transition-colors"
                      >
                        <ChevronRight className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>

            {/* Step 1: Model Sentence */}
            <div className="space-y-3 sm:space-y-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] sm:text-xs font-medium uppercase tracking-wider text-[#003E1C]">
                  1. Escucha el modelo
                </span>
                {activeDrill.stressWords.length > 0 && (
                  <span className="text-[11px] text-[#717970] truncate">
                    Subrayado = acento
                  </span>
                )}
              </div>

              {/* Sentence Display */}
              <div className="p-3.5 sm:p-5 rounded-[16px] bg-[#F8FAF7] border border-[#C0C9BE]/70 space-y-2">
                <p className="font-display text-[20px] sm:text-[28px] leading-snug sm:leading-relaxed text-[#191C1B]">
                  {activeDrill.text.split(/\s+/).map((word, idx, arr) => {
                    const match = word.match(/^([^A-Za-z']*)([A-Za-z']+)([^A-Za-z']*)$/);
                    const leading = match ? match[1] : '';
                    const core = match ? match[2] : word;
                    const trailing = match ? match[3] : '';
                    const isStressed = stressSet.has(core.toLowerCase());
                    return (
                      <span key={`${word}-${idx}`}>
                        {leading}
                        <span
                          className={
                            isStressed
                              ? 'font-semibold text-[#191C1B] underline decoration-[#003E1C]/45 decoration-2 underline-offset-[5px]'
                              : 'font-normal text-[#414941]'
                          }
                        >
                          {core}
                        </span>
                        {trailing}
                        {idx < arr.length - 1 ? ' ' : ''}
                      </span>
                    );
                  })}
                </p>

                {activeDrill.ipa && (
                  <p className="font-stitch-mono text-xs sm:text-sm text-[#003E1C]">
                    {activeDrill.ipa}
                  </p>
                )}

                {activeDrill.translation && (
                  <p className="text-xs sm:text-sm text-[#414941]">{activeDrill.translation}</p>
                )}
              </div>

              {/* Coaching Tip for Rhythm & Linking */}
              <div className="rounded-[12px] bg-[#FFEDE3] p-3 flex items-start gap-2">
                <Lightbulb
                  className="w-4 h-4 text-[#4D2600] shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <p className="text-xs text-[#4D2600] leading-relaxed text-pretty">
                  <span className="font-semibold">Ritmo y enlace: </span>
                  {activeDrill.rhythmTip}
                </p>
              </div>

              {/* Audio Trigger Bar */}
              <div className="flex items-center gap-1.5 sm:gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setLoopSlow(false);
                    onPlayAudio(modelPlayId, activeDrill.text, false, activeDrill.slotKey);
                  }}
                  className="flex-1 sm:flex-initial h-10 sm:h-11 px-3.5 sm:px-4 rounded-[12px] bg-[#003E1C] text-white hover:bg-[#1E5631] text-xs sm:text-sm font-medium inline-flex items-center justify-center gap-1.5 sm:gap-2 whitespace-nowrap transition-colors duration-120"
                >
                  {playingAudioId === modelPlayId ? (
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Play className="w-4 h-4 fill-current" aria-hidden="true" />
                  )}
                  <span className="sm:hidden">Escuchar</span>
                  <span className="hidden sm:inline">Escuchar modelo</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setLoopSlow(true);
                    onPlayAudio(modelSlowId, activeDrill.text, true, activeDrill.slotKey);
                  }}
                  className="h-10 sm:h-11 px-3.5 sm:px-4 rounded-[12px] bg-[#F2F4F1] border border-[#C0C9BE] text-[#191C1B] hover:border-[#003E1C] text-xs sm:text-sm font-medium font-stitch-mono tabular-nums inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition-colors duration-120"
                >
                  {playingAudioId === modelSlowId ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                  ) : null}
                  <span>0.8×</span>
                </button>

                <button
                  type="button"
                  onClick={handleToggleLoop}
                  aria-pressed={loopActive}
                  aria-label={loopActive ? 'Desactivar bucle' : 'Repetir en bucle'}
                  className={`h-10 sm:h-11 px-3 sm:px-3.5 rounded-[12px] border text-xs sm:text-sm font-medium inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition-colors duration-120 ${
                    loopActive
                      ? 'bg-[#1E5631] border-[#1E5631] text-white'
                      : 'bg-white border-[#C0C9BE] text-[#414941] hover:border-[#003E1C] hover:text-[#191C1B]'
                  }`}
                >
                  <Repeat className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Bucle</span>
                </button>
              </div>
            </div>

            {/* Step 2: Practice Out Loud & Mark Progress */}
            <div className="rounded-[16px] bg-[#F2F4F1]/70 border border-[#C0C9BE]/70 p-3.5 sm:p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] sm:text-xs font-medium uppercase tracking-wider text-[#003E1C]">
                  2. Repite en voz alta
                </span>
                {isCurrentPracticed && (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-[#003E1C]">
                    <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Practicada</span>
                  </span>
                )}
              </div>

              <p className="text-xs text-[#414941] leading-relaxed">
                Escucha la frase (o activa <strong className="font-medium text-[#191C1B]">Bucle</strong>)
                y repítela en voz alta imitando el ritmo, la entonación y los enlaces. Cuando te
                sientas cómodo, regístrala en tu progreso.
              </p>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleMarkPracticed}
                  className={`h-10 px-4 rounded-[12px] text-xs sm:text-sm font-medium inline-flex items-center justify-center gap-2 whitespace-nowrap transition-colors duration-120 ${
                    justMarkedId === activeDrill.id
                      ? 'bg-[#1E5631] text-white'
                      : 'bg-[#003E1C] text-white hover:bg-[#1E5631]'
                  }`}
                >
                  <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                  <span>
                    {justMarkedId === activeDrill.id
                      ? 'Práctica registrada'
                      : isCurrentPracticed
                        ? 'Practicar de nuevo'
                        : 'Marcar como practicada'}
                  </span>
                </button>

                {source !== 'custom' && visibleDrills.length > 1 && (
                  <button
                    type="button"
                    onClick={() => handleStepDrill(1)}
                    className="h-10 px-4 rounded-[12px] bg-white border border-[#C0C9BE] text-[#191C1B] hover:border-[#003E1C] text-xs sm:text-sm font-medium inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors"
                  >
                    <span>Siguiente frase</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>

            {/* Quick IPA Links */}
            {activeDrill.focusPhonemes.length > 0 && (
              <div className="pt-4 border-t border-[#ECEEEB]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-medium text-[#414941]">
                    Sonidos IPA clave en esta frase:
                  </span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {activeDrill.focusPhonemes.map((sym) => {
                      const matchedId = findMatchingPhonemeId(sym, ENGLISH_PHONEMES);
                      if (!matchedId) {
                        return (
                          <span key={sym} className="font-stitch-mono text-xs text-[#717970]">
                            /{sym}/
                          </span>
                        );
                      }
                      return (
                        <button
                          key={sym}
                          type="button"
                          onClick={() => onOpenPhonemeInPhonetics(matchedId)}
                          className="h-7 px-2.5 rounded-[8px] border border-[#C0C9BE] bg-[#F2F4F1] hover:border-[#003E1C] hover:text-[#003E1C] font-stitch-mono text-xs font-medium text-[#191C1B] transition-colors"
                          title={`Abrir /${sym}/ en Fonética`}
                        >
                          /{sym}/
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            <p className="hidden lg:block pt-2 text-[11px] text-[#717970]">
              Atajos: <span className="font-stitch-mono text-[#414941]">Espacio</span> reproducir ·{' '}
              <span className="font-stitch-mono text-[#414941]">S</span> 0.8×
              {source !== 'custom' ? (
                <>
                  {' '}
                  · <span className="font-stitch-mono text-[#414941]">← →</span> cambiar frase
                </>
              ) : null}
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
