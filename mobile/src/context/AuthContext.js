import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import api, { tokenStore } from '../services/api';
import { authApi } from '../services/endpoints';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const stored = await tokenStore.get();
        if (!stored) return;
        setToken(stored);
        const me = await authApi.me();
        setUser(me);
      } catch (e) {
        // token invalid / server unreachable
        await tokenStore.clear();
        setToken(null);
        setUser(null);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  // Global 401 handler: force logout
  useEffect(() => {
    const id = api.interceptors.response.use(
      (r) => r,
      async (err) => {
        if (err?.response?.status === 401 && token) {
          await tokenStore.clear();
          setToken(null);
          setUser(null);
        }
        return Promise.reject(err);
      }
    );
    return () => api.interceptors.response.eject(id);
  }, [token]);

  const login = async ({ email, password }) => {
    const data = await authApi.login({ email, password });
    await tokenStore.set(data.access_token);
    setToken(data.access_token);
    setUser(data.user);
    return data.user;
  };

  const register = async ({ name, email, password }) => {
    const data = await authApi.register({ name, email, password });
    await tokenStore.set(data.access_token);
    setToken(data.access_token);
    setUser(data.user);
    return data.user;
  };

  const logout = async () => {
    await tokenStore.clear();
    setToken(null);
    setUser(null);
  };

  const refreshMe = async () => {
    const me = await authApi.me();
    setUser(me);
    return me;
  };

  const value = useMemo(() => ({
    user, token, loading, isAuthed: !!token && !!user,
    login, register, logout, refreshMe, setUser,
  }), [user, token, loading]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
