import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Timestamp,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import { SCENARIOS } from '../data/curriculum';
import {
  ANY_VOICE_SCOPE,
  base64ToBlob,
  blobToBase64,
  buildManualAudioRecordKey,
  deleteCachedSharedCloudBlob,
  getCachedSharedCloudBlob,
  MAX_SHARED_CLOUD_AUDIO_BYTES,
  MAX_SHARED_CLOUD_BASE64_LENGTH,
  probeAudioFileDuration,
  saveCachedSharedCloudBlob,
  toCloudClipDocId,
  validateSharedCloudAudioFile,
} from '../utils/manualAudioStore';
import type {
  PhrasalVerbCategory,
  PhrasalVerbEntry,
  PhrasalVerbStructure,
} from '../data/phrasalVerbs';
import type { ShadowingAttemptRecord } from '../data/shadowing';
import type { EarTrainerLifetimeStats } from '../utils/earTrainerLogic';
import type {
  CefrLevel,
  CorrectionMode,
  GeminiPrebuiltVoice,
  LanguageCode,
  ManualAudioCategory,
  ManualAudioMeta,
  PhraseEntry,
  PracticeSessionRecord,
  Scenario,
  VoiceAccent,
  VoiceEngineMode,
  VoiceProfile,
} from '../types/language';

// Constants synchronized verbatim with firebase-blueprint.json
export const BLUEPRINT_LIMITS = {
  idPattern: /^[a-zA-Z0-9_-]+$/,
  idMaxLength: 128,
  displayNameMaxLength: 120,
  termMaxLength: 300,
  translationMaxLength: 300,
  phoneticMaxLength: 300,
  exampleMaxLength: 500,
  contextTitleMaxLength: 120,
  savedAtMaxLength: 40,
  scenarioTitleMaxLength: 120,
  reviewSummaryMaxLength: 1000,
  takeawaysMaxCount: 8,
  takeawayFieldMaxLength: 300,
  summaryMaxLength: 600,
  settingPromptMaxLength: 600,
  partnerPersonaMaxLength: 80,
  imageUrlMaxLength: 300,
  goalLabelsMaxCount: 6,
  goalLabelMaxLength: 160,
  recordKeyMaxLength: 240,
  slotKeyMaxLength: 160,
  voiceScopeMaxLength: 80,
  audioLabelMaxLength: 160,
  fileNameMaxLength: 160,
  mimeTypeMaxLength: 80,
  sharedAudioMaxBytes: MAX_SHARED_CLOUD_AUDIO_BYTES,
  sharedAudioMaxBase64Length: MAX_SHARED_CLOUD_BASE64_LENGTH,
  voiceLabelMaxLength: 120,
  voiceShortLabelMaxLength: 60,
  voiceDescriptionMaxLength: 200,
  voiceStylePromptMaxLength: 400,
  deviceVoiceNameMaxLength: 120,
  phrasalVerbMaxLength: 120,
  phrasalIpaMaxLength: 120,
  phrasalMeaningMaxLength: 240,
  phrasalExampleMaxLength: 400,
  phrasalTipMaxLength: 300,
  drillIdMaxLength: 128,
  drillTitleMaxLength: 160,
  shadowingTargetTextMaxLength: 500,
  recordedAtMaxLength: 40,
} as const;

const VALID_LANGUAGES = new Set<LanguageCode>(['en', 'es']);
const VALID_LEVELS = new Set<CefrLevel>(['A1', 'A2', 'B1', 'B2', 'C1']);
const VALID_CORRECTION_MODES = new Set<CorrectionMode>(['gentle', 'detailed', 'immersive']);
const VALID_CATEGORIES = new Set<Scenario['category']>(['Cotidiano', 'Viajes', 'Trabajo', 'Social']);
const VALID_AUDIO_CATEGORIES = new Set<ManualAudioCategory>([
  'phoneme-drill',
  'phoneme-word',
  'phoneme-pair',
  'scenario-opening',
  'scenario-line',
  'phrasal-verb',
  'phrasal-example',
]);
const VALID_GEMINI_VOICES = new Set<GeminiPrebuiltVoice>(['Kore', 'Puck', 'Charon', 'Fenrir', 'Zephyr']);
const VALID_VOICE_ACCENTS = new Set<VoiceAccent>(['en-US', 'en-GB', 'es-MX', 'es-ES']);
const VALID_VOICE_ENGINE_MODES = new Set<VoiceEngineMode>(['hybrid', 'manual-device', 'manual-only']);
const VALID_VOICE_TONES = new Set<'female' | 'male'>(['female', 'male']);
const VALID_PHRASAL_STRUCTURES = new Set<PhrasalVerbStructure>([
  'Separable',
  'Inseparable',
  '3 palabras',
]);

export function sanitizeDocId(raw: string, fallbackPrefix: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, BLUEPRINT_LIMITS.idMaxLength);
  if (cleaned.length > 0 && BLUEPRINT_LIMITS.idPattern.test(cleaned)) {
    return cleaned;
  }
  return `${fallbackPrefix}-${Date.now()}`;
}

function clampString(value: string, maxLength: number, fallback: string): string {
  const trimmed = (value || '').trim();
  if (!trimmed) return fallback.slice(0, maxLength);
  return trimmed.slice(0, maxLength);
}

function normalizeLanguage(code: string): LanguageCode {
  return VALID_LANGUAGES.has(code as LanguageCode) ? (code as LanguageCode) : 'en';
}

function normalizeLevel(level: string): CefrLevel {
  return VALID_LEVELS.has(level as CefrLevel) ? (level as CefrLevel) : 'B1';
}

function normalizeCorrectionMode(mode: string): CorrectionMode {
  return VALID_CORRECTION_MODES.has(mode as CorrectionMode) ? (mode as CorrectionMode) : 'gentle';
}

function normalizeCategory(category: string): Scenario['category'] {
  return VALID_CATEGORIES.has(category as Scenario['category'])
    ? (category as Scenario['category'])
    : 'Cotidiano';
}

export interface UserPreferencesDoc {
  displayName: string;
  preferredLanguage: LanguageCode;
  preferredLevel: CefrLevel;
  preferredCorrectionMode: CorrectionMode;
}

export function buildCustomScenarioFromCloud(
  id: string,
  data: {
    title: string;
    category: Scenario['category'];
    recommendedLevel: CefrLevel;
    estimatedMinutes: number;
    summary: string;
    settingPrompt: string;
    partnerPersona: string;
    imageUrl: string;
    goalLabels: string[];
  },
): Scenario {
  const title = data.title;
  const openingAll: Scenario['openingLines'] = {
    en: {
      text: `Hello! Glad we can talk about "${title}" today. Where would you like to start?`,
      translation: `¡Hola! Qué gusto poder hablar sobre "${title}" hoy. ¿Por dónde te gustaría empezar?`,
    },
    es: {
      text: `¡Hola! Encantado de hablar contigo sobre "${title}". ¿Por dónde te gustaría empezar?`,
      translation: `Hello! Glad to talk with you about "${title}". Where would you like to begin?`,
    },
  };

  return {
    id,
    title,
    category: normalizeCategory(data.category),
    recommendedLevel: normalizeLevel(data.recommendedLevel),
    estimatedMinutes: Math.max(1, Math.min(60, Math.round(data.estimatedMinutes || 6))),
    summary: data.summary,
    settingPrompt: data.settingPrompt,
    partnerPersona: data.partnerPersona,
    imageUrl: data.imageUrl || SCENARIOS[2].imageUrl,
    goals: (data.goalLabels ?? []).map((label, idx) => ({
      id: `${id}-g-${idx}`,
      label,
      keywords: label
        .toLowerCase()
        .split(/\s+/)
        .filter((w) => w.length > 3),
    })),
    openingLines: openingAll,
    isCustom: true,
  };
}

export function sanitizePhrasePayload(userId: string, phrase: PhraseEntry) {
  const payload: Record<string, unknown> = {
    userId,
    language: normalizeLanguage(phrase.language),
    term: clampString(phrase.term, BLUEPRINT_LIMITS.termMaxLength, 'Phrase'),
    translation: clampString(phrase.translation, BLUEPRINT_LIMITS.translationMaxLength, 'Traducción'),
    example: clampString(phrase.example || phrase.term, BLUEPRINT_LIMITS.exampleMaxLength, 'Ejemplo'),
    contextTitle: clampString(
      phrase.contextTitle || 'Guardada en práctica',
      BLUEPRINT_LIMITS.contextTitleMaxLength,
      'Guardada en práctica',
    ),
    mastered: Boolean(phrase.mastered),
    savedAt: clampString(
      phrase.savedAt || new Date().toISOString(),
      BLUEPRINT_LIMITS.savedAtMaxLength,
      new Date().toISOString(),
    ),
  };

  const phonetic = phrase.phonetic?.trim();
  if (phonetic) {
    payload.phonetic = phonetic.slice(0, BLUEPRINT_LIMITS.phoneticMaxLength);
  }

  return payload;
}

export function sanitizeSessionPayload(userId: string, record: PracticeSessionRecord) {
  const takeaways = (record.takeaways ?? [])
    .slice(0, BLUEPRINT_LIMITS.takeawaysMaxCount)
    .map((item) => ({
      point: clampString(item.point, BLUEPRINT_LIMITS.takeawayFieldMaxLength, 'Punto clave'),
      example: clampString(item.example, BLUEPRINT_LIMITS.takeawayFieldMaxLength, 'Ejemplo'),
    }));

  return {
    userId,
    dateIso: clampString(
      record.dateIso || new Date().toISOString(),
      BLUEPRINT_LIMITS.savedAtMaxLength,
      new Date().toISOString(),
    ),
    language: normalizeLanguage(record.language),
    level: normalizeLevel(record.level),
    scenarioTitle: clampString(
      record.scenarioTitle,
      BLUEPRINT_LIMITS.scenarioTitleMaxLength,
      'Práctica guiada',
    ),
    durationSeconds: Math.max(0, Math.min(14400, Math.round(record.durationSeconds || 0))),
    learnerTurns: Math.max(0, Math.min(500, Math.round(record.learnerTurns || 0))),
    goalsCompleted: Math.max(0, Math.min(10, Math.round(record.goalsCompleted || 0))),
    goalsTotal: Math.max(0, Math.min(10, Math.round(record.goalsTotal || 0))),
    reviewSummary: clampString(
      record.reviewSummary,
      BLUEPRINT_LIMITS.reviewSummaryMaxLength,
      'Sesión completada.',
    ),
    takeaways,
  };
}

export function sanitizeCustomScenarioPayload(userId: string, scenario: Scenario) {
  const goalLabels = (scenario.goals ?? [])
    .map((g) => clampString(g.label, BLUEPRINT_LIMITS.goalLabelMaxLength, 'Objetivo de práctica'))
    .slice(0, BLUEPRINT_LIMITS.goalLabelsMaxCount);

  if (goalLabels.length === 0) {
    goalLabels.push('Completar la conversación con naturalidad');
  }

  return {
    userId,
    title: clampString(scenario.title, BLUEPRINT_LIMITS.scenarioTitleMaxLength, 'Escenario personalizado'),
    category: normalizeCategory(scenario.category),
    recommendedLevel: normalizeLevel(scenario.recommendedLevel),
    estimatedMinutes: Math.max(1, Math.min(60, Math.round(scenario.estimatedMinutes || 6))),
    summary: clampString(scenario.summary, BLUEPRINT_LIMITS.summaryMaxLength, 'Práctica guiada'),
    settingPrompt: clampString(
      scenario.settingPrompt,
      BLUEPRINT_LIMITS.settingPromptMaxLength,
      'Conduce una conversación natural y amable.',
    ),
    partnerPersona: clampString(
      scenario.partnerPersona,
      BLUEPRINT_LIMITS.partnerPersonaMaxLength,
      'Compañero de práctica',
    ),
    imageUrl: clampString(
      scenario.imageUrl || SCENARIOS[2].imageUrl,
      BLUEPRINT_LIMITS.imageUrlMaxLength,
      SCENARIOS[2].imageUrl,
    ),
    goalLabels,
  };
}

export async function ensureUserProfile(
  userId: string,
  defaults: UserPreferencesDoc,
): Promise<{ isNewProfile: boolean; preferences: UserPreferencesDoc }> {
  const path = `users/${userId}`;
  const ref = doc(db, 'users', userId);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data();
      return {
        isNewProfile: false,
        preferences: {
          displayName: clampString(
            String(data.displayName || defaults.displayName),
            BLUEPRINT_LIMITS.displayNameMaxLength,
            'Estudiante',
          ),
          preferredLanguage: normalizeLanguage(String(data.preferredLanguage || defaults.preferredLanguage)),
          preferredLevel: normalizeLevel(String(data.preferredLevel || defaults.preferredLevel)),
          preferredCorrectionMode: normalizeCorrectionMode(
            String(data.preferredCorrectionMode || defaults.preferredCorrectionMode),
          ),
        },
      };
    }

    const initialPrefs: UserPreferencesDoc = {
      displayName: clampString(defaults.displayName, BLUEPRINT_LIMITS.displayNameMaxLength, 'Estudiante'),
      preferredLanguage: normalizeLanguage(defaults.preferredLanguage),
      preferredLevel: normalizeLevel(defaults.preferredLevel),
      preferredCorrectionMode: normalizeCorrectionMode(defaults.preferredCorrectionMode),
    };

    await setDoc(ref, {
      userId,
      ...initialPrefs,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    return { isNewProfile: true, preferences: initialPrefs };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateUserPreferences(
  userId: string,
  prefs: Partial<UserPreferencesDoc>,
): Promise<void> {
  const path = `users/${userId}`;
  const ref = doc(db, 'users', userId);
  const updatePayload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };

  if (prefs.displayName !== undefined) {
    updatePayload.displayName = clampString(
      prefs.displayName,
      BLUEPRINT_LIMITS.displayNameMaxLength,
      'Estudiante',
    );
  }
  if (prefs.preferredLanguage !== undefined) {
    updatePayload.preferredLanguage = normalizeLanguage(prefs.preferredLanguage);
  }
  if (prefs.preferredLevel !== undefined) {
    updatePayload.preferredLevel = normalizeLevel(prefs.preferredLevel);
  }
  if (prefs.preferredCorrectionMode !== undefined) {
    updatePayload.preferredCorrectionMode = normalizeCorrectionMode(prefs.preferredCorrectionMode);
  }

  try {
    await updateDoc(ref, updatePayload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeUserPhrases(
  userId: string,
  onData: (phrases: PhraseEntry[]) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  const path = `users/${userId}/phrases`;
  const q = query(collection(db, 'users', userId, 'phrases'), where('userId', '==', userId), limit(300));

  return onSnapshot(
    q,
    (snapshot) => {
      const items: PhraseEntry[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          language: normalizeLanguage(String(data.language || 'en')),
          term: String(data.term || ''),
          translation: String(data.translation || ''),
          phonetic: data.phonetic ? String(data.phonetic) : undefined,
          example: String(data.example || ''),
          contextTitle: String(data.contextTitle || ''),
          mastered: Boolean(data.mastered),
          savedAt: String(data.savedAt || new Date().toISOString()),
        };
      });
      items.sort((a, b) => b.savedAt.localeCompare(a.savedAt));
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

export async function createCloudPhrase(userId: string, phrase: PhraseEntry): Promise<void> {
  const docId = sanitizeDocId(phrase.id, 'phrase');
  const path = `users/${userId}/phrases/${docId}`;
  const ref = doc(db, 'users', userId, 'phrases', docId);
  try {
    await setDoc(ref, {
      ...sanitizePhrasePayload(userId, phrase),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateCloudPhraseDetails(userId: string, phrase: PhraseEntry): Promise<void> {
  const docId = sanitizeDocId(phrase.id, 'phrase');
  const path = `users/${userId}/phrases/${docId}`;
  const ref = doc(db, 'users', userId, 'phrases', docId);
  const sanitized = sanitizePhrasePayload(userId, phrase);
  const updateFields: Record<string, unknown> = {
    translation: sanitized.translation,
    example: sanitized.example,
    contextTitle: sanitized.contextTitle,
    mastered: sanitized.mastered,
    savedAt: sanitized.savedAt,
    updatedAt: serverTimestamp(),
  };
  if (sanitized.phonetic) {
    updateFields.phonetic = sanitized.phonetic;
  }

  try {
    await updateDoc(ref, updateFields);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function toggleCloudPhraseMastery(
  userId: string,
  phraseId: string,
  nextMastered: boolean,
): Promise<void> {
  const docId = sanitizeDocId(phraseId, 'phrase');
  const path = `users/${userId}/phrases/${docId}`;
  const ref = doc(db, 'users', userId, 'phrases', docId);
  try {
    await updateDoc(ref, {
      mastered: Boolean(nextMastered),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCloudPhrase(userId: string, phraseId: string): Promise<void> {
  const docId = sanitizeDocId(phraseId, 'phrase');
  const path = `users/${userId}/phrases/${docId}`;
  const ref = doc(db, 'users', userId, 'phrases', docId);
  try {
    await deleteDoc(ref);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeUserSessions(
  userId: string,
  onData: (sessions: PracticeSessionRecord[]) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  const path = `users/${userId}/sessions`;
  const q = query(collection(db, 'users', userId, 'sessions'), where('userId', '==', userId), limit(100));

  return onSnapshot(
    q,
    (snapshot) => {
      const items: PracticeSessionRecord[] = snapshot.docs.map((d) => {
        const data = d.data();
        const rawTakeaways = Array.isArray(data.takeaways) ? data.takeaways : [];
        return {
          id: d.id,
          dateIso: String(data.dateIso || new Date().toISOString()),
          language: normalizeLanguage(String(data.language || 'en')),
          level: normalizeLevel(String(data.level || 'B1')),
          scenarioTitle: String(data.scenarioTitle || ''),
          durationSeconds: Number(data.durationSeconds || 0),
          learnerTurns: Number(data.learnerTurns || 0),
          goalsCompleted: Number(data.goalsCompleted || 0),
          goalsTotal: Number(data.goalsTotal || 0),
          reviewSummary: String(data.reviewSummary || ''),
          takeaways: rawTakeaways.map((t: { point?: unknown; example?: unknown }) => ({
            point: String(t?.point || ''),
            example: String(t?.example || ''),
          })),
        };
      });
      items.sort((a, b) => b.dateIso.localeCompare(a.dateIso));
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

export async function saveCloudSession(
  userId: string,
  record: PracticeSessionRecord,
): Promise<void> {
  const docId = sanitizeDocId(record.id, 'sess');
  const path = `users/${userId}/sessions/${docId}`;
  const ref = doc(db, 'users', userId, 'sessions', docId);
  try {
    await setDoc(ref, {
      ...sanitizeSessionPayload(userId, record),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export function subscribeUserCustomScenarios(
  userId: string,
  onData: (scenarios: Scenario[]) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  const path = `users/${userId}/customScenarios`;
  const q = query(collection(db, 'users', userId, 'customScenarios'), where('userId', '==', userId), limit(100));

  return onSnapshot(
    q,
    (snapshot) => {
      const items: Scenario[] = snapshot.docs.map((d) => {
        const data = d.data();
        return buildCustomScenarioFromCloud(d.id, {
          title: String(data.title || ''),
          category: normalizeCategory(String(data.category || 'Cotidiano')),
          recommendedLevel: normalizeLevel(String(data.recommendedLevel || 'B1')),
          estimatedMinutes: Number(data.estimatedMinutes || 6),
          summary: String(data.summary || ''),
          settingPrompt: String(data.settingPrompt || ''),
          partnerPersona: String(data.partnerPersona || 'Compañero de práctica'),
          imageUrl: String(data.imageUrl || SCENARIOS[2].imageUrl),
          goalLabels: Array.isArray(data.goalLabels) ? data.goalLabels.map(String) : [],
        });
      });
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

export async function saveCloudCustomScenario(userId: string, scenario: Scenario): Promise<void> {
  const docId = sanitizeDocId(scenario.id, 'custom');
  const path = `users/${userId}/customScenarios/${docId}`;
  const ref = doc(db, 'users', userId, 'customScenarios', docId);
  try {
    await setDoc(ref, {
      ...sanitizeCustomScenarioPayload(userId, scenario),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function seedNewUserCloudData(
  userId: string,
  localData: {
    phrases: PhraseEntry[];
    sessions: PracticeSessionRecord[];
    customScenarios: Scenario[];
  },
): Promise<void> {
  // Migrate current local items into the newly created cloud profile sequentially
  // so every write obeys the Master Gate after ensureUserProfile created /users/{userId}.
  for (const phrase of localData.phrases.slice(0, 25)) {
    await createCloudPhrase(userId, phrase);
  }
  for (const session of localData.sessions.slice(0, 15)) {
    await saveCloudSession(userId, session);
  }
  for (const scenario of localData.customScenarios.slice(0, 10)) {
    await saveCloudCustomScenario(userId, scenario);
  }
}

// -----------------------------------------------------------------------------
// Shared App-Wide Official Audio & Voice Catalog (Public Read, Admin-Only Write)
// -----------------------------------------------------------------------------

function formatFirestoreTimestamp(value: unknown): string {
  if (value && typeof value === 'object' && 'toDate' in value && typeof (value as Timestamp).toDate === 'function') {
    try {
      return (value as Timestamp).toDate().toISOString();
    } catch {
      return new Date().toISOString();
    }
  }
  if (typeof value === 'string' && value.trim()) return value;
  return new Date().toISOString();
}

function normalizeAudioCategory(category: string): ManualAudioCategory {
  return VALID_AUDIO_CATEGORIES.has(category as ManualAudioCategory)
    ? (category as ManualAudioCategory)
    : 'phoneme-drill';
}

function normalizeGeminiVoice(voice: string): GeminiPrebuiltVoice {
  return VALID_GEMINI_VOICES.has(voice as GeminiPrebuiltVoice)
    ? (voice as GeminiPrebuiltVoice)
    : 'Kore';
}

function normalizeVoiceAccent(accent: string, language: LanguageCode): VoiceAccent {
  if (VALID_VOICE_ACCENTS.has(accent as VoiceAccent)) {
    return accent as VoiceAccent;
  }
  return language === 'es' ? 'es-MX' : 'en-US';
}

function normalizeVoiceEngineMode(mode: string): VoiceEngineMode {
  return VALID_VOICE_ENGINE_MODES.has(mode as VoiceEngineMode)
    ? (mode as VoiceEngineMode)
    : 'hybrid';
}

function normalizeVoiceTone(tone: string): 'female' | 'male' {
  return VALID_VOICE_TONES.has(tone as 'female' | 'male') ? (tone as 'female' | 'male') : 'female';
}

export function sanitizeSharedAudioPayloads(
  userId: string,
  params: {
    slotKey: string;
    voiceScope?: string;
    category: ManualAudioCategory;
    label: string;
    fileName: string;
    mimeType: string;
    sizeBytes: number;
    durationSeconds?: number;
    audioBase64: string;
  },
) {
  const voiceScope = clampString(
    params.voiceScope || ANY_VOICE_SCOPE,
    BLUEPRINT_LIMITS.voiceScopeMaxLength,
    ANY_VOICE_SCOPE,
  );
  const slotKey = clampString(params.slotKey, BLUEPRINT_LIMITS.slotKeyMaxLength, 'audio-slot');
  const recordKey = clampString(
    buildManualAudioRecordKey(slotKey, voiceScope),
    BLUEPRINT_LIMITS.recordKeyMaxLength,
    `${slotKey}::${ANY_VOICE_SCOPE}`,
  );
  const clipId = toCloudClipDocId(slotKey, voiceScope);
  const sizeBytes = Math.max(1, Math.round(params.sizeBytes || 0));

  if (sizeBytes > BLUEPRINT_LIMITS.sharedAudioMaxBytes) {
    throw new Error(
      `El audio supera el límite de 550 KB para publicación compartida (${Math.round(sizeBytes / 1024)} KB).`,
    );
  }
  if (!params.audioBase64 || params.audioBase64.length > BLUEPRINT_LIMITS.sharedAudioMaxBase64Length) {
    throw new Error(
      'El archivo codificado supera el límite seguro de Firestore (760 KB en Base64). Comprímelo a MP3 de menor peso.',
    );
  }

  const mimeType = clampString(params.mimeType || 'audio/mpeg', BLUEPRINT_LIMITS.mimeTypeMaxLength, 'audio/mpeg');
  const metaPayload: Record<string, unknown> = {
    clipId,
    recordKey,
    slotKey,
    voiceScope,
    category: normalizeAudioCategory(params.category),
    label: clampString(params.label, BLUEPRINT_LIMITS.audioLabelMaxLength, 'Audio oficial'),
    fileName: clampString(params.fileName, BLUEPRINT_LIMITS.fileNameMaxLength, 'audio.mp3'),
    mimeType,
    sizeBytes,
    isPublic: true,
    publishedBy: userId,
  };

  if (
    typeof params.durationSeconds === 'number' &&
    Number.isFinite(params.durationSeconds) &&
    params.durationSeconds >= 0 &&
    params.durationSeconds <= 600
  ) {
    metaPayload.durationSeconds = Number(params.durationSeconds.toFixed(2));
  }

  const dataPayload: Record<string, unknown> = {
    clipId,
    audioBase64: params.audioBase64,
    mimeType,
    sizeBytes,
    isPublic: true,
    publishedBy: userId,
  };

  return { clipId, recordKey, metaPayload, dataPayload };
}

export function sanitizeSharedVoicePayload(userId: string, voice: VoiceProfile) {
  const voiceId = sanitizeDocId(voice.id, 'voice');
  const language = normalizeLanguage(voice.language);
  const accent = normalizeVoiceAccent(voice.accent, language);
  const payload: Record<string, unknown> = {
    voiceId,
    apiVoiceName: normalizeGeminiVoice(voice.apiVoiceName),
    language,
    accent,
    engineMode: normalizeVoiceEngineMode(voice.engineMode),
    label: clampString(voice.label, BLUEPRINT_LIMITS.voiceLabelMaxLength, voice.shortLabel || 'Voz oficial'),
    shortLabel: clampString(voice.shortLabel, BLUEPRINT_LIMITS.voiceShortLabelMaxLength, 'Voz oficial'),
    description: clampString(
      voice.description,
      BLUEPRINT_LIMITS.voiceDescriptionMaxLength,
      'Voz configurada para Parlour',
    ),
    tone: normalizeVoiceTone(voice.tone),
    stylePrompt: clampString(
      voice.stylePrompt,
      BLUEPRINT_LIMITS.voiceStylePromptMaxLength,
      'Speak clearly and naturally at a comfortable teaching pace.',
    ),
    isPublic: true,
    publishedBy: userId,
  };

  const deviceVoice = voice.deviceVoiceName?.trim();
  if (deviceVoice) {
    payload.deviceVoiceName = deviceVoice.slice(0, BLUEPRINT_LIMITS.deviceVoiceNameMaxLength);
  }

  return { voiceId, payload };
}

export function sanitizeSharedScenarioVoicePayload(
  userId: string,
  scenarioId: string,
  voiceId: string,
) {
  const docId = sanitizeDocId(scenarioId, 'scenario');
  const cleanVoiceId = sanitizeDocId(voiceId, 'Kore');
  return {
    docId,
    payload: {
      scenarioId: docId,
      voiceId: cleanVoiceId,
      isPublic: true,
      publishedBy: userId,
    },
  };
}

export function subscribeSharedAudioMeta(
  onData: (index: Record<string, ManualAudioMeta>) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  const path = 'sharedAudioMeta';
  const q = query(collection(db, 'sharedAudioMeta'), where('isPublic', '==', true), limit(1500));

  return onSnapshot(
    q,
    (snapshot) => {
      const nextIndex: Record<string, ManualAudioMeta> = {};
      for (const d of snapshot.docs) {
        const data = d.data();
        const slotKey = String(data.slotKey || '');
        const voiceScope = String(data.voiceScope || ANY_VOICE_SCOPE);
        const recordKey = String(data.recordKey || buildManualAudioRecordKey(slotKey, voiceScope));
        if (!slotKey || !recordKey) continue;
        nextIndex[recordKey] = {
          key: recordKey,
          slotKey,
          voiceScope,
          category: normalizeAudioCategory(String(data.category || 'phoneme-drill')),
          label: String(data.label || 'Audio oficial'),
          fileName: String(data.fileName || 'audio.mp3'),
          mimeType: String(data.mimeType || 'audio/mpeg'),
          sizeBytes: Number(data.sizeBytes || 0),
          durationSeconds:
            typeof data.durationSeconds === 'number' && Number.isFinite(data.durationSeconds)
              ? data.durationSeconds
              : undefined,
          updatedAt: formatFirestoreTimestamp(data.updatedAt),
          storage: 'cloud',
          cloudDocId: d.id,
        };
      }
      onData(nextIndex);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

/**
 * Fetches an official published audio clip's Base64 payload on demand and caches the decoded Blob
 * in IndexedDB keyed by clipId + updatedAt so repeat replays use zero additional Firestore reads.
 */
export async function fetchSharedAudioBlob(
  clipId: string,
  expectedUpdatedAt?: string,
): Promise<Blob | null> {
  const cached = await getCachedSharedCloudBlob(clipId, expectedUpdatedAt);
  if (cached) return cached;

  const path = `sharedAudioData/${clipId}`;
  const ref = doc(db, 'sharedAudioData', clipId);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) return null;
    const data = snap.data();
    const audioBase64 = typeof data.audioBase64 === 'string' ? data.audioBase64 : '';
    if (!audioBase64) return null;
    const mimeType = String(data.mimeType || 'audio/mpeg');
    const blob = base64ToBlob(audioBase64, mimeType);
    const versionTag = expectedUpdatedAt || formatFirestoreTimestamp(data.updatedAt);
    void saveCachedSharedCloudBlob(clipId, versionTag, blob, mimeType);
    return blob;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function publishSharedAudioClip(
  userId: string,
  params: {
    file: File;
    slotKey: string;
    voiceScope?: string;
    category: ManualAudioCategory;
    label: string;
  },
): Promise<ManualAudioMeta> {
  const validation = validateSharedCloudAudioFile(params.file);
  if (!validation.ok) {
    throw new Error(validation.error);
  }

  const mimeType =
    params.file.type ||
    (params.file.name.toLowerCase().endsWith('.wav') ? 'audio/wav' : 'audio/mpeg');
  const durationSeconds = await probeAudioFileDuration(params.file);
  const rawBlob = new Blob([await params.file.arrayBuffer()], { type: mimeType });
  const audioBase64 = await blobToBase64(rawBlob);

  const { clipId, recordKey, metaPayload, dataPayload } = sanitizeSharedAudioPayloads(userId, {
    slotKey: params.slotKey,
    voiceScope: params.voiceScope || ANY_VOICE_SCOPE,
    category: params.category,
    label: params.label,
    fileName: params.file.name,
    mimeType,
    sizeBytes: params.file.size,
    durationSeconds,
    audioBase64,
  });

  const metaRef = doc(db, 'sharedAudioMeta', clipId);
  const dataRef = doc(db, 'sharedAudioData', clipId);
  const path = `sharedAudioMeta/${clipId}`;

  try {
    const existingSnap = await getDoc(metaRef);
    const batch = writeBatch(db);
    if (existingSnap.exists()) {
      const { clipId: _c1, ...metaUpdate } = metaPayload;
      const { clipId: _c2, ...dataUpdate } = dataPayload;
      batch.update(metaRef, {
        ...metaUpdate,
        updatedAt: serverTimestamp(),
      });
      batch.update(dataRef, {
        ...dataUpdate,
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(metaRef, {
        ...metaPayload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.set(dataRef, {
        ...dataPayload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();

    const nowIso = new Date().toISOString();
    void saveCachedSharedCloudBlob(clipId, nowIso, rawBlob, mimeType);

    return {
      key: recordKey,
      slotKey: String(metaPayload.slotKey),
      voiceScope: String(metaPayload.voiceScope),
      category: metaPayload.category as ManualAudioCategory,
      label: String(metaPayload.label),
      fileName: String(metaPayload.fileName),
      mimeType,
      sizeBytes: Number(metaPayload.sizeBytes),
      durationSeconds,
      updatedAt: nowIso,
      storage: 'cloud',
      cloudDocId: clipId,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteSharedAudioClip(clipId: string): Promise<void> {
  const cleanId = sanitizeDocId(clipId, 'clip');
  const path = `sharedAudioMeta/${cleanId}`;
  const metaRef = doc(db, 'sharedAudioMeta', cleanId);
  const dataRef = doc(db, 'sharedAudioData', cleanId);
  try {
    const batch = writeBatch(db);
    batch.delete(metaRef);
    batch.delete(dataRef);
    await batch.commit();
    void deleteCachedSharedCloudBlob(cleanId);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeSharedVoices(
  onData: (voices: VoiceProfile[]) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  const path = 'sharedVoices';
  const q = query(collection(db, 'sharedVoices'), where('isPublic', '==', true), limit(100));

  return onSnapshot(
    q,
    (snapshot) => {
      const items: VoiceProfile[] = snapshot.docs.map((d) => {
        const data = d.data();
        const language = normalizeLanguage(String(data.language || 'en'));
        return {
          id: d.id,
          apiVoiceName: normalizeGeminiVoice(String(data.apiVoiceName || 'Kore')),
          language,
          accent: normalizeVoiceAccent(String(data.accent || 'en-US'), language),
          engineMode: normalizeVoiceEngineMode(String(data.engineMode || 'hybrid')),
          label: String(data.label || 'Voz oficial'),
          shortLabel: String(data.shortLabel || 'Voz oficial'),
          description: String(data.description || ''),
          tone: normalizeVoiceTone(String(data.tone || 'female')),
          stylePrompt: String(data.stylePrompt || ''),
          deviceVoiceName: data.deviceVoiceName ? String(data.deviceVoiceName) : undefined,
          isCustom: true,
          source: 'shared',
        };
      });
      items.sort((a, b) => a.shortLabel.localeCompare(b.shortLabel));
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

export async function publishSharedVoice(userId: string, voice: VoiceProfile): Promise<VoiceProfile> {
  const { voiceId, payload } = sanitizeSharedVoicePayload(userId, voice);
  const path = `sharedVoices/${voiceId}`;
  const ref = doc(db, 'sharedVoices', voiceId);
  try {
    const existingSnap = await getDoc(ref);
    if (existingSnap.exists()) {
      const { voiceId: _v, ...updateFields } = payload;
      await updateDoc(ref, {
        ...updateFields,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return {
      ...voice,
      id: voiceId,
      isCustom: true,
      source: 'shared',
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteSharedVoice(voiceId: string): Promise<void> {
  const cleanId = sanitizeDocId(voiceId, 'voice');
  const path = `sharedVoices/${cleanId}`;
  const ref = doc(db, 'sharedVoices', cleanId);
  try {
    await deleteDoc(ref);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeSharedScenarioVoices(
  onData: (map: Record<string, string>) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  const path = 'sharedScenarioVoices';
  const q = query(collection(db, 'sharedScenarioVoices'), where('isPublic', '==', true), limit(100));

  return onSnapshot(
    q,
    (snapshot) => {
      const map: Record<string, string> = {};
      for (const d of snapshot.docs) {
        const data = d.data();
        if (typeof data.voiceId === 'string' && data.voiceId.trim()) {
          map[d.id] = data.voiceId.trim();
        }
      }
      onData(map);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

export async function publishSharedScenarioVoice(
  userId: string,
  scenarioId: string,
  voiceId: string,
): Promise<void> {
  const { docId, payload } = sanitizeSharedScenarioVoicePayload(userId, scenarioId, voiceId);
  const path = `sharedScenarioVoices/${docId}`;
  const ref = doc(db, 'sharedScenarioVoices', docId);
  try {
    const existingSnap = await getDoc(ref);
    if (existingSnap.exists()) {
      await updateDoc(ref, {
        voiceId: payload.voiceId,
        isPublic: true,
        publishedBy: payload.publishedBy,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// -----------------------------------------------------------------------------
// Shared Cloud Phrasal Verbs Catalog (Public Read, Admin-Only Write)
// -----------------------------------------------------------------------------

function normalizePhrasalStructure(value: string): PhrasalVerbStructure {
  return VALID_PHRASAL_STRUCTURES.has(value as PhrasalVerbStructure)
    ? (value as PhrasalVerbStructure)
    : 'Separable';
}

export function sanitizeSharedPhrasalVerbPayload(
  userId: string,
  input: {
    id?: string;
    verb: string;
    ipa?: string;
    meaningEs: string;
    category: PhrasalVerbCategory;
    level: CefrLevel;
    structure: PhrasalVerbStructure;
    exampleEn: string;
    exampleEs?: string;
    tipEs?: string;
  },
) {
  const slugBase = input.verb
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  const phrasalId = sanitizeDocId(
    input.id || (slugBase ? `pv-cloud-${slugBase}-${Date.now().toString(36)}` : `pv-cloud-${Date.now()}`),
    'pv-cloud',
  );

  const verb = clampString(input.verb, BLUEPRINT_LIMITS.phrasalVerbMaxLength, 'phrasal verb');
  const meaningEs = clampString(
    input.meaningEs,
    BLUEPRINT_LIMITS.phrasalMeaningMaxLength,
    'Significado en español',
  );
  const exampleEn = clampString(
    input.exampleEn || verb,
    BLUEPRINT_LIMITS.phrasalExampleMaxLength,
    verb,
  );
  const ipa = (input.ipa || '').trim().slice(0, BLUEPRINT_LIMITS.phrasalIpaMaxLength);
  const exampleEs = (input.exampleEs || '').trim().slice(0, BLUEPRINT_LIMITS.phrasalExampleMaxLength);
  const tipEs = (input.tipEs || '').trim().slice(0, BLUEPRINT_LIMITS.phrasalTipMaxLength);

  const payload: Record<string, unknown> = {
    phrasalId,
    verb,
    meaningEs,
    category: normalizeCategory(input.category),
    level: normalizeLevel(input.level),
    structure: normalizePhrasalStructure(input.structure),
    exampleEn,
    ipa,
    exampleEs,
    tipEs,
    isPublic: true,
    publishedBy: userId,
  };

  return { phrasalId, payload };
}

export function subscribeSharedPhrasalVerbs(
  onData: (items: PhrasalVerbEntry[]) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  const path = 'sharedPhrasalVerbs';
  const q = query(collection(db, 'sharedPhrasalVerbs'), where('isPublic', '==', true), limit(500));

  return onSnapshot(
    q,
    (snapshot) => {
      const items: PhrasalVerbEntry[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          verb: String(data.verb || ''),
          ipa: typeof data.ipa === 'string' ? data.ipa : '',
          meaningEs: String(data.meaningEs || ''),
          category: normalizeCategory(String(data.category || 'Cotidiano')),
          level: normalizeLevel(String(data.level || 'B1')),
          structure: normalizePhrasalStructure(String(data.structure || 'Separable')),
          exampleEn: String(data.exampleEn || ''),
          exampleEs: typeof data.exampleEs === 'string' ? data.exampleEs : '',
          tipEs: typeof data.tipEs === 'string' ? data.tipEs : '',
          source: 'cloud',
          updatedAt: formatFirestoreTimestamp(data.updatedAt),
        };
      });
      items.sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

export async function publishSharedPhrasalVerb(
  userId: string,
  input: {
    id?: string;
    verb: string;
    ipa?: string;
    meaningEs: string;
    category: PhrasalVerbCategory;
    level: CefrLevel;
    structure: PhrasalVerbStructure;
    exampleEn: string;
    exampleEs?: string;
    tipEs?: string;
  },
): Promise<PhrasalVerbEntry> {
  const { phrasalId, payload } = sanitizeSharedPhrasalVerbPayload(userId, input);
  const path = `sharedPhrasalVerbs/${phrasalId}`;
  const ref = doc(db, 'sharedPhrasalVerbs', phrasalId);

  try {
    const existingSnap = await getDoc(ref);
    if (existingSnap.exists()) {
      const { phrasalId: _id, ...updateFields } = payload;
      await updateDoc(ref, {
        ...updateFields,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    return {
      id: phrasalId,
      verb: String(payload.verb),
      ipa: String(payload.ipa || ''),
      meaningEs: String(payload.meaningEs),
      category: payload.category as PhrasalVerbCategory,
      level: payload.level as CefrLevel,
      structure: payload.structure as PhrasalVerbStructure,
      exampleEn: String(payload.exampleEn),
      exampleEs: String(payload.exampleEs || ''),
      tipEs: String(payload.tipEs || ''),
      source: 'cloud',
      updatedAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteSharedPhrasalVerb(phrasalId: string): Promise<void> {
  const cleanId = sanitizeDocId(phrasalId, 'pv-cloud');
  const path = `sharedPhrasalVerbs/${cleanId}`;
  const ref = doc(db, 'sharedPhrasalVerbs', cleanId);
  try {
    await deleteDoc(ref);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// -----------------------------------------------------------------------------
// Private User Learning Progress Sync: Phrasal Mastery & Shadowing History
// -----------------------------------------------------------------------------

function clampScore(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, Math.round(value)));
}

export function sanitizePhrasalMasteryPayload(
  userId: string,
  phrasalId: string,
  mastered: boolean,
) {
  const cleanPhrasalId = sanitizeDocId(phrasalId, 'pv');
  return {
    phrasalId: cleanPhrasalId,
    payload: {
      userId,
      phrasalId: cleanPhrasalId,
      mastered: Boolean(mastered),
    },
  };
}

export function sanitizeShadowingAttemptPayload(
  userId: string,
  attempt: ShadowingAttemptRecord,
) {
  const docId = sanitizeDocId(attempt.id, 'shad');
  const nowIso = new Date().toISOString();
  return {
    docId,
    payload: {
      userId,
      drillId: clampString(attempt.drillId, BLUEPRINT_LIMITS.drillIdMaxLength, 'shad-drill'),
      drillTitle: clampString(
        attempt.drillTitle,
        BLUEPRINT_LIMITS.drillTitleMaxLength,
        'Práctica de Shadowing',
      ),
      targetText: clampString(
        attempt.targetText,
        BLUEPRINT_LIMITS.shadowingTargetTextMaxLength,
        'Shadowing sentence',
      ),
      overallScore: clampScore(attempt.overallScore),
      pronunciationScore: clampScore(attempt.pronunciationScore),
      rhythmScore: clampScore(attempt.rhythmScore),
      accuracyScore: clampScore(attempt.accuracyScore),
      recordedAt: clampString(
        attempt.createdAt || nowIso,
        BLUEPRINT_LIMITS.recordedAtMaxLength,
        nowIso,
      ),
    },
  };
}

export function subscribeUserPhrasalMastery(
  userId: string,
  onData: (masteredIds: string[]) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  const path = `users/${userId}/phrasalMastery`;
  const q = query(
    collection(db, 'users', userId, 'phrasalMastery'),
    where('userId', '==', userId),
    limit(500),
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const ids: string[] = [];
      for (const d of snapshot.docs) {
        const data = d.data();
        if (data.mastered === true) {
          ids.push(typeof data.phrasalId === 'string' && data.phrasalId.trim() ? data.phrasalId.trim() : d.id);
        }
      }
      ids.sort((a, b) => a.localeCompare(b));
      onData(ids);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

export async function setCloudPhrasalMastery(
  userId: string,
  phrasalId: string,
  mastered: boolean,
): Promise<void> {
  const { phrasalId: docId, payload } = sanitizePhrasalMasteryPayload(userId, phrasalId, mastered);
  const path = `users/${userId}/phrasalMastery/${docId}`;
  const ref = doc(db, 'users', userId, 'phrasalMastery', docId);
  try {
    const existingSnap = await getDoc(ref);
    if (mastered) {
      if (existingSnap.exists()) {
        await updateDoc(ref, {
          mastered: true,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(ref, {
          ...payload,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } else if (existingSnap.exists()) {
      await deleteDoc(ref);
    }
  } catch (error) {
    handleFirestoreError(error, mastered ? OperationType.WRITE : OperationType.DELETE, path);
  }
}

export function subscribeUserShadowingAttempts(
  userId: string,
  onData: (attempts: ShadowingAttemptRecord[]) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  const path = `users/${userId}/shadowingAttempts`;
  const q = query(
    collection(db, 'users', userId, 'shadowingAttempts'),
    where('userId', '==', userId),
    limit(200),
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const items: ShadowingAttemptRecord[] = snapshot.docs.map((d) => {
        const data = d.data();
        const createdAt =
          typeof data.recordedAt === 'string' && data.recordedAt.trim().length >= 10
            ? data.recordedAt.trim()
            : formatFirestoreTimestamp(data.createdAt);
        return {
          id: d.id,
          drillId: String(data.drillId || ''),
          drillTitle: String(data.drillTitle || 'Práctica de Shadowing'),
          targetText: String(data.targetText || ''),
          overallScore: clampScore(Number(data.overallScore ?? 0)),
          pronunciationScore: clampScore(Number(data.pronunciationScore ?? 0)),
          rhythmScore: clampScore(Number(data.rhythmScore ?? 0)),
          accuracyScore: clampScore(Number(data.accuracyScore ?? 0)),
          createdAt,
        };
      });
      items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      onData(items.slice(0, 80));
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

export async function saveCloudShadowingAttempt(
  userId: string,
  attempt: ShadowingAttemptRecord,
): Promise<void> {
  const { docId, payload } = sanitizeShadowingAttemptPayload(userId, attempt);
  const path = `users/${userId}/shadowingAttempts/${docId}`;
  const ref = doc(db, 'users', userId, 'shadowingAttempts', docId);
  try {
    const existingSnap = await getDoc(ref);
    if (existingSnap.exists()) return;
    await setDoc(ref, {
      ...payload,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

// -----------------------------------------------------------------------------
// Private User Learning Progress Sync: IPA Phoneme Mastery & Ear Trainer Stats
// -----------------------------------------------------------------------------

function clampNonNegInt(value: number, max: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(max, Math.round(value)));
}

export function sanitizePhonemeMasteryPayload(
  userId: string,
  phonemeId: string,
  mastered: boolean,
) {
  const cleanPhonemeId = sanitizeDocId(phonemeId, 'phoneme');
  return {
    phonemeId: cleanPhonemeId,
    payload: {
      userId,
      phonemeId: cleanPhonemeId,
      mastered: Boolean(mastered),
    },
  };
}

export function sanitizeEarTrainerStatsPayload(
  userId: string,
  stats: EarTrainerLifetimeStats,
) {
  const totalAnswered = clampNonNegInt(stats.totalAnswered, 1_000_000);
  const totalCorrect = Math.min(totalAnswered, clampNonNegInt(stats.totalCorrect, 1_000_000));
  const bestStreak = clampNonNegInt(stats.bestStreak, 10_000);
  const completedRounds = clampNonNegInt(stats.completedRounds, 100_000);

  const missesEntries = Object.entries(stats.missesByPairId || {})
    .map(([pairId, count]) => [sanitizeDocId(pairId, 'pair'), clampNonNegInt(count, 10_000)] as const)
    .filter(([, count]) => count > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 100);

  const missesByPairId: Record<string, number> = {};
  for (const [pairId, count] of missesEntries) {
    missesByPairId[pairId] = count;
  }

  return {
    statsId: 'lifetime' as const,
    payload: {
      userId,
      statsId: 'lifetime' as const,
      totalAnswered,
      totalCorrect,
      bestStreak,
      completedRounds,
      missesByPairId,
    },
  };
}

export function subscribeUserPhonemeMastery(
  userId: string,
  onData: (masteredIds: string[]) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  const path = `users/${userId}/phonemeMastery`;
  const q = query(
    collection(db, 'users', userId, 'phonemeMastery'),
    where('userId', '==', userId),
    limit(100),
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const ids: string[] = [];
      for (const d of snapshot.docs) {
        const data = d.data();
        if (data.mastered === true) {
          ids.push(
            typeof data.phonemeId === 'string' && data.phonemeId.trim()
              ? data.phonemeId.trim()
              : d.id,
          );
        }
      }
      ids.sort((a, b) => a.localeCompare(b));
      onData(ids);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

export async function setCloudPhonemeMastery(
  userId: string,
  phonemeId: string,
  mastered: boolean,
): Promise<void> {
  const { phonemeId: docId, payload } = sanitizePhonemeMasteryPayload(
    userId,
    phonemeId,
    mastered,
  );
  const path = `users/${userId}/phonemeMastery/${docId}`;
  const ref = doc(db, 'users', userId, 'phonemeMastery', docId);
  try {
    const existingSnap = await getDoc(ref);
    if (mastered) {
      if (existingSnap.exists()) {
        await updateDoc(ref, {
          mastered: true,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(ref, {
          ...payload,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } else if (existingSnap.exists()) {
      await deleteDoc(ref);
    }
  } catch (error) {
    handleFirestoreError(error, mastered ? OperationType.WRITE : OperationType.DELETE, path);
  }
}

export function subscribeUserEarTrainerStats(
  userId: string,
  onData: (stats: EarTrainerLifetimeStats | null) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  const path = `users/${userId}/earTrainerStats/lifetime`;
  const ref = doc(db, 'users', userId, 'earTrainerStats', 'lifetime');

  return onSnapshot(
    ref,
    (snapshot) => {
      if (!snapshot.exists()) {
        onData(null);
        return;
      }
      const data = snapshot.data();
      const totalAnswered = clampNonNegInt(Number(data.totalAnswered ?? 0), 1_000_000);
      const totalCorrect = Math.min(
        totalAnswered,
        clampNonNegInt(Number(data.totalCorrect ?? 0), 1_000_000),
      );
      const rawMisses =
        data.missesByPairId && typeof data.missesByPairId === 'object'
          ? (data.missesByPairId as Record<string, unknown>)
          : {};
      const missesByPairId: Record<string, number> = {};
      for (const [pairId, rawCount] of Object.entries(rawMisses)) {
        const safeCount = clampNonNegInt(Number(rawCount ?? 0), 10_000);
        if (pairId.trim() && safeCount > 0) {
          missesByPairId[pairId.trim()] = safeCount;
        }
      }

      onData({
        totalAnswered,
        totalCorrect,
        bestStreak: clampNonNegInt(Number(data.bestStreak ?? 0), 10_000),
        completedRounds: clampNonNegInt(Number(data.completedRounds ?? 0), 100_000),
        missesByPairId,
      });
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

export async function saveCloudEarTrainerStats(
  userId: string,
  stats: EarTrainerLifetimeStats,
): Promise<void> {
  const { statsId, payload } = sanitizeEarTrainerStatsPayload(userId, stats);
  const path = `users/${userId}/earTrainerStats/${statsId}`;
  const ref = doc(db, 'users', userId, 'earTrainerStats', statsId);
  try {
    const existingSnap = await getDoc(ref);
    if (existingSnap.exists()) {
      await updateDoc(ref, {
        totalAnswered: payload.totalAnswered,
        totalCorrect: payload.totalCorrect,
        bestStreak: payload.bestStreak,
        completedRounds: payload.completedRounds,
        missesByPairId: payload.missesByPairId,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
