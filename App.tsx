import React, { Suspense, lazy, useEffect, useState } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { ThemeProvider } from './contexts/ThemeContext';
import { LocationProvider } from './contexts/LocationContext';
import Navbar, { TabBar } from './components/Navbar';
import MegaFooter, { MiniFooter } from './components/MegaFooter';
import Chatbot from './components/Chatbot';
import ScrollToTop from './components/ScrollToTop';
import CookieBanner from './components/CookieBanner';
import InstallAppPopup from './components/InstallAppPopup';
import OfflineBanner from './components/OfflineBanner';
import { InboxLoading, PageLoading } from './components/ui/LoadingSpinner';
import { usePushNotifications } from './hooks/usePushNotifications';
import Home from './pages/Home';

// Everything except the home page loads when it is first opened
const VendorList = lazy(() => import('./pages/VendorList'));
const VendorDetail = lazy(() => import('./pages/VendorDetail'));
const MealSplits = lazy(() => import('./pages/MealSplits'));
const Inbox = lazy(() => import('./pages/Inbox'));
const Profile = lazy(() => import('./pages/Profile'));
const loadLogin = () => import('./pages/Login');
const Login = lazy(loadLogin);
const Register = lazy(() => import('./pages/Register'));
const CompleteProfile = lazy(() => import('./pages/CompleteProfile'));
const ResetPassword = lazy(() => import('./pages/ResetPassword'));
const AdminDashboard = lazy(() => import('./pages/AdminDashboard'));
const Features = lazy(() => import('./pages/Features'));
const FAQ = lazy(() => import('./pages/FAQ'));
const AboutUs = lazy(() => import('./pages/AboutUs'));
const OurTeam = lazy(() => import('./pages/OurTeam'));
const Careers = lazy(() => import('./pages/Careers'));
const HelpCenter = lazy(() => import('./pages/HelpCenter'));
const TermsAndConditions = lazy(() => import('./pages/TermsAndConditions'));
const PrivacyPolicy = lazy(() => import('./pages/PrivacyPolicy'));

// Each area of the app has its own colour. Anything not listed is plain.
const ZONES: Record<string, string> = {
  '': 'orange', vendors: 'orange', about: 'orange', splits: 'yellow', features: 'yellow', profile: 'blue', admin: 'blue',
};

const AppContent: React.FC = () => {
  const { pathname } = useLocation();
  const { user, needsCompletion, isLoading } = useAuth();
  usePushNotifications({ listen: true });

  // Only the very first session check hides the app. Signing in must not reset the page
  // being used, or a failed sign-in loses its error message.
  const [ready, setReady] = useState(!isLoading);
  useEffect(() => { if (!isLoading) setReady(true); }, [isLoading]);

  // Signed-out people can reach sign-in from several tabs, so have it ready before they tap
  useEffect(() => { if (ready && !user) loadLogin(); }, [ready, user]);

  // Hide the HTML preloader once auth resolves
  useEffect(() => {
    if (!ready) return;
    const preloader = document.getElementById('app-preloader');
    if (preloader) {
      preloader.classList.add('hidden');
      setTimeout(() => preloader.remove(), 300);
    }
  }, [ready]);

  if (!ready) return null; // the HTML preloader covers the screen

  if (needsCompletion && pathname !== '/complete-profile') {
    return <Navigate to="/complete-profile" replace />;
  }

  const [area, sub] = pathname.slice(1).split('/');
  // Pages that need an account show sign-in in their place. Opening them first and then
  // redirecting flashed an empty page, moved the highlighted tab and broke the back button.
  // A banned account counts as signed out, so sign-in stays up to say why.
  const signedOut = !user || user.is_disabled;
  const locked = signedOut && (area === 'inbox' || (area === 'profile' && !sub));
  const page = locked ? 'login' : area === 'vendors' && sub ? 'vendor' : area === 'complete-profile' || area === 'reset-password' ? 'register' : area || 'home';

  return (
    <div data-zone={locked ? 'plain' : ZONES[area] || 'plain'} data-page={page}>
      <a className="btn skip" href="#main">Skip to content</a>
      <OfflineBanner />
      <Navbar />
      <main id="main" tabIndex={-1} style={{ outline: 0 }}>
        <Suspense fallback={page === 'inbox' ? <InboxLoading /> : <PageLoading />}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/complete-profile" element={<CompleteProfile />} />
            <Route path="/reset-password" element={<ResetPassword />} />
            <Route path="/vendors" element={<VendorList />} />
            <Route path="/vendors/:id" element={<VendorDetail />} />
            <Route path="/splits" element={<MealSplits />} />
            <Route path="/inbox" element={locked ? <Login stay text="Sign in to read and send messages." /> : <Inbox />} />
            <Route path="/profile" element={locked ? <Login stay /> : <Profile />} />
            <Route path="/profile/:userId" element={<Profile />} />
            <Route path="/admin" element={<AdminDashboard />} />
            <Route path="/admin/vendors" element={<AdminDashboard tab="vendors" />} />
            <Route path="/admin/users" element={<AdminDashboard tab="users" />} />
            <Route path="/features" element={<Features />} />
            <Route path="/faq" element={<FAQ />} />
            <Route path="/about" element={<AboutUs />} />
            <Route path="/team" element={<OurTeam />} />
            <Route path="/careers" element={<Careers />} />
            <Route path="/help" element={<HelpCenter />} />
            <Route path="/terms" element={<TermsAndConditions />} />
            <Route path="/privacy" element={<PrivacyPolicy />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </main>
      {page === 'home' ? <MegaFooter /> : page !== 'inbox' && <MiniFooter />}
      <TabBar />
      {page !== 'inbox' && pathname !== '/complete-profile' && <Chatbot />}
      <CookieBanner />
      <InstallAppPopup />
      <Toaster
        position="bottom-center"
        containerStyle={{ bottom: 'calc(84px + env(safe-area-inset-bottom))', zIndex: 60 }}
        toastOptions={{
          duration: 4000,
          style: { maxWidth: 480, padding: '10px 16px 8px', borderRadius: 4, border: '2px solid #ffcf33', background: '#16245c', color: '#ffcf33', fontWeight: 700 },
          // The spinner while something is being saved, in our colours
          loading: { iconTheme: { primary: '#ffcf33', secondary: '#34427e' } },
          error: { style: { maxWidth: 480, padding: '10px 16px 8px', borderRadius: 4, border: '2px solid #ff9c92', background: '#16245c', color: '#fff', fontWeight: 700 }, icon: null },
        }}
      />
    </div>
  );
};

const App: React.FC = () => {
  return (
    <ThemeProvider>
      <AuthProvider>
        <Router>
          <LocationProvider>
            <ScrollToTop />
            <AppContent />
          </LocationProvider>
        </Router>
      </AuthProvider>
    </ThemeProvider>
  );
};

export default App;
