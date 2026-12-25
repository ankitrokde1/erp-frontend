import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { authApi, type LoginPayload, type VerifyOtpPayload } from '../api/auth.api';
import { registerSessionExpiredHandler } from '../api/client';
import { useToast } from './toastContextValue';
import { AuthContext, type AuthContextValue, type LoginResult } from './authContextValue';
import {
  SYSTEM_ROLES,
  SYSTEM_ROLE_PERMISSIONS,
  getAvailableSystemRoles,
  resolveDefaultWorkspaceRole,
  type WorkspaceRole,
} from '../constants/roles';
import type { UserResponse } from '../types/erp';
import { parseApiError } from '../utils/format';

const ACTIVE_ROLE_STORAGE_KEY = 'veridoxa_active_workspace_role';

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedRole, setSelectedRole] = useState<WorkspaceRole | null>(() => {
    const saved = window.sessionStorage.getItem(ACTIVE_ROLE_STORAGE_KEY);
    return saved ? (saved as WorkspaceRole) : null;
  });

  const userRef = useRef<UserResponse | null>(null);
  useEffect(() => {
    userRef.current = user;
  }, [user]);

  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const clearSession = useCallback(() => {
    setUser(null);
    setSelectedRole(null);
    window.sessionStorage.removeItem(ACTIVE_ROLE_STORAGE_KEY);
    queryClient.clear();
  }, [queryClient]);

  const refreshProfile = useCallback(async () => {
    const profile = await authApi.me();
    setUser(profile);
  }, []);

  useEffect(() => {
    registerSessionExpiredHandler(() => {
      if (userRef.current) {
        showToast('Your session has expired. Please sign in again.', 'error');
      }
      clearSession();
    });
  }, [clearSession, showToast]);

  useEffect(() => {
    let active = true;
    authApi
      .me()
      .then((profile) => {
        if (active) setUser(profile);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setUser(null);
        const parsed = parseApiError(err);
        if (parsed.status !== 401) showToast(parsed.message, 'error');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [showToast]);

  const isSuperAdminAccount = !!user?.roles.includes('ROLE_SUPER_ADMIN');
  const isRolePreviewEnabled = import.meta.env.VITE_ENABLE_ROLE_PREVIEW === 'true';

  const availableRoles = useMemo(
    () =>
      isRolePreviewEnabled && isSuperAdminAccount
        ? [...SYSTEM_ROLES]
        : getAvailableSystemRoles(user?.roles || []),
    [isRolePreviewEnabled, isSuperAdminAccount, user?.roles],
  );

  const activeRole = useMemo<WorkspaceRole>(() => {
    if (!user) return 'CUSTOM_WORKSPACE';
    if (
      selectedRole &&
      (availableRoles as readonly string[]).includes(selectedRole)
    ) {
      return selectedRole;
    }
    return resolveDefaultWorkspaceRole(user.roles);
  }, [user, selectedRole, availableRoles]);

  const isRolePreview =
    isRolePreviewEnabled &&
    !!user &&
    isSuperAdminAccount &&
    activeRole !== 'ROLE_SUPER_ADMIN' &&
    !user.roles.includes(activeRole);

  const setActiveRole = useCallback(
    (role: WorkspaceRole) => {
      setSelectedRole(role);
      window.sessionStorage.setItem(ACTIVE_ROLE_STORAGE_KEY, role);
    },
    [],
  );

  const completeAuthenticatedSession = useCallback(async (): Promise<UserResponse> => {
    const profile = await authApi.me();
    const defaultRole = resolveDefaultWorkspaceRole(profile.roles);
    setUser(profile);
    setSelectedRole(defaultRole);
    window.sessionStorage.setItem(ACTIVE_ROLE_STORAGE_KEY, defaultRole);
    queryClient.clear();
    return profile;
  }, [queryClient]);

  const login = useCallback(
    async (payload: LoginPayload): Promise<LoginResult> => {
      const authRes = await authApi.login(payload);
      if (authRes.otpRequired && authRes.challengeToken) {
        setUser(null);
        setSelectedRole(null);
        window.sessionStorage.removeItem(ACTIVE_ROLE_STORAGE_KEY);
        return {
          otpRequired: true,
          challengeToken: authRes.challengeToken,
          otpExpiresInSeconds: authRes.otpExpiresInSeconds ?? 300,
          maskedEmail: authRes.maskedEmail ?? 'your registered email',
        };
      }
      const profile = await completeAuthenticatedSession();
      return { otpRequired: false, user: profile };
    },
    [completeAuthenticatedSession],
  );

  const verifyOtp = useCallback(
    async (payload: VerifyOtpPayload): Promise<UserResponse> => {
      await authApi.verifyOtp(payload);
      return completeAuthenticatedSession();
    },
    [completeAuthenticatedSession],
  );

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } finally {
      clearSession();
    }
  }, [clearSession]);

  const hasPermission = useCallback(
    (permission: string) => {
      if (!user) return false;
      if (isRolePreview && activeRole !== 'CUSTOM_WORKSPACE') {
        return SYSTEM_ROLE_PERMISSIONS[activeRole].includes(permission);
      }
      return user.permissions.includes(permission) || user.roles.includes('ROLE_SUPER_ADMIN');
    },
    [user, isRolePreview, activeRole],
  );

  const hasAnyPermission = useCallback(
    (permissions: string[]) => permissions.some((p) => hasPermission(p)),
    [hasPermission],
  );

  const hasRole = useCallback(
    (role: string) => {
      if (!user) return false;
      if (isRolePreview) {
        return role === activeRole;
      }
      return user.roles.includes(role);
    },
    [user, isRolePreview, activeRole],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      loading,
      isAuthenticated: !!user,
      availableRoles,
      activeRole,
      isRolePreview,
      setActiveRole,
      login,
      verifyOtp,
      logout,
      clearSession,
      refreshProfile,
      hasPermission,
      hasAnyPermission,
      hasRole,
    }),
    [
      user,
      loading,
      availableRoles,
      activeRole,
      isRolePreview,
      setActiveRole,
      login,
      verifyOtp,
      logout,
      clearSession,
      refreshProfile,
      hasPermission,
      hasAnyPermission,
      hasRole,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
