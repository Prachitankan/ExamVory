'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';
import { fetchApi } from '../utils/api';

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
    // Restore user session from localStorage
    const savedToken = typeof window !== 'undefined' ? localStorage.getItem('mockmaster_token') : null;
    const savedUser = typeof window !== 'undefined' ? localStorage.getItem('mockmaster_user') : null;

    if (savedToken && savedUser) {
      try {
        setToken(savedToken);
        setUser(JSON.parse(savedUser));
      } catch (e) {
        localStorage.removeItem('mockmaster_token');
        localStorage.removeItem('mockmaster_user');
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
      setUser(data.user);
      setToken(data.token);
      localStorage.setItem('mockmaster_token', data.token);
      localStorage.setItem('mockmaster_user', JSON.stringify(data.user));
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
      setUser(data.user);
      setToken(data.token);
      localStorage.setItem('mockmaster_token', data.token);
      localStorage.setItem('mockmaster_user', JSON.stringify(data.user));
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
      localStorage.removeItem('mockmaster_token');
      localStorage.removeItem('mockmaster_user');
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
