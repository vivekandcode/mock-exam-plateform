import type { ApiResponse, PaginatedResponse, UserSummaryDto } from '@mock-exam/shared-types';
import type { UpdateUserInput } from '@mock-exam/validations';
import { apiClient } from './api';

export const usersService = {
  async listUsers(params?: {
    search?: string;
    roleId?: string;
    isActive?: string;
    page?: number;
    limit?: number;
  }): Promise<PaginatedResponse<UserSummaryDto>> {
    const { data } = await apiClient.get<ApiResponse<PaginatedResponse<UserSummaryDto>>>('/users', {
      params,
    });
    return data.data ?? { items: [], pagination: { page: 1, limit: 10, total: 0, totalPages: 1 } };
  },

  async getUser(id: string): Promise<UserSummaryDto> {
    const { data } = await apiClient.get<ApiResponse<UserSummaryDto>>(`/users/${id}`);
    if (!data.data) throw new Error(data.message);
    return data.data;
  },

  async updateUser(id: string, payload: UpdateUserInput): Promise<UserSummaryDto> {
    const { data } = await apiClient.put<ApiResponse<UserSummaryDto>>(`/users/${id}`, payload);
    if (!data.data) throw new Error(data.message);
    return data.data;
  },

  async deleteUser(id: string): Promise<void> {
    await apiClient.delete(`/users/${id}`);
  },
};

