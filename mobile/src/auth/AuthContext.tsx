import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, ApiError } from '../api';
import { clearStoredToken, getStoredToken, storeToken } from '../storage';
import type { User } from '../types';

type AuthValue = {
  user: User | null;
  token: string | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  verifyStudent: (studentNumber: string) => Promise<void>;
  deleteAccount: (password: string) => Promise<void>;
};

const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  // Restore a saved session when the app starts.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const stored = await getStoredToken();
        if (!stored) return;
        const me = await api.me(stored);
        if (!cancelled) {
          setToken(stored);
          setUser(me);
        }
      } catch (e) {
        if (e instanceof ApiError && e.status === 401) await clearStoredToken();
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const startSession = useCallback(async (t: string, u: User) => {
    await storeToken(t);
    setToken(t);
    setUser(u);
  }, []);

  const login = useCallback(
    async (email: string, password: string) => {
      const res = await api.login(email, password);
      await startSession(res.token, res.user);
    },
    [startSession],
  );

  const register = useCallback(
    async (email: string, password: string) => {
      const res = await api.register(email, password);
      await startSession(res.token, res.user);
    },
    [startSession],
  );

  const logout = useCallback(async () => {
    await clearStoredToken();
    setToken(null);
    setUser(null);
  }, []);

  const refreshUser = useCallback(async () => {
    if (!token) return;
    setUser(await api.me(token));
  }, [token]);

  const verifyStudent = useCallback(
    async (studentNumber: string) => {
      if (!token) throw new Error('Please log in first');
      setUser(await api.verifyStudent(token, studentNumber));
    },
    [token],
  );

  const deleteAccount = useCallback(
    async (password: string) => {
      if (!token) throw new Error('Please log in first');
      await api.deleteAccount(token, password);
      await logout();
    },
    [token, logout],
  );

  const value = useMemo(
    () => ({ user, token, loading, login, register, logout, refreshUser, verifyStudent, deleteAccount }),
    [user, token, loading, login, register, logout, refreshUser, verifyStudent, deleteAccount],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
