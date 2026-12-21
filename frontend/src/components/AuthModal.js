'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '../context/AuthContext';
import {
  X,
  Lock,
  Mail,
  User,
  Phone,
  AlertCircle,
  Sparkles,
  ShieldCheck,
  RefreshCw,
  ArrowLeft,
  CheckCircle2
} from 'lucide-react';
import { ALL_EXAM_CATEGORIES } from '../utils/categories';

export default function AuthModal() {
  const router = useRouter();
  const { isAuthModalOpen, closeAuthModal, login, register, resendVerification, beginAuthTransition } = useAuth();

  const [tab, setTab] = useState('login'); // 'login' | 'register'
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');

  // Register specific
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [mobile, setMobile] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [targetExam, setTargetExam] = useState(ALL_EXAM_CATEGORIES[0]?.name || 'Assistant Section Officer (ASO)');

  // Email verification state
  const [isVerificationSent, setIsVerificationSent] = useState(false);
  const [unverifiedEmail, setUnverifiedEmail] = useState(null);
  const [resending, setResending] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);

  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (resendCooldown > 0) {
      const timer = setTimeout(() => setResendCooldown(resendCooldown - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [resendCooldown]);

  if (!isAuthModalOpen) return null;

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    setUnverifiedEmail(null);
    setLoading(true);

    try {
      await login(identifier, password);
    } catch (err) {
      if (err.data?.requiresEmailVerification || err.message?.toLowerCase().includes('verified')) {
        setUnverifiedEmail(err.data?.email || identifier);
      }
      setError(err.message || 'Authentication failed. Please check credentials.');
    } finally {
      setLoading(false);
    }
  };

  const handleRegisterSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    setLoading(true);

    try {
      const data = await register(name, email, mobile, regPassword, targetExam);
      if (data && data.requiresEmailVerification) {
        setIsVerificationSent(true);
        setSuccessMsg('Authentication link sent to your email!');
        setResendCooldown(45);
      } else {
        closeAuthModal();
        beginAuthTransition({
          mode: 'login',
          targetPath: '/dashboard',
          message: 'Loading your dashboard...',
          subMessage: 'Please wait while we prepare your workspace',
          waitingForReady: true
        });
        router.replace('/dashboard');
      }
    } catch (err) {
      setError(err.message || 'Registration failed. Please check your details.');
    } finally {
      setLoading(false);
    }
  };

  const handleResendLink = async (targetEmail) => {
    const emailToUse = targetEmail || email || unverifiedEmail;
    if (!emailToUse) return;
    if (resendCooldown > 0) return;

    setResending(true);
    setError('');
    try {
      const data = await resendVerification(emailToUse.trim().toLowerCase());
      setSuccessMsg(data.message || `A fresh link has been sent to ${emailToUse}.`);
      setResendCooldown(45);
    } catch (err) {
      setError(err.message || 'Failed to resend verification link.');
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={closeAuthModal}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ background: '#ffffff', border: '1px solid var(--border-medium)', color: 'var(--text-main)', boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div
              className="brand-mark has-logo"
              style={{
                width: 38,
                height: 38,
                borderRadius: '50%',
                overflow: 'hidden',
                background: 'transparent',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0
              }}
            >
              <img
                src="/logo.png"
                alt="Examvory Logo"
                width={38}
                height={38}
                style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }}
              />
            </div>
            <h3 style={{ margin: 0, fontSize: '1.25rem', color: 'var(--text-main)', fontFamily: 'Outfit', fontWeight: 800 }}>
              {isVerificationSent ? 'Check Your Email' : tab === 'login' ? 'Candidate Sign In' : 'Create Account'}
            </h3>
          </div>
          <button
            onClick={closeAuthModal}
            style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)' }}
          >
            <X size={22} />
          </button>
        </div>

        {/* Tab switch */}
        {!isVerificationSent && (
          <div style={{ display: 'flex', background: '#f1f5f9', borderRadius: 12, padding: 4, marginBottom: 20, border: '1px solid var(--border-subtle)' }}>
            <button
              type="button"
              onClick={() => { setTab('login'); setError(''); setSuccessMsg(''); setUnverifiedEmail(null); }}
              style={{
                flex: 1,
                padding: '9px 12px',
                borderRadius: 9,
                border: 'none',
                cursor: 'pointer',
                fontWeight: 700,
                fontSize: '0.9rem',
                background: tab === 'login' ? 'var(--primary)' : 'transparent',
                color: tab === 'login' ? '#ffffff' : 'var(--text-muted)',
                boxShadow: tab === 'login' ? '0 2px 8px rgba(79, 70, 229, 0.25)' : 'none',
                transition: 'all 0.2s'
              }}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => { setTab('register'); setError(''); setSuccessMsg(''); setUnverifiedEmail(null); }}
              style={{
                flex: 1,
                padding: '9px 12px',
                borderRadius: 9,
                border: 'none',
                cursor: 'pointer',
                fontWeight: 700,
                fontSize: '0.9rem',
                background: tab === 'register' ? 'var(--primary)' : 'transparent',
                color: tab === 'register' ? '#ffffff' : 'var(--text-muted)',
                boxShadow: tab === 'register' ? '0 2px 8px rgba(79, 70, 229, 0.25)' : 'none',
                transition: 'all 0.2s'
              }}
            >
              Register
            </button>
          </div>
        )}

        {error && (
          <div style={{
            padding: '10px 14px',
            borderRadius: 12,
            background: 'rgba(239, 68, 68, 0.15)',
            border: '1px solid rgba(239, 68, 68, 0.3)',
            color: '#f87171',
            fontSize: '0.86rem',
            marginBottom: 16
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <AlertCircle size={16} style={{ flexShrink: 0 }} />
              <span>{error}</span>
            </div>

            {unverifiedEmail && (
              <div style={{ marginTop: 8, paddingTop: 8, borderTop: '1px solid rgba(239, 68, 68, 0.25)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span style={{ fontSize: '0.76rem', color: '#fca5a5' }}>Verification pending:</span>
                <button
                  type="button"
                  onClick={() => handleResendLink(unverifiedEmail)}
                  disabled={resending || resendCooldown > 0}
                  style={{
                    background: 'none',
                    border: '1px solid rgba(248, 113, 113, 0.5)',
                    color: '#f87171',
                    borderRadius: 6,
                    padding: '2px 8px',
                    fontSize: '0.72rem',
                    fontWeight: 700,
                    cursor: resendCooldown > 0 ? 'not-allowed' : 'pointer'
                  }}
                >
                  {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : 'Resend Link'}
                </button>
              </div>
            )}
          </div>
        )}

        {successMsg && (
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            padding: '10px 14px',
            borderRadius: 12,
            background: 'rgba(52, 211, 153, 0.15)',
            border: '1px solid rgba(52, 211, 153, 0.3)',
            color: '#34d399',
            fontSize: '0.86rem',
            marginBottom: 16
          }}>
            <CheckCircle2 size={16} style={{ flexShrink: 0 }} />
            <span>{successMsg}</span>
          </div>
        )}

        {/* Verification Sent Screen */}
        {isVerificationSent && (
          <div style={{ textAlign: 'center' }}>
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: 60,
                height: 60,
                borderRadius: '50%',
                background: 'rgba(99, 102, 241, 0.15)',
                border: '1px solid rgba(99, 102, 241, 0.4)',
                marginBottom: 14
              }}
            >
              <Mail size={30} color="#818cf8" />
            </div>

            <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem', lineHeight: 1.5, margin: '0 0 14px 0' }}>
              We dispatched a secure authentication link to <strong style={{ color: '#0284c7' }}>{email}</strong>. Please click the link to activate your account.
            </p>

            <button
              type="button"
              onClick={() => handleResendLink(email)}
              disabled={resending || resendCooldown > 0}
              className="btn btn-soft"
              style={{ width: '100%', justifyContent: 'center', padding: '10px', fontSize: '0.84rem' }}
            >
              <RefreshCw size={14} className={resending ? 'animate-spin' : ''} />
              <span>{resendCooldown > 0 ? `Resend in ${resendCooldown}s` : 'Resend Authentication Link'}</span>
            </button>
          </div>
        )}

        {/* Login Form */}
        {tab === 'login' && !isVerificationSent && (
          <form onSubmit={handleLoginSubmit} style={{ display: 'grid', gap: 14 }}>
            <div className="form-field">
              <label>Email or Mobile Number</label>
              <div style={{ position: 'relative' }}>
                <input
                  type="text"
                  placeholder="e.g. candidate@example.com or 9876543210"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="form-field">
              <label>Password</label>
              <input
                type="password"
                placeholder="Password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>

            <button
              type="submit"
              className="btn btn-primary"
              disabled={loading}
              style={{ width: '100%', marginTop: 8 }}
            >
              {loading ? 'Authenticating...' : 'Sign In to Portal →'}
            </button>
          </form>
        )}

        {/* Register Form */}
        {tab === 'register' && !isVerificationSent && (
          <form onSubmit={handleRegisterSubmit} style={{ display: 'grid', gap: 12 }}>
            <div className="form-field">
              <label>Full Name</label>
              <input
                type="text"
                placeholder="e.g. Vikas Sharma"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>

            <div className="form-field">
              <label>Valid Email Address</label>
              <input
                type="email"
                placeholder="name@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            <div className="form-field">
              <label>10-Digit Mobile Number</label>
              <input
                type="tel"
                placeholder="e.g. 9876543210"
                value={mobile}
                onChange={(e) => setMobile(e.target.value)}
                required
                pattern="[6-9][0-9]{9}"
              />
            </div>

            <div className="form-field">
              <label>Target Exam</label>
              <select value={targetExam} onChange={(e) => setTargetExam(e.target.value)}>
                {ALL_EXAM_CATEGORIES.map((cat) => (
                  <option key={cat.id} value={cat.name}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-field">
              <label>Password</label>
              <input
                type="password"
                placeholder="Min 6 characters"
                value={regPassword}
                onChange={(e) => setRegPassword(e.target.value)}
                required
                minLength={6}
              />
            </div>

            <button
              type="submit"
              className="btn btn-primary"
              disabled={loading}
              style={{ width: '100%', marginTop: 6 }}
            >
              {loading ? 'Sending Verification Link...' : 'Register & Send Verification Link →'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
