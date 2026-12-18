export type EssayGradingStatus = "auto_graded" | "pending" | "graded";

export type EssayAnswerStatus =
  | "pending_ai"
  | "needs_teacher"
  | "graded"
  | "unanswered";

export type EssayAiConfidence = "high" | "low" | null;

export interface EssayImageAsset {
  id: string;
  url: string;
}

export interface EssayCriterion {
  name: string;
  points: number | string;
  maxPoints: number | string;
  comment?: string | null;
}

export interface EssayQuestionDetail {
  maxPoints: number;
  rubric?: string | null;
  sampleAnswer?: string | null;
  allowImages?: boolean;
}

export interface EssayAnswerPayload {
  text?: string;
  imageAssetIds?: string[];
  images?: EssayImageAsset[];
}

export interface EssayResult {
  answerId?: string;
  status: EssayAnswerStatus;
  points: string | number | null;
  maxPoints: string | number;
  comment: string | null;
  gradedBy: "ai" | "teacher" | null;
  gradedAt: string | null;
  graderImages?: EssayImageAsset[];
  criteria?: EssayCriterion[];
}

export interface TeacherEssaySummary {
  needsTeacher: number;
  pendingAi: number;
  lowConfidence: number;
}

export type TeacherEssayListStatus =
  | "needs_teacher"
  | "low_confidence"
  | "pending_ai"
  | "graded"
  | "all";

export interface TeacherEssayListQuery {
  status?: TeacherEssayListStatus;
  examAssignmentId?: string;
  curriculumAssignmentId?: string;
  classId?: string;
  page?: number;
  limit?: number;
}

export interface TeacherEssayListItem {
  answerId: string;
  attemptId: string;
  source: "exam_assignment" | "curriculum";
  examAssignmentId: string | null;
  curriculumAssignmentId: string | null;
  assignmentTitle: string | null;
  examId: string;
  examTitle: string;
  attemptNumber: number;
  isRedo: boolean;
  studentId: string;
  studentCode: string;
  studentName: string;
  prompt: string;
  answeredAt: string | null;
  status: EssayAnswerStatus;
  points: string | number | null;
  maxPoints: string | number;
  gradedBy: "ai" | "teacher" | null;
  gradedAt: string | null;
  aiConfidence: EssayAiConfidence;
  aiFailureReason: string | null;
  aiFailureMessage: string | null;
}

export interface TeacherEssayAiInfo {
  criteria?: EssayCriterion[];
  transcription?: string | null;
  confidence?: EssayAiConfidence;
  model?: string | null;
  attempts?: number;
  failureReason?: string | null;
  failureMessage?: string | null;
  nextRetryAt?: string | null;
}

export interface TeacherEssayDetail {
  answerId: string;
  attemptId: string;
  attemptNumber: number;
  isRedo: boolean;
  exam: { id: string; title: string };
  student: { id: string; code: string; fullName: string };
  question: {
    prompt: string;
    instruction: string | null;
    media?: Array<any>;
    maxPoints: string | number;
    rubric?: string | null;
    sampleAnswer?: string | null;
  };
  answer: {
    text?: string | null;
    imageAssetIds?: string[];
    images?: EssayImageAsset[];
  };
  answeredAt: string | null;
  essay: EssayResult;
  ai?: TeacherEssayAiInfo | null;
}

export interface GradeEssayRequest {
  points: number;
  comment?: string;
  imageAssetIds?: string[];
}

export interface EssayModelOption {
  name: string;
  displayName: string;
}

export type EssayModelSource = "db" | "env";

export interface EssayGradingModelsConfig {
  values: {
    model: string | null;
    fallbackModel: string | null;
  };
  sources: {
    model: EssayModelSource;
    fallbackModel: EssayModelSource;
  };
  defaults: {
    model: string | null;
    fallbackModel: string | null;
  };
  options: {
    available: boolean;
    text: EssayModelOption[];
    other: EssayModelOption[];
    error?: string;
  };
}

export interface EssayGradingSettingsResponse {
  instructions: string;
  updatedAt: string | null;
  limits: {
    instructionsChars: number;
    maxPoints: number;
    pointStep: number;
  };
  aiStatus: {
    configured: boolean;
    model: string | null;
    fallbackModel: string | null;
    lastErrorAt: string | null;
    lastError: string | null;
    needsTeacherCount: number;
  };
  models?: EssayGradingModelsConfig;
}

export interface UpdateEssayGradingSettingsRequest {
  instructions?: string;
  model?: string | null;
  fallbackModel?: string | null;
}

export interface TestEssayGradingRequest {
  model?: string;
  instructions?: string;
  prompt?: string;
  rubric?: string;
  answerText?: string;
  maxPoints?: number;
}

export interface TestEssayGradingSample {
  prompt: string;
  rubric?: string | null;
  answerText: string;
  maxPoints: number;
}

export interface TestEssayGradingResponse {
  ok: boolean;
  model: string;
  durationMs: number;
  sample: TestEssayGradingSample;
  result?: {
    points: number;
    maxPoints: number;
    comment: string;
    criteria?: EssayCriterion[];
    confidence?: EssayAiConfidence;
  };
  failureReason?: string | null;
  failureMessage?: string | null;
  error?: string | null;
}

export type AiUsageScope = "essay" | "vocabulary";

export type AiUsageFeature =
  | "essay_grading"
  | "essay_settings_test"
  | "vocab_text"
  | "vocab_tts"
  | "vocab_image"
  | "vocab_settings_test";

export type AiUsageStatus = "success" | "error";

export interface AiUsageRequestedBy {
  id: string;
  fullName?: string | null;
  code?: string | null;
  email?: string | null;
}

export interface AiUsageItem {
  id: string;
  feature: AiUsageFeature | string;
  model: string;
  isFallback: boolean;
  status: AiUsageStatus;
  failureReason: string | null;
  error: string | null;
  targetType: string | null;
  targetIds: string[];
  terms?: string[];
  topic?: { id: string; title?: string; name?: string } | null;
  requestedBy: AiUsageRequestedBy | null;
  promptTokens: number | null;
  outputTokens: number | null;
  totalTokens: number | null;
  durationMs: number | null;
  createdAt: string;
}

export interface AiUsageQuery {
  page?: number;
  limit?: number;
  feature?: AiUsageFeature | string;
  status?: AiUsageStatus;
  model?: string;
  requestedByUserId?: string;
  topicId?: string;
  from?: string;
  to?: string;
  sortOrder?: "asc" | "desc";
}

export type AiUsageSummaryGroupBy = "day" | "feature" | "model" | "user";

export interface AiUsageSummaryQuery {
  groupBy?: AiUsageSummaryGroupBy;
  feature?: AiUsageFeature | string;
  status?: AiUsageStatus;
  model?: string;
  requestedByUserId?: string;
  topicId?: string;
  from?: string;
  to?: string;
}

export interface AiUsageTotals {
  calls: number;
  errors: number;
  promptTokens: number;
  outputTokens: number;
  totalTokens: number;
}

export interface AiUsageSummaryGroup extends AiUsageTotals {
  key: string | null;
  label: string | null;
}

export interface AiUsageSummaryResponse {
  groupBy: AiUsageSummaryGroupBy;
  totals: AiUsageTotals;
  groups: AiUsageSummaryGroup[];
}

export interface GeminiApiKeyStatus {
  configured: boolean;
  source: "db" | "env" | null;
  last4: string | null;
  canSaveOnWeb: boolean;
  envConfigured: boolean;
  savedKeyUnreadable: boolean;
  updatedAt: string | null;
  updatedByUserId: string | null;
}

export interface AiSettingsResponse {
  geminiApiKey: GeminiApiKeyStatus;
}
