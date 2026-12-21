import type { ApiResponse, NotificationDto, NotificationsListResponseDto } from '@mock-exam/shared-types';
import { apiClient } from './api';

export const notificationsService = {
  async list(params?: { page?: number; limit?: number }): Promise<NotificationsListResponseDto> {
    const { data } = await apiClient.get<ApiResponse<NotificationsListResponseDto>>(
      '/notifications',
      { params }
    );
    return (
      data.data ?? {
        items: [],
        unreadCount: 0,
        pagination: { page: 1, limit: 10, total: 0, totalPages: 1 },
      }
    );
  },

  async markAsRead(id: string): Promise<NotificationDto> {
    const { data } = await apiClient.patch<ApiResponse<NotificationDto>>(
      `/notifications/${id}/read`
    );
    if (!data.data) throw new Error(data.message);
    return data.data;
  },

  async markAllAsRead(): Promise<void> {
    await apiClient.patch('/notifications/read-all');
  },
};

