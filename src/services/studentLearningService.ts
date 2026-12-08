import { ApiEnvelope } from "../types/api";
import { PaginationQuery } from "../types/api";
import {
  Attempt,
  StudentCurriculumAssignment,
  StudentExamAssignment,
} from "../types/backend";
import {
  SubmitAttemptRequest,
  SubmitAnswerRequest,
  StudentLeaderboardResponse,
  StudentLeaderboardData,
  AttemptReportData,
} from "../types/learning";
import { apiClient, unwrapData, unwrapList } from "./apiClient";

export const studentLearningService = {
  /**
   * Curriculum access:
   * - Học sinh thấy curriculum từ 2 nguồn:
   *   1. class-curriculum: lớp được gắn curriculum → toàn lớp thấy
   *   2. direct enrollment: được giao trực tiếp không qua lớp
   * - Backend tự merge cả 2 nguồn vào /student/curriculums
   */
  curriculums: {
    async list(params?: PaginationQuery & { curriculumId?: string; enrollmentId?: string; status?: string }) {
      return unwrapList(
        await apiClient.get<ApiEnvelope<StudentCurriculumAssignment[]>>(
          "/learning/student/curriculums",
          { params },
        ),
      );
    },

    /**
     * Lấy chi tiết curriculum và exam progress.
     * @param curriculumId - ID của curriculum (không phải enrollmentId)
     */
    async get(curriculumId: string) {
      return unwrapData(
        await apiClient.get<ApiEnvelope<StudentCurriculumAssignment>>(
          `/learning/student/curriculums/${curriculumId}`,
        ),
      );
    },

    /**
     * Bắt đầu attempt cho 1 exam trong curriculum.
     * @param curriculumId - ID của curriculum
     * @param examId - ID của exam
     * @param payload - Tùy chọn restart: true để làm lại toàn bộ đề (khi đã hoàn thành 100%)
     */
    async startAttempt(curriculumId: string, examId: string, payload?: { restart?: boolean }) {
      return unwrapData(
        await apiClient.post<ApiEnvelope<Attempt>>(
          `/learning/student/curriculums/${curriculumId}/exams/${examId}/attempts`,
          payload ?? {},
        ),
      );
    },
  },

  /**
   * Exam assignments (bài thi được giáo viên giao trực tiếp)
   */
  examAssignments: {
    async list(params?: PaginationQuery & { status?: string }) {
      return unwrapList(
        await apiClient.get<ApiEnvelope<StudentExamAssignment[]>>(
          "/learning/student/exam-assignments",
          { params },
        ),
      );
    },

    async get(assignmentStudentId: string) {
      return unwrapData(
        await apiClient.get<ApiEnvelope<StudentExamAssignment>>(
          `/learning/student/exam-assignments/${assignmentStudentId}`,
        ),
      );
    },

    /**
     * Bắt đầu attempt cho 1 exam cụ thể trong assignment.
     * @param assignmentStudentId - ID của exam_assignment_students record
     * @param examId - ID của exam muốn làm
     * @param payload - Tùy chọn restart: true để làm lại toàn bộ đề (khi đã hoàn thành 100%)
     */
    async startAttempt(assignmentStudentId: string, examId: string, payload?: { restart?: boolean }) {
      return unwrapData(
        await apiClient.post<ApiEnvelope<Attempt>>(
          `/learning/student/exam-assignments/${assignmentStudentId}/exams/${examId}/attempts`,
          payload ?? {},
        ),
      );
    },

    async attempts(assignmentStudentId: string) {
      return unwrapList(
        await apiClient.get<ApiEnvelope<Attempt[]>>(
          `/learning/student/exam-assignments/${assignmentStudentId}/attempts`,
        ),
      );
    },
  },

  attempts: {
    async get(attemptId: string) {
      return unwrapData(
        await apiClient.get<ApiEnvelope<Attempt>>(
          `/learning/student/attempts/${attemptId}`,
        ),
      );
    },

    /**
     * Submit từng câu sau khi student chọn/điền đáp án.
     * BE chấm ngị và trả isCorrect, correctAnswer, feedback ngay.
     * Câu đã submit bị khóa (answeredAt ≠ null), nếu submit lại → 409.
     */
    async submitAnswer(attemptId: string, questionId: string, payload: SubmitAnswerRequest) {
      return unwrapData(
        await apiClient.post<ApiEnvelope<{
          id?: string;
          questionId: string;
          questionType?: string;
          orderIndex?: number;
          answer: unknown;
          correctAnswer: unknown;
          answeredAt: string;
          score: string;
          maxScore: string;
          isCorrect?: boolean;
          feedback?: Record<string, unknown>;
          question?: Record<string, unknown>;
          essay?: import("../types/essay").EssayResult;
          cumulativeScore?: string | number;
          cumulativeMaxScore?: string | number;
          cumulativeCorrectCount?: number;
          totalQuestions?: number;
        }>>(
          `/learning/student/attempts/${attemptId}/answers/${questionId}/submit`,
          payload,
        ),
      );
    },

    /**
     * Lưu đáp án tạm thời cho từng câu (chỉ dùng cho lượt thi đầu tiên - isInitialExamAttempt).
     * Endpoint Backend: PUT /learning/student/attempts/:attemptId/answers/:questionId
     */
    async saveAnswer(attemptId: string, questionId: string, payload: SubmitAnswerRequest) {
      return unwrapData(
        await apiClient.put<ApiEnvelope<{
          attemptId: string;
          questionId: string;
          answer: unknown;
          answeredAt: string;
        }>>(
          `/learning/student/attempts/${attemptId}/answers/${questionId}`,
          payload,
        ),
      );
    },

    /**
     * Báo cáo đầy đủ các lượt làm lại (API ngày 2026-10-11, bổ sung summary ngày 2026-10-23)
     * GET /api/v1/learning/student/attempts/:attemptId/report?page=1&limit=20
     */
    async getReport(attemptId: string, page = 1, limit = 20): Promise<{ data: AttemptReportData; meta?: any }> {
      const response = await apiClient.get<ApiEnvelope<AttemptReportData>>(
        `/learning/student/attempts/${attemptId}/report`,
        { params: { page, limit } },
      );
      const data = unwrapData(response);
      return {
        data,
        meta: (response.data as any)?.meta || (data as any)?.meta,
      };
    },

    /**
     * Bảng xếp hạng trong phạm vi bài giao (API ngày 2026-10-23)
     * GET /api/v1/learning/student/attempts/:attemptId/leaderboard?page=1&limit=20
     */
    async getLeaderboard(attemptId: string, page = 1, limit = 20): Promise<StudentLeaderboardResponse> {
      const response = await apiClient.get<ApiEnvelope<StudentLeaderboardData>>(
        `/learning/student/attempts/${attemptId}/leaderboard`,
        { params: { page, limit } },
      );
      return {
        data: unwrapData(response),
        meta: (response.data as any)?.meta || { page, limit, total: 0, totalPages: 1 },
      };
    },

    /**
     * Nộp toàn bộ attempt (finish).
     * Body có thể rỗng {} hoặc gửi thêm answers[] cho câu chưa submit.
     */
    async submit(attemptId: string, payload: SubmitAttemptRequest) {
      return unwrapData(
        await apiClient.post<ApiEnvelope<Attempt>>(
          `/learning/student/attempts/${attemptId}/submit`,
          payload,
        ),
      );
    },
  },
};
