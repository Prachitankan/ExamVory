'use client';

import React, { useEffect, useRef } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { useAuth } from '../context/AuthContext';

export default function RequireAuth({
  children,
  message = 'Login required',
  subMessage = 'Redirecting to login & register page...'
}) {
  const { user, loading, beginAuthTransition } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const redirectedRef = useRef(false);

  useEffect(() => {
    if (loading || user || redirectedRef.current) return;
    redirectedRef.current = true;
    beginAuthTransition({
      mode: 'auth_required',
      targetPath: '/login',
      message,
      subMessage,
      waitingForReady: false
    });
    const nextUrl = pathname ? `/login?next=${encodeURIComponent(pathname)}` : '/login';
    router.replace(nextUrl);
  }, [loading, user, pathname, message, subMessage, beginAuthTransition, router]);

  if (loading || !user) {
    return (
      <div
        role="status"
        aria-live="polite"
        style={{
          minHeight: '55vh',
          display: 'grid',
          placeItems: 'center',
          padding: '48px 20px',
          textAlign: 'center',
          color: 'var(--text-muted)',
          fontWeight: 600
        }}
      >
        <div>Checking your session...</div>
      </div>
    );
  }

  return children;
}
