'use client';

import React from 'react';
import { useAuth } from '../context/AuthContext';

export default function AuthTransitionLoader() {
  const { authTransition } = useAuth();

  if (!authTransition) return null;

  return (
    <div
      className="auth-transition-overlay"
      role="status"
      aria-live="polite"
      aria-busy="true"
    >
      <div className="auth-transition-card">
        <div className="auth-transition-brand">
          <img
            src="/logo.png"
            alt=""
            width={28}
            height={28}
            style={{ width: 28, height: 28, objectFit: 'contain', borderRadius: '50%' }}
          />
          <span>
            Exam<span style={{ color: 'var(--primary)' }}>vory</span>
          </span>
        </div>

        <progress
          aria-label={authTransition.message || 'Loading'}
          className="loading-spinner"
        />

        <div>
          <p className="auth-transition-title">
            {authTransition.message || 'Loading...'}
          </p>
          {authTransition.subMessage && (
            <p className="auth-transition-sub">
              {authTransition.subMessage}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
