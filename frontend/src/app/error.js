'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';

const IS_PROD = process.env.NODE_ENV === 'production';

export default function Error({ error, reset }) {
  useEffect(() => {
    if (IS_PROD) {
      console.error('Next.js Page Error:', error?.digest || 'unexpected_error');
    } else {
      console.error('Next.js Page Error:', error);
    }
  }, [error]);

  return (
    <div
      style={{
        textAlign: 'center',
        padding: '80px 20px',
        minHeight: '60vh',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center'
      }}
    >
      <h2 style={{ fontSize: '1.8rem', color: '#f43f5e', margin: '0 0 12px', fontFamily: 'Outfit' }}>
        Something Went Wrong
      </h2>
      <p style={{ color: 'var(--text-muted)', maxWidth: 480, margin: '0 0 12px', lineHeight: 1.6 }}>
        {IS_PROD
          ? 'An unexpected error occurred while loading this page. Please try again.'
          : (error?.message || 'An error occurred while loading this page.')}
      </p>
      {error?.digest && (
        <p style={{ fontSize: '0.8rem', color: 'var(--text-dim)', margin: '0 0 24px' }}>
          Reference ID: <code>{error.digest}</code>
        </p>
      )}
      <div style={{ display: 'flex', gap: 12, marginTop: error?.digest ? 0 : 12 }}>
        <button onClick={() => reset()} className="btn btn-primary">
          Try Again
        </button>
        <Link href="/" className="btn btn-soft">
          Return to Home
        </Link>
      </div>
    </div>
  );
}
