export type LanguageCode = 'en' | 'es';

export type CefrLevel = 'A1' | 'A2' | 'B1' | 'B2' | 'C1';

export type CorrectionMode = 'gentle' | 'detailed' | 'immersive';

export type AppTab = 'phonetics' | 'shadowing' | 'phrasebook' | 'game' | 'progress';

export type GeminiPrebuiltVoice = 'Kore' | 'Puck' | 'Charon' | 'Fenrir' | 'Zephyr';

export type VoiceAccent = 'en-US' | 'en-GB' | 'es-MX' | 'es-ES';

export type VoiceEngineMode = 'hybrid' | 'manual-device' | 'manual-only';

export type VoiceName = 'Kore';

export type VoiceId = string;

export type VoicePreference = 'auto' | VoiceId;

export interface VoiceProfile {
  id: VoiceId;
  apiVoiceName: GeminiPrebuiltVoice;
  language: LanguageCode;
  accent: VoiceAccent;
  engineMode: VoiceEngineMode;
  label: string;
  shortLabel: string;
  description: string;
  tone: 'female' | 'male';
  stylePrompt: string;
  deviceVoiceName?: string;
  isCustom?: boolean;
  source?: 'shared' | 'local';
}

export type ManualAudioCategory =
  | 'phoneme-drill'
  | 'phoneme-word'
  | 'phoneme-pair'
  | 'scenario-opening'
  | 'scenario-line'
  | 'phrasal-verb'
  | 'phrasal-example';

export interface ManualAudioMeta {
  key: string;
  slotKey: string;
  voiceScope: string;
  category: ManualAudioCategory;
  label: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  durationSeconds?: number;
  updatedAt: string;
  storage?: 'cloud' | 'local';
  cloudDocId?: string;
  staticUrl?: string;
}

export interface LanguageProfile {
  code: LanguageCode;
  name: string;
  nativeName: string;
  regionLabel: string;
  partnerName: string;
  partnerRole: string;
  voiceName: VoiceName;
  sampleGreeting: string;
  sampleGreetingEn: string;
}

export interface ScenarioGoal {
  id: string;
  label: string;
  keywords: string[];
}

export interface Scenario {
  id: string;
  title: string;
  category: 'Cotidiano' | 'Viajes' | 'Trabajo' | 'Social';
  recommendedLevel: CefrLevel;
  estimatedMinutes: number;
  summary: string;
  settingPrompt: string;
  partnerPersona: string;
  voiceName?: VoiceId;
  voiceStyle?: string;
  imageUrl: string;
  goals: ScenarioGoal[];
  openingLines: Record<LanguageCode, { text: string; translation: string; phonetic?: string }>;
  isCustom?: boolean;
}

export interface VocabularyNote {
  term: string;
  translation: string;
  phonetic?: string;
  example: string;
}

export interface CoachingFeedback {
  id: string;
  turnId: string;
  originalText: string;
  rating: 'natural' | 'minor_tweak' | 'rephrase';
  ratingLabel: string;
  improvedText: string;
  explanation: string;
  vocabulary?: VocabularyNote;
}

export interface TranscriptMessage {
  id: string;
  role: 'partner' | 'learner';
  text: string;
  translation?: string;
  phonetic?: string;
  timestamp: string;
  source: 'voice' | 'text';
  feedback?: CoachingFeedback;
}

export interface ReplyHint {
  id: string;
  text: string;
  translation: string;
  phonetic?: string;
  tone: string;
}

export interface PhraseEntry {
  id: string;
  language: LanguageCode;
  term: string;
  translation: string;
  phonetic?: string;
  example: string;
  contextTitle: string;
  mastered: boolean;
  savedAt: string;
}

export interface SessionTakeaway {
  point: string;
  example: string;
}

export interface SessionReviewData {
  summary: string;
  fluencyNote: string;
  strengths: string[];
  takeaways: SessionTakeaway[];
  suggestedNextFocus: string;
}

export interface PracticeSessionRecord {
  id: string;
  dateIso: string;
  language: LanguageCode;
  level: CefrLevel;
  scenarioTitle: string;
  durationSeconds: number;
  learnerTurns: number;
  goalsCompleted: number;
  goalsTotal: number;
  reviewSummary: string;
  takeaways: SessionTakeaway[];
}

export interface LessonGuide {
  focus: string;
  warmUpQuestion: string;
  keyPhrases: { phrase: string; meaning: string }[];
  speakingSteps: string[];
}

export type PhonemeCategory = 'vowels' | 'diphthongs' | 'consonants';

export interface PhonemeExample {
  word: string;
  ipa: string;
  meaning: string;
  tonguePosition: string;
}

export interface PhonemeMinimalPair {
  wordA: string;
  ipaA: string;
  meaningA: string;
  tonguePositionA: string;
  wordB: string;
  ipaB: string;
  meaningB: string;
  tonguePositionB: string;
}

export interface PhonemeEntry {
  id: string;
  symbol: string;
  category: PhonemeCategory;
  subLabel: string;
  voicing: 'Sonora' | 'Sorda';
  spanishGuide: string;
  mouthPosition: string;
  spanishSpeakerTip: string;
  commonSpellings: string;
  examples: PhonemeExample[];
  minimalPair?: PhonemeMinimalPair;
  spokenDrill: string;
}

export type LiveConnectionState = 'idle' | 'connecting' | 'connected' | 'error';
