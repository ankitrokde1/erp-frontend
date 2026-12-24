import { createContext, useContext } from 'react';
import type { LoginPayload, VerifyOtpPayload } from '../api/auth.api';
import type { SystemRole, WorkspaceRole } from '../constants/roles';
import type { UserResponse } from '../types/erp';

export type LoginResult =
  | { otpRequired: false; user: UserResponse }
  | {
      otpRequired: true;
      challengeToken: string;
      otpExpiresInSeconds: number;
      maskedEmail: string;
    };

export interface AuthContextValue {
  user: UserResponse | null;
  loading: boolean;
  isAuthenticated: boolean;
  availableRoles: SystemRole[];
  activeRole: WorkspaceRole;
  isRolePreview: boolean;
  setActiveRole: (role: WorkspaceRole) => void;
  login: (payload: LoginPayload) => Promise<LoginResult>;
  verifyOtp: (payload: VerifyOtpPayload) => Promise<UserResponse>;
  logout: () => Promise<void>;
  clearSession: () => void;
  refreshProfile: () => Promise<void>;
  hasPermission: (permission: string) => boolean;
  hasAnyPermission: (permissions: string[]) => boolean;
  hasRole: (role: string) => boolean;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
