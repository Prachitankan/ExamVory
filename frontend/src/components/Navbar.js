'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ChevronDown, User, CheckSquare, ShieldCheck, LogOut } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function Navbar() {
  const pathname = usePathname();
  const { user, isAdmin, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuWrapRef = useRef(null);

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!menuOpen) return;
    const onOutside = (e) => {
      if (menuWrapRef.current && !menuWrapRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
    };
    const onKey = (e) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('pointerdown', onOutside);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onOutside);
      document.removeEventListener('keydown', onKey);
    };
  }, [menuOpen]);

  // Keep CBT simulator distraction-free
  if (pathname?.startsWith('/test/')) {
    return null;
  }

  const navItems = isAdmin
    ? [
        { label: 'Mock Tests', href: '/admin/mocks' },
        { label: 'Admin Panel', href: '/admin' }
      ]
    : [
        { label: 'Home', href: '/' },
        ...(user ? [{ label: 'Dashboard', href: '/dashboard' }] : []),
        { label: 'Rank Calculator', href: '/calculator' },
        { label: 'Submit Paper', href: '/submit-mock' }
      ];

  return (
    <header className="chrome-global-bar">
      <div className="container global-bar-inner">
        <Link href="/" className="brand-lockup" aria-label="Examvory Home">
          <span className="brand-badge" aria-hidden="true">
            <img
              src="/exam-aura-mark.png"
              alt=""
              width={40}
              height={40}
              className="brand-mark-img"
            />
          </span>
          <span>Examvory</span>
        </Link>

        <nav className="top-nav-links" aria-label="Primary Navigation">
          {navItems.map((item) => {
            const isActive = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`nav-tab${isActive ? ' is-active' : ''}`}
                aria-current={isActive ? 'page' : undefined}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="global-actions">
          {user ? (
            <div className="user-menu-wrap" ref={menuWrapRef}>
              <button
                type="button"
                className="user-chip"
                aria-haspopup="menu"
                aria-expanded={menuOpen}
                onClick={() => setMenuOpen((prev) => !prev)}
              >
                <span className="user-avatar">
                  {user.avatar || (user.name ? user.name[0].toUpperCase() : 'U')}
                </span>
                <span>{user.name}</span>
                <ChevronDown size={14} className="chev" aria-hidden="true" />
              </button>

              {menuOpen && (
                <div className="user-dropdown" role="menu">
                  <div className="user-dd-head">
                    <div className="user-dd-name">{user.name}</div>
                    <div className="user-dd-meta">
                      {user.targetExam ? `${user.targetExam} · ` : ''}
                      {user.role}
                    </div>
                  </div>

                  <Link
                    href={isAdmin ? '/admin' : '/dashboard'}
                    role="menuitem"
                    className="user-dd-item"
                    onClick={() => setMenuOpen(false)}
                  >
                    <User size={16} aria-hidden="true" />
                    <span>{isAdmin ? 'Admin Portal' : 'Profile & Dashboard'}</span>
                  </Link>

                  {!isAdmin && (
                    <Link
                      href="/dashboard"
                      role="menuitem"
                      className="user-dd-item"
                      onClick={() => setMenuOpen(false)}
                    >
                      <CheckSquare size={16} aria-hidden="true" />
                      <span>Attempted Mock Tests</span>
                    </Link>
                  )}

                  {isAdmin && (
                    <Link
                      href="/admin/mocks"
                      role="menuitem"
                      className="user-dd-item"
                      onClick={() => setMenuOpen(false)}
                    >
                      <ShieldCheck size={16} aria-hidden="true" />
                      <span>Manage Mock Tests</span>
                    </Link>
                  )}

                  <button
                    type="button"
                    role="menuitem"
                    className="user-dd-item is-danger"
                    onClick={() => {
                      setMenuOpen(false);
                      logout();
                    }}
                  >
                    <LogOut size={16} aria-hidden="true" />
                    <span>Logout</span>
                  </button>
                </div>
              )}
            </div>
          ) : (
            <Link href="/login" className="btn btn-sky btn-sm">
              Sign In / Register
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
