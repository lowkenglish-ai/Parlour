import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Ear,
  Lightbulb,
  Loader2,
  Play,
  RotateCcw,
  Volume2,
  XCircle,
} from 'lucide-react';
import { ENGLISH_PHONEMES } from '../data/phonetics';
import {
  applyAnswerToLifetimeStats,
  buildMinimalPairPool,
  computeEarTrainerStats,
  createEarTrainerRound,
  evaluateEarAnswer,
  filterMinimalPairs,
  findPairForPhonemeId,
  getOptionSpec,
  getTargetWordSpec,
  loadEarTrainerLifetimeStats,
  saveEarTrainerLifetimeStats,
  type EarTrainerAnswerRecord,
  type EarTrainerCategory,
  type EarTrainerLifetimeStats,
  type EarTrainerQuestion,
  type MinimalPairItem,
  type MinimalPairSide,
} from '../utils/earTrainerLogic';
import {
  shouldHandleKeyShortcut,
  shouldHandleSpaceShortcut,
} from '../utils/keyboardShortcuts';
import type { ManualAudioMeta, VoiceId } from '../types/language';

interface EarTrainerPanelProps {
  playingAudioId: string | null;
  selectedVoice: VoiceId;
  manualAudioIndex: Record<string, ManualAudioMeta>;
  initialFocusPhonemeId?: string | null;
  onConsumeInitialFocus?: () => void;
  lifetimeStats?: EarTrainerLifetimeStats;
  onUpdateLifetimeStats?: (nextStats: EarTrainerLifetimeStats) => void;
  onPlayAudio: (id: string, text: string, slow: boolean, slotKey?: string) => void;
  onInspectPhoneme: (phonemeId: string) => void;
  onHeaderMetricChange?: (metric: string) => void;
}

const DEFAULT_ROUND_SIZE = 10;

const CATEGORY_TABS: { id: EarTrainerCategory; label: string; shortLabel: string }[] = [
  { id: 'tricky-es', label: 'Trampas del español', shortLabel: 'Trampas ES' },
  { id: 'all', label: 'Todos los pares', shortLabel: 'Todos' },
  { id: 'vowels', label: 'Vocales y diptongos', shortLabel: 'Vocales' },
  { id: 'consonants', label: 'Consonantes', shortLabel: 'Consonantes' },
];

export function EarTrainerPanel({
  playingAudioId,
  selectedVoice,
  manualAudioIndex,
  initialFocusPhonemeId,
  onConsumeInitialFocus,
  lifetimeStats: controlledLifetimeStats,
  onUpdateLifetimeStats,
  onPlayAudio,
  onInspectPhoneme,
  onHeaderMetricChange,
}: EarTrainerPanelProps) {
  const allPairs = useMemo(
    () => buildMinimalPairPool(ENGLISH_PHONEMES, manualAudioIndex, selectedVoice),
    [manualAudioIndex, selectedVoice],
  );

  const categoryCounts = useMemo(
    () => ({
      'tricky-es': filterMinimalPairs(allPairs, 'tricky-es').length,
      all: allPairs.length,
      vowels: filterMinimalPairs(allPairs, 'vowels').length,
      consonants: filterMinimalPairs(allPairs, 'consonants').length,
    }),
    [allPairs],
  );

  const [category, setCategory] = useState<EarTrainerCategory>('tricky-es');
  const [showIpaBeforeAnswer, setShowIpaBeforeAnswer] = useState(false);
  const [autoPlayNext, setAutoPlayNext] = useState(true);
  const [isReviewRound, setIsReviewRound] = useState(false);
  const [roundNonce, setRoundNonce] = useState(1);

  const [questions, setQuestions] = useState<EarTrainerQuestion[]>(() =>
    createEarTrainerRound(filterMinimalPairs(allPairs, 'tricky-es'), {
      roundSize: DEFAULT_ROUND_SIZE,
    }),
  );
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<EarTrainerAnswerRecord[]>([]);
  const [showSummary, setShowSummary] = useState(false);
  const [replaysOnCurrent, setReplaysOnCurrent] = useState(0);
  const [hasPlayedCurrent, setHasPlayedCurrent] = useState(false);
  const [uncontrolledLifetimeStats, setUncontrolledLifetimeStats] =
    useState<EarTrainerLifetimeStats>(() => loadEarTrainerLifetimeStats());
  const lifetimeStats = controlledLifetimeStats ?? uncontrolledLifetimeStats;

  const activeCategoryPool = useMemo(
    () => filterMinimalPairs(allPairs, category),
    [allPairs, category],
  );

  const syncedQuestions = useMemo(() => {
    const byId = new Map(allPairs.map((pair) => [pair.id, pair]));
    return questions.map((q) => {
      const freshPair = byId.get(q.pair.id);
      return freshPair ? { ...q, pair: freshPair } : q;
    });
  }, [allPairs, questions]);

  const isRoundFinished =
    showSummary && syncedQuestions.length > 0 && answers.length >= syncedQuestions.length;
  const currentQuestion = !isRoundFinished ? syncedQuestions[currentIndex] : undefined;
  const currentAnswer = currentQuestion
    ? answers.find((a) => a.questionId === currentQuestion.id)
    : undefined;

  const sessionStats = useMemo(() => computeEarTrainerStats(answers), [answers]);

  const weakPairIds = useMemo(
    () =>
      Object.entries(lifetimeStats.missesByPairId)
        .filter(([, misses]) => misses > 0)
        .sort((a, b) => b[1] - a[1])
        .map(([pairId]) => pairId),
    [lifetimeStats.missesByPairId],
  );

  const startFreshRound = useCallback(
    (params: {
      nextCategory?: EarTrainerCategory;
      focusPairId?: string | null;
      prioritizePairIds?: string[];
      review?: boolean;
      autoPlayFirst?: boolean;
    }) => {
      const targetCategory = params.nextCategory ?? category;
      const pool =
        params.prioritizePairIds && params.prioritizePairIds.length > 0
          ? allPairs
          : filterMinimalPairs(allPairs, targetCategory);

      const nextQuestions = createEarTrainerRound(pool, {
        roundSize: DEFAULT_ROUND_SIZE,
        focusPairId: params.focusPairId,
        prioritizePairIds: params.prioritizePairIds,
      });

      setCategory(targetCategory);
      setIsReviewRound(Boolean(params.review));
      setQuestions(nextQuestions);
      setCurrentIndex(0);
      setAnswers([]);
      setShowSummary(false);
      setReplaysOnCurrent(0);
      setHasPlayedCurrent(false);
      setRoundNonce((n) => n + 1);

      if (params.autoPlayFirst && nextQuestions[0]) {
        const target = getTargetWordSpec(nextQuestions[0]);
        setHasPlayedCurrent(true);
        setReplaysOnCurrent(1);
        onPlayAudio(
          `ear-prompt-${nextQuestions[0].id}-${Date.now()}`,
          target.word,
          false,
          target.slotKey,
        );
      }
    },
    [allPairs, category, onPlayAudio],
  );

  useEffect(() => {
    if (!initialFocusPhonemeId) return;
    const match = findPairForPhonemeId(allPairs, initialFocusPhonemeId);
    if (match) {
      const nextCat: EarTrainerCategory = match.isSpanishTrap ? 'tricky-es' : 'all';
      startFreshRound({
        nextCategory: nextCat,
        focusPairId: match.id,
        review: false,
        autoPlayFirst: false,
      });
    }
    onConsumeInitialFocus?.();
  }, [allPairs, initialFocusPhonemeId, onConsumeInitialFocus, startFreshRound]);

  const handlePlayPrompt = useCallback(
    (slow: boolean) => {
      if (!currentQuestion) return;
      const target = getTargetWordSpec(currentQuestion);
      setHasPlayedCurrent(true);
      setReplaysOnCurrent((count) => count + 1);
      onPlayAudio(
        slow
          ? `ear-prompt-slow-${currentQuestion.id}-${roundNonce}`
          : `ear-prompt-${currentQuestion.id}-${roundNonce}`,
        target.word,
        slow,
        target.slotKey,
      );
    },
    [currentQuestion, onPlayAudio, roundNonce],
  );

  const handleChooseSide = useCallback(
    (chosenSide: MinimalPairSide) => {
      if (!currentQuestion || currentAnswer) return;
      const record = evaluateEarAnswer(currentQuestion, chosenSide, replaysOnCurrent);
      const nextAnswers = [...answers, record];
      const nextSessionStats = computeEarTrainerStats(nextAnswers);
      const completed = nextAnswers.length >= syncedQuestions.length;

      setAnswers(nextAnswers);
      const updated = applyAnswerToLifetimeStats(
        lifetimeStats,
        record,
        nextSessionStats.currentStreak,
        completed,
      );
      if (onUpdateLifetimeStats) {
        onUpdateLifetimeStats(updated);
      } else {
        setUncontrolledLifetimeStats(updated);
        saveEarTrainerLifetimeStats(updated);
      }
    },
    [
      answers,
      currentAnswer,
      currentQuestion,
      lifetimeStats,
      onUpdateLifetimeStats,
      replaysOnCurrent,
      syncedQuestions.length,
    ],
  );

  const handleAdvance = useCallback(() => {
    if (!currentQuestion || !currentAnswer) return;
    if (currentIndex + 1 >= syncedQuestions.length) {
      setShowSummary(true);
      return;
    }
    const nextIdx = currentIndex + 1;
    const nextQ = syncedQuestions[nextIdx];
    setCurrentIndex(nextIdx);
    setReplaysOnCurrent(0);
    setHasPlayedCurrent(false);

    if (autoPlayNext && nextQ) {
      const target = getTargetWordSpec(nextQ);
      setHasPlayedCurrent(true);
      setReplaysOnCurrent(1);
      onPlayAudio(
        `ear-prompt-${nextQ.id}-${roundNonce}`,
        target.word,
        false,
        target.slotKey,
      );
    }
  }, [
    autoPlayNext,
    currentAnswer,
    currentIndex,
    currentQuestion,
    onPlayAudio,
    roundNonce,
    syncedQuestions,
  ]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!currentQuestion) return;

      if (event.key === ' ') {
        if (!shouldHandleSpaceShortcut(event)) return;
        event.preventDefault();
        handlePlayPrompt(false);
        return;
      }

      if (!shouldHandleKeyShortcut(event)) return;

      const key = event.key.toLowerCase();
      if (key === 'r') {
        event.preventDefault();
        handlePlayPrompt(false);
      } else if (key === 's') {
        event.preventDefault();
        handlePlayPrompt(true);
      } else if (!currentAnswer && (key === '1' || key === '2')) {
        event.preventDefault();
        const optionIdx = key === '1' ? 0 : 1;
        handleChooseSide(currentQuestion.optionOrder[optionIdx]);
      } else if (currentAnswer && (event.key === 'Enter' || event.key === 'ArrowRight')) {
        event.preventDefault();
        handleAdvance();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [currentAnswer, currentQuestion, handleAdvance, handleChooseSide, handlePlayPrompt]);

  const handlePracticeSpecificPair = (pair: MinimalPairItem) => {
    startFreshRound({
      nextCategory: category,
      focusPairId: pair.id,
      review: false,
      autoPlayFirst: true,
    });
  };

  const targetSpec = currentQuestion ? getTargetWordSpec(currentQuestion) : null;
  const promptPlayId = currentQuestion
    ? `ear-prompt-${currentQuestion.id}-${roundNonce}`
    : '';
  const promptSlowId = currentQuestion
    ? `ear-prompt-slow-${currentQuestion.id}-${roundNonce}`
    : '';

  const contrastParts = useMemo(() => {
    if (!currentQuestion) return { A: '', B: '' };
    const [partA, partB] = currentQuestion.pair.contrastLabel.split(/\s+vs\s+/i);
    return {
      A: partA?.trim() || `/${currentQuestion.pair.symbol}/`,
      B: partB?.trim() || currentQuestion.pair.ipaB,
    };
  }, [currentQuestion]);

  const missedPairsInRound = useMemo(() => {
    const byId = new Map(allPairs.map((pair) => [pair.id, pair]));
    return sessionStats.missedPairIds
      .map((id) => byId.get(id))
      .filter((pair): pair is MinimalPairItem => Boolean(pair));
  }, [allPairs, sessionStats.missedPairIds]);

  const lifetimeAccuracyPct =
    lifetimeStats.totalAnswered === 0
      ? 0
      : Math.round((lifetimeStats.totalCorrect / lifetimeStats.totalAnswered) * 100);

  const headerMetricText = useMemo(() => {
    const stepText = `${Math.min(currentIndex + 1, Math.max(syncedQuestions.length, 1))}/${syncedQuestions.length}`;
    if (sessionStats.answered > 0) {
      return `${sessionStats.accuracyPct}% · ${stepText}`;
    }
    if (lifetimeStats.totalAnswered > 0) {
      return `${lifetimeAccuracyPct}% · ${stepText}`;
    }
    return `${stepText} · ${allPairs.length} pares`;
  }, [
    allPairs.length,
    currentIndex,
    lifetimeAccuracyPct,
    lifetimeStats.totalAnswered,
    sessionStats.accuracyPct,
    sessionStats.answered,
    syncedQuestions.length,
  ]);

  useEffect(() => {
    onHeaderMetricChange?.(headerMetricText);
  }, [headerMetricText, onHeaderMetricChange]);

  return (
    <div className="mt-4 sm:mt-5 font-stitch text-[#191C1B] space-y-4 sm:space-y-5">
      {/* Compact Single-Row Category Strip (no multi-line stack pushing card down on mobile) */}
      <div className="flex items-center justify-between gap-3">
        <div
          role="group"
          aria-label="Categoría de pares mínimos"
          className="flex items-center gap-1 p-1 bg-[#F2F4F1] rounded-[12px] overflow-x-auto max-w-full"
        >
          {CATEGORY_TABS.map((tab) => {
            const active = !isReviewRound && category === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  startFreshRound({
                    nextCategory: tab.id,
                    review: false,
                    autoPlayFirst: false,
                  });
                }}
                aria-pressed={active}
                className={`px-2.5 sm:px-3 py-1.5 text-xs font-medium rounded-[6px] whitespace-nowrap shrink-0 transition-colors duration-120 ${
                  active
                    ? 'bg-white text-[#003E1C] shadow-xs'
                    : 'text-[#414941] hover:text-[#191C1B]'
                }`}
              >
                <span className="sm:hidden">{tab.shortLabel}</span>
                <span className="hidden sm:inline">{tab.label}</span> ({categoryCounts[tab.id]})
              </button>
            );
          })}
        </div>

        {/* Desktop Preferences */}
        <div className="hidden lg:flex items-center gap-5 text-xs text-[#414941] shrink-0">
          <label className="inline-flex items-center gap-2 cursor-pointer select-none whitespace-nowrap">
            <input
              type="checkbox"
              checked={showIpaBeforeAnswer}
              onChange={(e) => setShowIpaBeforeAnswer(e.target.checked)}
              className="rounded border-[#C0C9BE] accent-[#003E1C]"
            />
            <span>Mostrar IPA antes de responder</span>
          </label>
          <label className="inline-flex items-center gap-2 cursor-pointer select-none whitespace-nowrap">
            <input
              type="checkbox"
              checked={autoPlayNext}
              onChange={(e) => setAutoPlayNext(e.target.checked)}
              className="rounded border-[#C0C9BE] accent-[#003E1C]"
            />
            <span>Reproducir al avanzar</span>
          </label>
        </div>
      </div>

      {/* Stitch Responsive Two-Zone Layout (Mobile Single Column -> Desktop 8/4 Split) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 items-start">
          {/* Active Challenge Card */}
          <section
            aria-label="Entrenador de oído por pares mínimos"
            className="lg:col-span-8 rounded-[20px] bg-white border border-[#C0C9BE] overflow-hidden"
          >
          {isRoundFinished ? (
            /* End-of-Round Summary */
            <div className="p-4 sm:p-7 flex flex-col gap-5">
              <div className="flex flex-wrap items-baseline justify-between gap-3 pb-4 border-b border-[#C0C9BE]/70">
                <div>
                  <p className="font-stitch-mono text-xs uppercase tracking-wider text-[#003E1C]">
                    {isReviewRound ? 'Repaso de fallos completado' : 'Ronda completada'}
                  </p>
                  <h2 className="mt-1 font-display text-2xl sm:text-[30px] font-semibold text-[#191C1B]">
                    {sessionStats.accuracyPct >= 85
                      ? 'Excelente oído fino'
                      : sessionStats.accuracyPct >= 60
                        ? 'Buen avance auditivo'
                        : 'Sigue afinando estos contrastes'}
                  </h2>
                </div>
                <div className="text-right">
                  <p className="font-stitch-mono tabular-nums text-3xl font-medium text-[#003E1C]">
                    {sessionStats.correct}/{sessionStats.answered}
                  </p>
                  <p className="text-xs text-[#414941] font-stitch-mono tabular-nums">
                    {sessionStats.accuracyPct}% · Mejor racha {sessionStats.bestStreak}
                  </p>
                </div>
              </div>

              {missedPairsInRound.length > 0 ? (
                <div className="flex flex-col gap-2.5">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-[#191C1B]">
                      Contrastes para repasar
                    </h3>
                    <span className="font-stitch-mono text-xs tabular-nums text-[#414941]">
                      {missedPairsInRound.length} {missedPairsInRound.length === 1 ? 'par' : 'pares'}
                    </span>
                  </div>
                  <div className="flex flex-col gap-2">
                    {missedPairsInRound.map((pair) => {
                      const compareId = `ear-summary-pair-${pair.id}`;
                      return (
                        <div
                          key={pair.id}
                          className="rounded-[12px] bg-[#F8FAF7] border border-[#C0C9BE] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <div className="flex items-baseline gap-2.5 flex-wrap">
                              <span className="text-sm font-semibold text-[#191C1B]">
                                {pair.wordA} / {pair.wordB}
                              </span>
                              <span className="font-stitch-mono text-xs text-[#003E1C]">
                                {pair.contrastLabel}
                              </span>
                            </div>
                            <p className="mt-0.5 text-xs text-[#414941]">
                              {pair.wordA} ({pair.meaningA}) · {pair.wordB} ({pair.meaningB})
                            </p>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() =>
                                onPlayAudio(
                                  compareId,
                                  `${pair.wordA}. ${pair.wordB}.`,
                                  false,
                                  pair.pairSlotKey,
                                )
                              }
                              disabled={playingAudioId === compareId}
                              className="h-9 px-3 text-xs font-medium text-[#191C1B] bg-[#F2F4F1] border border-[#C0C9BE] hover:border-[#003E1C] rounded-[12px] inline-flex items-center gap-1.5 whitespace-nowrap"
                            >
                              {playingAudioId === compareId ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                              ) : (
                                <Volume2 className="w-3.5 h-3.5 text-[#003E1C]" aria-hidden="true" />
                              )}
                              <span>Comparar</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => onInspectPhoneme(pair.phonemeId)}
                              className="h-9 px-3 text-xs font-medium text-[#414941] hover:text-[#003E1C] bg-white border border-[#C0C9BE] rounded-[12px] whitespace-nowrap"
                            >
                              Ver /{pair.symbol}/
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="rounded-[16px] bg-[#1E5631] text-[#B5F1BF] p-4 flex items-start gap-3">
                  <CheckCircle2
                    className="w-5 h-5 text-white shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <div>
                    <p className="text-sm font-semibold text-white">Ronda perfecta sin errores</p>
                    <p className="mt-0.5 text-xs text-[#B5F1BF]">
                      Distinguiste todos los pares mínimos de esta serie. Prueba otra categoría o
                      inicia una ronda nueva con pares mezclados.
                    </p>
                  </div>
                </div>
              )}

              <div className="pt-4 border-t border-[#C0C9BE]/70 flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-[#414941] font-stitch-mono tabular-nums">
                  Historial: {lifetimeStats.totalCorrect}/{lifetimeStats.totalAnswered} (
                  {lifetimeAccuracyPct}%) · Récord {lifetimeStats.bestStreak}
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  {missedPairsInRound.length > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        startFreshRound({
                          prioritizePairIds: missedPairsInRound.map((p) => p.id),
                          review: true,
                          autoPlayFirst: true,
                        })
                      }
                      className="h-10 px-4 text-sm font-medium rounded-[12px] bg-[#003E1C] text-white hover:bg-[#1E5631] inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
                    >
                      <RotateCcw className="w-4 h-4" aria-hidden="true" />
                      <span>Repasar {missedPairsInRound.length} fallos</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      startFreshRound({
                        nextCategory: category,
                        review: false,
                        autoPlayFirst: true,
                      })
                    }
                    className={`h-10 px-4 text-sm font-medium rounded-[12px] inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                      missedPairsInRound.length === 0
                        ? 'bg-[#003E1C] text-white hover:bg-[#1E5631]'
                        : 'bg-[#F2F4F1] text-[#191C1B] border border-[#C0C9BE] hover:border-[#003E1C]'
                    }`}
                  >
                    <Ear className="w-4 h-4" aria-hidden="true" />
                    <span>Nueva ronda</span>
                  </button>
                </div>
              </div>
            </div>
          ) : currentQuestion && targetSpec ? (
            /* Active Challenge View — Direct Stitch Parity */
            <div className="p-4 sm:p-6 flex flex-col gap-4">
              {/* Top Meta Row: Contrast Label + Streak */}
              <div className="flex items-center justify-between gap-2">
                <span className="font-stitch-mono text-xs sm:text-sm font-medium text-[#003E1C] tracking-wider">
                  {currentQuestion.pair.contrastLabel}
                  {isReviewRound ? ' · REPASO' : ''}
                </span>
                <span className="font-stitch-mono text-xs text-[#414941] tabular-nums whitespace-nowrap">
                  Racha: {sessionStats.currentStreak}
                </span>
              </div>

              {/* Headline + Dialect */}
              <div className="flex items-baseline justify-between gap-2">
                <h2 className="font-display text-[20px] leading-[28px] sm:text-[26px] sm:leading-[32px] font-semibold text-[#191C1B]">
                  ¿Qué palabra escuchas?
                </h2>
                <span className="text-[11px] sm:text-xs text-[#717970] shrink-0">
                  Inglés US
                </span>
              </div>

              {/* Stitch Audio Trigger Row: Flex-1 Reproducir + 0.8x */}
              <div className="flex items-center gap-1.5 sm:gap-2">
                <button
                  type="button"
                  onClick={() => handlePlayPrompt(false)}
                  disabled={playingAudioId === promptPlayId}
                  className="flex-1 h-10 sm:h-11 px-4 rounded-[12px] bg-[#003E1C] hover:bg-[#1E5631] disabled:opacity-60 text-white text-sm font-medium inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors duration-120"
                >
                  {playingAudioId === promptPlayId ? (
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Play className="w-4 h-4 fill-current" aria-hidden="true" />
                  )}
                  <span>{hasPlayedCurrent ? 'Reproducir' : 'Reproducir'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => handlePlayPrompt(true)}
                  disabled={playingAudioId === promptSlowId}
                  aria-label="Escuchar palabra en velocidad lenta 0.8x"
                  className="h-10 sm:h-11 px-4 rounded-[12px] bg-[#F2F4F1] hover:bg-[#E7E9E6] text-[#191C1B] border border-[#C0C9BE] disabled:opacity-60 text-sm font-medium font-stitch-mono tabular-nums inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors duration-120"
                >
                  {playingAudioId === promptSlowId ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                  ) : null}
                  <span>0.8x</span>
                </button>
              </div>

              {/* Stitch Two Choice Tiles (2 columns on mobile & desktop, items-stretch; tap after answering to hear each word) */}
              <div className="grid grid-cols-2 gap-2.5 sm:gap-3 items-stretch">
                {currentQuestion.optionOrder.map((side, idx) => {
                  const spec = getOptionSpec(currentQuestion, side);
                  const isAnswered = Boolean(currentAnswer);
                  const isTarget = currentQuestion.targetSide === side;
                  const isChosen = currentAnswer?.chosenSide === side;
                  const tileSoundLabel = side === 'A' ? contrastParts.A : contrastParts.B;
                  const replayWordId = `ear-tile-${currentQuestion.id}-${side}`;
                  const isReplayingTile = playingAudioId === replayWordId;

                  // Stitch surface & text states
                  let tileBg =
                    'bg-[#F2F4F1] border-[#C0C9BE] text-[#191C1B] hover:border-[#003E1C] hover:bg-white';
                  let topTagClass = 'text-[#414941]';
                  let wordClass = 'text-[#191C1B]';
                  let subClass = 'text-[#414941]';

                  if (isAnswered) {
                    if (isTarget) {
                      tileBg = 'bg-[#1E5631] border-[#1E5631] text-[#B5F1BF] hover:bg-[#194A2A]';
                      topTagClass = 'text-[#B5F1BF]';
                      wordClass = 'text-white';
                      subClass = 'text-[#B5F1BF]';
                    } else if (isChosen) {
                      tileBg = 'bg-[#FFDAD6] border-[#BA1A1A] text-[#93000A] hover:bg-[#FFC9C4]';
                      topTagClass = 'text-[#93000A]';
                      wordClass = 'text-[#410002]';
                      subClass = 'text-[#93000A]';
                    } else {
                      tileBg =
                        'bg-[#F2F4F1] border-[#C0C9BE] text-[#191C1B] hover:border-[#003E1C]';
                      topTagClass = 'text-[#414941]';
                      wordClass = 'text-[#191C1B]';
                      subClass = 'text-[#414941]';
                    }
                  }

                  return (
                    <button
                      key={side}
                      type="button"
                      disabled={isReplayingTile}
                      onClick={() => {
                        if (!isAnswered) {
                          handleChooseSide(side);
                        } else {
                          onPlayAudio(replayWordId, spec.word, false, spec.slotKey);
                        }
                      }}
                      aria-label={
                        isAnswered
                          ? `Escuchar ${spec.word} (${spec.meaning})`
                          : `Opción ${idx + 1}: ${spec.word} (${spec.meaning})`
                      }
                      className={`h-full min-h-[112px] sm:min-h-[126px] rounded-[16px] border p-3.5 sm:p-5 text-left flex flex-col justify-between gap-2.5 cursor-pointer transition-colors duration-120 ${tileBg}`}
                    >
                      <div className="flex items-center justify-between gap-2 w-full">
                        <span className={`font-stitch-mono text-xs tabular-nums ${topTagClass}`}>
                          {showIpaBeforeAnswer || isAnswered
                            ? tileSoundLabel
                            : `Opción ${idx + 1}`}
                        </span>

                        {isReplayingTile ? (
                          <Loader2
                            className={`w-4 h-4 shrink-0 animate-spin ${
                              isAnswered && isTarget ? 'text-white' : 'text-[#003E1C]'
                            }`}
                            aria-hidden="true"
                          />
                        ) : isAnswered && isTarget ? (
                          <CheckCircle2
                            className="w-4 h-4 shrink-0 text-white"
                            aria-hidden="true"
                          />
                        ) : isAnswered && isChosen ? (
                          <XCircle
                            className="w-4 h-4 shrink-0 text-[#93000A]"
                            aria-hidden="true"
                          />
                        ) : (
                          <Volume2
                            className="w-4 h-4 shrink-0 text-[#717970]"
                            aria-hidden="true"
                          />
                        )}
                      </div>

                      <div className="flex flex-col min-w-0">
                        <span
                          className={`font-display text-[22px] sm:text-[26px] leading-[28px] sm:leading-[32px] font-semibold truncate ${wordClass}`}
                        >
                          {spec.word}
                        </span>
                        <span className={`mt-0.5 font-stitch-mono text-xs truncate ${subClass}`}>
                          {showIpaBeforeAnswer || isAnswered
                            ? `${spec.ipa} · ${spec.meaning}`
                            : spec.meaning}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Stitch Coaching Tip (#FFEDE3) + Exact Stepper Footer (Comparar | Siguiente) */}
              {currentAnswer && (
                <div role="status" aria-live="polite" className="flex flex-col gap-3.5">
                  <div className="rounded-[12px] bg-[#FFEDE3] p-3 flex items-start gap-2">
                    <Lightbulb
                      className="w-4 h-4 text-[#4D2600] shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <div className="min-w-0 flex-1 space-y-1">
                      <p className="text-xs leading-relaxed text-[#4D2600] text-pretty">
                        <span className="font-semibold">
                          {currentAnswer.correct
                            ? `¡Correcto! Era «${targetSpec.word}».`
                            : `Era «${targetSpec.word}» (${targetSpec.ipa}).`}
                        </span>{' '}
                        {currentQuestion.pair.tipEs}
                      </p>
                      <button
                        type="button"
                        onClick={() => onInspectPhoneme(currentQuestion.pair.phonemeId)}
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-[#904D00] hover:text-[#4D2600] underline underline-offset-2"
                      >
                        <BookOpen className="w-3 h-3" aria-hidden="true" />
                        <span>Ver guía de /{currentQuestion.pair.symbol}/ en Tabla IPA</span>
                      </button>
                    </div>
                  </div>

                  {/* Exact Stitch Stepper Actions: Comparar left, Siguiente right */}
                  <div className="flex items-center justify-between gap-2 pt-3 border-t border-[#C0C9BE]">
                    <button
                      type="button"
                      onClick={() =>
                        onPlayAudio(
                          `ear-compare-${currentQuestion.id}`,
                          `${currentQuestion.pair.wordA}. ${currentQuestion.pair.wordB}.`,
                          false,
                          currentQuestion.pair.pairSlotKey,
                        )
                      }
                      disabled={playingAudioId === `ear-compare-${currentQuestion.id}`}
                      className="h-10 px-4 rounded-[12px] bg-[#F2F4F1] hover:bg-[#E7E9E6] text-[#191C1B] border border-[#C0C9BE] text-sm font-medium inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors"
                    >
                      {playingAudioId === `ear-compare-${currentQuestion.id}` ? (
                        <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                      ) : null}
                      <span>Comparar</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleAdvance}
                      className="h-10 px-4 rounded-[12px] bg-[#003E1C] hover:bg-[#1E5631] text-white text-sm font-medium inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors duration-120"
                    >
                      <span>
                        {currentIndex + 1 < syncedQuestions.length ? 'Siguiente' : 'Ver resumen'}
                      </span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              )}

              {/* Compact Mobile Preferences + Desktop Shortcuts */}
              <div className="pt-2.5 border-t border-[#ECEEEB] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#717970]">
                <div className="flex lg:hidden flex-wrap items-center gap-x-4 gap-y-1.5 text-[#414941]">
                  <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={showIpaBeforeAnswer}
                      onChange={(e) => setShowIpaBeforeAnswer(e.target.checked)}
                      className="rounded border-[#C0C9BE] accent-[#003E1C]"
                    />
                    <span>IPA visible</span>
                  </label>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={autoPlayNext}
                      onChange={(e) => setAutoPlayNext(e.target.checked)}
                      className="rounded border-[#C0C9BE] accent-[#003E1C]"
                    />
                    <span>Auto-reproducir</span>
                  </label>
                </div>

                <p className="hidden lg:block">
                  Atajos: <span className="font-stitch-mono text-[#414941]">Espacio</span> /{' '}
                  <span className="font-stitch-mono text-[#414941]">R</span> reproducir ·{' '}
                  <span className="font-stitch-mono text-[#414941]">S</span> 0.8× ·{' '}
                  <span className="font-stitch-mono text-[#414941]">1</span> y{' '}
                  <span className="font-stitch-mono text-[#414941]">2</span> elegir ·{' '}
                  <span className="font-stitch-mono text-[#414941]">Enter</span> /{' '}
                  <span className="font-stitch-mono text-[#414941]">→</span> siguiente
                </p>

                <span className="font-stitch-mono tabular-nums text-[#717970]">
                  {currentIndex + 1}/{syncedQuestions.length}
                </span>
              </div>
            </div>
          ) : null}
        </section>

        {/* Right / Bottom Zone: Stitch "Siguientes pares" Compact Card List */}
        <aside
          aria-label="Siguientes pares disponibles"
          className="lg:col-span-4 flex flex-col gap-2"
        >
          <div className="flex items-center justify-between px-0.5">
            <h2 className="text-base font-semibold text-[#191C1B]">Siguientes pares</h2>
            <span className="font-stitch-mono text-xs tabular-nums text-[#414941]">
              {activeCategoryPool.length} total
            </span>
          </div>

          <div className="max-h-[440px] overflow-y-auto flex flex-col gap-1.5 sm:gap-2 pr-0.5">
            {activeCategoryPool.map((pair) => {
              const isCurrentPair = currentQuestion?.pair.id === pair.id;
              const missCount = lifetimeStats.missesByPairId[pair.id] ?? 0;

              return (
                <button
                  key={pair.id}
                  type="button"
                  onClick={() => handlePracticeSpecificPair(pair)}
                  className={`w-full rounded-[12px] border px-3.5 py-3 text-left transition-colors duration-120 flex items-center justify-between gap-3 ${
                    isCurrentPair
                      ? 'bg-[#1E5631] border-[#1E5631] text-white'
                      : 'bg-white border-[#C0C9BE] text-[#191C1B] hover:border-[#003E1C] hover:bg-[#F2F4F1]/60'
                  }`}
                >
                  <div className="min-w-0">
                    <span
                      className={`block text-sm sm:text-[15px] font-semibold truncate ${
                        isCurrentPair ? 'text-white' : 'text-[#191C1B]'
                      }`}
                    >
                      {pair.wordA} / {pair.wordB}
                    </span>
                    {missCount > 0 && (
                      <span
                        className={`block mt-0.5 text-[11px] truncate ${
                          isCurrentPair ? 'text-[#B5F1BF]' : 'text-[#904D00]'
                        }`}
                      >
                        Repasar ({missCount})
                      </span>
                    )}
                  </div>

                  <span
                    className={`font-stitch-mono text-xs shrink-0 whitespace-nowrap ${
                      isCurrentPair ? 'text-[#B5F1BF]' : 'text-[#414941]'
                    }`}
                  >
                    {pair.contrastLabel}
                  </span>
                </button>
              );
            })}
          </div>

          {weakPairIds.length > 0 && (
            <div className="mt-1 rounded-[12px] bg-[#FFEDE3] border border-[#904D00]/20 p-3 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#4D2600]">
                  {weakPairIds.length} contraste{weakPairIds.length === 1 ? '' : 's'} por reforzar
                </p>
                <p className="text-[11px] text-[#904D00]">Según tus respuestas anteriores</p>
              </div>
              <button
                type="button"
                onClick={() =>
                  startFreshRound({
                    prioritizePairIds: weakPairIds.slice(0, DEFAULT_ROUND_SIZE),
                    review: true,
                    autoPlayFirst: true,
                  })
                }
                className="h-8 px-3 text-xs font-medium text-[#4D2600] bg-white border border-[#904D00]/30 hover:border-[#4D2600] rounded-[10px] whitespace-nowrap shrink-0"
              >
                Practicar fallos
              </button>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
