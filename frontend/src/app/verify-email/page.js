'use client';

import React, { useState, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import {
  CheckCircle2,
  AlertCircle,
  Loader2,
  Mail,
  ArrowRight,
  ShieldCheck,
  RefreshCw,
  Sparkles
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

function VerifyEmailContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { verifyEmail, resendVerification, beginAuthTransition } = useAuth();

  const token = searchParams.get('token');
  const emailParam = searchParams.get('email') || '';

  const [status, setStatus] = useState('verifying'); // 'verifying' | 'success' | 'error'
  const [message, setMessage] = useState('');
  const [resendEmail, setResendEmail] = useState(emailParam);
  const [resending, setResending] = useState(false);
  const [resendStatus, setResendStatus] = useState({ type: '', text: '' });
  const [redirectCountdown, setRedirectCountdown] = useState(3);
  const [verifiedUser, setVerifiedUser] = useState(null);

  useEffect(() => {
    let isMounted = true;

    async function performVerification() {
      if (!token && !emailParam) {
        setStatus('error');
        setMessage('No verification token found. Please click the link sent to your registered email address.');
        return;
      }

      try {
        setStatus('verifying');
        setMessage('Verifying your email and activating your account...');

        const result = await verifyEmail(token, emailParam);

        if (!isMounted) return;

        setStatus('success');
        setMessage(result?.message || 'Email verified successfully! Your account is now active.');
        setVerifiedUser(result?.user || null);
      } catch (err) {
        if (!isMounted) return;
        setStatus('error');
        setMessage(err.message || 'Verification link is invalid or has expired.');
      }
    }

    performVerification();

    return () => {
      isMounted = false;
    };
  }, [token, emailParam]);

  // Countdown timer for automatic redirect on success
  useEffect(() => {
    if (status !== 'success') return;

    if (redirectCountdown <= 0) {
      const targetPath = verifiedUser?.role === 'admin' ? '/admin' : '/dashboard';
      beginAuthTransition({
        mode: 'login',
        targetPath,
        message: targetPath === '/admin' ? 'Loading Admin Portal...' : 'Loading your dashboard...',
        subMessage: 'Please wait while we prepare your workspace',
        waitingForReady: true
      });
      router.replace(targetPath);
      return;
    }

    const timer = setTimeout(() => {
      setRedirectCountdown(prev => prev - 1);
    }, 1000);

    return () => clearTimeout(timer);
  }, [status, redirectCountdown, verifiedUser, beginAuthTransition, router]);

  const handleResend = async (e) => {
    e?.preventDefault();
    if (!resendEmail || !resendEmail.includes('@')) {
      setResendStatus({ type: 'error', text: 'Please enter a valid registered email address.' });
      return;
    }

    setResending(true);
    setResendStatus({ type: '', text: '' });

    try {
      const res = await resendVerification(resendEmail.trim().toLowerCase());
      setResendStatus({
        type: 'success',
        text: res.message || 'A fresh verification link has been sent to your email.'
      });
    } catch (err) {
      setResendStatus({
        type: 'error',
        text: err.message || 'Failed to resend verification link. Please check your email address.'
      });
    } finally {
      setResending(false);
    }
  };

  return (
    <div
      style={{
        minHeight: '85vh',
        padding: '40px 16px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'radial-gradient(ellipse at top, rgba(99, 102, 241, 0.15) 0%, rgba(9, 13, 22, 1) 75%)'
      }}
    >
      <div
        className="clay-card"
        style={{
          width: '100%',
          maxWidth: 520,
          padding: '40px 32px',
          borderRadius: 24,
          border: '1px solid var(--border-subtle)',
          background: '#ffffff',
          boxShadow: '0 20px 50px rgba(0, 0, 0, 0.08), 0 0 40px rgba(79, 70, 229, 0.08)',
          position: 'relative',
          overflow: 'hidden',
          textAlign: 'center'
        }}
      >
        {/* Glow Strip */}
        <div
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            height: 4,
            background:
              status === 'success'
                ? 'linear-gradient(90deg, #059669, #34d399, #10b981)'
                : status === 'error'
                ? 'linear-gradient(90deg, #dc2626, #f87171, #ef4444)'
                : 'linear-gradient(90deg, #4f46e5, #0284c7, #818cf8)'
          }}
        />

        {/* Brand Logo */}
        <div style={{ marginBottom: 20 }}>
          <Link
            href="/"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 8,
              textDecoration: 'none'
            }}
          >
            <div
              style={{
                width: 52,
                height: 52,
                borderRadius: '50%',
                overflow: 'hidden',
                background: '#e0e7ff',
                border: '2px solid rgba(79, 70, 229, 0.3)',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '0 2px 10px rgba(79, 70, 229, 0.2)'
              }}
            >
              <img
                src="/logo.png"
                alt="Examvory Logo"
                width={52}
                height={52}
                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
              />
            </div>
          </Link>
        </div>

        {/* STATE 1: Verifying in progress */}
        {status === 'verifying' && (
          <div>
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: 68,
                height: 68,
                borderRadius: '50%',
                background: 'rgba(79, 70, 229, 0.1)',
                border: '1px solid rgba(79, 70, 229, 0.25)',
                marginBottom: 20
              }}
            >
              <Loader2 size={36} color="#4f46e5" className="animate-spin" />
            </div>

            <h1 style={{ fontSize: '1.6rem', fontWeight: 800, color: 'var(--text-main)', margin: '0 0 8px 0', fontFamily: 'Outfit' }}>
              Verifying Your Account
            </h1>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.92rem', lineHeight: 1.5, margin: '0 0 24px 0' }}>
              Validating your cryptographic authentication token with Examvory security server...
            </p>
          </div>
        )}

        {/* STATE 2: Success */}
        {status === 'success' && (
          <div>
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: 72,
                height: 72,
                borderRadius: '50%',
                background: 'rgba(5, 150, 105, 0.1)',
                border: '1px solid rgba(5, 150, 105, 0.3)',
                marginBottom: 20,
                boxShadow: '0 2px 12px rgba(5, 150, 105, 0.2)'
              }}
            >
              <CheckCircle2 size={40} color="#059669" />
            </div>

            <h1 style={{ fontSize: '1.7rem', fontWeight: 800, color: 'var(--text-main)', margin: '0 0 10px 0', fontFamily: 'Outfit' }}>
              Registration Complete! 🎉
            </h1>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.95rem', lineHeight: 1.5, margin: '0 0 20px 0' }}>
              {message}
            </p>

            {verifiedUser && (
              <div
                style={{
                  background: '#f8fafc',
                  borderRadius: 14,
                  padding: '16px 20px',
                  marginBottom: 24,
                  border: '1px solid var(--border-subtle)',
                  textAlign: 'left'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                  <span style={{ color: 'var(--text-dim)', fontSize: '0.82rem' }}>Candidate Name:</span>
                  <span style={{ color: 'var(--text-main)', fontWeight: 700, fontSize: '0.88rem' }}>{verifiedUser.name}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                  <span style={{ color: 'var(--text-dim)', fontSize: '0.82rem' }}>Verified Email:</span>
                  <span style={{ color: '#0284c7', fontWeight: 600, fontSize: '0.88rem' }}>{verifiedUser.email}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: 'var(--text-dim)', fontSize: '0.82rem' }}>Target Examination:</span>
                  <span style={{ color: '#059669', fontWeight: 600, fontSize: '0.88rem' }}>{verifiedUser.targetExam || 'ASO Tier-1'}</span>
                </div>
              </div>
            )}

            <div style={{ marginBottom: 16 }}>
              <Link
                href={verifiedUser?.role === 'admin' ? '/admin' : '/dashboard'}
                className="btn btn-primary"
                style={{
                  width: '100%',
                  padding: '14px',
                  fontSize: '0.96rem',
                  fontWeight: 700,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 8,
                  boxShadow: '0 4px 14px rgba(79, 70, 229, 0.3)'
                }}
              >
                <span>Enter Candidate Dashboard</span>
                <ArrowRight size={18} />
              </Link>
            </div>

            <p style={{ fontSize: '0.82rem', color: '#64748b', margin: 0 }}>
              Redirecting automatically in <strong style={{ color: '#38bdf8' }}>{redirectCountdown}s</strong>...
            </p>
          </div>
        )}

        {/* STATE 3: Error / Expired */}
        {status === 'error' && (
          <div>
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: 72,
                height: 72,
                borderRadius: '50%',
                background: 'rgba(239, 68, 68, 0.15)',
                border: '1px solid rgba(239, 68, 68, 0.4)',
                marginBottom: 20,
                boxShadow: '0 0 25px rgba(239, 68, 68, 0.25)'
              }}
            >
              <AlertCircle size={40} color="#f87171" />
            </div>

            <h1 style={{ fontSize: '1.65rem', fontWeight: 800, color: 'var(--text-main)', margin: '0 0 10px 0', fontFamily: 'Outfit' }}>
              Verification Failed
            </h1>
            <p style={{ color: '#e11d48', fontSize: '0.92rem', lineHeight: 1.5, margin: '0 0 24px 0' }}>
              {message}
            </p>

            <div
              style={{
                background: '#f8fafc',
                borderRadius: 16,
                padding: '20px',
                border: '1px solid var(--border-subtle)',
                textAlign: 'left',
                marginBottom: 20
              }}
            >
              <h4 style={{ margin: '0 0 8px 0', color: 'var(--text-main)', fontSize: '0.92rem', fontWeight: 700 }}>
                Request a New Authentication Link
              </h4>
              <p style={{ margin: '0 0 14px 0', color: 'var(--text-muted)', fontSize: '0.82rem', lineHeight: 1.4 }}>
                Enter your registered email address below. We will send you a fresh authentication link right away.
              </p>

              <form onSubmit={handleResend} style={{ display: 'grid', gap: 12 }}>
                <div style={{ position: 'relative' }}>
                  <input
                    type="email"
                    placeholder="Enter your registered email"
                    value={resendEmail}
                    onChange={(e) => setResendEmail(e.target.value)}
                    required
                    style={{
                      width: '100%',
                      padding: '11px 14px 11px 38px',
                      borderRadius: 10,
                      border: '1px solid var(--border-medium)',
                      background: '#ffffff',
                      color: 'var(--text-main)',
                      fontSize: '0.88rem',
                      outline: 'none'
                    }}
                  />
                  <Mail size={16} style={{ position: 'absolute', left: 13, top: '50%', transform: 'translateY(-50%)', color: '#64748b' }} />
                </div>

                {resendStatus.text && (
                  <div
                    style={{
                      fontSize: '0.82rem',
                      color: resendStatus.type === 'success' ? '#34d399' : '#f87171',
                      padding: '6px 10px',
                      borderRadius: 8,
                      background: resendStatus.type === 'success' ? 'rgba(52, 211, 153, 0.1)' : 'rgba(239, 68, 68, 0.1)'
                    }}
                  >
                    {resendStatus.text}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={resending}
                  className="btn btn-primary"
                  style={{
                    padding: '11px',
                    fontSize: '0.88rem',
                    fontWeight: 700,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 6
                  }}
                >
                  <RefreshCw size={15} className={resending ? 'animate-spin' : ''} />
                  <span>{resending ? 'Sending New Link...' : 'Resend Verification Link'}</span>
                </button>
              </form>
            </div>

            <div>
              <Link
                href="/login"
                style={{
                  color: '#94a3b8',
                  fontSize: '0.86rem',
                  textDecoration: 'none',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6
                }}
              >
                ← Back to Sign In
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense
      fallback={
        <div style={{ minHeight: '80vh', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff' }}>
          <Loader2 size={32} className="animate-spin" color="#6366f1" />
        </div>
      }
    >
      <VerifyEmailContent />
    </Suspense>
  );
}
