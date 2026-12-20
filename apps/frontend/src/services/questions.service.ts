import type { ApiResponse, QuestionDto } from '@mock-exam/shared-types';
import type { CreateQuestionInput, UpdateQuestionInput } from '@mock-exam/validations';
import { apiClient } from './api';

export const questionsService = {
  async listQuestions(params?: {
    search?: string;
    subject?: string;
    topic?: string;
    difficulty?: string;
  }): Promise<QuestionDto[]> {
    const { data } = await apiClient.get<ApiResponse<QuestionDto[]>>('/questions', { params });
    return data.data ?? [];
  },

  async getQuestion(id: string): Promise<QuestionDto> {
    const { data } = await apiClient.get<ApiResponse<QuestionDto>>(`/questions/${id}`);
    if (!data.data) throw new Error(data.message);
    return data.data;
  },

  async createQuestion(payload: CreateQuestionInput): Promise<QuestionDto> {
    const { data } = await apiClient.post<ApiResponse<QuestionDto>>('/questions', payload);
    if (!data.data) throw new Error(data.message);
    return data.data;
  },

  async updateQuestion(id: string, payload: UpdateQuestionInput): Promise<QuestionDto> {
    const { data } = await apiClient.put<ApiResponse<QuestionDto>>(`/questions/${id}`, payload);
    if (!data.data) throw new Error(data.message);
    return data.data;
  },

  async deleteQuestion(id: string): Promise<void> {
    await apiClient.delete(`/questions/${id}`);
  },
};
