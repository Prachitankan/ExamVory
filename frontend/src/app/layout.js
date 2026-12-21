import './globals.css';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import AuthModal from '../components/AuthModal';
import AuthTransitionLoader from '../components/AuthTransitionLoader';
import NoMockToast from '../components/NoMockToast';
import { AuthProvider } from '../context/AuthContext';

export const metadata = {
  title: 'Examvory | All Government Exam Free Mocks & Score Predictor',
  description: 'Practice real exam-shift mock tests across SSC, Banking, Railways, DSSSB & State PSC with bilingual question simulation, official negative marking, and automated answer-sheet rank & score calculation.',
  icons: {
    icon: '/favicon.png',
    shortcut: '/favicon.png',
    apple: '/logo.png'
  }
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@300;400;500;600;700;800&family=Outfit:wght@400;500;600;700;800;900&family=Noto+Sans+Devanagari:wght@400;500;600;700&family=JetBrains+Mono:wght@500;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>
        <AuthProvider>
          <Navbar />
          <main style={{ flex: 1 }}>{children}</main>
          <Footer />
          <AuthModal />
          <AuthTransitionLoader />
          <NoMockToast />
        </AuthProvider>
      </body>
    </html>
  );
}
