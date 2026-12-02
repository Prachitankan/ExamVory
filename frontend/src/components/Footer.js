'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Sparkles } from 'lucide-react';

export default function Footer() {
  const pathname = usePathname();

  // Footer is visible ONLY on Home ('/') and Dashboard ('/dashboard')
  if (pathname !== '/' && pathname !== '/dashboard') {
    return null;
  }

  return (
    <footer className="site-footer">
      <div className="container">
        {/* Main Footer Info */}
        <div className="footer-inner" style={{ alignItems: 'flex-start' }}>
          <div style={{ maxWidth: 480 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12 }}>
              <div
                className="brand-mark has-logo"
                style={{
                  width: 42,
                  height: 42,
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
                  alt="Study Nation Logo"
                  width={42}
                  height={42}
                  style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }}
                />
              </div>
              <div>
                <strong
                  style={{
                    fontFamily: 'Outfit',
                    color: 'var(--text-main)',
                    fontSize: '1.35rem',
                    letterSpacing: '-0.02em',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 5
                  }}
                >
                  Study<span style={{ color: 'var(--primary)' }}>Nation</span>
                </strong>
                <span
                  style={{
                    display: 'block',
                    fontSize: '0.72rem',
                    color: '#0284c7',
                    fontWeight: 800,
                    letterSpacing: '0.04em',
                    textTransform: 'uppercase'
                  }}
                >
                  All Govt Exam Free Mocks & Score Predictor
                </span>
              </div>
            </div>
            <p style={{ fontSize: '0.88rem', color: 'var(--text-muted)', margin: 0, lineHeight: 1.6 }}>
              India's premier high-accuracy examination simulation & percentile rank estimation portal for all government exam aspirants (SSC, Banking, Railways, DSSSB & State PSC). Practice real exam-shift mock tests with authentic negative marking and bilingual support.
            </p>
          </div>

          <div className="footer-links" style={{ alignSelf: 'center' }}>
            <Link href="/">PYQ Mocks</Link>
            <Link href="/calculator">Rank Calculator</Link>
            <Link href="/reviews">Aspirant Feedback</Link>
            <Link href="/stories">Topper Blueprints</Link>
            <Link href="/submit-mock">Submit a Paper</Link>
          </div>
        </div>

        {/* Bottom Copyright & Badges */}
        <div
          style={{
            marginTop: 32,
            paddingTop: 20,
            borderTop: '1px solid var(--border-subtle)',
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 12,
            fontSize: '0.82rem',
            color: 'var(--text-dim)'
          }}
        >
          <div>
            © 2026 Study Nation. All rights reserved. Built for high-efficiency competitive exam revision.
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#38bdf8' }}>
            <Sparkles size={14} />
            <span>Bilingual English + हिन्दी • Real TCS iON CBT Exam Pattern</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
