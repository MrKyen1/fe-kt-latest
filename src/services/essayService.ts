import { ApiEnvelope } from "../types/api";
import {
  AiSettingsResponse,
  AiUsageItem,
  AiUsageQuery,
  AiUsageScope,
  AiUsageSummaryQuery,
  AiUsageSummaryResponse,
  EssayGradingSettingsResponse,
  EssayImageAsset,
  GradeEssayRequest,
  TeacherEssayDetail,
  TeacherEssayListItem,
  TeacherEssayListQuery,
  TeacherEssaySummary,
  TestEssayGradingRequest,
  TestEssayGradingResponse,
  UpdateEssayGradingSettingsRequest,
} from "../types/essay";
import { apiClient, unwrapData, unwrapList } from "./apiClient";

export const essayService = {
  /**
   * Học sinh tải ảnh bài viết tay cho lượt làm bài (tối đa 5 ảnh, ≤ 10MB/ảnh, cạnh ngắn ≥ 400px).
   */
  async uploadStudentImages(attemptId: string, files: File[]): Promise<EssayImageAsset[]> {
    const formData = new FormData();
    files.forEach((file) => formData.append("files", file));
    return unwrapData(
      await apiClient.post<ApiEnvelope<EssayImageAsset[]>>(
        `/learning/student/attempts/${attemptId}/essay-images`,
        formData,
        { headers: { "Content-Type": "multipart/form-data" } },
      ),
    );
  },

  teacher: {
    async getSummary(): Promise<TeacherEssaySummary> {
      return unwrapData(
        await apiClient.get<ApiEnvelope<TeacherEssaySummary>>(
          "/learning/teacher/essay-answers/summary",
        ),
      );
    },

    async listAnswers(params?: TeacherEssayListQuery) {
      return unwrapList(
        await apiClient.get<ApiEnvelope<TeacherEssayListItem[]>>(
          "/learning/teacher/essay-answers",
          { params },
        ),
      );
    },

    async getAnswerDetail(answerId: string): Promise<TeacherEssayDetail> {
      return unwrapData(
        await apiClient.get<ApiEnvelope<TeacherEssayDetail>>(
          `/learning/teacher/essay-answers/${answerId}`,
        ),
      );
    },

    async uploadGraderImages(answerId: string, files: File[]): Promise<EssayImageAsset[]> {
      const formData = new FormData();
      files.forEach((file) => formData.append("files", file));
      return unwrapData(
        await apiClient.post<ApiEnvelope<EssayImageAsset[]>>(
          `/learning/teacher/essay-answers/${answerId}/images`,
          formData,
          { headers: { "Content-Type": "multipart/form-data" } },
        ),
      );
    },

    async gradeAnswer(answerId: string, payload: GradeEssayRequest): Promise<TeacherEssayDetail> {
      return unwrapData(
        await apiClient.put<ApiEnvelope<TeacherEssayDetail>>(
          `/learning/teacher/essay-answers/${answerId}/grade`,
          payload,
        ),
      );
    },

    async triggerAiGrade(answerId: string): Promise<TeacherEssayDetail> {
      return unwrapData(
        await apiClient.post<ApiEnvelope<TeacherEssayDetail>>(
          `/learning/teacher/essay-answers/${answerId}/ai-grade`,
        ),
      );
    },
  },

  admin: {
    async getGradingSettings(): Promise<EssayGradingSettingsResponse> {
      return unwrapData(
        await apiClient.get<ApiEnvelope<EssayGradingSettingsResponse>>(
          "/learning/essay-grading-settings",
        ),
      );
    },

    async updateGradingSettings(
      payload: UpdateEssayGradingSettingsRequest,
    ): Promise<EssayGradingSettingsResponse> {
      return unwrapData(
        await apiClient.put<ApiEnvelope<EssayGradingSettingsResponse>>(
          "/learning/essay-grading-settings",
          payload,
        ),
      );
    },

    async testGrading(
      payload: TestEssayGradingRequest,
    ): Promise<TestEssayGradingResponse> {
      return unwrapData(
        await apiClient.post<ApiEnvelope<TestEssayGradingResponse>>(
          "/learning/essay-grading-settings/test",
          payload,
        ),
      );
    },

    async retryFailedAi(): Promise<{ requeued: number }> {
      return unwrapData(
        await apiClient.post<ApiEnvelope<{ requeued: number }>>(
          "/learning/essay-grading-settings/retry-failed",
        ),
      );
    },

    async listAiUsage(scope: AiUsageScope, params?: AiUsageQuery) {
      return unwrapList(
        await apiClient.get<ApiEnvelope<AiUsageItem[]>>(`/ai-usage/${scope}`, {
          params,
        }),
      );
    },

    async getAiUsageSummary(
      scope: AiUsageScope,
      params?: AiUsageSummaryQuery,
    ): Promise<AiUsageSummaryResponse> {
      return unwrapData(
        await apiClient.get<ApiEnvelope<AiUsageSummaryResponse>>(
          `/ai-usage/${scope}/summary`,
          { params },
        ),
      );
    },

    async getAiSettings(): Promise<AiSettingsResponse> {
      return unwrapData(
        await apiClient.get<ApiEnvelope<AiSettingsResponse>>("/ai-settings"),
      );
    },

    async updateAiSettings(
      geminiApiKey: string | null,
    ): Promise<AiSettingsResponse> {
      return unwrapData(
        await apiClient.put<ApiEnvelope<AiSettingsResponse>>("/ai-settings", {
          geminiApiKey,
        }),
      );
    },
  },
};
