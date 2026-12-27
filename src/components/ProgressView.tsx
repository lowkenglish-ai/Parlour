import { useMemo } from 'react';
import { ArrowRight, Cloud, LogIn, Play } from 'lucide-react';
import type { User } from 'firebase/auth';
import { ENGLISH_PHONEMES } from '../data/phonetics';
import type { PhrasalVerbEntry } from '../data/phrasalVerbs';
import { GUIDED_SHADOWING_DRILLS, type ShadowingAttemptRecord } from '../data/shadowing';
import { buildMinimalPairPool, type EarTrainerLifetimeStats } from '../utils/earTrainerLogic';
import { buildTodayFocusRecommendations } from '../utils/progressRecommendations';
import { computeShadowingStats } from '../utils/shadowingLogic';
import { OfflineAudioCard } from './OfflineAudioCard';
import { SupportProjectCard } from './SupportProjectCard';
import type { AppTab, PhraseEntry } from '../types/language';

interface ProgressViewProps {
  phrases: PhraseEntry[];
  phrasalVerbs: PhrasalVerbEntry[];
  masteredPhrasalIds: string[];
  masteredPhonemeIds: string[];
  earTrainerStats: EarTrainerLifetimeStats;
  shadowingHistory: ShadowingAttemptRecord[];
  onNavigateTab: (tab: AppTab) => void;
  onInspectPhoneme: (phonemeId: string) => void;
  onPracticeEarPair: (pairOrPhonemeId: string) => void;
  onPracticeShadowingDrill: (drillId: string) => void;
  onReviewPhrasalVerb: (phrasalId: string) => void;
  user: User | null;
  authBusy: boolean;
  onSignIn: () => void;
}

const WEEKDAY_LABELS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'] as const;

function toLocalDayKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function computeStreakDays(history: ShadowingAttemptRecord[]): number {
  if (history.length === 0) return 0;
  const activeDays = new Set(
    history
      .map((item) => new Date(item.createdAt))
      .filter((d) => !Number.isNaN(d.getTime()))
      .map(toLocalDayKey),
  );
  if (activeDays.size === 0) return 0;

  const cursor = new Date();
  cursor.setHours(0, 0, 0, 0);
  if (!activeDays.has(toLocalDayKey(cursor))) {
    cursor.setDate(cursor.getDate() - 1);
    if (!activeDays.has(toLocalDayKey(cursor))) return 0;
  }

  let streak = 0;
  while (activeDays.has(toLocalDayKey(cursor))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

function computeWeeklyActivity(history: ShadowingAttemptRecord[]) {
  const now = new Date();
  const todayIndex = (now.getDay() + 6) % 7; // Monday = 0 .. Sunday = 6
  const monday = new Date(now);
  monday.setHours(0, 0, 0, 0);
  monday.setDate(monday.getDate() - todayIndex);

  const dayKeys = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    return toLocalDayKey(d);
  });

  const counts = new Map<string, number>();
  for (const attempt of history) {
    const dt = new Date(attempt.createdAt);
    if (Number.isNaN(dt.getTime())) continue;
    const key = toLocalDayKey(dt);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }

  const days = dayKeys.map((key, idx) => ({
    label: WEEKDAY_LABELS[idx],
    count: counts.get(key) ?? 0,
    isToday: idx === todayIndex,
  }));

  const totalWeekAttempts = days.reduce((sum, d) => sum + d.count, 0);
  return { days, totalWeekAttempts };
}

export function ProgressView({
  phrases,
  phrasalVerbs,
  masteredPhrasalIds,
  masteredPhonemeIds,
  earTrainerStats,
  shadowingHistory,
  onNavigateTab,
  onInspectPhoneme,
  onPracticeEarPair,
  onPracticeShadowingDrill,
  onReviewPhrasalVerb,
  user,
  authBusy,
  onSignIn,
}: ProgressViewProps) {
  const shadowingStats = useMemo(
    () => computeShadowingStats(shadowingHistory),
    [shadowingHistory],
  );

  const minimalPairs = useMemo(() => buildMinimalPairPool(ENGLISH_PHONEMES), []);

  const masteredPhonemeSet = useMemo(() => new Set(masteredPhonemeIds), [masteredPhonemeIds]);
  const masteredPhonemeCount = useMemo(
    () => ENGLISH_PHONEMES.filter((p) => masteredPhonemeSet.has(p.id)).length,
    [masteredPhonemeSet],
  );
  const pendingPhonemeCount = Math.max(0, ENGLISH_PHONEMES.length - masteredPhonemeCount);

  const masteredSet = useMemo(() => new Set(masteredPhrasalIds), [masteredPhrasalIds]);

  const masteredCatalogCount = useMemo(
    () => phrasalVerbs.filter((pv) => masteredSet.has(pv.id)).length,
    [masteredSet, phrasalVerbs],
  );

  const pendingPhrasalCount = Math.max(0, phrasalVerbs.length - masteredCatalogCount);

  const masteredSavedCount = useMemo(
    () => phrases.filter((p) => p.mastered).length,
    [phrases],
  );

  const earAccuracyPct =
    earTrainerStats.totalAnswered === 0
      ? 0
      : Math.round((earTrainerStats.totalCorrect / earTrainerStats.totalAnswered) * 100);

  const guidedShadowingCount = GUIDED_SHADOWING_DRILLS.length;
  const totalShadowingPool = guidedShadowingCount + phrasalVerbs.length;

  const streakDays = useMemo(() => computeStreakDays(shadowingHistory), [shadowingHistory]);
  const weeklyActivity = useMemo(
    () => computeWeeklyActivity(shadowingHistory),
    [shadowingHistory],
  );

  const recommendations = useMemo(
    () =>
      buildTodayFocusRecommendations({
        phonemes: ENGLISH_PHONEMES,
        masteredPhonemeIds,
        minimalPairs,
        earStats: earTrainerStats,
        shadowingDrills: GUIDED_SHADOWING_DRILLS,
        shadowingHistory,
        phrasalVerbs,
        masteredPhrasalIds,
      }),
    [
      earTrainerStats,
      masteredPhonemeIds,
      masteredPhrasalIds,
      minimalPairs,
      phrasalVerbs,
      shadowingHistory,
    ],
  );

  const moduleProgressRows = [
    {
      id: 'phonemes',
      title: 'Fonemas IPA dominados',
      current: masteredPhonemeCount,
      total: ENGLISH_PHONEMES.length,
    },
    {
      id: 'phrasal',
      title: 'Phrasal verbs dominados',
      current: masteredCatalogCount,
      total: phrasalVerbs.length,
    },
    {
      id: 'shadowing',
      title: 'Shadowing (frases practicadas)',
      current: shadowingStats.uniqueDrillsCompleted,
      total: totalShadowingPool,
    },
    {
      id: 'saved',
      title: 'Mis frases guardadas dominadas',
      current: masteredSavedCount,
      total: phrases.length,
    },
  ];

  const handleRecommendationClick = (
    rec: (typeof recommendations)[number],
  ) => {
    if (rec.kind === 'ear-pair') {
      onPracticeEarPair(rec.pairId);
    } else if (rec.kind === 'phoneme') {
      onInspectPhoneme(rec.phonemeId);
    } else if (rec.kind === 'shadowing') {
      onPracticeShadowingDrill(rec.drillId);
    } else {
      onReviewPhrasalVerb(rec.phrasalId);
    }
  };

  return (
    <div className="min-h-[calc(100vh-64px)] bg-[#F8FAF7] font-stitch text-[#191C1B]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 sm:py-8 flex flex-col gap-5 sm:gap-7">
        {/* Page Header & Streak Summary */}
        <section className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 sm:gap-6">
          <div className="flex flex-col gap-1.5 max-w-prose">
            <div className="flex items-baseline justify-between gap-3 lg:block">
              <h1 className="font-display text-[30px] sm:text-[40px] leading-[1.15] tracking-[-0.02em] font-semibold text-[#191C1B]">
                Tu progreso
              </h1>
              <span className="lg:hidden font-stitch-mono text-xs font-medium text-[#904D00] tabular-nums shrink-0">
                {streakDays === 0
                  ? 'Sin racha hoy'
                  : `${streakDays} ${streakDays === 1 ? 'día' : 'días'}`}
              </span>
            </div>
            <p className="text-sm sm:text-base text-[#414941] leading-relaxed">
              Resumen de tu avance en fonética IPA, discriminación auditiva, shadowing y phrasal
              verbs.
            </p>
          </div>

          <div className="flex items-center gap-5 bg-[#F2F4F1] border border-[#DCE5DA] px-4 py-2.5 rounded-2xl self-start lg:self-auto">
            <div className="flex flex-col">
              <span className="text-[11px] font-medium text-[#414941]">Racha activa</span>
              <span className="font-stitch-mono text-sm font-medium text-[#904D00] tabular-nums">
                {streakDays === 0
                  ? '0 días seguidos'
                  : `${streakDays} ${streakDays === 1 ? 'día seguido' : 'días seguidos'}`}
              </span>
            </div>
            <div className="h-7 w-px bg-[#C0C9BE]/70" aria-hidden="true" />
            <div className="flex flex-col">
              <span className="text-[11px] font-medium text-[#414941]">Esta semana</span>
              <span className="font-stitch-mono text-sm font-medium text-[#003E1C] tabular-nums">
                {weeklyActivity.totalWeekAttempts}{' '}
                {weeklyActivity.totalWeekAttempts === 1 ? 'práctica' : 'prácticas'}
              </span>
            </div>
          </div>
        </section>

        {/* Glanceable 4-Column KPI Grid */}
        <section
          aria-label="Resumen de progreso en los módulos"
          className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4 items-stretch"
        >
          <article className="h-full rounded-2xl bg-white border border-[#C0C9BE] p-4 sm:p-5 flex flex-col justify-between gap-2.5">
            <span className="text-xs font-medium text-[#414941]">Fonemas IPA</span>
            <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1">
              <span className="font-display text-[28px] sm:text-[34px] leading-none font-semibold text-[#191C1B] tabular-nums">
                {masteredPhonemeCount}/{ENGLISH_PHONEMES.length}
              </span>
              <span className="font-stitch-mono text-xs font-medium text-[#003E1C] tabular-nums">
                {pendingPhonemeCount} pendientes
              </span>
            </div>
          </article>

          <article className="h-full rounded-2xl bg-white border border-[#C0C9BE] p-4 sm:p-5 flex flex-col justify-between gap-2.5">
            <span className="text-xs font-medium text-[#414941]">Entrenador de oído</span>
            <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1">
              <span className="font-display text-[28px] sm:text-[34px] leading-none font-semibold text-[#191C1B] tabular-nums">
                {earAccuracyPct}%
              </span>
              <span className="font-stitch-mono text-xs font-medium text-[#003E1C] tabular-nums">
                {earTrainerStats.totalAnswered > 0
                  ? `${earTrainerStats.totalCorrect}/${earTrainerStats.totalAnswered} aciertos`
                  : `${minimalPairs.length} pares`}
              </span>
            </div>
          </article>

          <article className="h-full rounded-2xl bg-white border border-[#C0C9BE] p-4 sm:p-5 flex flex-col justify-between gap-2.5">
            <span className="text-xs font-medium text-[#414941]">Shadowing</span>
            <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1">
              <span className="font-display text-[28px] sm:text-[34px] leading-none font-semibold text-[#191C1B] tabular-nums">
                {shadowingStats.uniqueDrillsCompleted}/{totalShadowingPool}
              </span>
              <span className="font-stitch-mono text-xs font-medium text-[#904D00] tabular-nums">
                {shadowingStats.totalAttempts}{' '}
                {shadowingStats.totalAttempts === 1 ? 'sesión' : 'sesiones'}
              </span>
            </div>
          </article>

          <article className="h-full rounded-2xl bg-white border border-[#C0C9BE] p-4 sm:p-5 flex flex-col justify-between gap-2.5">
            <span className="text-xs font-medium text-[#414941]">Phrasal verbs</span>
            <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1">
              <span className="font-display text-[28px] sm:text-[34px] leading-none font-semibold text-[#191C1B] tabular-nums">
                {masteredCatalogCount}/{phrasalVerbs.length}
              </span>
              <span className="font-stitch-mono text-xs font-medium text-[#904D00] tabular-nums">
                {pendingPhrasalCount} pendientes
              </span>
            </div>
          </article>
        </section>

        {/* Two-Column Breakdown (7 Cols Left / 5 Cols Right) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-start">
          {/* Left 7 Cols: Progress by Module + Weekly Activity + Recent Shadowing Log */}
          <section className="lg:col-span-7 flex flex-col gap-5 sm:gap-6">
            {/* Progress by Module */}
            <div className="rounded-[20px] bg-white border border-[#C0C9BE] p-5 sm:p-6 flex flex-col gap-4">
              <div className="flex items-baseline justify-between gap-2">
                <h2 className="font-display text-[22px] sm:text-[24px] leading-tight font-semibold text-[#191C1B]">
                  Avance por módulo
                </h2>
                <span className="font-stitch-mono text-xs text-[#414941] tabular-nums">
                  {earTrainerStats.completedRounds}{' '}
                  {earTrainerStats.completedRounds === 1 ? 'ronda oído' : 'rondas oído'} · récord{' '}
                  {earTrainerStats.bestStreak}
                </span>
              </div>

              <div className="flex flex-col gap-4">
                {moduleProgressRows.map((row) => {
                  const pct =
                    row.total > 0
                      ? Math.min(100, Math.round((row.current / row.total) * 100))
                      : 0;
                  return (
                    <div key={row.id} className="flex flex-col gap-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[15px] font-semibold text-[#191C1B]">{row.title}</span>
                        <span className="font-stitch-mono text-xs text-[#414941] tabular-nums">
                          {row.current} / {row.total}
                        </span>
                      </div>
                      <div className="w-full h-2.5 rounded-full bg-[#F2F4F1] overflow-hidden">
                        <div
                          className="h-2.5 rounded-full bg-[#003E1C] transition-all duration-300"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="pt-3 border-t border-[#DCE5DA] flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#191C1B]">
                    Entrenador de oído · Pares mínimos US
                  </p>
                  <p className="text-xs text-[#414941] tabular-nums">
                    {earTrainerStats.totalAnswered > 0
                      ? `${earAccuracyPct}% de precisión · Mejor racha ${earTrainerStats.bestStreak} · ${earTrainerStats.completedRounds} ${earTrainerStats.completedRounds === 1 ? 'ronda' : 'rondas'}`
                      : `${minimalPairs.length} pares mínimos listos para entrenar tu oído`}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onNavigateTab('phonetics')}
                    className="h-8 px-3 rounded-xl bg-[#F2F4F1] hover:bg-[#E7ECE6] text-[#191C1B] text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap transition-colors"
                  >
                    <span>Tabla IPA</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onPracticeEarPair(minimalPairs[0]?.id ?? 'v-i-long')
                    }
                    className="h-8 px-3 rounded-xl bg-[#EBF5EE] hover:bg-[#DCECE2] text-[#003E1C] text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap transition-colors"
                  >
                    <span>Entrenar oído</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>

            {/* Weekly Activity (Real Mon-Sun Shadowing Activity) */}
            <div className="rounded-[20px] bg-[#F2F4F1] border border-[#DCE5DA] p-5 sm:p-6 flex flex-col gap-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-[19px] sm:text-[20px] font-semibold text-[#191C1B]">
                  Actividad de esta semana
                </h3>
                <span className="font-stitch-mono text-xs text-[#414941] tabular-nums">
                  {weeklyActivity.totalWeekAttempts}{' '}
                  {weeklyActivity.totalWeekAttempts === 1 ? 'práctica' : 'prácticas'}
                </span>
              </div>

              <div className="grid grid-cols-7 gap-1.5 sm:gap-2 text-center">
                {weeklyActivity.days.map((day) => {
                  const hasActivity = day.count > 0;
                  const cellClass = day.isToday
                    ? hasActivity
                      ? 'bg-[#003E1C] text-white border border-[#003E1C]'
                      : 'bg-white text-[#003E1C] border-2 border-[#003E1C]'
                    : hasActivity
                      ? 'bg-[#1E5631] text-[#B5F1BF] border border-[#1E5631]'
                      : 'bg-white text-[#414941] border border-[#C0C9BE]';

                  return (
                    <div
                      key={day.label}
                      className={`rounded-xl py-2.5 px-1 flex flex-col items-center gap-1 transition-colors ${cellClass}`}
                    >
                      <span
                        className={`text-xs font-semibold ${
                          hasActivity && !day.isToday ? 'text-white' : ''
                        }`}
                      >
                        {day.label}
                      </span>
                      <span className="font-stitch-mono text-[11px] tabular-nums">
                        {day.count > 0 ? `${day.count}×` : '0'}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Recent Shadowing Practice Log */}
            <section
              aria-label="Historial de Shadowing"
              className="rounded-[20px] bg-white border border-[#C0C9BE] overflow-hidden"
            >
              <div className="px-5 py-4 border-b border-[#DCE5DA] flex items-center justify-between gap-3">
                <h2 className="font-display text-[20px] font-semibold text-[#191C1B]">
                  Prácticas recientes de Shadowing
                </h2>
                <span className="font-stitch-mono text-xs text-[#414941] tabular-nums whitespace-nowrap shrink-0">
                  {shadowingHistory.length}{' '}
                  {shadowingHistory.length === 1 ? 'registrada' : 'registradas'}
                </span>
              </div>

              {shadowingHistory.length === 0 ? (
                <div className="p-8 sm:p-9 text-center space-y-3">
                  <p className="font-display text-lg font-semibold text-[#191C1B]">
                    Aún no has registrado prácticas de Shadowing
                  </p>
                  <p className="text-xs text-[#414941] max-w-md mx-auto leading-relaxed">
                    Escucha una frase en inglés americano, repítela en voz alta y márcala como
                    practicada para llevar el registro de tu constancia.
                  </p>
                  <button
                    type="button"
                    onClick={() => onNavigateTab('shadowing')}
                    className="h-9 px-4 rounded-xl bg-[#003E1C] text-white hover:bg-[#1E5631] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                  >
                    <span>Ir a Shadowing</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              ) : (
                <div className="divide-y divide-[#DCE5DA]">
                  {shadowingHistory.slice(0, 15).map((attempt) => {
                    const dateLabel = new Date(attempt.createdAt).toLocaleDateString('es-ES', {
                      day: 'numeric',
                      month: 'short',
                      hour: '2-digit',
                      minute: '2-digit',
                    });
                    return (
                      <div
                        key={attempt.id}
                        className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <p className="text-xs text-[#717970]">
                            {dateLabel} ·{' '}
                            <span className="font-medium text-[#414941]">{attempt.drillTitle}</span>
                          </p>
                          <p className="mt-1 text-sm font-medium text-[#191C1B] truncate">
                            “{attempt.targetText}”
                          </p>
                        </div>
                        <span className="text-xs font-semibold text-[#003E1C] shrink-0">
                          Practicada ✓
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </section>

          {/* Right 5 Cols: Personalized Focus Recommendations + Account Sync */}
          <div className="lg:col-span-5 flex flex-col gap-5">
            <aside
              aria-label="Sonidos para reforzar hoy"
              className="rounded-[20px] bg-white border border-[#C0C9BE] p-5 sm:p-6 flex flex-col gap-4"
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-[22px] sm:text-[24px] leading-tight font-semibold text-[#191C1B]">
                  Para reforzar hoy
                </h2>
                <span className="font-stitch-mono text-xs font-medium text-[#904D00] tabular-nums">
                  {recommendations.length}{' '}
                  {recommendations.length === 1 ? 'sugerido' : 'sugeridos'}
                </span>
              </div>

              <div className="flex flex-col gap-3">
                {recommendations.map((rec) => {
                  const isAccent = rec.tone === 'accent';
                  return (
                    <article
                      key={rec.id}
                      className={`rounded-2xl p-4 flex items-center justify-between gap-3 ${
                        isAccent ? 'bg-[#FFEDE3]' : 'bg-[#F2F4F1]'
                      }`}
                    >
                      <div className="flex flex-col gap-1 min-w-0">
                        <span
                          className={`font-display text-[16px] font-semibold truncate ${
                            isAccent ? 'text-[#4D2600]' : 'text-[#191C1B]'
                          }`}
                        >
                          {rec.title}
                        </span>
                        <span
                          className={`text-xs truncate ${
                            isAccent ? 'text-[#4D2600]/90' : 'font-stitch-mono text-[#414941]'
                          }`}
                        >
                          {rec.subtitle}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRecommendationClick(rec)}
                        className={`h-9 px-3.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                          isAccent
                            ? 'bg-[#003E1C] text-white hover:bg-[#1E5631]'
                            : 'bg-white text-[#191C1B] border border-[#C0C9BE] hover:bg-[#ECEEEB]'
                        }`}
                      >
                        {isAccent && <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />}
                        <span>{rec.actionLabel}</span>
                      </button>
                    </article>
                  );
                })}
              </div>
            </aside>

            {/* Account Cloud Sync Card */}
            <div className="rounded-[20px] bg-white border border-[#C0C9BE] p-5 flex flex-col gap-3">
              {user ? (
                <div className="flex items-start gap-2.5 text-xs text-[#414941]">
                  <Cloud className="w-4 h-4 text-[#003E1C] shrink-0 mt-0.5" aria-hidden="true" />
                  <div className="min-w-0">
                    <p className="font-semibold text-[#191C1B]">Progreso sincronizado en tu cuenta</p>
                    <p className="mt-0.5 text-[#414941] truncate">
                      {user.email || user.displayName} · Al día entre celular y PC.
                    </p>
                  </div>
                </div>
              ) : (
                <>
                  <div className="flex items-start gap-2.5 text-xs text-[#414941]">
                    <Cloud className="w-4 h-4 text-[#717970] shrink-0 mt-0.5" aria-hidden="true" />
                    <div>
                      <p className="font-semibold text-[#191C1B]">Sincronización en la nube</p>
                      <p className="mt-0.5 leading-relaxed">
                        Inicia sesión con Google para guardar tus fonemas IPA, el Entrenador de
                        oído, tus phrasal verbs dominados, Mis guardados y Shadowing en todos tus
                        dispositivos.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={onSignIn}
                    disabled={authBusy}
                    className="h-9 px-4 rounded-xl bg-[#003E1C] text-white hover:bg-[#1E5631] disabled:opacity-60 text-xs font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap self-start transition-colors"
                  >
                    <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Iniciar sesión con Google</span>
                  </button>
                </>
              )}
            </div>
            {/* Offline Audio Pre-Cache Card */}
            <OfflineAudioCard />
            {/* Voluntary Support / Share Card */}
            <SupportProjectCard />
          </div>
        </div>
      </div>
    </div>
  );
}
