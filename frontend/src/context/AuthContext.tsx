import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import type { LoginInput, RegisterInput, User } from '../types';
import * as authApi from '../api/endpoints';
import { clearSession, getSession } from '../api/db';

interface AuthState {
  user: User | null;
  loading: boolean;
  login: (input: LoginInput) => Promise<void>;
  register: (input: RegisterInput) => Promise<void>;
  loginDemo: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthState>({
  user: null,
  loading: true,
  login: async () => undefined,
  register: async () => undefined,
  loginDemo: async () => undefined,
  logout: async () => undefined,
});

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const session = getSession();

    if (!session) {
      setLoading(false);
      return () => {
        active = false;
      };
    }

    authApi
      .me()
      .then((current) => {
        if (active) {
          setUser(current);
        }
      })
      .catch(() => {
        clearSession();
        if (active) {
          setUser(null);
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    const handleUnauthorized = () => {
      setUser(null);
    };
    window.addEventListener('cashration:unauthorized', handleUnauthorized);
    return () => {
      active = false;
      window.removeEventListener('cashration:unauthorized', handleUnauthorized);
    };
  }, []);

  const login = useCallback(async (input: LoginInput) => {
    const response = await authApi.login(input);
    setUser(response.user);
  }, []);

  const register = useCallback(async (input: RegisterInput) => {
    const response = await authApi.register(input);
    setUser(response.user);
  }, []);

  const loginDemo = useCallback(async () => {
    const response = await authApi.loginDemo();
    setUser(response.user);
  }, []);

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } finally {
      clearSession();
      setUser(null);
    }
  }, []);

  const value = useMemo(
    () => ({ user, loading, login, register, loginDemo, logout }),
    [user, loading, login, register, loginDemo, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => useContext(AuthContext);
