import type {
  ApiResponse,
  FeedbackReportDto,
  PaginatedResponse,
} from '@mock-exam/shared-types';
import type {
  CreateFeedbackReportInput,
  UpdateFeedbackReportInput,
} from '@mock-exam/validations';
import { apiClient } from './api';

export const reportsService = {
  async listMy(params?: {
    type?: string;
    status?: string;
    search?: string;
    page?: number;
    limit?: number;
  }): Promise<PaginatedResponse<FeedbackReportDto>> {
    const { data } = await apiClient.get<ApiResponse<PaginatedResponse<FeedbackReportDto>>>(
      '/reports/my',
      { params }
    );
    return data.data ?? { items: [], pagination: { page: 1, limit: 10, total: 0, totalPages: 1 } };
  },

  async create(payload: CreateFeedbackReportInput): Promise<FeedbackReportDto> {
    const { data } = await apiClient.post<ApiResponse<FeedbackReportDto>>('/reports', payload);
    if (!data.data) throw new Error(data.message);
    return data.data;
  },

  async listAll(params?: {
    type?: string;
    status?: string;
    search?: string;
    page?: number;
    limit?: number;
  }): Promise<PaginatedResponse<FeedbackReportDto>> {
    const { data } = await apiClient.get<ApiResponse<PaginatedResponse<FeedbackReportDto>>>(
      '/reports',
      { params }
    );
    return data.data ?? { items: [], pagination: { page: 1, limit: 10, total: 0, totalPages: 1 } };
  },

  async update(id: string, payload: UpdateFeedbackReportInput): Promise<FeedbackReportDto> {
    const { data } = await apiClient.patch<ApiResponse<FeedbackReportDto>>(
      `/reports/${id}`,
      payload
    );
    if (!data.data) throw new Error(data.message);
    return data.data;
  },
};

