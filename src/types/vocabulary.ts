export type VocabularyPartOfSpeech =
  | "noun"
  | "verb"
  | "adjective"
  | "adverb"
  | "pronoun"
  | "preposition"
  | "conjunction"
  | "interjection"
  | "determiner"
  | "number"
  | "phrasal_verb"
  | "phrase"
  | "idiom";

export const PART_OF_SPEECH_LABELS: Record<VocabularyPartOfSpeech, string> = {
  noun: "danh từ",
  verb: "động từ",
  adjective: "tính từ",
  adverb: "trạng từ",
  pronoun: "đại từ",
  preposition: "giới từ",
  conjunction: "liên từ",
  interjection: "thán từ",
  determiner: "từ hạn định",
  number: "số từ",
  phrasal_verb: "cụm động từ",
  phrase: "cụm từ",
  idiom: "thành ngữ",
};

export const PART_OF_SPEECH_OPTIONS: Array<{
  value: VocabularyPartOfSpeech;
  label: string;
}> = (Object.keys(PART_OF_SPEECH_LABELS) as VocabularyPartOfSpeech[]).map(
  (key) => ({
    value: key,
    label: `${PART_OF_SPEECH_LABELS[key]} (${key})`,
  }),
);

export const getPartOfSpeechLabel = (pos?: string | null): string => {
  if (!pos) return "";
  return PART_OF_SPEECH_LABELS[pos as VocabularyPartOfSpeech] || pos;
};

export type VocabularyRating = "forgot" | "vague" | "almost" | "remembered";
export type VocabularyStudyMode = "learn" | "new" | "all";
export type VocabularyFieldKey =
  | "meaning"
  | "partOfSpeech"
  | "ipa"
  | "mnemonic"
  | "examples"
  | "audio"
  | "image";

export const VOCABULARY_FIELD_LABELS: Record<VocabularyFieldKey, string> = {
  meaning: "Nghĩa tiếng Việt",
  partOfSpeech: "Loại từ",
  ipa: "Phiên âm (IPA)",
  mnemonic: "Mẹo nhớ",
  examples: "Câu ví dụ (2 câu)",
  audio: "Âm thanh phát âm",
  image: "Ảnh minh hoạ",
};

export interface VocabularyExample {
  en: string;
  vi: string;
}

/* =====================================================
   STUDENT / STUDY TYPES
===================================================== */

export interface VocabularyStudyCounts {
  total: number;
  mastered: number;
  learning: number;
  notStarted: number;
}

export interface VocabularyTopicItem {
  id: string;
  title: string;
  description: string | null;
  publishedAt: string | null;
  counts: VocabularyStudyCounts;
  completed: boolean;
  completedAt: string | null;
  newWordsCount: number;
  hasUnseenNewWords: boolean;
}

export interface VocabularyNotificationItem {
  topicId: string;
  title: string;
  newWordsCount: number;
  latestAddedAt: string;
}

export interface VocabularyWordProgress {
  level: number;
  dueAt: string | null;
  masteredAt: string | null;
  reviewCount: number;
  lastReviewedAt: string | null;
}

export interface VocabularyStudyWord {
  id: string;
  term: string;
  meaningVi: string;
  partOfSpeech: VocabularyPartOfSpeech | string;
  ipa: string;
  mnemonic: string;
  examples: VocabularyExample[];
  audioUrl: string;
  imageUrl: string;
  position: number;
  addedAt: string;
  progress: VocabularyWordProgress | null;
}

export interface VocabularyStudyResponse {
  topic: {
    id: string;
    title: string;
    description: string | null;
  };
  mode: VocabularyStudyMode;
  serverNow: string;
  completed: boolean;
  completedAt: string | null;
  counts: VocabularyStudyCounts;
  words: VocabularyStudyWord[];
}

export interface VocabularyReviewResponse {
  entryId: string;
  progress: VocabularyWordProgress;
  counts: VocabularyStudyCounts;
  completed: boolean;
  justCompleted: boolean;
  serverNow: string;
}

export interface VocabularyRestartResponse {
  counts: VocabularyStudyCounts;
  completed: boolean;
}

/* =====================================================
   ADMIN / TEACHER MANAGEMENT TYPES
===================================================== */

export type VocabularyTopicStatus = "draft" | "published";

export interface AdminVocabularyTopicCounts {
  total: number;
  complete: number;
  incomplete: number;
  ready: number;
  generating: number;
  failed: number;
  unreviewed: number;
}

export interface AdminVocabularyTopic {
  id: string;
  title: string;
  description: string | null;
  status: VocabularyTopicStatus;
  isActive: boolean;
  publishedAt: string | null;
  createdByUserId: string | null;
  createdAt?: string;
  updatedAt?: string;
  counts: AdminVocabularyTopicCounts;
}

export interface AdminVocabularyWordAiState {
  pendingFields: VocabularyFieldKey[];
  failedFields: VocabularyFieldKey[];
  failureReason: string | null;
  failureMessage: string | null;
  error: string | null;
  model: string | null;
  nextRetryAt: string | null;
}

export interface AdminVocabularyWord {
  id: string;
  term: string;
  termKey: string;
  meaningVi: string | null;
  partOfSpeech: VocabularyPartOfSpeech | string | null;
  ipa: string | null;
  mnemonic: string | null;
  examples: VocabularyExample[];
  audioAssetId: string | null;
  audioUrl: string | null;
  imageAssetId: string | null;
  imageUrl: string | null;
  isComplete: boolean;
  missingFields: VocabularyFieldKey[];
  needsReview: boolean;
  reviewedAt: string | null;
  reviewedByUserId: string | null;
  updatedByUserId: string | null;
  ai: AdminVocabularyWordAiState;
  updatedAt: string;
  position?: number;
  addedAt?: string;
  usedInTopics: number;
  topics?: Array<{ id: string; title: string; status: VocabularyTopicStatus }>;
}

export type VocabularyMissingCounts = Record<VocabularyFieldKey, number>;

export interface AdminVocabularyTopicDetail extends AdminVocabularyTopic {
  missingCounts: VocabularyMissingCounts;
  words: AdminVocabularyWord[];
}

export type AdminVocabularyWordFilter =
  | "complete"
  | "incomplete"
  | "generating"
  | "failed"
  | "unreviewed";

export interface AdminVocabularyTopicQuery {
  page?: number;
  limit?: number;
  search?: string;
  status?: VocabularyTopicStatus;
  isActive?: boolean;
  sortBy?: "createdAt" | "updatedAt" | "title";
  sortOrder?: "asc" | "desc";
}

export interface AdminVocabularyTopicDetailQuery {
  page?: number;
  limit?: number;
  filter?: AdminVocabularyWordFilter;
  missing?: VocabularyFieldKey;
  search?: string;
}

/* =====================================================
   IMPORT TYPES
===================================================== */

export interface VocabularyImportRowInput {
  term: string;
  meaningVi?: string | null;
  partOfSpeech?: string | null;
  ipa?: string | null;
  mnemonic?: string | null;
  examples?: VocabularyExample[];
}

export interface VocabularyParseExcelResponse {
  rows: VocabularyImportRowInput[];
  skipped: number;
}

export type VocabularyImportRowStatus =
  | "new"
  | "reuse"
  | "duplicate_in_list"
  | "already_in_topic"
  | "invalid";

export interface VocabularyImportCandidate {
  id: string;
  meaningVi: string | null;
  partOfSpeech: string | null;
  ipa: string | null;
  isComplete: boolean;
  usedInTopics: number;
}

export interface VocabularyImportPreviewRow {
  index: number;
  term: string;
  termKey: string;
  status: VocabularyImportRowStatus;
  reason?: string;
  values?: {
    meaningVi?: string | null;
    partOfSpeech?: VocabularyPartOfSpeech | null;
    ipa?: string | null;
    mnemonic?: string | null;
    examples?: VocabularyExample[];
  };
  suggestedEntryId?: string;
  ignoredFields?: VocabularyFieldKey[];
  candidates?: VocabularyImportCandidate[];
}

export interface VocabularyImportPreviewResponse {
  summary: {
    total: number;
    new: number;
    reuse: number;
    skipped: number;
  };
  rows: VocabularyImportPreviewRow[];
}

export interface VocabularyImportCommitItem {
  term: string;
  entryId?: string;
  meaningVi?: string | null;
  partOfSpeech?: VocabularyPartOfSpeech | null;
  ipa?: string | null;
  mnemonic?: string | null;
  examples?: VocabularyExample[];
}

export interface VocabularyImportCommitResponse {
  added: number;
  created: number;
  reused: number;
  skipped: Array<{ term: string; reason: string }>;
}

/* =====================================================
   ENTRY EDIT, REVIEW & AI GENERATE TYPES
===================================================== */

export interface UpdateVocabularyEntryRequest {
  term?: string;
  meaningVi?: string | null;
  partOfSpeech?: VocabularyPartOfSpeech | null;
  ipa?: string | null;
  mnemonic?: string | null;
  examples?: VocabularyExample[];
  audioAssetId?: string | null;
  imageAssetId?: string | null;
  scope?: "all" | "topic";
  topicId?: string;
}

export interface ReviewVocabularyEntriesRequest {
  entryIds?: string[];
  all?: boolean;
  topicId?: string;
}

export interface ReviewVocabularyEntriesResponse {
  reviewed: number;
  skipped: Array<{ entryId: string; reason: string }>;
}

export interface GenerateVocabularyRequest {
  entryIds: string[];
  fields: VocabularyFieldKey[];
  mode?: "fill_empty" | "overwrite";
  topicId?: string;
}

export interface GenerateVocabularyPreviewResponse {
  /** Words waiting for audio/image: already queued + this request; over warnAt the dialog warns. */
  media: { warnAt: number; queued: number; requested: number };
  /** Rough AI calls, duration and USD cost of this request. */
  estimate: { calls: { text: number; audio: number; image: number }; seconds: number; costUsd: number };
  entries: number;
  fieldsQueued: number;
  byField: Partial<Record<VocabularyFieldKey, number>>;
  overwrites?: Array<{ entryId: string; term: string; field: VocabularyFieldKey }>;
  sharedEntries?: Array<{ entryId: string; term: string; usedInTopics: number }>;
}

export interface GenerateVocabularyResponse {
  queued: number;
  skipped: Array<{ entryId: string; reason: string }>;
}

/* =====================================================
   ADMIN VOCABULARY AI SETTINGS TYPES
===================================================== */

export interface VocabularyAiModelOption {
  name: string;
  displayName: string;
}

export interface VocabularyAiVoiceOption {
  id: string;
  displayName: string;
  accent?: string;
  gender?: string;
  description?: string;
}

export type VocabularyAiSettingSource = "db" | "env";

export interface VocabularyAiSettingsResponse {
  values: {
    textModel: string | null;
    textFallbackModel: string | null;
    ttsModel: string | null;
    ttsFallbackModel: string | null;
    ttsVoice: string | null;
    imageModel: string | null;
    imageFallbackModel: string | null;
  };
  sources: Record<keyof VocabularyAiSettingsResponse["values"], VocabularyAiSettingSource>;
  defaults: {
    text: string | null;
    textFallback: string | null;
    tts: string | null;
    ttsFallback: string | null;
    voice: string | null;
    image: string | null;
    imageFallback: string | null;
  };
  options: {
    available: boolean;
    text: VocabularyAiModelOption[];
    tts: VocabularyAiModelOption[];
    image: VocabularyAiModelOption[];
    other: VocabularyAiModelOption[];
    voices: VocabularyAiVoiceOption[];
    error?: string;
  };
  aiStatus: {
    configured: boolean;
    lastErrorAt: string | null;
    lastError: string | null;
    failedCount: number;
    pendingCount: number;
  };
  updatedAt: string | null;
  updatedByUserId: string | null;
}

export interface UpdateVocabularyAiSettingsRequest {
  textModel?: string | null;
  textFallbackModel?: string | null;
  ttsModel?: string | null;
  ttsFallbackModel?: string | null;
  ttsVoice?: string | null;
  imageModel?: string | null;
  imageFallbackModel?: string | null;
}

export type VocabularyAiTestKind = "text" | "tts" | "image";

export interface TestVocabularyAiRequest {
  kind?: VocabularyAiTestKind;
  model?: string;
  voice?: string;
  term?: string;
  meaningVi?: string;
  topic?: string;
}

export interface TestVocabularyAiResponse {
  ok: boolean;
  kind: VocabularyAiTestKind;
  model: string;
  term?: string;
  voice?: string;
  seconds?: number;
  durationMs?: number;
  result?: {
    meaningVi?: string;
    partOfSpeech?: string;
    ipa?: string;
    mnemonic?: string;
    examples?: VocabularyExample[];
  };
  audio?: string;
  image?: string;
  failureReason?: string | null;
  failureMessage?: string | null;
  error?: string | null;
}
