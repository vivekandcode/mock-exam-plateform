import type {
  ApiResponse,
  AvailableExamDto,
  ExamAttemptSessionDto,
  ExamResultDto,
  ExamResultQuestionReviewDto,
  MyAttemptHistoryDto,
  PaginatedResponse,
} from '@mock-exam/shared-types';
import type { SaveAttemptAnswerInput } from '@mock-exam/validations';
import { apiClient } from './api';

export const attemptsService = {
  async listAvailableExams(params?: {
    search?: string;
    publishedFrom?: string;
    publishedTo?: string;
    page?: number;
    limit?: number;
  }): Promise<PaginatedResponse<AvailableExamDto>> {
    const { data } = await apiClient.get<ApiResponse<PaginatedResponse<AvailableExamDto>>>(
      '/attempts/available-exams',
      { params }
    );
    return data.data ?? { items: [], pagination: { page: 1, limit: 10, total: 0, totalPages: 1 } };
  },

  async listHistory(params?: {
    page?: number;
    limit?: number;
  }): Promise<PaginatedResponse<MyAttemptHistoryDto>> {
    const { data } = await apiClient.get<ApiResponse<PaginatedResponse<MyAttemptHistoryDto>>>(
      '/attempts/history',
      { params }
    );
    return data.data ?? { items: [], pagination: { page: 1, limit: 10, total: 0, totalPages: 1 } };
  },

  async getExamRules(examPaperId: string): Promise<AvailableExamDto> {
    const { data } = await apiClient.get<ApiResponse<AvailableExamDto>>(
      `/attempts/exams/${examPaperId}/rules`
    );
    if (!data.data) throw new Error(data.message);
    return data.data;
  },

  async startAttempt(examPaperId: string): Promise<{ attemptId: string; resumed: boolean }> {
    const { data } = await apiClient.post<
      ApiResponse<{ attemptId: string; resumed: boolean }>
    >('/attempts/start', { examPaperId });
    if (!data.data) throw new Error(data.message);
    return data.data;
  },

  async getAttemptSession(attemptId: string): Promise<ExamAttemptSessionDto> {
    const { data } = await apiClient.get<ApiResponse<ExamAttemptSessionDto>>(
      `/attempts/${attemptId}`
    );
    if (!data.data) throw new Error(data.message);
    return data.data;
  },

  async saveAnswer(attemptId: string, payload: SaveAttemptAnswerInput): Promise<void> {
    await apiClient.put(`/attempts/${attemptId}/answers`, payload);
  },

  async submitAttempt(attemptId: string): Promise<ExamResultDto> {
    const { data } = await apiClient.post<ApiResponse<ExamResultDto>>(
      `/attempts/${attemptId}/submit`
    );
    if (!data.data) throw new Error(data.message);
    return data.data;
  },

  async getResult(attemptId: string): Promise<ExamResultDto> {
    const { data } = await apiClient.get<ApiResponse<ExamResultDto>>(
      `/attempts/${attemptId}/result`
    );
    if (!data.data) throw new Error(data.message);
    return data.data;
  },

  async getResultQuestions(
    attemptId: string,
    params?: { page?: number; limit?: number }
  ): Promise<PaginatedResponse<ExamResultQuestionReviewDto>> {
    const { data } = await apiClient.get<
      ApiResponse<PaginatedResponse<ExamResultQuestionReviewDto>>
    >(`/attempts/${attemptId}/result/questions`, { params });
    return data.data ?? { items: [], pagination: { page: 1, limit: 10, total: 0, totalPages: 1 } };
  },
};
