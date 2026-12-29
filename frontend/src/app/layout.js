import './globals.css';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import AuthTransitionLoader from '../components/AuthTransitionLoader';
import NoMockToast from '../components/NoMockToast';
import { AuthProvider } from '../context/AuthContext';

export const metadata = {
  title: 'Examvory | Real Exam Shift Mocks & Score Predictor',
  description: 'Practice real exam-shift mock tests across SSC, Banking, Railways, DSSSB & State PSC with bilingual question simulation, official negative marking, and automated answer-sheet marks & safe-score calculation.',
  icons: {
    icon: '/exam-aura-mark.png',
    shortcut: '/exam-aura-mark.png',
    apple: '/exam-aura-mark.png'
  }
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Fredoka:wght@500;600;700&family=Google+Sans+Flex:opsz,wght@6..144,300..700&family=Inter:wght@400;500;600;700&family=Noto+Sans+Devanagari:wght@400;500;600&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>
        <AuthProvider>
          <Navbar />
          <main style={{ flex: 1 }}>{children}</main>
          <Footer />
          <AuthTransitionLoader />
          <NoMockToast />
        </AuthProvider>
      </body>
    </html>
  );
}
