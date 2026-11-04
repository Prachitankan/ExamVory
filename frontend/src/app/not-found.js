import Link from 'next/link';

export default function NotFound() {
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
      <h1 style={{ fontSize: '3.5rem', color: '#818cf8', margin: 0, fontFamily: 'Outfit' }}>404</h1>
      <h2 style={{ fontSize: '1.6rem', color: '#ffffff', margin: '12px 0 16px' }}>Page Not Found</h2>
      <p style={{ color: 'var(--text-muted)', maxWidth: 460, margin: '0 0 24px', lineHeight: 1.6 }}>
        The exam or resource you are looking for is unavailable or has been moved.
      </p>
      <Link href="/" className="btn btn-primary">
        Back to Mock Catalog
      </Link>
    </div>
  );
}
