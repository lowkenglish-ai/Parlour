import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Check,
  Eye,
  EyeOff,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  CUSTOMERS,
  DIFFICULTY_CONFIGS,
  DIFFICULTY_ORDER,
  LAST_ORDER_DIALOGUES,
  type LastOrderDialogue,
  type LastOrderDifficulty,
} from '../data/lastOrderDialogues';
import { CAFE_BACKDROP_URL, CUSTOMER_IMAGE_URLS } from '../data/lastOrderAssets';
import {
  MAX_LIVES,
  SHIFT_DURATION_SECONDS,
  buildDeckForShift,
  buildShuffledRound,
  calculateTipEarned,
  computeAccuracyPercent,
  finalizeShiftProgress,
  formatShiftClock,
  getComboMultiplier,
  getPatienceStatus,
  loadLastOrderProgress,
  recordSeenDialogue,
  resolveLastOrderKeyAction,
  saveLastOrderProgress,
  type GamePhase,
  type LastOrderProgress,
  type LastOrderRunSummary,
  type ShuffledRound,
} from '../utils/lastOrderLogic';
import {
  playCafeBell,
  playOrderCorrect,
  playOrderWrong,
  playShiftComplete,
} from '../utils/cafeSfx';
import { LastOrderGlossary } from './LastOrderGlossary';

interface LastOrderViewProps {
  playingAudioId: string | null;
  onPlayAudio: (id: string, text: string, slow: boolean) => void;
}

interface FeedbackState {
  outcome: 'correct' | 'wrong' | 'timeout';
  selectedIndex: number | null;
  tipEarned: number;
  correctIndex: 0 | 1 | 2;
  dialogue: LastOrderDialogue;
}

function CoffeeCupPip({ full }: { full: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className="w-5 h-5 shrink-0"
      aria-hidden="true"
    >
      <path
        d="M4.5 9.5h11v6.2a4.3 4.3 0 0 1-4.3 4.3H8.8a4.3 4.3 0 0 1-4.3-4.3V9.5Z"
        fill={full ? '#904D00' : 'transparent'}
        stroke={full ? '#4D2600' : '#A9B2A8'}
        strokeWidth="1.75"
        strokeLinejoin="round"
      />
      <path
        d="M15.5 11h1.7a2.3 2.3 0 0 1 0 4.6h-1.7"
        fill="none"
        stroke={full ? '#4D2600' : '#A9B2A8'}
        strokeWidth="1.75"
        strokeLinecap="round"
      />
      {full && (
        <path
          d="M7.5 6.8c0-1.1.8-1.4.8-2.3M11.2 6.8c0-1.1.8-1.4.8-2.3"
          fill="none"
          stroke="#904D00"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      )}
    </svg>
  );
}

function LastOrderTitleEmblem() {
  return (
    <svg
      viewBox="0 0 320 96"
      className="w-full max-w-[300px] h-auto"
      role="img"
      aria-label="Last Order"
    >
      <g transform="translate(8, 12)">
        <rect
          x="2"
          y="4"
          width="66"
          height="66"
          rx="16"
          fill="#003E1C"
          stroke="#F4EFE6"
          strokeWidth="2.5"
        />
        <path
          d="M21 31h21v13a9 9 0 0 1-9 9h-3a9 9 0 0 1-9-9V31Z"
          fill="#F4EFE6"
        />
        <path
          d="M42 34.5h3.5a4.5 4.5 0 0 1 0 9H42"
          fill="none"
          stroke="#F4EFE6"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <path
          d="M26.5 25c0-2.5 2-3.2 2-5.5M34.5 25c0-2.5 2-3.2 2-5.5"
          fill="none"
          stroke="#EAB476"
          strokeWidth="2.6"
          strokeLinecap="round"
        />
        <rect x="19" y="55" width="29" height="3.2" rx="1.6" fill="#EAB476" />
      </g>
      <text
        x="88"
        y="48"
        fill="#FFFFFF"
        fontFamily="var(--font-display, Georgia, serif)"
        fontSize="38"
        fontWeight="700"
        letterSpacing="-0.8"
      >
        Last Order
      </text>
      <text
        x="90"
        y="71"
        fill="#EAB476"
        fontFamily="var(--font-sans, system-ui, sans-serif)"
        fontSize="12.5"
        fontWeight="600"
        letterSpacing="1.6"
      >
        CAFÉ DE NUEVA YORK
      </text>
    </svg>
  );
}

export function LastOrderView({ playingAudioId, onPlayAudio }: LastOrderViewProps) {
  const [progress, setProgress] = useState<LastOrderProgress>(() => loadLastOrderProgress());
  const [difficulty, setDifficulty] = useState<LastOrderDifficulty>('b1b2');
  const [phase, setPhase] = useState<GamePhase>('title');
  const [glossaryOpen, setGlossaryOpen] = useState(false);
  const [muted, setMuted] = useState(false);
  const [showSubtitles, setShowSubtitles] = useState(true);
  const [imageErrors, setImageErrors] = useState<Record<string, boolean>>({});

  // Discrete React state for HUD readouts
  const [shiftSecondsDisplay, setShiftSecondsDisplay] = useState(SHIFT_DURATION_SECONDS);
  const [patienceTone, setPatienceTone] = useState<'calm' | 'hurry' | 'critical'>('calm');
  const [tips, setTips] = useState(0);
  const [combo, setCombo] = useState(0);
  const [maxCombo, setMaxCombo] = useState(0);
  const [lives, setLives] = useState(MAX_LIVES);
  const [served, setServed] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [wrongCount, setWrongCount] = useState(0);
  const [currentRound, setCurrentRound] = useState<ShuffledRound | null>(null);
  const [roundNonce, setRoundNonce] = useState(0);
  const [feedback, setFeedback] = useState<FeedbackState | null>(null);
  const [summary, setSummary] = useState<LastOrderRunSummary | null>(null);
  const [tipPop, setTipPop] = useState<{ id: number; amount: number } | null>(null);

  // Refs for 60fps loop without triggering React reconciliation at 60Hz
  const deckRef = useRef<LastOrderDialogue[]>([]);
  const deckIdxRef = useRef(0);
  const missedRef = useRef<LastOrderDialogue[]>([]);
  const shiftLeftRef = useRef(SHIFT_DURATION_SECONDS);
  const patienceLeftRef = useRef(DIFFICULTY_CONFIGS.b1b2.patienceSeconds);
  const patienceMaxRef = useRef(DIFFICULTY_CONFIGS.b1b2.patienceSeconds);
  const patienceBarRef = useRef<HTMLDivElement | null>(null);
  const lastFrameRef = useRef<number | null>(null);
  const feedbackTimerRef = useRef<number | null>(null);
  const tipPopIdRef = useRef(0);

  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  const difficultyRef = useRef(difficulty);
  difficultyRef.current = difficulty;
  const tipsRef = useRef(tips);
  tipsRef.current = tips;
  const comboRef = useRef(combo);
  comboRef.current = combo;
  const maxComboRef = useRef(maxCombo);
  maxComboRef.current = maxCombo;
  const livesRef = useRef(lives);
  livesRef.current = lives;
  const servedRef = useRef(served);
  servedRef.current = served;
  const correctRef = useRef(correctCount);
  correctRef.current = correctCount;
  const wrongRef = useRef(wrongCount);
  wrongRef.current = wrongCount;
  const progressRef = useRef(progress);
  progressRef.current = progress;
  const mutedRef = useRef(muted);
  mutedRef.current = muted;
  const currentRoundRef = useRef(currentRound);
  currentRoundRef.current = currentRound;

  const clearFeedbackTimer = useCallback(() => {
    if (feedbackTimerRef.current !== null) {
      window.clearTimeout(feedbackTimerRef.current);
      feedbackTimerRef.current = null;
    }
  }, []);

  const mirrorBodyState = useCallback((nextPhase: GamePhase) => {
    if (typeof document === 'undefined') return;
    if (nextPhase === 'feedback') {
      document.body.dataset.state = 'playing';
    } else {
      document.body.dataset.state = nextPhase;
    }
  }, []);

  useEffect(() => {
    mirrorBodyState(phase);
  }, [phase, mirrorBodyState]);

  useEffect(() => {
    return () => {
      clearFeedbackTimer();
      if (typeof document !== 'undefined') {
        delete document.body.dataset.state;
      }
    };
  }, [clearFeedbackTimer]);

  const paintPatienceBar = useCallback((ratio: number) => {
    const clamped = Math.max(0, Math.min(1, ratio));
    if (patienceBarRef.current) {
      patienceBarRef.current.style.transform = `scaleX(${clamped})`;
    }
    const status = getPatienceStatus(clamped);
    setPatienceTone((prev) => (prev === status.tone ? prev : status.tone));
  }, []);

  const finishShift = useCallback(
    (reason: 'shift-complete' | 'out-of-lives') => {
      clearFeedbackTimer();
      const { next, isNewRecord, bestBefore } = finalizeShiftProgress(
        progressRef.current,
        difficultyRef.current,
        tipsRef.current,
      );
      setProgress(next);
      saveLastOrderProgress(next);
      const totalAnswered = correctRef.current + wrongRef.current;
      setSummary({
        difficulty: difficultyRef.current,
        tips: tipsRef.current,
        bestBefore,
        isNewRecord,
        served: servedRef.current,
        correct: correctRef.current,
        wrong: wrongRef.current,
        maxCombo: maxComboRef.current,
        accuracyPercent: computeAccuracyPercent(correctRef.current, totalAnswered),
        reason,
        missedDialogues: [...missedRef.current],
      });
      setFeedback(null);
      setPhase('gameover');
      playShiftComplete(mutedRef.current);
    },
    [clearFeedbackTimer],
  );

  const playLine = useCallback(
    (playId: string, text: string, slow: boolean) => {
      onPlayAudio(playId, text, slow);
    },
    [onPlayAudio],
  );

  const loadNextCustomer = useCallback(
    (targetDifficulty: LastOrderDifficulty, autoSpeak: boolean) => {
      clearFeedbackTimer();
      if (deckIdxRef.current >= deckRef.current.length) {
        deckRef.current = buildDeckForShift(targetDifficulty);
        deckIdxRef.current = 0;
      }
      const nextDialogue = deckRef.current[deckIdxRef.current];
      deckIdxRef.current += 1;
      const shuffled = buildShuffledRound(nextDialogue);
      const patienceMax = DIFFICULTY_CONFIGS[targetDifficulty].patienceSeconds;
      patienceMaxRef.current = patienceMax;
      patienceLeftRef.current = patienceMax;
      paintPatienceBar(1);
      setCurrentRound(shuffled);
      setRoundNonce((n) => n + 1);
      setFeedback(null);
      setPhase('playing');

      const updatedProgress = recordSeenDialogue(progressRef.current, nextDialogue.id);
      if (updatedProgress !== progressRef.current) {
        setProgress(updatedProgress);
        saveLastOrderProgress(updatedProgress);
      }

      if (autoSpeak) {
        window.setTimeout(() => {
          playLine(`lo-line-${nextDialogue.id}`, nextDialogue.line, false);
        }, 180);
      }
    },
    [clearFeedbackTimer, paintPatienceBar, playLine],
  );

  const startShift = useCallback(
    (chosenDifficulty: LastOrderDifficulty = difficultyRef.current) => {
      clearFeedbackTimer();
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
      setDifficulty(chosenDifficulty);
      difficultyRef.current = chosenDifficulty;
      deckRef.current = buildDeckForShift(chosenDifficulty);
      deckIdxRef.current = 0;
      missedRef.current = [];
      shiftLeftRef.current = SHIFT_DURATION_SECONDS;
      setShiftSecondsDisplay(SHIFT_DURATION_SECONDS);
      setTips(0);
      setCombo(0);
      setMaxCombo(0);
      setLives(MAX_LIVES);
      setServed(0);
      setCorrectCount(0);
      setWrongCount(0);
      setSummary(null);
      setTipPop(null);
      playCafeBell(mutedRef.current);
      loadNextCustomer(chosenDifficulty, true);
    },
    [clearFeedbackTimer, loadNextCustomer],
  );

  // Support ?autostart=1 for instant play / verification
  const autostartDoneRef = useRef(false);
  useEffect(() => {
    if (autostartDoneRef.current || typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      autostartDoneRef.current = true;
      startShift(difficultyRef.current);
    }
  }, [startShift]);

  const advanceAfterFeedback = useCallback(() => {
    clearFeedbackTimer();
    if (livesRef.current <= 0) {
      finishShift('out-of-lives');
      return;
    }
    if (shiftLeftRef.current <= 0) {
      finishShift('shift-complete');
      return;
    }
    loadNextCustomer(difficultyRef.current, true);
  }, [clearFeedbackTimer, finishShift, loadNextCustomer]);

  const handleAnswer = useCallback(
    (selectedIndex: 0 | 1 | 2 | null) => {
      if (phaseRef.current !== 'playing') return;
      const round = currentRoundRef.current;
      if (!round) return;

      clearFeedbackTimer();
      const isTimeout = selectedIndex === null;
      const isCorrect = !isTimeout && selectedIndex === round.correctIndex;
      const ratio = patienceMaxRef.current > 0 ? patienceLeftRef.current / patienceMaxRef.current : 0;

      if (isCorrect) {
        const nextCombo = comboRef.current + 1;
        const earned = calculateTipEarned(difficultyRef.current, nextCombo, ratio);
        setCombo(nextCombo);
        setMaxCombo((prev) => Math.max(prev, nextCombo));
        setTips((prev) => prev + earned);
        setServed((prev) => prev + 1);
        setCorrectCount((prev) => prev + 1);
        tipPopIdRef.current += 1;
        setTipPop({ id: tipPopIdRef.current, amount: earned });
        setFeedback({
          outcome: 'correct',
          selectedIndex,
          tipEarned: earned,
          correctIndex: round.correctIndex,
          dialogue: round.dialogue,
        });
        setPhase('feedback');
        playOrderCorrect(mutedRef.current, nextCombo);
        feedbackTimerRef.current = window.setTimeout(() => {
          advanceAfterFeedback();
        }, 780);
      } else {
        setCombo(0);
        const nextLives = Math.max(0, livesRef.current - 1);
        setLives(nextLives);
        setWrongCount((prev) => prev + 1);
        if (!missedRef.current.some((m) => m.id === round.dialogue.id)) {
          missedRef.current.push(round.dialogue);
        }
        setFeedback({
          outcome: isTimeout ? 'timeout' : 'wrong',
          selectedIndex,
          tipEarned: 0,
          correctIndex: round.correctIndex,
          dialogue: round.dialogue,
        });
        setPhase('feedback');
        playOrderWrong(mutedRef.current);
        feedbackTimerRef.current = window.setTimeout(() => {
          advanceAfterFeedback();
        }, 3200);
      }
    },
    [advanceAfterFeedback, clearFeedbackTimer],
  );

  // Main requestAnimationFrame loop (clamped dt <= 0.05s, zero 60Hz setState)
  useEffect(() => {
    if (phase !== 'playing') {
      lastFrameRef.current = null;
      return;
    }

    let rafId = 0;
    let lastShownSecond = Math.ceil(shiftLeftRef.current);

    const tick = (now: number) => {
      if (lastFrameRef.current === null) {
        lastFrameRef.current = now;
      }
      const rawDt = (now - lastFrameRef.current) / 1000;
      lastFrameRef.current = now;
      const dt = Math.min(Math.max(rawDt, 0), 0.05);

      shiftLeftRef.current = Math.max(0, shiftLeftRef.current - dt);
      patienceLeftRef.current = Math.max(0, patienceLeftRef.current - dt);

      const currentCeil = Math.ceil(shiftLeftRef.current);
      if (currentCeil !== lastShownSecond) {
        lastShownSecond = currentCeil;
        setShiftSecondsDisplay(currentCeil);
      }

      const ratio =
        patienceMaxRef.current > 0 ? patienceLeftRef.current / patienceMaxRef.current : 0;
      paintPatienceBar(ratio);

      if (shiftLeftRef.current <= 0) {
        finishShift('shift-complete');
        return;
      }

      if (patienceLeftRef.current <= 0) {
        handleAnswer(null);
        return;
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
      lastFrameRef.current = null;
    };
  }, [phase, roundNonce, paintPatienceBar, finishShift, handleAnswer]);

  const togglePause = useCallback(() => {
    if (phaseRef.current === 'playing' || phaseRef.current === 'feedback') {
      clearFeedbackTimer();
      setPhase('paused');
    } else if (phaseRef.current === 'paused') {
      if (feedback) {
        setPhase('feedback');
        feedbackTimerRef.current = window.setTimeout(() => {
          advanceAfterFeedback();
        }, 1200);
      } else {
        setPhase('playing');
      }
    }
  }, [advanceAfterFeedback, clearFeedbackTimer, feedback]);

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (glossaryOpen) {
        if (event.key === 'Escape') setGlossaryOpen(false);
        return;
      }
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (event.metaKey || event.ctrlKey || event.altKey) return;

      const action = resolveLastOrderKeyAction(event.key, phaseRef.current);
      if (!action) return;

      if (action.type === 'start-or-continue') {
        event.preventDefault();
        if (phaseRef.current === 'title' || phaseRef.current === 'gameover') {
          startShift(difficultyRef.current);
        } else if (phaseRef.current === 'feedback') {
          advanceAfterFeedback();
        }
      } else if (action.type === 'answer') {
        event.preventDefault();
        handleAnswer(action.index);
      } else if (action.type === 'replay') {
        event.preventDefault();
        const activeDialogue = currentRoundRef.current?.dialogue;
        if (activeDialogue) {
          playLine(`lo-line-${activeDialogue.id}`, activeDialogue.line, action.slow);
        }
      } else if (action.type === 'toggle-pause') {
        event.preventDefault();
        togglePause();
      } else if (action.type === 'toggle-mute') {
        event.preventDefault();
        setMuted((m) => !m);
      } else if (action.type === 'toggle-subtitles') {
        event.preventDefault();
        setShowSubtitles((s) => !s);
      } else if (action.type === 'restart') {
        event.preventDefault();
        startShift(difficultyRef.current);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [advanceAfterFeedback, glossaryOpen, handleAnswer, playLine, startShift, togglePause]);

  const activeCustomer = currentRound ? CUSTOMERS[currentRound.dialogue.customerId] : null;
  const comboMultiplier = getComboMultiplier(combo);
  const patienceLabel = getPatienceStatus(
    patienceTone === 'calm' ? 0.8 : patienceTone === 'hurry' ? 0.35 : 0.1,
  ).label;

  const discoveredCount = useMemo(() => new Set(progress.seenIds).size, [progress.seenIds]);

  const currentPlayId = currentRound ? `lo-line-${currentRound.dialogue.id}` : '';
  const isPlayingLine = playingAudioId === currentPlayId;

  return (
    <div className="max-w-[1160px] mx-auto px-4 sm:px-6 py-5 sm:py-7">
      {/* ==================== TITLE SCREEN ==================== */}
      {phase === 'title' && (
        <section
          aria-label="Pantalla de inicio de Last Order"
          className="relative rounded-[24px] overflow-hidden border border-[#DCE5DA] dark:border-[#2C3630] bg-[#1F2A22] shadow-lg min-h-[520px] sm:min-h-[560px] flex flex-col justify-between"
        >
          {!imageErrors.backdrop && (
            <img
              src={CAFE_BACKDROP_URL}
              alt="Mostrador acogedor de una cafetería de Nueva York por la mañana"
              referrerPolicy="no-referrer"
              onError={() => setImageErrors((prev) => ({ ...prev, backdrop: true }))}
              className="absolute inset-0 w-full h-full object-cover object-right"
            />
          )}
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-r from-[#0F1F15]/92 via-[#0F1F15]/74 to-[#0F1F15]/22"
          />

          <div className="relative z-10 flex-1 p-6 sm:p-10 flex flex-col justify-center max-w-2xl">
            <LastOrderTitleEmblem />
            <p className="mt-3 text-sm sm:text-base text-[#F0F4EE]/92 leading-relaxed max-w-[46ch]">
              Atendé un turno de 90 segundos en una cafetería de Nueva York. Escuchá inglés americano
              real, entendé los modismos y respondé antes de que se agote la paciencia.
            </p>

            <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {DIFFICULTY_ORDER.map((id) => {
                const cfg = DIFFICULTY_CONFIGS[id];
                const isSelected = difficulty === id;
                const best = progress.bestTips[id] ?? 0;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setDifficulty(id)}
                    aria-pressed={isSelected}
                    className={`p-3.5 rounded-2xl text-left border transition-colors ${
                      isSelected
                        ? 'bg-[#FFFFFF] text-[#191C1B] border-[#FFFFFF] shadow-md'
                        : 'bg-[#0F1F15]/68 text-[#EEF2EC] border-[#FFFFFF]/22 hover:bg-[#0F1F15]/85'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold whitespace-nowrap">{cfg.shortLabel}</span>
                      <span
                        className={`text-xs font-mono tabular-nums ${
                          isSelected ? 'text-[#7A4100]' : 'text-[#EAB476]'
                        }`}
                      >
                        Récord ${best}
                      </span>
                    </div>
                    <p
                      className={`mt-1 text-xs leading-snug ${
                        isSelected ? 'text-[#414941]' : 'text-[#D6DDD4]/85'
                      }`}
                    >
                      {cfg.patienceSeconds}s por cliente · {id === 'a1a2' ? 'Básico' : id === 'b1b2' ? 'Natural' : 'Rápido'}
                    </p>
                  </button>
                );
              })}
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <button
                type="button"
                data-start="true"
                onClick={() => startShift(difficulty)}
                className="h-12 px-6 rounded-2xl bg-[#EAB476] hover:bg-[#F2C38B] text-[#2A1704] font-semibold text-sm sm:text-base inline-flex items-center justify-center gap-2 whitespace-nowrap shadow-sm transition-colors"
              >
                <Play className="w-4 h-4 fill-current" aria-hidden="true" />
                <span>Empezar turno</span>
              </button>

              <button
                type="button"
                onClick={() => setGlossaryOpen(true)}
                className="h-12 px-4 rounded-2xl bg-[#FFFFFF]/14 hover:bg-[#FFFFFF]/22 text-white border border-[#FFFFFF]/28 text-sm font-medium inline-flex items-center justify-center gap-2 whitespace-nowrap transition-colors"
              >
                <BookOpen className="w-4 h-4" aria-hidden="true" />
                <span className="tabular-nums">
                  Glosario ({discoveredCount}/{LAST_ORDER_DIALOGUES.length})
                </span>
              </button>
            </div>
          </div>

          <div className="relative z-10 px-6 sm:px-10 py-3.5 border-t border-[#FFFFFF]/14 bg-[#0B160F]/55 text-xs text-[#DDE4DB]/90 flex flex-wrap items-center justify-between gap-2">
            <span>1 · 2 · 3 responder · Espacio repetir · S 0.8× · H subtítulos · P pausa</span>
            <span className="tabular-nums">45 diálogos reales · audio en-US</span>
          </div>
        </section>
      )}

      {/* ==================== ACTIVE GAME SHELL (PLAYING / FEEDBACK / PAUSED) ==================== */}
      {phase !== 'title' && (
        <section
          aria-label="Partida de Last Order"
          className="relative rounded-[24px] overflow-hidden border border-[#DCE5DA] dark:border-[#2C3630] bg-[#FAF7F2] dark:bg-[#171C19] shadow-lg"
        >
          {/* Compact World-Matched HUD Strip */}
          <div className="px-4 sm:px-6 py-3 bg-[#17281D] text-white flex flex-wrap items-center justify-between gap-x-3 gap-y-2.5">
            <div className="flex flex-wrap items-center gap-x-4 sm:gap-x-5 gap-y-1.5">
              <div className="flex items-baseline gap-1.5">
                <span className="text-[11px] uppercase tracking-wider text-[#B6C7B9]">Tiempo</span>
                <span
                  data-testid="lo-clock"
                  className={`font-display text-xl sm:text-2xl font-bold tabular-nums leading-none ${
                    shiftSecondsDisplay <= 15 ? 'text-[#FCA5A5]' : 'text-white'
                  }`}
                >
                  {formatShiftClock(shiftSecondsDisplay)}
                </span>
              </div>

              <div className="flex items-baseline gap-1.5">
                <span className="text-[11px] uppercase tracking-wider text-[#B6C7B9]">Propinas</span>
                <span
                  data-testid="lo-tips"
                  className="font-display text-xl sm:text-2xl font-bold tabular-nums leading-none text-[#EAB476]"
                >
                  ${tips}
                </span>
                {comboMultiplier > 1 && (
                  <span className="text-xs font-semibold text-[#7DD69A] tabular-nums">
                    ×{comboMultiplier}
                  </span>
                )}
              </div>

              <span className="hidden sm:inline text-xs text-[#B6C7B9] tabular-nums">
                {served} atendidos · {DIFFICULTY_CONFIGS[difficulty].shortLabel}
              </span>
            </div>

            <div className="w-full sm:w-auto flex items-center justify-between sm:justify-end gap-2">
              <div
                className="inline-flex items-center gap-0.5 sm:gap-1"
                aria-label={`Vidas restantes: ${lives} de ${MAX_LIVES}`}
                data-testid="lo-lives"
              >
                {Array.from({ length: MAX_LIVES }).map((_, idx) => (
                  <CoffeeCupPip key={idx} full={idx < lives} />
                ))}
                <span className="ml-1 text-xs text-[#C6D5C8] tabular-nums">
                  {lives}/{MAX_LIVES}
                </span>
              </div>

              <div className="flex items-center gap-1.5">
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  setShowSubtitles((v) => !v);
                }}
                aria-label={showSubtitles ? 'Ocultar subtítulos (modo solo oído)' : 'Mostrar subtítulos'}
                aria-pressed={!showSubtitles}
                title={showSubtitles ? 'Ocultar texto (H)' : 'Mostrar texto (H)'}
                className={`h-9 px-2.5 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                  showSubtitles
                    ? 'bg-[#243B2C] border-[#385442] text-[#E4EDE5] hover:bg-[#2F4B39]'
                    : 'bg-[#EAB476] border-[#EAB476] text-[#2A1704]'
                }`}
              >
                {showSubtitles ? (
                  <>
                    <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                    <span className="hidden sm:inline">Texto</span>
                  </>
                ) : (
                  <>
                    <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                    <span className="hidden sm:inline">Solo oído</span>
                  </>
                )}
              </button>

              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  setMuted((m) => !m);
                }}
                aria-label={muted ? 'Activar efectos de sonido' : 'Silenciar efectos de sonido'}
                title={muted ? 'Activar sonido (M)' : 'Silenciar (M)'}
                className="h-9 w-9 inline-flex items-center justify-center rounded-xl bg-[#243B2C] border border-[#385442] text-[#E4EDE5] hover:bg-[#2F4B39] transition-colors"
              >
                {muted ? (
                  <VolumeX className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <Volume2 className="w-4 h-4" aria-hidden="true" />
                )}
              </button>

              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  togglePause();
                }}
                aria-label={phase === 'paused' ? 'Reanudar partida' : 'Pausar partida'}
                title="Pausar (P)"
                className="h-9 w-9 inline-flex items-center justify-center rounded-xl bg-[#243B2C] border border-[#385442] text-[#E4EDE5] hover:bg-[#2F4B39] transition-colors"
              >
                {phase === 'paused' ? (
                  <Play className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <Pause className="w-4 h-4" aria-hidden="true" />
                )}
              </button>

              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  startShift(difficulty);
                }}
                aria-label="Reiniciar turno"
                title="Reiniciar (R)"
                className="h-9 w-9 inline-flex items-center justify-center rounded-xl bg-[#243B2C] border border-[#385442] text-[#E4EDE5] hover:bg-[#2F4B39] transition-colors"
              >
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
              </button>
              </div>
            </div>
          </div>

          {/* Café Stage + Dialogue + Choices */}
          {currentRound && activeCustomer && (
            <div className="p-4 sm:p-6 flex flex-col gap-5">
              {/* Patience Drain Meter (mutated directly at 60fps via ref) */}
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-[#414941] dark:text-[#C5CFC7]">
                    Paciencia de {activeCustomer.name}
                  </span>
                  <span
                    className={`font-semibold ${
                      patienceTone === 'calm'
                        ? 'text-[#003E1C] dark:text-[#7DD69A]'
                        : patienceTone === 'hurry'
                          ? 'text-[#7A4100] dark:text-[#EAB476]'
                          : 'text-[#BA1A1A] dark:text-[#F59B9B]'
                    }`}
                  >
                    {patienceLabel}
                  </span>
                </div>
                <div className="h-2.5 rounded-full bg-[#E5E0D6] dark:bg-[#29312C] overflow-hidden">
                  <div
                    ref={patienceBarRef}
                    style={{ transform: 'scaleX(1)', transformOrigin: 'left center' }}
                    className={`h-full w-full transition-colors duration-150 ${
                      patienceTone === 'calm'
                        ? 'bg-[#003E1C] dark:bg-[#62BF82]'
                        : patienceTone === 'hurry'
                          ? 'bg-[#C2781C] dark:bg-[#EAB476]'
                          : 'bg-[#BA1A1A] dark:bg-[#F87171]'
                    }`}
                  />
                </div>
              </div>

              {/* Illustrated Counter Window & Speech Bubble */}
              <div
                key={roundNonce}
                className={`relative rounded-[20px] overflow-hidden border border-[#DFD8CA] dark:border-[#2C352F] min-h-[220px] flex flex-col md:flex-row items-stretch cafe-customer-enter ${
                  feedback?.outcome === 'wrong' || feedback?.outcome === 'timeout'
                    ? 'cafe-wrong-shake'
                    : ''
                }`}
              >
                {/* Cozy backdrop */}
                {!imageErrors.backdrop && (
                  <img
                    src={CAFE_BACKDROP_URL}
                    alt=""
                    aria-hidden="true"
                    referrerPolicy="no-referrer"
                    className="absolute inset-0 w-full h-full object-cover object-center opacity-28 dark:opacity-15 pointer-events-none"
                  />
                )}
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-[#F4EFE6]/78 dark:bg-[#1E2521]/92 pointer-events-none"
                />

                {/* Tip Pop Effect */}
                {tipPop && (
                  <div
                    key={tipPop.id}
                    className="cafe-tip-pop absolute top-4 right-5 z-20 px-3 py-1 rounded-xl bg-[#003E1C] text-white font-display font-bold text-base tabular-nums shadow-md pointer-events-none"
                  >
                    +${tipPop.amount}
                  </div>
                )}

                {/* Customer Portrait Column */}
                <div className="relative z-10 p-4 sm:p-5 md:w-[210px] shrink-0 flex flex-row md:flex-col items-center justify-start md:justify-center gap-3 md:border-r border-[#E2DACB] dark:border-[#2F3932]">
                  <div className="relative w-20 h-20 md:w-32 md:h-32 rounded-2xl overflow-hidden border-2 border-white dark:border-[#39453D] bg-[#F3EDE2] shadow-sm shrink-0">
                    {!imageErrors[activeCustomer.id] ? (
                      <img
                        src={CUSTOMER_IMAGE_URLS[activeCustomer.id]}
                        alt={`Cliente ${activeCustomer.name}`}
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setImageErrors((prev) => ({ ...prev, [activeCustomer.id]: true }))
                        }
                        className="w-full h-full object-cover object-top"
                      />
                    ) : (
                      <div
                        className="w-full h-full flex items-center justify-center font-display text-3xl font-bold text-white"
                        style={{ backgroundColor: activeCustomer.accentColor }}
                      >
                        {activeCustomer.name.charAt(0)}
                      </div>
                    )}
                    {/* Subtle rising café steam accent */}
                    <span
                      aria-hidden="true"
                      className="cafe-steam absolute bottom-1 right-2 w-2 h-5 rounded-full bg-white/70 blur-[2px] pointer-events-none"
                    />
                  </div>
                  <div className="min-w-0 md:text-center">
                    <p className="font-display text-base font-semibold text-[#191C1B] dark:text-[#F4F8F5] truncate">
                      {activeCustomer.name}
                    </p>
                    <p className="text-xs text-[#6B5D4D] dark:text-[#A4B0A7]">
                      {activeCustomer.role}
                    </p>
                  </div>
                </div>

                {/* Speech Bubble Column */}
                <div className="relative z-10 flex-1 p-4 sm:p-6 flex flex-col justify-center gap-4">
                  <div className="rounded-2xl bg-white dark:bg-[#141916] border border-[#DDD5C6] dark:border-[#303A33] p-4 sm:p-5 shadow-sm">
                    {showSubtitles || phase === 'feedback' ? (
                      <p className="font-display text-xl sm:text-2xl leading-snug text-[#191C1B] dark:text-[#F4F8F5]">
                        “{currentRound.dialogue.line}”
                      </p>
                    ) : (
                      <div className="flex flex-col gap-1">
                        <p className="text-base sm:text-lg font-medium text-[#7A4100] dark:text-[#EAB476]">
                          Modo solo oído activo
                        </p>
                        <p className="text-xs text-[#6B5D4D] dark:text-[#9AA69D]">
                          Escuchá el pedido con el botón o con la barra espaciadora. Toca «Solo oído» si querés ver el texto.
                        </p>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        playLine(currentPlayId, currentRound.dialogue.line, false)
                      }
                      className={`h-10 px-4 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap transition-colors ${
                        isPlayingLine
                          ? 'bg-[#1E5631] text-white'
                          : 'bg-[#003E1C] hover:bg-[#1E5631] text-white'
                      }`}
                    >
                      <Volume2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>Escuchar (Espacio)</span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        playLine(currentPlayId, currentRound.dialogue.line, true)
                      }
                      className="h-10 px-3.5 rounded-xl bg-white dark:bg-[#252D28] border border-[#C9C1B2] dark:border-[#3A463E] text-[#191C1B] dark:text-[#E8EFEA] hover:bg-[#F3EDE2] dark:hover:bg-[#2F3933] text-xs sm:text-sm font-medium whitespace-nowrap transition-colors"
                    >
                      Lento 0.8× (S)
                    </button>
                  </div>
                </div>
              </div>

              {/* 3 Answer Choices */}
              <div
                role="group"
                aria-label="Opciones de respuesta"
                className="grid grid-cols-1 gap-2.5"
              >
                {currentRound.options.map((optText, idx) => {
                  const index = idx as 0 | 1 | 2;
                  const isFeedback = phase === 'feedback' && feedback !== null;
                  const isCorrectOpt = isFeedback && idx === feedback.correctIndex;
                  const isWrongPick =
                    isFeedback &&
                    feedback.selectedIndex === idx &&
                    idx !== feedback.correctIndex;

                  let stateStyle =
                    'bg-white dark:bg-[#202723] border-[#D7D0C2] dark:border-[#323C35] text-[#191C1B] dark:text-[#EEF3EF] hover:border-[#003E1C] dark:hover:border-[#62BF82] hover:bg-[#F2F7F3] dark:hover:bg-[#27332B]';
                  if (isCorrectOpt) {
                    stateStyle =
                      'bg-[#E7F5EC] dark:bg-[#1D3928] border-[#003E1C] dark:border-[#62BF82] text-[#0D3820] dark:text-[#C7F2D4]';
                  } else if (isWrongPick) {
                    stateStyle =
                      'bg-[#FEF2F2] dark:bg-[#3A2020] border-[#BA1A1A] dark:border-[#F87171] text-[#7F1D1D] dark:text-[#FECACA]';
                  } else if (isFeedback) {
                    stateStyle =
                      'bg-[#F4F1EB] dark:bg-[#1B211D] border-[#E0D9CC] dark:border-[#29322C] text-[#717970] dark:text-[#849087] opacity-75';
                  }

                  return (
                    <button
                      key={index}
                      type="button"
                      disabled={isFeedback || phase !== 'playing'}
                      onClick={() => handleAnswer(index)}
                      className={`min-h-[52px] px-4 py-3 rounded-2xl border text-left text-sm sm:text-[15px] font-medium flex items-center justify-between gap-3 transition-colors ${stateStyle}`}
                    >
                      <span className="flex items-center gap-3 min-w-0">
                        <span
                          className={`w-7 h-7 rounded-lg text-xs font-mono font-bold inline-flex items-center justify-center shrink-0 ${
                            isCorrectOpt
                              ? 'bg-[#003E1C] text-white'
                              : isWrongPick
                                ? 'bg-[#BA1A1A] text-white'
                                : 'bg-[#EFEAE0] dark:bg-[#2C352F] text-[#4D2600] dark:text-[#EAB476]'
                          }`}
                        >
                          {index + 1}
                        </span>
                        <span className="leading-snug">{optText}</span>
                      </span>
                      {isCorrectOpt && <Check className="w-5 h-5 shrink-0" aria-hidden="true" />}
                      {isWrongPick && <X className="w-5 h-5 shrink-0" aria-hidden="true" />}
                    </button>
                  );
                })}
              </div>

              {/* Wrong / Timeout Explanation Callout */}
              {phase === 'feedback' &&
                feedback &&
                (feedback.outcome === 'wrong' || feedback.outcome === 'timeout') && (
                  <div
                    role="status"
                    className="rounded-2xl bg-[#FFF6EC] dark:bg-[#2E2115] border border-[#E6C8A5] dark:border-[#6B4A2B] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-baseline gap-2">
                        <span className="text-sm font-semibold text-[#7A4100] dark:text-[#F4D3AF]">
                          {feedback.outcome === 'timeout'
                            ? 'Se acabó la paciencia'
                            : 'Casi — fijate en esta expresión:'}
                        </span>
                        <span className="text-sm font-bold text-[#003E1C] dark:text-[#7DD69A]">
                          {feedback.dialogue.focusExpression}
                        </span>
                        <span className="text-xs font-mono text-[#7A4100] dark:text-[#EAB476]">
                          {feedback.dialogue.focusIpa}
                        </span>
                      </div>
                      <p className="mt-1 text-xs sm:text-sm text-[#4D2600] dark:text-[#E8D5BE] leading-relaxed">
                        {feedback.dialogue.explanationEs}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={advanceAfterFeedback}
                      className="h-10 px-4 rounded-xl bg-[#003E1C] hover:bg-[#1E5631] text-white text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors"
                    >
                      Siguiente (Enter)
                    </button>
                  </div>
                )}
            </div>
          )}

          {/* ==================== PAUSED OVERLAY ==================== */}
          {phase === 'paused' && (
            <div className="absolute inset-0 z-30 flex items-center justify-center p-4 bg-[#0B140E]/68">
              <div
                role="dialog"
                aria-modal="true"
                aria-label="Partida en pausa"
                className="w-full max-w-sm rounded-[22px] bg-white dark:bg-[#1B211D] border border-[#DCE5DA] dark:border-[#2E3831] p-6 text-center shadow-2xl"
              >
                <h2 className="font-display text-2xl font-semibold text-[#191C1B] dark:text-[#F4F8F5]">
                  Turno en pausa
                </h2>
                <p className="mt-1 text-sm text-[#414941] dark:text-[#B9C5BC] tabular-nums">
                  {formatShiftClock(shiftSecondsDisplay)} restantes · ${tips} en propinas
                </p>
                <div className="mt-5 flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={togglePause}
                    className="h-11 rounded-xl bg-[#003E1C] hover:bg-[#1E5631] text-white text-sm font-semibold transition-colors"
                  >
                    Reanudar
                  </button>
                  <button
                    type="button"
                    onClick={() => startShift(difficulty)}
                    className="h-11 rounded-xl bg-[#F2F4F1] dark:bg-[#252D28] hover:bg-[#E7ECE6] dark:hover:bg-[#2F3933] text-[#191C1B] dark:text-[#E8EFEA] text-sm font-medium transition-colors"
                  >
                    Reiniciar turno
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      clearFeedbackTimer();
                      setPhase('title');
                    }}
                    className="h-10 rounded-xl text-[#414941] dark:text-[#A4B0A7] hover:text-[#191C1B] dark:hover:text-white text-sm font-medium transition-colors"
                  >
                    Volver al inicio
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ==================== GAME OVER / SHIFT SUMMARY ==================== */}
          {phase === 'gameover' && summary && (
            <div className="p-5 sm:p-8 flex flex-col items-center">
              <div className="w-full max-w-2xl rounded-[22px] bg-white dark:bg-[#1D231F] border border-[#DCE5DA] dark:border-[#2F3A32] p-6 sm:p-8 shadow-sm">
                <div className="text-center">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#7A4100] dark:text-[#EAB476]">
                    {summary.reason === 'shift-complete'
                      ? 'Turno completado'
                      : 'Se agotaron los intentos'}
                    {summary.isNewRecord ? ' · ¡Nuevo récord!' : ''}
                  </p>
                  <h2 className="mt-1 font-display text-3xl sm:text-4xl font-bold text-[#191C1B] dark:text-[#F4F8F5] tabular-nums">
                    ${summary.tips} en propinas
                  </h2>
                  <p className="mt-1 text-sm text-[#414941] dark:text-[#A4B0A7]">
                    Nivel {DIFFICULTY_CONFIGS[summary.difficulty].label}
                  </p>
                </div>

                <div className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                  <div className="rounded-xl bg-[#F4F7F3] dark:bg-[#242C27] p-3">
                    <p className="text-xs text-[#6B756D] dark:text-[#9AA69D]">Atendidos</p>
                    <p className="mt-0.5 font-display text-2xl font-bold tabular-nums text-[#191C1B] dark:text-[#F4F8F5]">
                      {summary.served}
                    </p>
                  </div>
                  <div className="rounded-xl bg-[#F4F7F3] dark:bg-[#242C27] p-3">
                    <p className="text-xs text-[#6B756D] dark:text-[#9AA69D]">Precisión</p>
                    <p className="mt-0.5 font-display text-2xl font-bold tabular-nums text-[#003E1C] dark:text-[#7DD69A]">
                      {summary.accuracyPercent}%
                    </p>
                  </div>
                  <div className="rounded-xl bg-[#F4F7F3] dark:bg-[#242C27] p-3">
                    <p className="text-xs text-[#6B756D] dark:text-[#9AA69D]">Mejor racha</p>
                    <p className="mt-0.5 font-display text-2xl font-bold tabular-nums text-[#7A4100] dark:text-[#EAB476]">
                      {summary.maxCombo}
                    </p>
                  </div>
                  <div className="rounded-xl bg-[#F4F7F3] dark:bg-[#242C27] p-3">
                    <p className="text-xs text-[#6B756D] dark:text-[#9AA69D]">Récord</p>
                    <p className="mt-0.5 font-display text-2xl font-bold tabular-nums text-[#191C1B] dark:text-[#F4F8F5]">
                      ${progress.bestTips[summary.difficulty]}
                    </p>
                  </div>
                </div>

                {summary.missedDialogues.length > 0 && (
                  <div className="mt-6 pt-5 border-t border-[#ECEEEB] dark:border-[#2C352F]">
                    <h3 className="text-xs font-semibold text-[#191C1B] dark:text-[#E8EFEA] mb-3">
                      Para repasar de este turno ({summary.missedDialogues.length})
                    </h3>
                    <ul className="space-y-2.5">
                      {summary.missedDialogues.map((item) => (
                        <li
                          key={item.id}
                          className="flex items-start justify-between gap-3 rounded-xl bg-[#FFF6EC] dark:bg-[#2B2015] border border-[#EAD5BA] dark:border-[#5D4127] p-3"
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-[#003E1C] dark:text-[#7DD69A]">
                              {item.focusExpression}{' '}
                              <span className="font-mono text-xs font-normal text-[#7A4100] dark:text-[#EAB476]">
                                {item.focusIpa}
                              </span>
                            </p>
                            <p className="text-xs text-[#4D2600] dark:text-[#E8D5BE] mt-0.5">
                              {item.explanationEs}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => playLine(`lo-miss-${item.id}`, item.line, false)}
                            aria-label={`Escuchar ${item.focusExpression}`}
                            className="h-9 w-9 shrink-0 rounded-lg bg-white dark:bg-[#3A2B1D] border border-[#DFC4A3] dark:border-[#6B4A2B] inline-flex items-center justify-center text-[#7A4100] dark:text-[#F4D3AF]"
                          >
                            <Volume2 className="w-4 h-4" aria-hidden="true" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
                  <button
                    type="button"
                    data-start="true"
                    onClick={() => startShift(summary.difficulty)}
                    className="h-11 px-5 rounded-xl bg-[#003E1C] hover:bg-[#1E5631] text-white text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap transition-colors"
                  >
                    <Play className="w-4 h-4 fill-current" aria-hidden="true" />
                    <span>Volver a jugar</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setGlossaryOpen(true)}
                    className="h-11 px-4 rounded-xl bg-[#F2F4F1] dark:bg-[#252D28] hover:bg-[#E7ECE6] dark:hover:bg-[#2F3933] text-[#191C1B] dark:text-[#E8EFEA] border border-[#C0C9BE] dark:border-[#3A463E] text-sm font-medium inline-flex items-center gap-2 whitespace-nowrap transition-colors"
                  >
                    <BookOpen className="w-4 h-4" aria-hidden="true" />
                    <span>Glosario</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPhase('title')}
                    className="h-11 px-4 rounded-xl text-[#414941] dark:text-[#A4B0A7] hover:text-[#191C1B] dark:hover:text-white text-sm font-medium whitespace-nowrap transition-colors"
                  >
                    Cambiar nivel
                  </button>
                </div>
              </div>
            </div>
          )}
        </section>
      )}

      {glossaryOpen && (
        <LastOrderGlossary
          seenIds={progress.seenIds}
          playingAudioId={playingAudioId}
          onPlayLine={playLine}
          onClose={() => setGlossaryOpen(false)}
        />
      )}
    </div>
  );
}
