import { api, unwrap } from './client';
import type { AuthResponse, UserResponse } from '../types/erp';

export interface LoginPayload {
  email: string;
  password: string;
}

export interface VerifyOtpPayload {
  challengeToken: string;
  otp: string;
}

export interface UpdateSelfProfilePayload {
  phone?: string;
}

export interface ChangePasswordPayload {
  currentPassword: string;
  newPassword: string;
}

export interface ForgotPasswordPayload {
  email: string;
}

export interface ResetPasswordPayload {
  token: string;
  newPassword: string;
}

export const authApi = {
  login: (payload: LoginPayload) => unwrap(api.post('/auth/login', payload)) as Promise<AuthResponse>,
  verifyOtp: (payload: VerifyOtpPayload) =>
    unwrap(api.post('/auth/verify-otp', payload)) as Promise<AuthResponse>,
  refresh: () => unwrap(api.post('/auth/refresh', {})) as Promise<AuthResponse>,
  logout: () => api.post('/auth/logout', {}),
  me: () => unwrap(api.get('/auth/me')) as Promise<UserResponse>,
  updateMe: (payload: UpdateSelfProfilePayload) =>
    unwrap(api.put('/auth/me', payload)) as Promise<UserResponse>,
  changePassword: (payload: ChangePasswordPayload) => api.post('/auth/change-password', payload),
  forgotPassword: (payload: ForgotPasswordPayload) => api.post('/auth/forgot-password', payload),
  resetPassword: (payload: ResetPasswordPayload) => api.post('/auth/reset-password', payload),
};
