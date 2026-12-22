import type {
  ApiResponse,
  ExamPaperDto,
  ExamPaperQuestionDto,
  PaginatedResponse,
  PermanentDeleteExamResultDto,
} from '@mock-exam/shared-types';
import type {
  AssignQuestionsInput,
  CreateExamPaperInput,
  UpdateExamPaperInput,
} from '@mock-exam/validations';
import { apiClient } from './api';

export const examsService = {
  async listExams(params?: {
    search?: string;
    status?: string;
    page?: number;
    limit?: number;
  }): Promise<PaginatedResponse<ExamPaperDto>> {
    const { data } = await apiClient.get<ApiResponse<PaginatedResponse<ExamPaperDto>>>('/exams', {
      params,
    });
    return data.data ?? { items: [], pagination: { page: 1, limit: 10, total: 0, totalPages: 1 } };
  },

  async getExam(id: string): Promise<ExamPaperDto> {
    const { data } = await apiClient.get<ApiResponse<ExamPaperDto>>(`/exams/${id}`);
    if (!data.data) throw new Error(data.message);
    return data.data;
  },

  async listExamQuestions(
    id: string,
    params?: { page?: number; limit?: number }
  ): Promise<PaginatedResponse<ExamPaperQuestionDto>> {
    const { data } = await apiClient.get<ApiResponse<PaginatedResponse<ExamPaperQuestionDto>>>(
      `/exams/${id}/questions`,
      { params }
    );
    return data.data ?? { items: [], pagination: { page: 1, limit: 10, total: 0, totalPages: 1 } };
  },

  async createExam(payload: CreateExamPaperInput): Promise<ExamPaperDto> {
    const { data } = await apiClient.post<ApiResponse<ExamPaperDto>>('/exams', payload);
    if (!data.data) throw new Error(data.message);
    return data.data;
  },

  async updateExam(id: string, payload: UpdateExamPaperInput): Promise<ExamPaperDto> {
    const { data } = await apiClient.put<ApiResponse<ExamPaperDto>>(`/exams/${id}`, payload);
    if (!data.data) throw new Error(data.message);
    return data.data;
  },

  async deleteExam(id: string): Promise<void> {
    await apiClient.delete(`/exams/${id}`);
  },

  async listDeletedExams(params?: {
    search?: string;
    page?: number;
    limit?: number;
  }): Promise<PaginatedResponse<ExamPaperDto>> {
    const { data } = await apiClient.get<ApiResponse<PaginatedResponse<ExamPaperDto>>>(
      '/exams/deleted',
      { params }
    );
    return data.data ?? { items: [], pagination: { page: 1, limit: 10, total: 0, totalPages: 1 } };
  },

  async permanentDeleteExam(id: string): Promise<PermanentDeleteExamResultDto> {
    const { data } = await apiClient.delete<ApiResponse<PermanentDeleteExamResultDto>>(
      `/exams/${id}/permanent`
    );
    if (!data.data) throw new Error(data.message);
    return data.data;
  },

  async assignQuestions(id: string, payload: AssignQuestionsInput): Promise<ExamPaperDto> {
    const { data } = await apiClient.post<ApiResponse<ExamPaperDto>>(
      `/exams/${id}/questions`,
      payload
    );
    if (!data.data) throw new Error(data.message);
    return data.data;
  },

  async removeQuestion(id: string, questionId: string): Promise<ExamPaperDto> {
    const { data } = await apiClient.delete<ApiResponse<ExamPaperDto>>(
      `/exams/${id}/questions/${questionId}`
    );
    if (!data.data) throw new Error(data.message);
    return data.data;
  },
};
