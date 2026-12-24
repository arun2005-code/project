import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { authService } from '../services/hrmsService';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem('gopitech_hrms_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [token, setToken] = useState(() => localStorage.getItem('gopitech_hrms_token'));
  const [loading, setLoading] = useState(Boolean(localStorage.getItem('gopitech_hrms_token')));

  const persistSession = (newToken, newUser) => {
    setToken(newToken);
    setUser(newUser);
    localStorage.setItem('gopitech_hrms_token', newToken);
    localStorage.setItem('gopitech_hrms_user', JSON.stringify(newUser));
  };

  const clearSession = useCallback(() => {
    setToken(null);
    setUser(null);
    localStorage.removeItem('gopitech_hrms_token');
    localStorage.removeItem('gopitech_hrms_user');
  }, []);

  const refreshUser = useCallback(async () => {
    const storedToken = localStorage.getItem('gopitech_hrms_token');
    if (!storedToken) {
      setLoading(false);
      return;
    }
    try {
      const res = await authService.me();
      setUser(res.user);
      localStorage.setItem('gopitech_hrms_user', JSON.stringify(res.user));
    } catch {
      clearSession();
    } finally {
      setLoading(false);
    }
  }, [clearSession]);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const login = async (identifier, password, portal) => {
    const res = await authService.login(identifier, password, portal);
    const prevIdx = Number(localStorage.getItem('nexashift_quote_idx') || -1);
    const nextIdx = prevIdx >= 0 ? prevIdx + 1 : Math.floor(Math.random() * 14);
    localStorage.setItem('nexashift_quote_idx', String(nextIdx));
    persistSession(res.token, res.user);
    return res.user;
  };

  const logout = async () => {
    try {
      await authService.logout();
    } catch {
      // Ignore network errors on logout
    } finally {
      clearSession();
    }
  };

  const value = {
    user,
    token,
    loading,
    isAuthenticated: Boolean(user && token),
    isMD: user?.role === 'md',
    isAdmin: user?.role === 'admin',
    isManager: user?.role === 'md' || user?.role === 'admin',
    isEmployee: user?.role === 'employee',
    userShop: user?.shop || user?.employee?.shop || '',
    login,
    logout,
    refreshUser,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider');
  return ctx;
}
