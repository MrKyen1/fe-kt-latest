import { ApiEnvelope, PaginationMeta } from "../types/api";
import {
  AdminVocabularyTopic,
  AdminVocabularyTopicDetail,
  AdminVocabularyTopicDetailQuery,
  AdminVocabularyTopicQuery,
  AdminVocabularyWord,
  GenerateVocabularyPreviewResponse,
  GenerateVocabularyRequest,
  GenerateVocabularyResponse,
  ReviewVocabularyEntriesRequest,
  ReviewVocabularyEntriesResponse,
  TestVocabularyAiRequest,
  TestVocabularyAiResponse,
  UpdateVocabularyAiSettingsRequest,
  UpdateVocabularyEntryRequest,
  VocabularyAiSettingsResponse,
  VocabularyImportCommitItem,
  VocabularyImportCommitResponse,
  VocabularyImportPreviewResponse,
  VocabularyImportRowInput,
  VocabularyNotificationItem,
  VocabularyParseExcelResponse,
  VocabularyRating,
  VocabularyRestartResponse,
  VocabularyReviewResponse,
  VocabularyStudyMode,
  VocabularyStudyResponse,
  VocabularyTopicItem,
} from "../types/vocabulary";
import { apiClient, unwrapData, unwrapList } from "./apiClient";

export const vocabularyService = {
  /* =====================================================
     STUDY / STUDENT APIS (all authenticated users)
  ===================================================== */
  study: {
    async listTopics(params?: { page?: number; limit?: number; search?: string }) {
      return unwrapList(
        await apiClient.get<ApiEnvelope<VocabularyTopicItem[]>>("/vocabulary/topics", {
          params,
        }),
      );
    },

    async getNotifications(): Promise<VocabularyNotificationItem[]> {
      return unwrapData(
        await apiClient.get<ApiEnvelope<VocabularyNotificationItem[]>>(
          "/vocabulary/notifications",
        ),
      );
    },

    async markNewWordsSeen(topicId: string): Promise<void> {
      await apiClient.post(`/vocabulary/topics/${topicId}/new-words/seen`);
    },

    async getStudySession(
      topicId: string,
      mode: VocabularyStudyMode = "learn",
    ): Promise<VocabularyStudyResponse> {
      return unwrapData(
        await apiClient.get<ApiEnvelope<VocabularyStudyResponse>>(
          `/vocabulary/topics/${topicId}/study`,
          { params: { mode } },
        ),
      );
    },

    async submitReview(
      topicId: string,
      entryId: string,
      rating: VocabularyRating,
    ): Promise<VocabularyReviewResponse> {
      return unwrapData(
        await apiClient.post<ApiEnvelope<VocabularyReviewResponse>>(
          `/vocabulary/topics/${topicId}/reviews`,
          { entryId, rating },
        ),
      );
    },

    async restartTopic(topicId: string): Promise<VocabularyRestartResponse> {
      return unwrapData(
        await apiClient.post<ApiEnvelope<VocabularyRestartResponse>>(
          `/vocabulary/topics/${topicId}/restart`,
        ),
      );
    },
  },

  /* =====================================================
     ADMIN / TEACHER MANAGEMENT APIS
  ===================================================== */
  admin: {
    async listTopics(params?: AdminVocabularyTopicQuery) {
      return unwrapList(
        await apiClient.get<ApiEnvelope<AdminVocabularyTopic[]>>(
          "/vocabulary/admin/topics",
          { params },
        ),
      );
    },

    async createTopic(payload: {
      title: string;
      description?: string;
    }): Promise<AdminVocabularyTopic> {
      return unwrapData(
        await apiClient.post<ApiEnvelope<AdminVocabularyTopic>>(
          "/vocabulary/admin/topics",
          payload,
        ),
      );
    },

    async getTopicDetail(
      topicId: string,
      params?: AdminVocabularyTopicDetailQuery,
    ): Promise<{ data: AdminVocabularyTopicDetail; meta?: PaginationMeta }> {
      const res = await apiClient.get<ApiEnvelope<AdminVocabularyTopicDetail>>(
        `/vocabulary/admin/topics/${topicId}`,
        { params },
      );
      return {
        data: res.data.data,
        meta: res.data.meta,
      };
    },

    async updateTopic(
      topicId: string,
      payload: { title?: string; description?: string | null },
    ): Promise<AdminVocabularyTopic> {
      return unwrapData(
        await apiClient.patch<ApiEnvelope<AdminVocabularyTopic>>(
          `/vocabulary/admin/topics/${topicId}`,
          payload,
        ),
      );
    },

    async deleteTopic(topicId: string, confirm = false) {
      return unwrapData(
        await apiClient.delete<ApiEnvelope<any>>(
          `/vocabulary/admin/topics/${topicId}`,
          { params: confirm ? { confirm: true } : undefined },
        ),
      );
    },

    async reactivateTopic(topicId: string): Promise<AdminVocabularyTopic> {
      return unwrapData(
        await apiClient.patch<ApiEnvelope<AdminVocabularyTopic>>(
          `/vocabulary/admin/topics/${topicId}/reactivate`,
        ),
      );
    },

    async publishTopic(topicId: string): Promise<AdminVocabularyTopic> {
      return unwrapData(
        await apiClient.post<ApiEnvelope<AdminVocabularyTopic>>(
          `/vocabulary/admin/topics/${topicId}/publish`,
        ),
      );
    },

    async unpublishTopic(topicId: string): Promise<AdminVocabularyTopic> {
      return unwrapData(
        await apiClient.post<ApiEnvelope<AdminVocabularyTopic>>(
          `/vocabulary/admin/topics/${topicId}/unpublish`,
        ),
      );
    },

    async removeWords(topicId: string, entryIds: string[]) {
      return unwrapData(
        await apiClient.post<ApiEnvelope<{ removed: number }>>(
          `/vocabulary/admin/topics/${topicId}/words/remove`,
          { entryIds },
        ),
      );
    },

    // Import (3 steps)
    async downloadImportTemplate(): Promise<Blob> {
      const res = await apiClient.get("/vocabulary/admin/import/template", {
        responseType: "blob",
      });
      return res.data;
    },

    async parseExcel(file: File): Promise<VocabularyParseExcelResponse> {
      const formData = new FormData();
      formData.append("file", file);
      return unwrapData(
        await apiClient.post<ApiEnvelope<VocabularyParseExcelResponse>>(
          "/vocabulary/admin/import/parse-excel",
          formData,
          { headers: { "Content-Type": "multipart/form-data" } },
        ),
      );
    },

    async previewImport(
      topicId: string,
      rows: VocabularyImportRowInput[],
    ): Promise<VocabularyImportPreviewResponse> {
      return unwrapData(
        await apiClient.post<ApiEnvelope<VocabularyImportPreviewResponse>>(
          `/vocabulary/admin/topics/${topicId}/import/preview`,
          { rows },
        ),
      );
    },

    async commitImport(
      topicId: string,
      items: VocabularyImportCommitItem[],
    ): Promise<VocabularyImportCommitResponse> {
      return unwrapData(
        await apiClient.post<ApiEnvelope<VocabularyImportCommitResponse>>(
          `/vocabulary/admin/topics/${topicId}/import/commit`,
          { items },
        ),
      );
    },

    // Entries, Review & AI Generate
    async getEntry(entryId: string): Promise<AdminVocabularyWord> {
      return unwrapData(
        await apiClient.get<ApiEnvelope<AdminVocabularyWord>>(
          `/vocabulary/admin/entries/${entryId}`,
        ),
      );
    },

    async updateEntry(
      entryId: string,
      payload: UpdateVocabularyEntryRequest,
    ): Promise<AdminVocabularyWord> {
      return unwrapData(
        await apiClient.patch<ApiEnvelope<AdminVocabularyWord>>(
          `/vocabulary/admin/entries/${entryId}`,
          payload,
        ),
      );
    },

    async reviewEntries(
      payload: ReviewVocabularyEntriesRequest,
    ): Promise<ReviewVocabularyEntriesResponse> {
      return unwrapData(
        await apiClient.post<ApiEnvelope<ReviewVocabularyEntriesResponse>>(
          "/vocabulary/admin/entries/review",
          payload,
        ),
      );
    },

    async previewGenerate(
      payload: GenerateVocabularyRequest,
    ): Promise<GenerateVocabularyPreviewResponse> {
      return unwrapData(
        await apiClient.post<ApiEnvelope<GenerateVocabularyPreviewResponse>>(
          "/vocabulary/admin/entries/generate/preview",
          payload,
        ),
      );
    },

    async cancelGeneration(topicId: string): Promise<{ cancelled: number }> {
      return unwrapData(
        await apiClient.post<ApiEnvelope<{ cancelled: number }>>(
          `/vocabulary/admin/topics/${topicId}/ai/cancel`,
        ),
      );
    },

    async generateEntries(
      payload: GenerateVocabularyRequest,
    ): Promise<GenerateVocabularyResponse> {
      return unwrapData(
        await apiClient.post<ApiEnvelope<GenerateVocabularyResponse>>(
          "/vocabulary/admin/entries/generate",
          payload,
        ),
      );
    },

    // AI Settings (Admin only: learning.manage)
    async getAiSettings(): Promise<VocabularyAiSettingsResponse> {
      return unwrapData(
        await apiClient.get<ApiEnvelope<VocabularyAiSettingsResponse>>(
          "/vocabulary/admin/ai-settings",
        ),
      );
    },

    async updateAiSettings(
      payload: UpdateVocabularyAiSettingsRequest,
    ): Promise<VocabularyAiSettingsResponse> {
      return unwrapData(
        await apiClient.put<ApiEnvelope<VocabularyAiSettingsResponse>>(
          "/vocabulary/admin/ai-settings",
          payload,
        ),
      );
    },

    async testAiSetting(
      payload: TestVocabularyAiRequest,
    ): Promise<TestVocabularyAiResponse> {
      return unwrapData(
        await apiClient.post<ApiEnvelope<TestVocabularyAiResponse>>(
          "/vocabulary/admin/ai-settings/test",
          payload,
        ),
      );
    },

    async retryFailedAi(): Promise<{ requeued: number }> {
      return unwrapData(
        await apiClient.post<ApiEnvelope<{ requeued: number }>>(
          "/vocabulary/admin/ai-settings/retry-failed",
        ),
      );
    },
  },
};
