'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Calendar, Heart } from 'lucide-react';

export default function Footer() {
  const pathname = usePathname();

  // Footer stays visible ONLY on Home ('/') and Dashboard ('/dashboard')
  if (pathname !== '/' && pathname !== '/dashboard') {
    return null;
  }

  return (
    <footer className="lms-footer">
      <div className="container">
        <div className="footer-grid">
          <div className="footer-brand-col">
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 12, marginBottom: 4 }}>
              <img
                src="/exam-aura-mark.png"
                alt="Examvory"
                width={52}
                height={52}
                className="brand-mark-img"
                style={{ width: 52, height: 52 }}
              />
              <span style={{ fontFamily: 'var(--font-display)', fontSize: '1.55rem', fontWeight: 700, color: 'var(--ink)' }}>
                Examvory
              </span>
            </div>
            <div className="footer-pill-stack">
              <Link href="/calculator" className="footer-pill-btn">
                <Calendar size={14} aria-hidden="true" />
                <span>Marks Calculator</span>
              </Link>
              <Link href="/submit-mock" className="footer-pill-btn">
                <Heart size={14} color="#7c5ce0" fill="#7c5ce0" aria-hidden="true" />
                <span>Contribute a Paper</span>
              </Link>
            </div>
          </div>

          <nav className="footer-col" aria-label="Practice links">
            <Link href="/" className="footer-link">Exam Categories</Link>
            <Link href="/dashboard" className="footer-link">Dashboard</Link>
            <Link href="/calculator" className="footer-link">Rank Calculator</Link>
          </nav>

          <nav className="footer-col" aria-label="Community links">
            <Link href="/submit-mock" className="footer-link">Submit Paper</Link>
            <Link href="/reviews" className="footer-link">Aspirant Reviews</Link>
            <Link href="/stories" className="footer-link">Success Stories</Link>
          </nav>

          <nav className="footer-col" aria-label="Account links">
            <Link href="/login" className="footer-link">Sign In / Register</Link>
            <Link href="/#featured-shifts" className="footer-link">Featured Shifts</Link>
          </nav>
        </div>

        <div className="footer-legal">
          <div className="footer-legal-left">
            <span>© 2026 Examvory. All rights reserved.</span>
            <span className="footer-powered-pill">Powered by Examvory CBT</span>
          </div>
          <div className="footer-legal-right">
            <span>Bilingual English + हिन्दी</span>
            <span aria-hidden="true">·</span>
            <span>Real Shift Pattern Engine</span>
          </div>
        </div>
      </div>

      <div className="footer-wordmark-wrap" aria-hidden="true">
        <div className="footer-wordmark">Examvory</div>
      </div>
    </footer>
  );
}
