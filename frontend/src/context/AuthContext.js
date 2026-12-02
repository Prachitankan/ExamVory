'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';
import { fetchApi } from '../utils/api';

function sanitizeStoredUser(u) {
  if (!u) return null;
  return {
    id: u.id,
    name: u.name,
    role: u.role,
    avatar: u.avatar,
    targetExam: u.targetExam
  };
}

function scrubLegacyAuthStorage() {
  if (typeof window === 'undefined') return;
  try {
    Object.keys(localStorage).forEach((k) => {
      if (!k.startsWith('studynation_') && (k.endsWith('_token') || k.endsWith('_user'))) {
        localStorage.removeItem(k);
      }
    });
  } catch {
    // Ignore storage access errors in restricted browsing modes
  }
}

const AuthContext = createContext({
  user: null,
  token: null,
  login: async () => {},
  register: async () => {},
  verifyEmail: async () => {},
  resendVerification: async () => {},
  logout: () => {},
  isAdmin: false,
  isCandidate: false,
  isAuthModalOpen: false,
  openAuthModal: () => {},
  closeAuthModal: () => {},
  loading: true
});

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    scrubLegacyAuthStorage();

    // Restore user session from localStorage
    const savedToken = typeof window !== 'undefined' ? localStorage.getItem('studynation_token') : null;
    const savedUser = typeof window !== 'undefined' ? localStorage.getItem('studynation_user') : null;

    if (savedToken && savedUser) {
      try {
        setToken(savedToken);
        setUser(JSON.parse(savedUser));
        fetchApi('/auth/me')
          .then((res) => {
            if (res?.user) {
              setUser(res.user);
              localStorage.setItem('studynation_user', JSON.stringify(sanitizeStoredUser(res.user)));
            }
          })
          .catch((err) => {
            if (err?.status === 401) {
              setUser(null);
              setToken(null);
              localStorage.removeItem('studynation_token');
              localStorage.removeItem('studynation_user');
            }
          });
      } catch (e) {
        localStorage.removeItem('studynation_token');
        localStorage.removeItem('studynation_user');
      }
    }
    setLoading(false);
  }, []);

  const login = async (identifier, password) => {
    const data = await fetchApi('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ identifier, password })
    });

    if (data && data.token && data.user) {
      const safeUser = sanitizeStoredUser(data.user);
      setUser(data.user);
      setToken(data.token);
      localStorage.setItem('studynation_token', data.token);
      localStorage.setItem('studynation_user', JSON.stringify(safeUser));
    }
    setIsAuthModalOpen(false);
    return data.user;
  };

  const register = async (name, email, mobile, password, targetExam) => {
    const data = await fetchApi('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name, email, mobile, password, targetExam })
    });
    return data;
  };

  const verifyEmail = async (token, email) => {
    const data = await fetchApi('/auth/verify-email', {
      method: 'POST',
      body: JSON.stringify({ token, email })
    });

    if (data && data.token && data.user) {
      const safeUser = sanitizeStoredUser(data.user);
      setUser(data.user);
      setToken(data.token);
      localStorage.setItem('studynation_token', data.token);
      localStorage.setItem('studynation_user', JSON.stringify(safeUser));
    }
    return data;
  };

  const resendVerification = async (email) => {
    return await fetchApi('/auth/resend-verification', {
      method: 'POST',
      body: JSON.stringify({ email })
    });
  };

  const logout = () => {
    setUser(null);
    setToken(null);
    if (typeof window !== 'undefined') {
      localStorage.removeItem('studynation_token');
      localStorage.removeItem('studynation_user');
      scrubLegacyAuthStorage();
    }
  };

  const openAuthModal = () => setIsAuthModalOpen(true);
  const closeAuthModal = () => setIsAuthModalOpen(false);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        login,
        register,
        verifyEmail,
        resendVerification,
        logout,
        isAdmin: user?.role === 'admin',
        isCandidate: user?.role === 'candidate',
        isAuthModalOpen,
        openAuthModal,
        closeAuthModal,
        loading
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
