import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { AuthResponse, AuthUser, UserRole } from '@mock-exam/shared-types';
import type { LoginInput, RegisterInput } from '@mock-exam/validations';
import { ACCESS_TOKEN_KEY, REFRESH_TOKEN_KEY } from '../services/api';
import { authService } from '../services/auth.service';
import i18n from '../i18n';

interface AuthContextValue {
  user: AuthUser | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (input: LoginInput) => Promise<AuthUser>;
  register: (input: RegisterInput) => Promise<AuthUser>;
  logout: () => void;
  hasRole: (...roles: UserRole[]) => boolean;
  hasPermission: (permission: string) => boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function saveTokens(data: AuthResponse): void {
  try {
    window.localStorage.setItem(ACCESS_TOKEN_KEY, data.accessToken);
    window.localStorage.setItem(REFRESH_TOKEN_KEY, data.refreshToken);
  } catch {
    // Ignore storage errors
  }
}

function clearTokens(): void {
  try {
    window.localStorage.removeItem(ACCESS_TOKEN_KEY);
    window.localStorage.removeItem(REFRESH_TOKEN_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let active = true;

    async function restoreSession() {
      const token = (() => {
        try {
          return window.localStorage.getItem(ACCESS_TOKEN_KEY);
        } catch {
          return null;
        }
      })();

      if (!token) {
        if (active) setIsLoading(false);
        return;
      }

      try {
        const currentUser = await authService.getMe();
        if (active) setUser(currentUser);
      } catch {
        clearTokens();
        if (active) setUser(null);
      } finally {
        if (active) setIsLoading(false);
      }
    }

    void restoreSession();
    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async (input: LoginInput): Promise<AuthUser> => {
    const data = await authService.login(input);
    saveTokens(data);
    setUser(data.user);
    if (data.user.preferredLanguage && i18n.resolvedLanguage !== data.user.preferredLanguage) {
      void i18n.changeLanguage(data.user.preferredLanguage);
    }
    return data.user;
  }, []);

  const register = useCallback(async (input: RegisterInput): Promise<AuthUser> => {
    const preferredLanguage = i18n.resolvedLanguage === 'gu' ? 'gu' : 'en';
    const data = await authService.register({ ...input, preferredLanguage });
    saveTokens(data);
    setUser(data.user);
    return data.user;
  }, []);

  const logout = useCallback(() => {
    clearTokens();
    setUser(null);
  }, []);

  const hasRole = useCallback(
    (...roles: UserRole[]) =>
      user ? user.role === 'ROOT' || roles.includes(user.role) : false,
    [user]
  );

  const hasPermission = useCallback(
    (permission: string) =>
      user ? user.role === 'ROOT' || user.permissions.includes(permission) : false,
    [user]
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isAuthenticated: Boolean(user),
      isLoading,
      login,
      register,
      logout,
      hasRole,
      hasPermission,
    }),
    [user, isLoading, login, register, logout, hasRole, hasPermission]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
