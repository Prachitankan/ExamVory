'use client';

import React, { useState, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import {
  Lock,
  Mail,
  User,
  Phone,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  ArrowLeft,
  Eye,
  EyeOff,
  RefreshCw,
  ExternalLink,
  Loader2
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { DSSSB_EXAM_CATEGORIES } from '../../utils/categories';

function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, login, register, resendVerification } = useAuth();

  const initialTab = searchParams.get('tab') === 'register' ? 'register' : 'login';
  const [tab, setTab] = useState(initialTab); // 'login' | 'register'

  // Form states
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Register specific states
  const [name, setName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regMobile, setRegMobile] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [targetExam, setTargetExam] = useState(DSSSB_EXAM_CATEGORIES[0]?.name || 'Assistant Section Officer (ASO)');

  // Email Verification Stage
  const [isVerificationSent, setIsVerificationSent] = useState(false);
  const [verificationLink, setVerificationLink] = useState(null);
  const [unverifiedEmail, setUnverifiedEmail] = useState(null);
  const [resending, setResending] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);

  // Status & loading
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Auto redirect if already logged in
  useEffect(() => {
    if (user) {
      if (user.role === 'admin') {
        router.push('/admin');
      } else {
        router.push('/dashboard');
      }
    }
  }, [user, router]);

  // Resend cooldown timer
  useEffect(() => {
    if (resendCooldown > 0) {
      const timer = setTimeout(() => setResendCooldown(resendCooldown - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [resendCooldown]);

  // Handle Login Submit
  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    setUnverifiedEmail(null);
    setLoading(true);

    try {
      const loggedUser = await login(identifier, password);
      setSuccessMsg('Authentication successful! Directing to your dashboard...');

      setTimeout(() => {
        if (loggedUser.role === 'admin') {
          router.push('/admin');
        } else {
          router.push('/dashboard');
        }
      }, 500);
    } catch (err) {
      if (err.data?.requiresEmailVerification || err.message?.toLowerCase().includes('verified')) {
        setUnverifiedEmail(err.data?.email || identifier);
      }
      setError(err.message || 'Login failed. Please verify your email/mobile and password.');
    } finally {
      setLoading(false);
    }
  };

  // Handle Register Submit (Dispatches email authentication link)
  const handleRegisterSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    setLoading(true);

    try {
      const data = await register(name, regEmail, regMobile, regPassword, targetExam);

      if (data && data.requiresEmailVerification) {
        setIsVerificationSent(true);
        setVerificationLink(data.verificationLink || null);
        setSuccessMsg('Authentication link sent to your email address!');
        setResendCooldown(45);
      } else {
        setSuccessMsg('Registration successful! Redirecting...');
        setTimeout(() => router.push('/dashboard'), 800);
      }
    } catch (err) {
      setError(err.message || 'Registration failed. Please check your details.');
    } finally {
      setLoading(false);
    }
  };

  // Handle Resend Verification Link
  const handleResendLink = async (targetEmail) => {
    const emailToUse = targetEmail || regEmail || unverifiedEmail;
    if (!emailToUse) return;
    if (resendCooldown > 0) return;

    setResending(true);
    setError('');
    try {
      const data = await resendVerification(emailToUse.trim().toLowerCase());
      setSuccessMsg(data.message || `A fresh authentication link has been sent to ${emailToUse}.`);
      if (data.verificationLink) {
        setVerificationLink(data.verificationLink);
      }
      setResendCooldown(45);
    } catch (err) {
      setError(err.message || 'Failed to resend verification link.');
    } finally {
      setResending(false);
    }
  };

  // 1-Click Quick Demo Sign In
  const handleInstantDemoLogin = async (role) => {
    setError('');
    setUnverifiedEmail(null);
    setLoading(true);
    try {
      let loggedUser;
      if (role === 'admin') {
        loggedUser = await login('admin@freemockmaster.com', 'password123');
        setSuccessMsg('Logged in as Administrator! Redirecting to Admin Panel...');
        setTimeout(() => router.push('/admin'), 400);
      } else {
        loggedUser = await login('pooja@example.com', 'password123');
        setSuccessMsg('Logged in as Pooja Sharma! Redirecting to Candidate Dashboard...');
        setTimeout(() => router.push('/dashboard'), 400);
      }
    } catch (err) {
      setError(err.message || 'Demo login failed.');
      setLoading(false);
    }
  };

  return (
    <div
      style={{
        minHeight: '90vh',
        padding: '40px 16px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'radial-gradient(ellipse at top, rgba(79, 70, 229, 0.08) 0%, #f8fafc 75%)'
      }}
    >
      <div
        className="clay-card"
        style={{
          width: '100%',
          maxWidth: 480,
          padding: '36px 32px',
          borderRadius: 24,
          border: '1px solid var(--border-subtle)',
          background: '#ffffff',
          boxShadow: '0 20px 50px rgba(0, 0, 0, 0.08), 0 0 40px rgba(79, 70, 229, 0.08)',
          position: 'relative',
          overflow: 'hidden'
        }}
      >
        {/* Top Ambient Glow Strip */}
        <div
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            height: 3,
            background: 'linear-gradient(90deg, #4f46e5, #0284c7, #059669)'
          }}
        />

        {/* Brand Header */}
        <div style={{ textAlign: 'center', marginBottom: 26 }}>
          <Link
            href="/"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 8,
              textDecoration: 'none',
              marginBottom: 14
            }}
          >
            <div
              style={{
                width: 46,
                height: 46,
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
                alt="FreeMockMaster Logo"
                width={46}
                height={46}
                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
              />
            </div>
          </Link>

          <h1
            style={{
              fontSize: '1.65rem',
              fontWeight: 800,
              fontFamily: 'Outfit',
              color: 'var(--text-main)',
              margin: '0 0 6px 0'
            }}
          >
            {isVerificationSent
              ? 'Check Your Email'
              : tab === 'login'
              ? 'Candidate & Admin Sign In'
              : 'Create Aspirant Account'}
          </h1>

          <p style={{ fontSize: '0.86rem', color: 'var(--text-muted)', margin: 0, lineHeight: 1.5 }}>
            {isVerificationSent
              ? 'We have sent a verification link to your email to complete registration.'
              : tab === 'login'
              ? 'Access your mock shift series, live test rank, and daily streaks.'
              : 'Join 100% free authentic TCS iON CBT exam shift simulations.'}
          </p>
        </div>

        {/* Tab Toggle (Sign In vs Register) - Hidden when verification link sent */}
        {!isVerificationSent && (
          <div
            style={{
              display: 'flex',
              background: '#f1f5f9',
              borderRadius: 14,
              padding: 4,
              marginBottom: 24,
              border: '1px solid var(--border-subtle)'
            }}
          >
            <button
              type="button"
              onClick={() => {
                setTab('login');
                setError('');
                setSuccessMsg('');
                setUnverifiedEmail(null);
              }}
              style={{
                flex: 1,
                padding: '10px 14px',
                borderRadius: 10,
                border: 'none',
                cursor: 'pointer',
                fontWeight: 700,
                fontSize: '0.88rem',
                fontFamily: 'Outfit',
                background: tab === 'login' ? '#4f46e5' : 'transparent',
                color: tab === 'login' ? '#ffffff' : 'var(--text-muted)',
                boxShadow: tab === 'login' ? '0 2px 8px rgba(79, 70, 229, 0.25)' : 'none',
                transition: 'all 0.2s ease'
              }}
            >
              Sign In
            </button>

            <button
              type="button"
              onClick={() => {
                setTab('register');
                setError('');
                setSuccessMsg('');
                setUnverifiedEmail(null);
              }}
              style={{
                flex: 1,
                padding: '10px 14px',
                borderRadius: 10,
                border: 'none',
                cursor: 'pointer',
                fontWeight: 700,
                fontSize: '0.88rem',
                fontFamily: 'Outfit',
                background: tab === 'register' ? '#4f46e5' : 'transparent',
                color: tab === 'register' ? '#ffffff' : 'var(--text-muted)',
                boxShadow: tab === 'register' ? '0 2px 8px rgba(79, 70, 229, 0.25)' : 'none',
                transition: 'all 0.2s ease'
              }}
            >
              Create Account
            </button>
          </div>
        )}

        {/* Alerts & Feedback */}
        {error && (
          <div
            style={{
              padding: '12px 16px',
              borderRadius: 12,
              background: 'rgba(239, 68, 68, 0.15)',
              border: '1px solid rgba(239, 68, 68, 0.35)',
              color: '#f87171',
              fontSize: '0.86rem',
              marginBottom: 18,
              lineHeight: 1.4
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <AlertCircle size={18} style={{ flexShrink: 0 }} />
              <span>{error}</span>
            </div>

            {/* If unverified email attempt, show quick resend button */}
            {unverifiedEmail && (
              <div style={{ marginTop: 10, paddingTop: 10, borderTop: '1px solid rgba(239, 68, 68, 0.25)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span style={{ fontSize: '0.78rem', color: '#fca5a5' }}>Did not receive the link?</span>
                <button
                  type="button"
                  onClick={() => handleResendLink(unverifiedEmail)}
                  disabled={resending || resendCooldown > 0}
                  style={{
                    background: 'none',
                    border: '1px solid rgba(248, 113, 113, 0.5)',
                    color: '#f87171',
                    borderRadius: 6,
                    padding: '3px 8px',
                    fontSize: '0.74rem',
                    fontWeight: 700,
                    cursor: resendCooldown > 0 ? 'not-allowed' : 'pointer'
                  }}
                >
                  {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : 'Resend Verification Link'}
                </button>
              </div>
            )}
          </div>
        )}

        {successMsg && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              padding: '12px 16px',
              borderRadius: 12,
              background: 'rgba(52, 211, 153, 0.15)',
              border: '1px solid rgba(52, 211, 153, 0.35)',
              color: '#34d399',
              fontSize: '0.86rem',
              marginBottom: 18,
              lineHeight: 1.4
            }}
          >
            <CheckCircle2 size={18} style={{ flexShrink: 0 }} />
            <span>{successMsg}</span>
          </div>
        )}

        {/* VIEW 1: Email Verification Sent Confirmation */}
        {isVerificationSent && (
          <div style={{ textAlign: 'center' }}>
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: 70,
                height: 70,
                borderRadius: '50%',
                background: 'rgba(99, 102, 241, 0.15)',
                border: '1px solid rgba(99, 102, 241, 0.4)',
                marginBottom: 18,
                boxShadow: '0 0 25px rgba(99, 102, 241, 0.3)'
              }}
            >
              <Mail size={36} color="#818cf8" />
            </div>

            <div
              style={{
                padding: '16px',
                borderRadius: 14,
                background: '#f8fafc',
                border: '1px solid var(--border-subtle)',
                fontSize: '0.86rem',
                color: 'var(--text-muted)',
                lineHeight: 1.6,
                marginBottom: 20,
                textAlign: 'left'
              }}
            >
              <div style={{ marginBottom: 8 }}>
                📩 An authentication link has been dispatched to:
              </div>
              <div style={{ fontWeight: 700, color: '#0284c7', fontSize: '0.94rem', wordBreak: 'break-all' }}>
                {regEmail}
              </div>
              <div style={{ marginTop: 10, fontSize: '0.8rem', color: 'var(--text-dim)' }}>
                ⚠️ <strong>Important:</strong> Your registration is NOT completed yet. You must click the verification link in your email to complete registration and activate your account.
              </div>
            </div>

            {/* Quick Dev Mode Action for Instant Testing */}
            {verificationLink && (
              <div
                style={{
                  padding: '14px',
                  borderRadius: 12,
                  background: 'rgba(56, 189, 248, 0.1)',
                  border: '1px solid rgba(56, 189, 248, 0.3)',
                  marginBottom: 20,
                  textAlign: 'left'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#38bdf8', fontWeight: 700, fontSize: '0.8rem', marginBottom: 6 }}>
                  <Sparkles size={15} />
                  <span>Local Development Mode: Direct Link</span>
                </div>
                <p style={{ margin: '0 0 10px 0', fontSize: '0.76rem', color: '#94a3b8' }}>
                  Since emails in local dev are logged to console, click below to verify immediately:
                </p>
                <Link
                  href={verificationLink.replace('http://localhost:3000', '')}
                  className="btn btn-primary btn-sm"
                  style={{
                    width: '100%',
                    justifyContent: 'center',
                    textDecoration: 'none',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                    fontSize: '0.84rem'
                  }}
                >
                  <span>Click to Verify Account Now</span>
                  <ExternalLink size={14} />
                </Link>
              </div>
            )}

            <div style={{ display: 'grid', gap: 10 }}>
              <button
                type="button"
                onClick={() => handleResendLink(regEmail)}
                disabled={resending || resendCooldown > 0}
                className="btn btn-soft"
                style={{
                  width: '100%',
                  justifyContent: 'center',
                  padding: '11px',
                  fontSize: '0.88rem'
                }}
              >
                <RefreshCw size={15} className={resending ? 'animate-spin' : ''} />
                <span>
                  {resendCooldown > 0
                    ? `Resend Link in ${resendCooldown}s`
                    : resending
                    ? 'Resending...'
                    : 'Resend Authentication Link'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setIsVerificationSent(false);
                  setTab('login');
                  setError('');
                }}
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#94a3b8',
                  fontSize: '0.84rem',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                  marginTop: 6
                }}
              >
                <ArrowLeft size={14} />
                <span>Back to Sign In</span>
              </button>
            </div>
          </div>
        )}

        {/* FORM 1: Candidate / Admin Sign In */}
        {tab === 'login' && !isVerificationSent && (
          <form onSubmit={handleLoginSubmit} style={{ display: 'grid', gap: 16 }}>
            <div className="form-field">
              <label style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-main)', marginBottom: 6, display: 'block' }}>
                Email Address or Mobile Number
              </label>
              <div style={{ position: 'relative' }}>
                <input
                  type="text"
                  placeholder="e.g. candidate@example.com or 9876543210"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  required
                  style={{
                    width: '100%',
                    padding: '12px 14px 12px 40px',
                    borderRadius: 12,
                    border: '1px solid var(--border-medium)',
                    background: '#ffffff',
                    color: 'var(--text-main)',
                    fontSize: '0.9rem',
                    outline: 'none'
                  }}
                />
                <User
                  size={18}
                  style={{ position: 'absolute', left: 13, top: '50%', transform: 'translateY(-50%)', color: '#64748b' }}
                />
              </div>
            </div>

            <div className="form-field">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                <label style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-main)', margin: 0 }}>
                  Password
                </label>
              </div>
              <div style={{ position: 'relative' }}>
                <input
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Enter your account password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  style={{
                    width: '100%',
                    padding: '12px 42px 12px 40px',
                    borderRadius: 12,
                    border: '1px solid var(--border-medium)',
                    background: '#ffffff',
                    color: 'var(--text-main)',
                    fontSize: '0.9rem',
                    outline: 'none'
                  }}
                />
                <Lock
                  size={18}
                  style={{ position: 'absolute', left: 13, top: '50%', transform: 'translateY(-50%)', color: '#64748b' }}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  style={{
                    position: 'absolute',
                    right: 12,
                    top: '50%',
                    transform: 'translateY(-50%)',
                    background: 'none',
                    border: 'none',
                    color: '#64748b',
                    cursor: 'pointer',
                    padding: 0
                  }}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              className="btn btn-primary"
              disabled={loading}
              style={{
                width: '100%',
                padding: '13px',
                fontSize: '0.94rem',
                fontWeight: 700,
                marginTop: 6,
                boxShadow: '0 4px 14px rgba(79, 70, 229, 0.3)'
              }}
            >
              {loading ? 'Authenticating...' : 'Sign In to Portal →'}
            </button>
          </form>
        )}

        {/* FORM 2: Create Account (Step 1 -> Sends Email Authentication Link) */}
        {tab === 'register' && !isVerificationSent && (
          <form onSubmit={handleRegisterSubmit} style={{ display: 'grid', gap: 14 }}>
            <div className="form-field">
              <label style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-main)', marginBottom: 5, display: 'block' }}>
                Full Name
              </label>
              <div style={{ position: 'relative' }}>
                <input
                  type="text"
                  placeholder="e.g. Vikas Sharma"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  style={{
                    width: '100%',
                    padding: '11px 14px 11px 38px',
                    borderRadius: 12,
                    border: '1px solid var(--border-medium)',
                    background: '#ffffff',
                    color: 'var(--text-main)',
                    fontSize: '0.88rem',
                    outline: 'none'
                  }}
                />
                <User size={16} style={{ position: 'absolute', left: 13, top: '50%', transform: 'translateY(-50%)', color: '#64748b' }} />
              </div>
            </div>

            <div className="form-field">
              <label style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-main)', marginBottom: 5, display: 'block' }}>
                Valid Email Address
              </label>
              <div style={{ position: 'relative' }}>
                <input
                  type="email"
                  placeholder="candidate@example.com"
                  value={regEmail}
                  onChange={(e) => setRegEmail(e.target.value)}
                  required
                  style={{
                    width: '100%',
                    padding: '11px 14px 11px 38px',
                    borderRadius: 12,
                    border: '1px solid var(--border-medium)',
                    background: '#ffffff',
                    color: 'var(--text-main)',
                    fontSize: '0.88rem',
                    outline: 'none'
                  }}
                />
                <Mail size={16} style={{ position: 'absolute', left: 13, top: '50%', transform: 'translateY(-50%)', color: '#64748b' }} />
              </div>
            </div>

            <div className="form-field">
              <label style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-main)', marginBottom: 5, display: 'block' }}>
                10-Digit Mobile Number
              </label>
              <div style={{ position: 'relative' }}>
                <input
                  type="tel"
                  placeholder="e.g. 9876543210"
                  value={regMobile}
                  onChange={(e) => setRegMobile(e.target.value)}
                  required
                  pattern="[6-9][0-9]{9}"
                  title="Please enter a valid 10-digit Indian mobile number starting with 6, 7, 8, or 9."
                  style={{
                    width: '100%',
                    padding: '11px 14px 11px 38px',
                    borderRadius: 12,
                    border: '1px solid var(--border-medium)',
                    background: '#ffffff',
                    color: 'var(--text-main)',
                    fontSize: '0.88rem',
                    outline: 'none'
                  }}
                />
                <Phone size={16} style={{ position: 'absolute', left: 13, top: '50%', transform: 'translateY(-50%)', color: '#64748b' }} />
              </div>
            </div>

            <div className="form-field">
              <label style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-main)', marginBottom: 5, display: 'block' }}>
                Target Examination
              </label>
              <select
                value={targetExam}
                onChange={(e) => setTargetExam(e.target.value)}
                style={{
                  width: '100%',
                  padding: '11px 14px',
                  borderRadius: 12,
                  border: '1px solid var(--border-medium)',
                  background: '#ffffff',
                  color: 'var(--text-main)',
                  fontSize: '0.88rem',
                  outline: 'none'
                }}
              >
                {DSSSB_EXAM_CATEGORIES.map((cat) => (
                  <option key={cat.id} value={cat.name} style={{ background: '#ffffff', color: 'var(--text-main)' }}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-field">
              <label style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-main)', marginBottom: 5, display: 'block' }}>
                Set Secure Password
              </label>
              <div style={{ position: 'relative' }}>
                <input
                  type="password"
                  placeholder="Min 6 characters"
                  value={regPassword}
                  onChange={(e) => setRegPassword(e.target.value)}
                  required
                  minLength={6}
                  style={{
                    width: '100%',
                    padding: '11px 14px 11px 38px',
                    borderRadius: 12,
                    border: '1px solid var(--border-medium)',
                    background: '#ffffff',
                    color: 'var(--text-main)',
                    fontSize: '0.88rem',
                    outline: 'none'
                  }}
                />
                <Lock size={16} style={{ position: 'absolute', left: 13, top: '50%', transform: 'translateY(-50%)', color: '#64748b' }} />
              </div>
            </div>

            <button
              type="submit"
              className="btn btn-primary"
              disabled={loading}
              style={{
                width: '100%',
                padding: '12px',
                fontSize: '0.92rem',
                fontWeight: 700,
                marginTop: 6
              }}
            >
              {loading ? 'Dispatching Verification Link...' : 'Register & Send Verification Link →'}
            </button>
          </form>
        )}

        {/* 1-Click Instant Demo Credentials */}
        {!isVerificationSent && (
          <div style={{ marginTop: 26, paddingTop: 20, borderTop: '1px solid var(--border-subtle)' }}>
            <p
              style={{
                fontSize: '0.78rem',
                color: 'var(--text-muted)',
                marginBottom: 10,
                textAlign: 'center',
                fontWeight: 700,
                textTransform: 'uppercase',
                letterSpacing: '0.04em'
              }}
            >
              ⚡ 1-Click Quick Demo Sign In:
            </p>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <button
                type="button"
                className="btn btn-soft btn-sm"
                onClick={() => handleInstantDemoLogin('candidate')}
                disabled={loading}
                style={{
                  fontSize: '0.8rem',
                  fontWeight: 700,
                  justifyContent: 'center',
                  background: 'rgba(2, 132, 199, 0.08)',
                  borderColor: 'rgba(2, 132, 199, 0.25)',
                  color: '#0284c7'
                }}
              >
                <User size={14} />
                <span>Candidate (Pooja)</span>
              </button>

              <button
                type="button"
                className="btn btn-soft btn-sm"
                onClick={() => handleInstantDemoLogin('admin')}
                disabled={loading}
                style={{
                  fontSize: '0.8rem',
                  fontWeight: 700,
                  justifyContent: 'center',
                  background: 'rgba(147, 51, 234, 0.08)',
                  borderColor: 'rgba(147, 51, 234, 0.25)',
                  color: '#7e22ce'
                }}
              >
                <ShieldCheck size={14} />
                <span>Admin (Officer)</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div style={{ minHeight: '80vh', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff' }}>
          <Loader2 size={32} className="animate-spin" color="#6366f1" />
        </div>
      }
    >
      <LoginContent />
    </Suspense>
  );
}
