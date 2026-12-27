/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  SEED_PHRASES,
  VOICE_BY_ID,
} from './data/curriculum';
import {
  PHRASAL_VERBS,
  type PhrasalVerbEntry,
} from './data/phrasalVerbs';
import { BUNDLED_PHRASAL_AUDIO_INDEX } from './data/bundledPhrasalAudio';
import { mergePhrasalVerbCatalog, toggleIdInList } from './utils/phrasalVerbsLogic';
import { buildAppHash, parseAppHash, type ParsedAppRoute } from './utils/hashRouting';
import {
  mergeEarTrainerLifetimeStats,
  mergeMasteredPhonemeIds,
  mergeMasteredPhrasalIds,
  mergeShadowingHistory,
} from './utils/progressCloudSync';
import {
  createEmptyLifetimeStats,
  loadEarTrainerLifetimeStats,
  saveEarTrainerLifetimeStats,
  type EarTrainerLifetimeStats,
} from './utils/earTrainerLogic';
import {
  togglePhraseMastery,
  upsertPhrase,
} from './utils/learningLogic';
import { AlertCircle, X } from 'lucide-react';
import { useTheme } from './hooks/useTheme';
import { LiveAudioEngine } from './utils/audioEngine';
import {
  buildTtsCacheKey,
  getCachedTtsClip,
  isTtsInCooldown,
  isTtsQuotaOrUnavailable,
  parseRetryAfterMs,
  resolveSpeechLocale,
  saveCachedTtsClip,
  setTtsCooldownUntil,
  type TtsMode,
} from './utils/ttsCache';
import {
  getManualAudioClipForPlayback,
  listManualAudioMetadata,
  mergeAudioMetaIndexes,
  resolveManualClipMeta,
} from './utils/manualAudioStore';
import { useFirebase } from './context/FirebaseContext';
import {
  createCloudPhrase,
  deleteCloudPhrase,
  ensureUserProfile,
  fetchSharedAudioBlob,
  saveCloudEarTrainerStats,
  saveCloudShadowingAttempt,
  seedNewUserCloudData,
  setCloudPhonemeMastery,
  setCloudPhrasalMastery,
  subscribeSharedAudioMeta,
  subscribeSharedPhrasalVerbs,
  subscribeUserEarTrainerStats,
  subscribeUserPhonemeMastery,
  subscribeUserPhrasalMastery,
  subscribeUserPhrases,
  subscribeUserShadowingAttempts,
  toggleCloudPhraseMastery,
  updateCloudPhraseDetails,
} from './lib/cloudStore';
import { TopNav } from './components/TopNav';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PhoneticsView } from './components/PhoneticsView';
import { ShadowingView } from './components/ShadowingView';
import { PhrasebookView } from './components/PhrasebookView';
import { LastOrderView } from './components/LastOrderView';
import { ProgressView } from './components/ProgressView';
import type { ShadowingAttemptRecord } from './data/shadowing';
import type {
  AppTab,
  LanguageCode,
  ManualAudioMeta,
  PhraseEntry,
  VoiceId,
  VoiceProfile,
} from './types/language';

const STORAGE_PHRASES = 'parlour_phrases_v1';
const STORAGE_PHRASAL_MASTERED = 'parlour_phrasal_mastered_v1';
const STORAGE_PHONEME_MASTERED = 'parlour_phoneme_mastered_v1';
const STORAGE_SHADOWING_HISTORY = 'parlour_shadowing_history_v1';
const STORAGE_EAR_TRAINER_STATS = 'parlour_ear_trainer_stats_v1';

function readStoredIdArray(storageKey: string): string[] {
  const loaded = readStored<unknown>(storageKey, []);
  return Array.isArray(loaded)
    ? loaded.filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
    : [];
}

function readStoredShadowingHistory(): ShadowingAttemptRecord[] {
  const loaded = readStored<unknown>(STORAGE_SHADOWING_HISTORY, []);
  return Array.isArray(loaded) ? (loaded as ShadowingAttemptRecord[]).slice(0, 80) : [];
}

const ALLOWED_LANGS = new Set<string>(['en', 'es']);

function readStored<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function readStoredLanguageRecords<T extends { language: string }>(key: string, fallback: T[]): T[] {
  const loaded = readStored<T[]>(key, fallback);
  if (!Array.isArray(loaded)) return fallback;
  const normalized = loaded
    .map((item) => (item.language === 'bi' ? { ...item, language: 'en' } : item))
    .filter((item) => ALLOWED_LANGS.has(item.language));
  return normalized.length > 0 ? normalized : fallback;
}

export default function App() {
  const { user, authReady, authBusy, authError, clearAuthError, signIn, signOut } = useFirebase();
  const {
    preference: themePreference,
    resolvedTheme,
    systemPrefersDark,
    setPreference: setThemePreference,
  } = useTheme();
  const [fatalCloudError, setFatalCloudError] = useState<Error | null>(null);

  if (fatalCloudError) {
    throw fatalCloudError;
  }

  const [initialRoute] = useState<ParsedAppRoute>(() =>
    parseAppHash(typeof window !== 'undefined' ? window.location.hash : ''),
  );
  const [activeTab, setActiveTab] = useState<AppTab>(initialRoute.tab);
  const [focusedPhonemeId, setFocusedPhonemeId] = useState<string | null>(
    initialRoute.phonemeId ?? null,
  );
  const [phoneticsRequestedMode, setPhoneticsRequestedMode] = useState<
    'chart' | 'ear-trainer' | null
  >(initialRoute.tab === 'phonetics' ? (initialRoute.phoneticsMode ?? 'chart') : null);
  const [focusedEarTargetId, setFocusedEarTargetId] = useState<string | null>(
    initialRoute.earTargetId ?? null,
  );
  const [focusedShadowingDrillId, setFocusedShadowingDrillId] = useState<string | null>(
    initialRoute.shadowingDrillId ?? null,
  );
  const [focusedPhrasalId, setFocusedPhrasalId] = useState<string | null>(
    initialRoute.phrasalId ?? null,
  );
  const [phrasebookRequestedSection, setPhrasebookRequestedSection] = useState<
    'catalog' | 'saved' | null
  >(initialRoute.tab === 'phrasebook' ? (initialRoute.phrasebookSection ?? 'catalog') : null);
  const lastSyncedHashRef = useRef<string>(
    typeof window !== 'undefined' ? window.location.hash : '',
  );

  const [shadowingHistory, setShadowingHistory] = useState<ShadowingAttemptRecord[]>(() =>
    readStoredShadowingHistory(),
  );
  const [masteredPhrasalIds, setMasteredPhrasalIds] = useState<string[]>(() =>
    readStoredIdArray(STORAGE_PHRASAL_MASTERED),
  );
  const [masteredPhonemeIds, setMasteredPhonemeIds] = useState<string[]>(() =>
    readStoredIdArray(STORAGE_PHONEME_MASTERED),
  );
  const [earTrainerStats, setEarTrainerStats] = useState<EarTrainerLifetimeStats>(() =>
    loadEarTrainerLifetimeStats(),
  );

  const [sharedAudioIndex, setSharedAudioIndex] = useState<Record<string, ManualAudioMeta>>({});
  const [sharedPhrasalVerbs, setSharedPhrasalVerbs] = useState<PhrasalVerbEntry[]>([]);
  const allCatalogPhrasalVerbs = useMemo(
    () => mergePhrasalVerbCatalog(sharedPhrasalVerbs, PHRASAL_VERBS),
    [sharedPhrasalVerbs],
  );

  const [localManualAudioIndex, setLocalManualAudioIndex] = useState<
    Record<string, ManualAudioMeta>
  >({});

  const manualAudioIndex = useMemo(
    () =>
      mergeAudioMetaIndexes(sharedAudioIndex, localManualAudioIndex, BUNDLED_PHRASAL_AUDIO_INDEX),
    [sharedAudioIndex, localManualAudioIndex],
  );

  const [audioError, setAudioError] = useState<string | null>(null);
  const [playingAudioId, setPlayingAudioId] = useState<string | null>(null);

  // Persistent personal phrases
  const [phrases, setPhrases] = useState<PhraseEntry[]>(() =>
    readStoredLanguageRecords<PhraseEntry>(STORAGE_PHRASES, SEED_PHRASES),
  );

  const audioEngineRef = useRef<LiveAudioEngine | null>(null);
  const bundledAudioCacheRef = useRef<Map<string, Blob>>(new Map());

  useEffect(() => {
    void listManualAudioMetadata().then((loaded) => {
      setLocalManualAudioIndex(loaded);
    });
  }, []);

  // Subscribe to public official audio metadata and shared phrasal verbs
  // for ALL visitors (signed in or guest) once Firebase auth initializes.
  useEffect(() => {
    if (!authReady) return;
    let active = true;
    const onSharedError = (err: Error) => {
      console.warn('No se pudo sincronizar el catálogo oficial de audios:', err.message);
    };

    const unsubs = [
      subscribeSharedAudioMeta((index) => {
        if (active) {
          setSharedAudioIndex(index);
        }
      }, onSharedError),
      subscribeSharedPhrasalVerbs((items) => {
        if (active) setSharedPhrasalVerbs(items);
      }, onSharedError),
    ];

    return () => {
      active = false;
      for (const unsub of unsubs) {
        unsub();
      }
    };
  }, [authReady]);

  const getAudioEngine = useCallback(() => {
    if (!audioEngineRef.current) {
      audioEngineRef.current = new LiveAudioEngine();
    }
    return audioEngineRef.current;
  }, []);

  const localPhrasesRef = useRef(phrases);
  localPhrasesRef.current = phrases;
  const localMasteredRef = useRef(masteredPhrasalIds);
  localMasteredRef.current = masteredPhrasalIds;
  const localMasteredPhonemesRef = useRef(masteredPhonemeIds);
  localMasteredPhonemesRef.current = masteredPhonemeIds;
  const localEarStatsRef = useRef(earTrainerStats);
  localEarStatsRef.current = earTrainerStats;
  const localShadowingRef = useRef(shadowingHistory);
  localShadowingRef.current = shadowingHistory;

  // Sync localStorage only when signed out (guest mode)
  useEffect(() => {
    if (user) return;
    try {
      window.localStorage.setItem(STORAGE_PHRASES, JSON.stringify(phrases));
    } catch {
      // ignore storage quota errors
    }
  }, [phrases, user]);

  useEffect(() => {
    if (user) return;
    try {
      window.localStorage.setItem(STORAGE_PHRASAL_MASTERED, JSON.stringify(masteredPhrasalIds));
    } catch {
      // ignore storage quota errors
    }
  }, [masteredPhrasalIds, user]);

  useEffect(() => {
    if (user) return;
    try {
      window.localStorage.setItem(STORAGE_PHONEME_MASTERED, JSON.stringify(masteredPhonemeIds));
    } catch {
      // ignore storage quota errors
    }
  }, [masteredPhonemeIds, user]);

  useEffect(() => {
    if (user) return;
    saveEarTrainerLifetimeStats(earTrainerStats);
  }, [earTrainerStats, user]);

  useEffect(() => {
    if (user) return;
    try {
      window.localStorage.setItem(STORAGE_SHADOWING_HISTORY, JSON.stringify(shadowingHistory));
    } catch {
      // ignore storage quota errors
    }
  }, [shadowingHistory, user]);

  // Real-time Firestore cloud sync for personal phrases, mastered phrasal verbs,
  // mastered IPA phonemes, Ear Trainer stats, and Shadowing history when authenticated
  const prevUidRef = useRef<string | null>(null);
  useEffect(() => {
    if (!authReady) return;

    if (!user) {
      if (prevUidRef.current) {
        prevUidRef.current = null;
        setPhrases(readStoredLanguageRecords<PhraseEntry>(STORAGE_PHRASES, SEED_PHRASES));
        setMasteredPhrasalIds([]);
        setMasteredPhonemeIds([]);
        setEarTrainerStats(createEmptyLifetimeStats());
        setShadowingHistory([]);
        try {
          window.localStorage.removeItem(STORAGE_PHRASAL_MASTERED);
          window.localStorage.removeItem(STORAGE_PHONEME_MASTERED);
          window.localStorage.removeItem(STORAGE_EAR_TRAINER_STATS);
          window.localStorage.removeItem(STORAGE_SHADOWING_HISTORY);
        } catch {
          // ignore storage errors
        }
      }
      return;
    }

    prevUidRef.current = user.uid;
    let active = true;
    const unsubs: (() => void)[] = [];
    let didMigrateMastery = false;
    let didMigratePhonemes = false;
    let didMigrateEarStats = false;
    let didMigrateShadowing = false;

    const connectCloudAccount = async () => {
      try {
        const { isNewProfile } = await ensureUserProfile(user.uid, {
          displayName: user.displayName || user.email?.split('@')[0] || 'Estudiante',
          preferredLanguage: 'en',
          preferredLevel: 'B1',
          preferredCorrectionMode: 'gentle',
        });

        if (!active) return;

        if (isNewProfile) {
          await seedNewUserCloudData(user.uid, {
            phrases: localPhrasesRef.current,
            sessions: [],
            customScenarios: [],
          });
        }

        if (!active) return;

        const onCloudError = (err: Error) => {
          if (active) setFatalCloudError(err);
        };

        unsubs.push(
          subscribeUserPhrases(
            user.uid,
            (nextPhrases) => {
              if (active) setPhrases(nextPhrases);
            },
            onCloudError,
          ),
        );

        unsubs.push(
          subscribeUserPhrasalMastery(
            user.uid,
            (cloudMasteredIds) => {
              if (!active) return;
              if (!didMigrateMastery) {
                didMigrateMastery = true;
                const plan = mergeMasteredPhrasalIds(cloudMasteredIds, localMasteredRef.current);
                setMasteredPhrasalIds(plan.merged);
                try {
                  window.localStorage.setItem(STORAGE_PHRASAL_MASTERED, JSON.stringify(plan.merged));
                } catch {
                  // ignore storage quota
                }
                if (plan.missingInCloud.length > 0) {
                  void (async () => {
                    for (const id of plan.missingInCloud) {
                      if (!active) break;
                      await setCloudPhrasalMastery(user.uid, id, true);
                    }
                  })().catch(onCloudError);
                }
                return;
              }
              setMasteredPhrasalIds(cloudMasteredIds);
              try {
                window.localStorage.setItem(
                  STORAGE_PHRASAL_MASTERED,
                  JSON.stringify(cloudMasteredIds),
                );
              } catch {
                // ignore storage quota
              }
            },
            onCloudError,
          ),
        );

        unsubs.push(
          subscribeUserShadowingAttempts(
            user.uid,
            (cloudAttempts) => {
              if (!active) return;
              if (!didMigrateShadowing) {
                didMigrateShadowing = true;
                const plan = mergeShadowingHistory(cloudAttempts, localShadowingRef.current, 80);
                setShadowingHistory(plan.merged);
                try {
                  window.localStorage.setItem(
                    STORAGE_SHADOWING_HISTORY,
                    JSON.stringify(plan.merged),
                  );
                } catch {
                  // ignore storage quota
                }
                if (plan.missingInCloud.length > 0) {
                  void (async () => {
                    for (const attempt of plan.missingInCloud) {
                      if (!active) break;
                      await saveCloudShadowingAttempt(user.uid, attempt);
                    }
                  })().catch(onCloudError);
                }
                return;
              }
              setShadowingHistory(cloudAttempts);
              try {
                window.localStorage.setItem(
                  STORAGE_SHADOWING_HISTORY,
                  JSON.stringify(cloudAttempts),
                );
              } catch {
                // ignore storage quota
              }
            },
            onCloudError,
          ),
        );

        unsubs.push(
          subscribeUserPhonemeMastery(
            user.uid,
            (cloudPhonemeIds) => {
              if (!active) return;
              if (!didMigratePhonemes) {
                didMigratePhonemes = true;
                const plan = mergeMasteredPhonemeIds(
                  cloudPhonemeIds,
                  localMasteredPhonemesRef.current,
                );
                setMasteredPhonemeIds(plan.merged);
                try {
                  window.localStorage.setItem(
                    STORAGE_PHONEME_MASTERED,
                    JSON.stringify(plan.merged),
                  );
                } catch {
                  // ignore storage quota
                }
                if (plan.missingInCloud.length > 0) {
                  void (async () => {
                    for (const id of plan.missingInCloud) {
                      if (!active) break;
                      await setCloudPhonemeMastery(user.uid, id, true);
                    }
                  })().catch(onCloudError);
                }
                return;
              }
              setMasteredPhonemeIds(cloudPhonemeIds);
              try {
                window.localStorage.setItem(
                  STORAGE_PHONEME_MASTERED,
                  JSON.stringify(cloudPhonemeIds),
                );
              } catch {
                // ignore storage quota
              }
            },
            onCloudError,
          ),
        );

        unsubs.push(
          subscribeUserEarTrainerStats(
            user.uid,
            (cloudStats) => {
              if (!active) return;
              if (!didMigrateEarStats) {
                didMigrateEarStats = true;
                const plan = mergeEarTrainerLifetimeStats(cloudStats, localEarStatsRef.current);
                setEarTrainerStats(plan.merged);
                saveEarTrainerLifetimeStats(plan.merged);
                if (plan.needsCloudUpload) {
                  void saveCloudEarTrainerStats(user.uid, plan.merged).catch(onCloudError);
                }
                return;
              }
              const resolved = cloudStats ?? createEmptyLifetimeStats();
              setEarTrainerStats(resolved);
              saveEarTrainerLifetimeStats(resolved);
            },
            onCloudError,
          ),
        );
      } catch (err) {
        if (active) {
          setFatalCloudError(err instanceof Error ? err : new Error(String(err)));
        }
      }
    };

    void connectCloudAccount();

    return () => {
      active = false;
      for (const unsub of unsubs) {
        unsub();
      }
    };
  }, [authReady, user]);

  // Cleanup audio engine on unmount
  useEffect(() => {
    return () => {
      audioEngineRef.current?.dispose();
    };
  }, []);

  const handlePlayTts = useCallback(
    async (
      playId: string,
      text: string,
      langCode: LanguageCode,
      slow: boolean,
      options?: {
        voiceName?: VoiceId;
        voiceProfile?: VoiceProfile;
        mode?: TtsMode;
        style?: string;
        slotKey?: string;
      },
    ) => {
      const targetVoiceId =
        options?.voiceProfile?.id ?? options?.voiceName ?? 'Kore';
      const voiceProfile =
        options?.voiceProfile ??
        (VOICE_BY_ID as Record<string, VoiceProfile>)[targetVoiceId] ??
        VOICE_BY_ID.Kore;
      const ttsMode: TtsMode = options?.mode ?? 'conversation';
      const style = options?.style ?? voiceProfile.stylePrompt;
      const effectiveAccent =
        langCode === 'es'
          ? voiceProfile.language === 'es'
            ? voiceProfile.accent
            : 'es-MX'
          : 'en-US';
      const cacheVoiceTag = `${voiceProfile.apiVoiceName}-${effectiveAccent}-${voiceProfile.id}`;
      const cacheKey = buildTtsCacheKey(cacheVoiceTag, text, ttsMode);
      const locale = resolveSpeechLocale(langCode, effectiveAccent);
      setPlayingAudioId(playId);
      setAudioError(null);

      // Unlock Web Audio and warm up speechSynthesis voices synchronously inside user tap
      const engine = getAudioEngine();
      engine.unlockPlayback();
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.getVoices();
      }

      try {
        // 1. Highest priority: local browser MP3/WAV clip in IndexedDB (0 latency, 0 quota)
        if (options?.slotKey) {
          const localClip = await getManualAudioClipForPlayback(options.slotKey, voiceProfile.id);
          if (localClip?.blob) {
            await engine.playAudioBlob(localClip.blob, slow ? 0.8 : 1.0);
            return;
          }

          // 1b. Second priority: official published cloud clip from Firestore
          const cloudMeta = resolveManualClipMeta(sharedAudioIndex, options.slotKey, voiceProfile.id);
          if (cloudMeta?.cloudDocId) {
            const cloudBlob = await fetchSharedAudioBlob(cloudMeta.cloudDocId, cloudMeta.updatedAt);
            if (cloudBlob) {
              await engine.playAudioBlob(cloudBlob, slow ? 0.8 : 1.0);
              return;
            }
          }

          // 1c. Third priority: pre-bundled official Kore US audio served from /audio/*
          const bundledMeta = resolveManualClipMeta(
            BUNDLED_PHRASAL_AUDIO_INDEX,
            options.slotKey,
            voiceProfile.id,
          );
          if (bundledMeta?.staticUrl) {
            let staticBlob = bundledAudioCacheRef.current.get(bundledMeta.staticUrl) ?? null;
            if (!staticBlob) {
              const staticRes = await fetch(bundledMeta.staticUrl);
              const staticContentType = (staticRes.headers.get('content-type') || '').toLowerCase();
              if (staticRes.ok && !staticContentType.includes('text/html')) {
                staticBlob = await staticRes.blob();
                bundledAudioCacheRef.current.set(bundledMeta.staticUrl, staticBlob);
              }
            }
            if (staticBlob) {
              await engine.playAudioBlob(staticBlob, slow ? 0.8 : 1.0);
              return;
            }
          }
        }

        // 2. If voice profile uses device voice directly, speak without calling API
        if (voiceProfile.engineMode === 'manual-device') {
          await engine.speakWithBrowserVoice(
            text,
            locale,
            slow ? 0.78 : 0.98,
            voiceProfile.tone,
            voiceProfile.deviceVoiceName,
          );
          return;
        }

        // 3. Hybrid mode: check persistent IndexedDB TTS cache first
        const cached = await getCachedTtsClip(cacheKey);
        if (cached) {
          await engine.playAudioBase64(cached.audioBase64, cached.mimeType, slow ? 0.8 : 1.0);
          return;
        }

        // 4. If AI voice temporary limit was reached, speak immediately with device voice
        if (isTtsInCooldown()) {
          await engine.speakWithBrowserVoice(
            text,
            locale,
            slow ? 0.78 : 0.98,
            voiceProfile.tone,
            voiceProfile.deviceVoiceName,
          );
          return;
        }

        // 5. Request neural TTS for custom sentences / uncovered comparisons
        const res = await fetch('/api/tts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text,
            voiceName: voiceProfile.id,
            geminiVoice: voiceProfile.apiVoiceName,
            accent: effectiveAccent,
            language: langCode,
            slow,
            mode: ttsMode,
            style,
          }),
        });
        const data = (await res.json()) as {
          audioBase64?: string;
          mimeType?: string;
          error?: string;
          code?: string;
          rawHint?: string;
        };

        if (res.ok && data.audioBase64) {
          const clip = {
            audioBase64: data.audioBase64,
            mimeType: data.mimeType || 'audio/wav',
          };
          void saveCachedTtsClip(cacheKey, clip);
          await engine.playAudioBase64(clip.audioBase64, clip.mimeType, slow ? 0.8 : 1.0);
          return;
        }

        // 6. Quota limit or transient error -> brief 60-90s cooldown and fall back cleanly to device voice
        if (isTtsQuotaOrUnavailable(res.status, data.rawHint || data.error, data.code)) {
          if (res.status === 429 || data.code === 'TTS_QUOTA_EXCEEDED') {
            const retryMs = Math.min(90_000, parseRetryAfterMs(data.rawHint || data.error, 60_000));
            setTtsCooldownUntil(Date.now() + retryMs);
          }
          await engine.speakWithBrowserVoice(
            text,
            locale,
            slow ? 0.78 : 0.98,
            voiceProfile.tone,
            voiceProfile.deviceVoiceName,
          );
          return;
        }

        throw new Error(data.error || 'No se pudo generar el audio de pronunciación.');
      } catch (err) {
        // Final safety net: try device voice if network failed before reporting an error
        try {
          await engine.speakWithBrowserVoice(
            text,
            locale,
            slow ? 0.78 : 0.98,
            voiceProfile.tone,
            voiceProfile.deviceVoiceName,
          );
        } catch {
          setAudioError(err instanceof Error ? err.message : 'No se pudo reproducir el audio.');
        }
      } finally {
        setPlayingAudioId((current) => (current === playId ? null : current));
      }
    },
    [getAudioEngine, sharedAudioIndex],
  );

  const persistPhraseUpsert = useCallback(
    (input: {
      language: LanguageCode;
      term: string;
      translation: string;
      phonetic?: string;
      example: string;
      contextTitle: string;
    }) => {
      if (user) {
        const normalizedTerm = input.term.trim().toLowerCase();
        const existing = phrases.find(
          (p) => p.language === input.language && p.term.trim().toLowerCase() === normalizedTerm,
        );
        if (existing) {
          const updated: PhraseEntry = {
            ...existing,
            translation: input.translation.trim(),
            phonetic: input.phonetic?.trim() || existing.phonetic,
            example: input.example.trim() || existing.example,
            contextTitle: input.contextTitle,
            savedAt: new Date().toISOString(),
          };
          void updateCloudPhraseDetails(user.uid, updated).catch((err) => {
            setFatalCloudError(err instanceof Error ? err : new Error(String(err)));
          });
        } else {
          const created: PhraseEntry = {
            id: `phrase-${Date.now()}`,
            language: input.language,
            term: input.term.trim(),
            translation: input.translation.trim(),
            phonetic: input.phonetic?.trim() || undefined,
            example: input.example.trim() || input.term.trim(),
            contextTitle: input.contextTitle,
            mastered: false,
            savedAt: new Date().toISOString(),
          };
          void createCloudPhrase(user.uid, created).catch((err) => {
            setFatalCloudError(err instanceof Error ? err : new Error(String(err)));
          });
        }
        return;
      }

      setPhrases((prev) => upsertPhrase(prev, input));
    },
    [phrases, user],
  );

  const handleAddCustomPhrase = useCallback(
    (input: {
      language: LanguageCode;
      term: string;
      translation: string;
      phonetic?: string;
      example: string;
    }) => {
      persistPhraseUpsert({
        ...input,
        contextTitle: 'Agregada manualmente',
      });
    },
    [persistPhraseUpsert],
  );

  const handleTogglePhraseMastered = useCallback(
    (id: string) => {
      if (user) {
        const target = phrases.find((p) => p.id === id);
        if (!target) return;
        void toggleCloudPhraseMastery(user.uid, id, !target.mastered).catch((err) => {
          setFatalCloudError(err instanceof Error ? err : new Error(String(err)));
        });
        return;
      }
      setPhrases((prev) => togglePhraseMastery(prev, id));
    },
    [phrases, user],
  );

  const handleDeletePhrase = useCallback(
    (id: string) => {
      if (user) {
        void deleteCloudPhrase(user.uid, id).catch((err) => {
          setFatalCloudError(err instanceof Error ? err : new Error(String(err)));
        });
        return;
      }
      setPhrases((prev) => prev.filter((item) => item.id !== id));
    },
    [user],
  );

  const handleToggleCatalogMastered = useCallback(
    (phrasalId: string) => {
      const nextMastered = !masteredPhrasalIds.includes(phrasalId);
      setMasteredPhrasalIds((prev) => toggleIdInList(prev, phrasalId));
      if (user) {
        void setCloudPhrasalMastery(user.uid, phrasalId, nextMastered).catch((err) => {
          setFatalCloudError(err instanceof Error ? err : new Error(String(err)));
        });
      }
    },
    [masteredPhrasalIds, user],
  );

  const handleTogglePhonemeMastered = useCallback(
    (phonemeId: string) => {
      const nextMastered = !masteredPhonemeIds.includes(phonemeId);
      setMasteredPhonemeIds((prev) => toggleIdInList(prev, phonemeId));
      if (user) {
        void setCloudPhonemeMastery(user.uid, phonemeId, nextMastered).catch((err) => {
          setFatalCloudError(err instanceof Error ? err : new Error(String(err)));
        });
      }
    },
    [masteredPhonemeIds, user],
  );

  const handleUpdateEarTrainerStats = useCallback(
    (nextStats: EarTrainerLifetimeStats) => {
      setEarTrainerStats(nextStats);
      saveEarTrainerLifetimeStats(nextStats);
      if (user) {
        void saveCloudEarTrainerStats(user.uid, nextStats).catch((err) => {
          setFatalCloudError(err instanceof Error ? err : new Error(String(err)));
        });
      }
    },
    [user],
  );

  const handleRecordShadowingAttempt = useCallback(
    (record: ShadowingAttemptRecord) => {
      setShadowingHistory((prev) => {
        const next = [record, ...prev.filter((item) => item.id !== record.id)].slice(0, 80);
        try {
          window.localStorage.setItem(STORAGE_SHADOWING_HISTORY, JSON.stringify(next));
        } catch {
          // ignore storage quota
        }
        return next;
      });
      if (user) {
        void saveCloudShadowingAttempt(user.uid, record).catch((err) => {
          setFatalCloudError(err instanceof Error ? err : new Error(String(err)));
        });
      }
    },
    [user],
  );

  const scrollTopSmooth = () => {
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const syncHash = useCallback((nextHash: string, push = false) => {
    if (typeof window === 'undefined') return;
    if (window.location.hash === nextHash) {
      lastSyncedHashRef.current = nextHash;
      return;
    }
    lastSyncedHashRef.current = nextHash;
    if (push) {
      window.history.pushState(null, '', nextHash);
    } else {
      window.history.replaceState(null, '', nextHash);
    }
  }, []);

  const applyParsedRoute = useCallback((route: ParsedAppRoute) => {
    setActiveTab(route.tab);
    if (route.tab === 'phonetics') {
      setPhoneticsRequestedMode(route.phoneticsMode ?? 'chart');
      setFocusedPhonemeId(route.phonemeId ?? null);
      setFocusedEarTargetId(route.earTargetId ?? null);
    } else if (route.tab === 'shadowing') {
      setFocusedShadowingDrillId(route.shadowingDrillId ?? null);
    } else if (route.tab === 'phrasebook') {
      setPhrasebookRequestedSection(route.phrasebookSection ?? 'catalog');
      setFocusedPhrasalId(route.phrasalId ?? null);
    }
  }, []);

  // Listen for browser Back/Forward or manual URL hash edits
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleHashOrPop = () => {
      const currentHash = window.location.hash;
      if (currentHash === lastSyncedHashRef.current) return;
      lastSyncedHashRef.current = currentHash;
      applyParsedRoute(parseAppHash(currentHash));
    };
    window.addEventListener('hashchange', handleHashOrPop);
    window.addEventListener('popstate', handleHashOrPop);
    return () => {
      window.removeEventListener('hashchange', handleHashOrPop);
      window.removeEventListener('popstate', handleHashOrPop);
    };
  }, [applyParsedRoute]);

  useEffect(() => {
    if (activeTab === 'progress') {
      syncHash('#progress');
    } else if (activeTab === 'game') {
      syncHash('#game');
    }
  }, [activeTab, syncHash]);

  const handleSelectTab = useCallback(
    (nextTab: AppTab) => {
      setActiveTab(nextTab);
      if (nextTab === 'progress') {
        syncHash('#progress', true);
      } else if (nextTab === 'game') {
        syncHash('#game', true);
      } else if (nextTab === 'phonetics') {
        syncHash(buildAppHash({ tab: 'phonetics', phoneticsMode: 'chart' }), true);
      } else if (nextTab === 'shadowing') {
        syncHash(buildAppHash({ tab: 'shadowing' }), true);
      } else if (nextTab === 'phrasebook') {
        syncHash(buildAppHash({ tab: 'phrasebook', phrasebookSection: 'catalog' }), true);
      }
    },
    [syncHash],
  );

  const handleOpenPhonemeInPhonetics = useCallback((phonemeId: string) => {
    setPhoneticsRequestedMode('chart');
    setFocusedPhonemeId(phonemeId);
    setActiveTab('phonetics');
    scrollTopSmooth();
  }, []);

  const handleOpenEarPairFromProgress = useCallback((pairOrPhonemeId: string) => {
    setPhoneticsRequestedMode('ear-trainer');
    setFocusedEarTargetId(pairOrPhonemeId);
    setActiveTab('phonetics');
    scrollTopSmooth();
  }, []);

  const handleOpenShadowingDrillFromProgress = useCallback((drillId: string) => {
    setFocusedShadowingDrillId(drillId);
    setActiveTab('shadowing');
    scrollTopSmooth();
  }, []);

  const handleOpenPhrasalFromProgress = useCallback((phrasalId: string) => {
    setFocusedPhrasalId(phrasalId);
    setActiveTab('phrasebook');
    scrollTopSmooth();
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAF7] text-[#191C1B]">
      <TopNav
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        themePreference={themePreference}
        resolvedTheme={resolvedTheme}
        systemPrefersDark={systemPrefersDark}
        onSelectTheme={setThemePreference}
        user={user}
        authReady={authReady}
        authBusy={authBusy}
        onSignIn={() => void signIn()}
        onSignOut={() => void signOut()}
      />

      {(authError || audioError) && (
        <div
          role="alert"
          className="max-w-[1360px] w-full mx-auto px-4 sm:px-6 pt-4"
        >
          <div className="px-4 py-3 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#991B1B] flex items-center justify-between gap-3">
            <span className="inline-flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{authError || audioError}</span>
            </span>
            <button
              type="button"
              onClick={() => {
                if (authError) clearAuthError();
                else setAudioError(null);
              }}
              aria-label="Cerrar aviso"
              className="p-1 text-[#991B1B] hover:text-[#7F1D1D]"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      <main className="flex-1">
        {activeTab === 'phonetics' && (
          <PhoneticsView
            playingAudioId={playingAudioId}
            selectedVoice="Kore"
            manualAudioIndex={manualAudioIndex}
            masteredPhonemeIds={masteredPhonemeIds}
            onTogglePhonemeMastered={handleTogglePhonemeMastered}
            earLifetimeStats={earTrainerStats}
            onUpdateEarLifetimeStats={handleUpdateEarTrainerStats}
            onPlayAudio={(id, text, slow, slotKey) => {
              void handlePlayTts(id, text, 'en', slow, {
                voiceName: 'Kore',
                voiceProfile: VOICE_BY_ID.Kore,
                mode: 'phonetics',
                slotKey,
              });
            }}
            focusedPhonemeId={focusedPhonemeId}
            onClearFocusedPhoneme={() => setFocusedPhonemeId(null)}
            requestedMode={phoneticsRequestedMode}
            onClearRequestedMode={() => setPhoneticsRequestedMode(null)}
            focusedEarTargetId={focusedEarTargetId}
            onClearFocusedEarTarget={() => setFocusedEarTargetId(null)}
            onOpenShadowing={() => handleSelectTab('shadowing')}
            onSyncHash={syncHash}
          />
        )}

        {activeTab === 'shadowing' && (
          <ShadowingView
            phrasalVerbs={allCatalogPhrasalVerbs}
            playingAudioId={playingAudioId}
            history={shadowingHistory}
            onPlayAudio={(id, text, slow, slotKey) => {
              void handlePlayTts(id, text, 'en', slow, {
                voiceName: 'Kore',
                voiceProfile: VOICE_BY_ID.Kore,
                mode: 'conversation',
                style: VOICE_BY_ID.Kore.stylePrompt,
                slotKey,
              });
            }}
            onRecordAttempt={handleRecordShadowingAttempt}
            onOpenPhonemeInPhonetics={handleOpenPhonemeInPhonetics}
            focusedDrillId={focusedShadowingDrillId}
            onClearFocusedDrill={() => setFocusedShadowingDrillId(null)}
            onSyncHash={syncHash}
          />
        )}

        {activeTab === 'phrasebook' && (
          <PhrasebookView
            phrases={phrases}
            sharedPhrasalVerbs={sharedPhrasalVerbs}
            masteredPhrasalIds={masteredPhrasalIds}
            activeLanguage="en"
            playingAudioId={playingAudioId}
            isSignedIn={Boolean(user)}
            onPlayAudio={(id, text, lang, slow, overrideVoice, slotKey) => {
              const targetVoice = overrideVoice ?? 'Kore';
              const targetProfile =
                (VOICE_BY_ID as Record<string, VoiceProfile>)[targetVoice] ?? VOICE_BY_ID.Kore;
              void handlePlayTts(id, text, lang, slow, {
                voiceName: targetVoice,
                voiceProfile: targetProfile,
                mode: 'conversation',
                style: targetProfile.stylePrompt,
                slotKey,
              });
            }}
            onToggleCatalogMastered={handleToggleCatalogMastered}
            onToggleMastered={handleTogglePhraseMastered}
            onDeletePhrase={handleDeletePhrase}
            onAddPhrase={handleAddCustomPhrase}
            focusedPhrasalId={focusedPhrasalId}
            onClearFocusedPhrasal={() => setFocusedPhrasalId(null)}
            requestedSection={phrasebookRequestedSection}
            onClearRequestedSection={() => setPhrasebookRequestedSection(null)}
            onSyncHash={syncHash}
          />
        )}

        {activeTab === 'game' && (
          <LastOrderView
            playingAudioId={playingAudioId}
            onPlayAudio={(id, text, slow) => {
              void handlePlayTts(id, text, 'en', slow, {
                voiceName: 'Kore',
                voiceProfile: VOICE_BY_ID.Kore,
                mode: 'conversation',
                style: VOICE_BY_ID.Kore.stylePrompt,
              });
            }}
          />
        )}

        {activeTab === 'progress' && (
          <ProgressView
            phrases={phrases}
            phrasalVerbs={allCatalogPhrasalVerbs}
            masteredPhrasalIds={masteredPhrasalIds}
            masteredPhonemeIds={masteredPhonemeIds}
            earTrainerStats={earTrainerStats}
            shadowingHistory={shadowingHistory}
            onNavigateTab={handleSelectTab}
            onInspectPhoneme={handleOpenPhonemeInPhonetics}
            onPracticeEarPair={handleOpenEarPairFromProgress}
            onPracticeShadowingDrill={handleOpenShadowingDrillFromProgress}
            onReviewPhrasalVerb={handleOpenPhrasalFromProgress}
            user={user}
            authBusy={authBusy}
            onSignIn={() => void signIn()}
          />
        )}
      </main>

      <footer className="border-t border-[#DCE5DA] bg-[#F8FAF7]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-2 text-xs text-[#414941]">
          <span>Parlour · Práctica gratuita de inglés americano</span>
          <button
            type="button"
            onClick={() => {
              handleSelectTab('progress');
              window.setTimeout(() => {
                document
                  .getElementById('apoyar-proyecto')
                  ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
              }, 80);
            }}
            className="text-xs font-medium text-[#003E1C] hover:underline underline-offset-4 whitespace-nowrap transition-colors"
          >
            Apoyar el proyecto
          </button>
        </div>
      </footer>

      <OfflineIndicator />
    </div>
  );
}
