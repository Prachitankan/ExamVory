import React from 'react';
import Link from 'next/link';
import { Sparkles, ExternalLink } from 'lucide-react';

export default function Footer() {
  const socialLinks = [
    {
      id: 'telegram-master',
      title: 'Telegram Channel',
      handle: '@DsssbExamMaster',
      url: 'https://t.me/DsssbExamMaster',
      desc: 'Aspirant Community & Live Alerts',
      color: '#229ed9',
      icon: (
        <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor">
          <path d="M12 0C5.37 0 0 5.37 0 12s5.37 12 12 12 12-5.37 12-12S18.63 0 12 0zm5.56 8.16l-1.97 9.28c-.15.66-.54.82-1.09.51l-3-2.21-1.45 1.39c-.16.16-.3.3-.61.3l.22-3.05 5.55-5.02c.24-.22-.05-.34-.38-.13l-6.86 4.32-2.96-.92c-.64-.2-.66-.64.13-.95l11.58-4.46c.54-.2 1.01.12.82.94z" />
        </svg>
      )
    },
    {
      id: 'telegram-mock',
      title: 'Telegram Free Mocks',
      handle: '@DsssbFreeMock',
      url: 'https://t.me/DsssbFreeMock',
      desc: 'PYQ Papers & Answer Sheets PDF',
      color: '#38bdf8',
      icon: (
        <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor">
          <path d="M12 0C5.37 0 0 5.37 0 12s5.37 12 12 12 12-5.37 12-12S18.63 0 12 0zm5.56 8.16l-1.97 9.28c-.15.66-.54.82-1.09.51l-3-2.21-1.45 1.39c-.16.16-.3.3-.61.3l.22-3.05 5.55-5.02c.24-.22-.05-.34-.38-.13l-6.86 4.32-2.96-.92c-.64-.2-.66-.64.13-.95l11.58-4.46c.54-.2 1.01.12.82.94z" />
        </svg>
      )
    },
    {
      id: 'whatsapp',
      title: 'WhatsApp Channel',
      handle: 'Follow on WhatsApp',
      url: 'https://www.whatsapp.com/channel/0029Vam585pAojYkJMfIzn1u',
      desc: 'Instant Exam Updates & Daily Alerts',
      color: '#25d366',
      icon: (
        <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor">
          <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91C2.13 13.66 2.59 15.36 3.45 16.86L2.05 22L7.3 20.63C8.75 21.41 10.38 21.83 12.04 21.83C17.5 21.83 21.95 17.38 21.95 11.92C21.95 9.27 20.92 6.78 19.05 4.91C17.18 3.03 14.69 2 12.04 2M12.05 3.67C14.25 3.67 16.31 4.53 17.87 6.09C19.42 7.65 20.28 9.72 20.28 11.92C20.28 16.46 16.58 20.15 12.04 20.15C10.56 20.15 9.11 19.76 7.85 19L7.55 18.83L4.43 19.65L5.26 16.61L5.06 16.29C4.24 15 3.8 13.47 3.8 11.91C3.81 7.37 7.5 3.67 12.05 3.67M8.53 7.33C8.37 7.33 8.1 7.39 7.87 7.64C7.65 7.89 7 8.5 7 9.71C7 10.93 7.89 12.1 8.01 12.27C8.14 12.44 9.76 14.94 12.25 16C12.84 16.27 13.3 16.42 13.66 16.53C14.25 16.72 14.79 16.69 15.22 16.63C15.7 16.56 16.68 16.03 16.89 15.45C17.1 14.87 17.1 14.38 17.04 14.27C16.97 14.17 16.81 14.11 16.56 13.99C16.32 13.86 15.12 13.27 14.9 13.19C14.68 13.1 14.52 13.06 14.36 13.3C14.19 13.55 13.73 14.11 13.59 14.27C13.44 14.44 13.3 14.46 13.06 14.34C12.82 14.21 11.8 13.88 10.6 12.81C9.67 11.98 9.04 10.96 8.92 10.71C8.8 10.47 8.91 10.33 9.03 10.21C9.14 10.1 9.28 9.92 9.4 9.77C9.53 9.63 9.57 9.53 9.65 9.36C9.73 9.2 9.69 9.06 9.63 8.93C9.57 8.81 9.08 7.61 8.87 7.12C8.67 6.64 8.47 6.71 8.32 6.7C8.18 6.7 8.01 6.7 7.85 6.7L8.53 7.33Z" />
        </svg>
      )
    },
    {
      id: 'youtube',
      title: 'YouTube Academy',
      handle: '@payalsinghalacademy',
      url: 'https://www.youtube.com/@payalsinghalacademy',
      desc: 'Free Video Classes & Strategy',
      color: '#f43f5e',
      icon: (
        <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor">
          <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
        </svg>
      )
    }
  ];

  return (
    <footer className="site-footer">
      <div className="container">
        {/* Main Footer Info */}
        <div className="footer-inner" style={{ alignItems: 'flex-start' }}>
          <div style={{ maxWidth: 460 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12 }}>
              <div
                className="brand-mark has-logo"
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: '50%',
                  overflow: 'hidden',
                  background: '#1e1b4b',
                  border: '2px solid rgba(99, 102, 241, 0.5)',
                  boxShadow: '0 0 15px rgba(99, 102, 241, 0.4)'
                }}
              >
                <img
                  src="/logo.png"
                  alt="FreeMockMaster Logo"
                  width={44}
                  height={44}
                  style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                />
              </div>
              <div>
                <strong
                  style={{
                    fontFamily: 'Outfit',
                    color: 'var(--text-main)',
                    fontSize: '1.28rem',
                    letterSpacing: '-0.02em',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6
                  }}
                >
                  Free<span style={{ color: 'var(--primary)' }}>Mock</span>Master
                  <span
                    style={{
                      fontSize: '0.82rem',
                      fontStyle: 'italic',
                      color: '#d97706',
                      fontWeight: 700
                    }}
                  >
                    By Raj
                  </span>
                </strong>
                <span
                  style={{
                    display: 'block',
                    fontSize: '0.72rem',
                    color: '#0284c7',
                    fontWeight: 700,
                    letterSpacing: '0.04em',
                    textTransform: 'uppercase'
                  }}
                >
                  DSSSB All Free Mocks & Score Predictor
                </span>
              </div>
            </div>
            <p style={{ fontSize: '0.88rem', color: 'var(--text-muted)', margin: 0, lineHeight: 1.6 }}>
              India's premier high-accuracy examination simulation & percentile rank estimation portal for DSSSB aspirants. Practice real exam-shift mock tests with authentic negative marking and bilingual support.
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

        {/* Follow Us / Community Channels Section */}
        <div
          style={{
            marginTop: 36,
            padding: '24px 22px',
            borderRadius: 16,
            background: '#ffffff',
            border: '1px solid var(--border-subtle)',
            boxShadow: '0 4px 20px rgba(15, 23, 42, 0.05)'
          }}
        >
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 12,
              marginBottom: 18
            }}
          >
            <div>
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 8,
                  fontSize: '0.96rem',
                  fontWeight: 800,
                  color: 'var(--text-main)',
                  fontFamily: 'Outfit',
                  letterSpacing: '0.02em',
                  textTransform: 'uppercase'
                }}
              >
                <span
                  style={{
                    width: 8,
                    height: 8,
                    borderRadius: '50%',
                    background: '#059669',
                    boxShadow: '0 0 10px #059669'
                  }}
                />
                Follow Us & Join Our Learning Community
              </div>
              <p style={{ margin: '4px 0 0', fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                Get instant question paper PDFs, shift analysis, cutoff notifications, and exam alerts directly on your phone.
              </p>
            </div>
            <div
              style={{
                fontSize: '0.78rem',
                color: 'var(--primary)',
                fontWeight: 600,
                background: 'rgba(79, 70, 229, 0.08)',
                padding: '4px 12px',
                borderRadius: 999,
                border: '1px solid rgba(79, 70, 229, 0.2)'
              }}
            >
              100% Free Resources
            </div>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
              gap: 14
            }}
          >
            {socialLinks.map((item) => (
              <a
                key={item.id}
                href={item.url}
                target="_blank"
                rel="noopener noreferrer"
                className={`social-card social-${item.id}`}
              >
                <div
                  style={{
                    width: 42,
                    height: 42,
                    borderRadius: 10,
                    background: '#f1f5f9',
                    display: 'grid',
                    placeItems: 'center',
                    color: item.color,
                    flexShrink: 0
                  }}
                >
                  {item.icon}
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div
                    style={{
                      fontSize: '0.88rem',
                      fontWeight: 700,
                      color: 'var(--text-main)',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 4
                    }}
                  >
                    <span>{item.title}</span>
                    <ExternalLink size={12} color={item.color} style={{ opacity: 0.8 }} />
                  </div>
                  <div
                    style={{
                      fontSize: '0.78rem',
                      fontWeight: 600,
                      color: item.color,
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis'
                    }}
                  >
                    {item.handle}
                  </div>
                  <div
                    style={{
                      fontSize: '0.72rem',
                      color: 'var(--text-muted)',
                      marginTop: 2,
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis'
                    }}
                  >
                    {item.desc}
                  </div>
                </div>
              </a>
            ))}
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
            © 2026 FreeMockMaster By Raj. All rights reserved. Built for high-efficiency competitive exam revision.
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#38bdf8' }}>
            <Sparkles size={14} />
            <span>Bilingual English + हिन्दी • Real TCS iON & DSSSB Pattern</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
