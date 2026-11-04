'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuth } from '../context/AuthContext';
import {
  BookOpen,
  Calculator,
  PlusCircle,
  ShieldCheck,
  User,
  LogOut,
  Flame,
  LayoutDashboard
} from 'lucide-react';

export default function Navbar() {
  const pathname = usePathname();
  const { user, isAdmin, openAuthModal, logout } = useAuth();

  // Distinct nav links: Admin gets dedicated Mock Handle Page with student-only links removed.
  // Student panel configuration is preserved 100%.
  const navItems = isAdmin
    ? [
        { label: 'Mock Tests', href: '/admin/mocks', icon: BookOpen }
      ]
    : [
        { label: 'Mock Tests', href: '/', icon: BookOpen },
        { label: 'Rank Calculator', href: '/calculator', icon: Calculator },
        { label: 'Missing Mock?', href: '/submit-mock', icon: PlusCircle }
      ];

  return (
    <header className="site-header">
      <div className="container">
        <nav className="navbar">
          {/* Brand */}
          <Link href="/" className="brand">
            <span
              className="brand-mark has-logo"
              style={{
                width: 44,
                height: 44,
                borderRadius: '50%',
                overflow: 'hidden',
                background: '#e0e7ff',
                border: '2px solid rgba(79, 70, 229, 0.35)',
                boxShadow: '0 2px 10px rgba(79, 70, 229, 0.2)',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0
              }}
            >
              <img
                src="/logo.png"
                alt="FreeMockMaster Logo"
                width={44}
                height={44}
                style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
              />
            </span>
            <span>
              <span
                style={{
                  fontSize: '1.25rem',
                  fontWeight: 800,
                  fontFamily: 'Outfit',
                  color: 'var(--text-main)',
                  letterSpacing: '-0.02em',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 4
                }}
              >
                Free<span style={{ color: 'var(--primary)' }}>Mock</span>Master
                <span
                  style={{
                    fontSize: '0.78rem',
                    fontStyle: 'italic',
                    color: '#d97706',
                    fontWeight: 700,
                    marginLeft: 2
                  }}
                >
                  By Raj
                </span>
              </span>
              <small
                style={{
                  display: 'block',
                  fontSize: '0.68rem',
                  fontWeight: 700,
                  color: '#0284c7',
                  letterSpacing: '0.04em',
                  textTransform: 'uppercase'
                }}
              >
                • DSSSB All Free Mocks & Score Predictor
              </small>
            </span>
          </Link>

          {/* Nav links */}
          <ul className="nav-links">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = pathname === item.href;
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 6,
                      fontWeight: isActive ? 700 : 600,
                      color: isActive ? 'var(--primary)' : 'var(--text-muted)',
                      background: isActive ? 'rgba(79, 70, 229, 0.08)' : 'transparent',
                      border: isActive ? '1px solid rgba(79, 70, 229, 0.25)' : '1px solid transparent',
                      boxShadow: isActive ? '0 2px 8px rgba(79, 70, 229, 0.12)' : 'none'
                    }}
                  >
                    <Icon size={16} color={isActive ? 'var(--primary)' : undefined} />
                    <span>{item.label}</span>
                  </Link>
                </li>
              );
            })}

            {/* Candidate Dashboard Shortcut when logged in (Students Only - removed for Admin) */}
            {user && !isAdmin && (
              <li>
                <Link
                  href="/dashboard"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                    fontWeight: pathname === '/dashboard' ? 700 : 600,
                    color: pathname === '/dashboard' ? 'var(--primary)' : 'var(--text-muted)',
                    background: pathname === '/dashboard' ? 'rgba(79, 70, 229, 0.08)' : 'transparent',
                    border: pathname === '/dashboard' ? '1px solid rgba(79, 70, 229, 0.25)' : '1px solid transparent'
                  }}
                >
                  <LayoutDashboard size={16} color="var(--primary)" />
                  <span>Dashboard</span>
                </Link>
              </li>
            )}

            {/* Admin Portal Shortcut if Admin is logged in */}
            {user && isAdmin && (
              <li>
                <Link
                  href="/admin"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                    padding: '5px 12px',
                    borderRadius: 999,
                    background: pathname === '/admin' ? 'rgba(124, 58, 237, 0.14)' : 'rgba(124, 58, 237, 0.07)',
                    border: '1px solid rgba(124, 58, 237, 0.3)',
                    color: '#7c3aed',
                    fontSize: '0.82rem',
                    fontWeight: 700
                  }}
                >
                  <ShieldCheck size={14} color="#7c3aed" />
                  <span>Admin Panel</span>
                </Link>
              </li>
            )}
          </ul>

          {/* Auth button / user profile */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            {user ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Link
                  href={isAdmin ? '/admin' : '/dashboard'}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 8,
                    padding: '5px 14px',
                    borderRadius: 999,
                    background: 'var(--bg-surface)',
                    border: '1px solid var(--border-medium)',
                    boxShadow: '0 2px 8px rgba(15, 23, 42, 0.06)',
                    textDecoration: 'none'
                  }}
                >
                  <div
                    style={{
                      width: 28,
                      height: 28,
                      borderRadius: '50%',
                      background: isAdmin
                        ? 'linear-gradient(135deg, #7c3aed, #9333ea)'
                        : 'linear-gradient(135deg, #4f46e5, #0284c7)',
                      color: '#fff',
                      display: 'grid',
                      placeItems: 'center',
                      fontSize: '0.75rem',
                      fontWeight: 800,
                      boxShadow: '0 2px 8px rgba(79, 70, 229, 0.3)'
                    }}
                  >
                    {user.avatar || (user.name ? user.name[0].toUpperCase() : 'U')}
                  </div>
                  <div style={{ lineHeight: 1.2 }}>
                    <div style={{ fontSize: '0.84rem', fontWeight: 700, color: 'var(--text-main)' }}>
                      {user.name}
                    </div>
                    <div style={{ fontSize: '0.68rem', color: isAdmin ? '#7c3aed' : '#059669', fontWeight: 700, textTransform: 'uppercase' }}>
                      {user.role}
                    </div>
                  </div>
                </Link>

                <button
                  onClick={logout}
                  title="Logout"
                  className="btn btn-soft btn-sm"
                  style={{ width: 36, height: 36, padding: 0, borderRadius: '50%' }}
                >
                  <LogOut size={15} />
                </button>
              </div>
            ) : (
              <Link href="/login" className="btn btn-primary btn-sm">
                <User size={15} />
                <span>Sign In / Register</span>
              </Link>
            )}
          </div>
        </nav>
      </div>
    </header>
  );
}
