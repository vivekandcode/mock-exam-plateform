import type { ApiResponse, ExamPaperDto } from '@mock-exam/shared-types';
import type {
  AssignQuestionsInput,
  CreateExamPaperInput,
  UpdateExamPaperInput,
} from '@mock-exam/validations';
import { apiClient } from './api';

export const examsService = {
  async listExams(params?: { search?: string; status?: string }): Promise<ExamPaperDto[]> {
    const { data } = await apiClient.get<ApiResponse<ExamPaperDto[]>>('/exams', { params });
    return data.data ?? [];
  },

  async getExam(id: string): Promise<ExamPaperDto> {
    const { data } = await apiClient.get<ApiResponse<ExamPaperDto>>(`/exams/${id}`);
    if (!data.data) throw new Error(data.message);
    return data.data;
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
