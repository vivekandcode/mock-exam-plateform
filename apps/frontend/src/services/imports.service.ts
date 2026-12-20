import type { ImportQuestionsResultDto } from '@mock-exam/shared-types';
import { ACCESS_TOKEN_KEY, apiClient, refreshAccessToken } from './api';

export interface ImportProgressUpdate {
  stage: string;
  percent: number;
  current: number;
  total: number;
}

export class ImportApiError extends Error {
  public readonly result?: ImportQuestionsResultDto;

  constructor(message: string, result?: ImportQuestionsResultDto) {
    super(message);
    this.result = result;
  }
}

export const importsService = {
  async downloadTemplate(): Promise<void> {
    const response = await apiClient.get<Blob>('/imports/template', {
      responseType: 'blob',
    });
    const url = window.URL.createObjectURL(response.data);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', 'questions-import-template.csv');
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  },

  async importQuestions(
    file: File,
    examPaperId?: string,
    onProgress?: (update: ImportProgressUpdate) => void
  ): Promise<ImportQuestionsResultDto> {
    const formData = new FormData();
    formData.append('file', file);
    if (examPaperId) {
      formData.append('examPaperId', examPaperId);
    }

    const baseURL = (import.meta.env.VITE_API_URL || 'http://localhost:3000/api').replace(
      /\/+$/,
      ''
    );
    const token = (() => {
      try {
        return window.localStorage.getItem(ACCESS_TOKEN_KEY);
      } catch {
        return null;
      }
    })();

    let response = await fetch(`${baseURL}/imports/questions?stream=true`, {
      method: 'POST',
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      body: formData,
    });

    if (response.status === 401) {
      const newAccessToken = await refreshAccessToken();
      if (newAccessToken) {
        response = await fetch(`${baseURL}/imports/questions?stream=true`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${newAccessToken}` },
          body: formData,
        });
      }
    }

    if (!response.ok || !response.body) {
      let message = 'Failed to import questions';
      try {
        const json = (await response.json()) as { message?: string };
        if (json.message) message = json.message;
      } catch {
        // Ignore non-JSON error bodies
      }
      throw new ImportApiError(message);
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder('utf-8');
    let buffer = '';
    let finalResult: ImportQuestionsResultDto | null = null;

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed) continue;

        const event = JSON.parse(trimmed) as
          | { type: 'progress'; stage: string; percent: number; current: number; total: number }
          | { type: 'done'; message: string; data: ImportQuestionsResultDto }
          | { type: 'error'; message: string; data?: ImportQuestionsResultDto };

        if (event.type === 'progress') {
          onProgress?.({
            stage: event.stage,
            percent: event.percent,
            current: event.current,
            total: event.total,
          });
        } else if (event.type === 'error') {
          throw new ImportApiError(event.message, event.data);
        } else if (event.type === 'done') {
          finalResult = event.data;
        }
      }
    }

    if (!finalResult) {
      throw new ImportApiError('Import stream ended unexpectedly without a result');
    }

    return finalResult;
  },
};
