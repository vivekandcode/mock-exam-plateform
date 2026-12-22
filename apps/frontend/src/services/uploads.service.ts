import type { ApiResponse } from '@mock-exam/shared-types';
import { apiClient } from './api';

export interface UploadedImageResult {
  url: string;
  publicId: string;
}

export const uploadsService = {
  async uploadImage(file: File, folder = 'questions'): Promise<UploadedImageResult> {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('folder', folder);

    const { data } = await apiClient.post<ApiResponse<UploadedImageResult>>(
      '/uploads/image',
      formData,
      {
        headers: { 'Content-Type': 'multipart/form-data' },
      }
    );
    if (!data.data) throw new Error(data.message);
    return data.data;
  },
};

