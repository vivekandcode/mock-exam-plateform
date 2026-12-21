import type { ApiResponse, NoticeDto, PaginatedResponse } from '@mock-exam/shared-types';
import type { CreateNoticeInput, UpdateNoticeInput } from '@mock-exam/validations';
import { apiClient } from './api';

export const noticesService = {
  async listActive(limit = 10): Promise<NoticeDto[]> {
    const { data } = await apiClient.get<ApiResponse<NoticeDto[]>>('/notices/active', {
      params: { limit },
    });
    return data.data ?? [];
  },

  async listAll(params?: {
    search?: string;
    isActive?: string;
    page?: number;
    limit?: number;
  }): Promise<PaginatedResponse<NoticeDto>> {
    const { data } = await apiClient.get<ApiResponse<PaginatedResponse<NoticeDto>>>('/notices', {
      params,
    });
    return data.data ?? { items: [], pagination: { page: 1, limit: 10, total: 0, totalPages: 1 } };
  },

  async createNotice(payload: CreateNoticeInput): Promise<NoticeDto> {
    const { data } = await apiClient.post<ApiResponse<NoticeDto>>('/notices', payload);
    if (!data.data) throw new Error(data.message);
    return data.data;
  },

  async updateNotice(id: string, payload: UpdateNoticeInput): Promise<NoticeDto> {
    const { data } = await apiClient.put<ApiResponse<NoticeDto>>(`/notices/${id}`, payload);
    if (!data.data) throw new Error(data.message);
    return data.data;
  },

  async deleteNotice(id: string): Promise<void> {
    await apiClient.delete(`/notices/${id}`);
  },
};

