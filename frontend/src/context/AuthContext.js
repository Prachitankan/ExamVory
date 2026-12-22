'use client';

import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { fetchApi } from '../utils/api';

export function getSafeNextPath(rawPath) {
  if (!rawPath || typeof rawPath !== 'string') return null;
  const trimmed = rawPath.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.includes('\\')) {
    return null;
  }
  if (trimmed === '/login' || trimmed.startsWith('/login?') || trimmed.startsWith('/verify-email')) {
    return null;
  }
  return trimmed;
}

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
      if (!k.startsWith('examvory_') && (k.endsWith('_token') || k.endsWith('_user'))) {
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
  loading: true,
  authTransition: null,
  beginAuthTransition: () => {},
  completeAuthTransition: () => {}
});

export function AuthProvider({ children }) {
  const router = useRouter();
  const pathname = usePathname();
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [authTransition, setAuthTransition] = useState(null);
  const safetyTimerRef = useRef(null);
  const settleTimerRef = useRef(null);

  const clearTransitionTimers = useCallback(() => {
    if (safetyTimerRef.current) {
      clearTimeout(safetyTimerRef.current);
      safetyTimerRef.current = null;
    }
    if (settleTimerRef.current) {
      clearTimeout(settleTimerRef.current);
      settleTimerRef.current = null;
    }
  }, []);

  const completeAuthTransition = useCallback(() => {
    clearTransitionTimers();
    setAuthTransition(null);
  }, [clearTransitionTimers]);

  const beginAuthTransition = useCallback(
    ({ mode, targetPath, message, subMessage, waitingForReady = false }) => {
      clearTransitionTimers();
      setAuthTransition({
        mode,
        targetPath,
        message,
        subMessage,
        waitingForReady,
        startedAt: Date.now()
      });

      const maxWaitMs = waitingForReady ? 12000 : 4000;
      safetyTimerRef.current = setTimeout(() => {
        setAuthTransition(null);
        safetyTimerRef.current = null;
      }, maxWaitMs);
    },
    [clearTransitionTimers]
  );

  useEffect(() => {
    return () => clearTransitionTimers();
  }, [clearTransitionTimers]);

  // Dismiss non-data-gated transition loaders once the target route has mounted and painted
  useEffect(() => {
    if (!authTransition) return;
    if (pathname === authTransition.targetPath && !authTransition.waitingForReady) {
      settleTimerRef.current = setTimeout(() => {
        completeAuthTransition();
      }, 150);
    }
    return () => {
      if (settleTimerRef.current) {
        clearTimeout(settleTimerRef.current);
        settleTimerRef.current = null;
      }
    };
  }, [authTransition, pathname, completeAuthTransition]);

  useEffect(() => {
    scrubLegacyAuthStorage();

    // Restore user session from localStorage
    const savedToken = typeof window !== 'undefined' ? localStorage.getItem('examvory_token') : null;
    const savedUser = typeof window !== 'undefined' ? localStorage.getItem('examvory_user') : null;

    if (savedToken && savedUser) {
      try {
        setToken(savedToken);
        setUser(JSON.parse(savedUser));
        fetchApi('/auth/me')
          .then((res) => {
            if (res?.user) {
              setUser(res.user);
              localStorage.setItem('examvory_user', JSON.stringify(sanitizeStoredUser(res.user)));
            }
          })
          .catch((err) => {
            if (err?.status === 401) {
              setUser(null);
              setToken(null);
              localStorage.removeItem('examvory_token');
              localStorage.removeItem('examvory_user');
            }
          });
      } catch (e) {
        localStorage.removeItem('examvory_token');
        localStorage.removeItem('examvory_user');
      }
    }
    setLoading(false);
  }, []);

  const login = async (identifier, password, redirectTo = null) => {
    const data = await fetchApi('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ identifier, password })
    });

    if (data && data.token && data.user) {
      const safeNext = getSafeNextPath(redirectTo);
      const targetPath = safeNext || (data.user.role === 'admin' ? '/admin' : '/dashboard');
      const targetPathname = targetPath.split('?')[0];
      const waitsForData = targetPathname === '/dashboard' || targetPathname === '/admin';
      beginAuthTransition({
        mode: 'login',
        targetPath: targetPathname,
        message: safeNext
          ? 'Taking you back...'
          : targetPathname === '/admin'
          ? 'Loading Admin Portal...'
          : 'Loading your dashboard...',
        subMessage: 'Please wait while we prepare your workspace',
        waitingForReady: waitsForData
      });
      const safeUser = sanitizeStoredUser(data.user);
      setUser(data.user);
      setToken(data.token);
      localStorage.setItem('examvory_token', data.token);
      localStorage.setItem('examvory_user', JSON.stringify(safeUser));
      setIsAuthModalOpen(false);
      router.replace(targetPath);
    } else {
      setIsAuthModalOpen(false);
    }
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
      localStorage.setItem('examvory_token', data.token);
      localStorage.setItem('examvory_user', JSON.stringify(safeUser));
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
    beginAuthTransition({
      mode: 'logout',
      targetPath: '/login',
      message: 'Signing you out...',
      subMessage: 'Redirecting to login & register page',
      waitingForReady: false
    });
    setIsAuthModalOpen(false);
    setUser(null);
    setToken(null);
    if (typeof window !== 'undefined') {
      localStorage.removeItem('examvory_token');
      localStorage.removeItem('examvory_user');
      scrubLegacyAuthStorage();
    }
    router.replace('/login');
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
        loading,
        authTransition,
        beginAuthTransition,
        completeAuthTransition
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
