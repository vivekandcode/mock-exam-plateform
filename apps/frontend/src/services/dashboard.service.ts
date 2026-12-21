import type { ApiResponse, DashboardSummaryDto } from '@mock-exam/shared-types';
import { apiClient } from './api';

export const dashboardService = {
  async getSummary(): Promise<DashboardSummaryDto> {
    const { data } = await apiClient.get<ApiResponse<DashboardSummaryDto>>('/dashboard/summary');
    if (!data.data) throw new Error(data.message);
    return data.data;
  },
};

