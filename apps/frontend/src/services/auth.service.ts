import type { ApiResponse, AuthResponse, AuthUser } from '@mock-exam/shared-types';
import type {
  ForgotPasswordInput,
  LoginInput,
  RegisterInput,
  ResetPasswordInput,
  VerifyResetOtpInput,
} from '@mock-exam/validations';
import { apiClient } from './api';

export const authService = {
  async register(input: RegisterInput): Promise<AuthResponse> {
    const { data } = await apiClient.post<ApiResponse<AuthResponse>>('/auth/register', input);
    if (!data.data) {
      throw new Error(data.message || 'Registration failed');
    }
    return data.data;
  },

  async login(input: LoginInput): Promise<AuthResponse> {
    const { data } = await apiClient.post<ApiResponse<AuthResponse>>('/auth/login', input);
    if (!data.data) {
      throw new Error(data.message || 'Login failed');
    }
    return data.data;
  },

  async getMe(): Promise<AuthUser> {
    const { data } = await apiClient.get<ApiResponse<{ user: AuthUser }>>('/auth/me');
    if (!data.data?.user) {
      throw new Error(data.message || 'Failed to fetch current user');
    }
    return data.data.user;
  },

  async forgotPassword(input: ForgotPasswordInput): Promise<{ message: string }> {
    const { data } = await apiClient.post<ApiResponse<{ message: string }>>(
      '/auth/forgot-password',
      input
    );
    return { message: data.message };
  },

  async verifyResetOtp(input: VerifyResetOtpInput): Promise<{ valid: boolean }> {
    const { data } = await apiClient.post<ApiResponse<{ valid: boolean }>>(
      '/auth/verify-reset-otp',
      input
    );
    return data.data ?? { valid: true };
  },

  async resetPassword(input: ResetPasswordInput): Promise<{ message: string }> {
    const { data } = await apiClient.post<ApiResponse<{ message: string }>>(
      '/auth/reset-password',
      input
    );
    return { message: data.message };
  },
};
