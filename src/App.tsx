import { useEffect } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import Layout from './components/Layout';
import { StoreProvider, useStore } from './lib/store';
import { Favorites, History, Profile, Settings } from './pages/Account';
import Auth from './pages/Auth';
import Chat from './pages/Chat';
import Dashboard from './pages/Dashboard';
import Home from './pages/Home';
import Legal from './pages/Legal';
import Offers from './pages/Offers';
import ProviderProfile from './pages/ProviderProfile';
import Request from './pages/Request';
import Tracking from './pages/Tracking';

export default function App() {
  return (
    <StoreProvider>
      <Screens />
    </StoreProvider>
  );
}

function Screens() {
  const { user, ready, lang, theme } = useStore();
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  useEffect(() => { document.documentElement.lang = lang; }, [lang]);
  useEffect(() => {
    const query = window.matchMedia('(prefers-color-scheme: light)');
    const apply = () => {
      const light = theme === 'light' || (theme === 'system' && query.matches);
      document.documentElement.dataset.theme = light ? 'light' : 'dark';
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', light ? '#f4f5f7' : '#101114');
    };
    apply();
    query.addEventListener('change', apply);
    return () => query.removeEventListener('change', apply);
  }, [theme]);

  if (!ready) return <div role="status" aria-busy="true" className="min-h-dvh" />;
  if (!user) {
    return (
      <Routes>
        <Route path="/login" element={<Auth />} />
        <Route path="/terms" element={<div className="px-4 py-6"><Legal doc="terms" /></div>} />
        <Route path="/privacy" element={<div className="px-4 py-6"><Legal doc="privacy" /></div>} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    );
  }
  if (user.role === 'provider') {
    return (
      <Layout>
        <Routes>
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/terms" element={<Legal doc="terms" />} />
          <Route path="/privacy" element={<Legal doc="privacy" />} />
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </Layout>
    );
  }
  return (
    <Layout>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/request/:service" element={<Request />} />
        <Route path="/offers" element={<Offers />} />
        <Route path="/chat/:id" element={<Chat />} />
        <Route path="/provider/:id" element={<ProviderProfile />} />
        <Route path="/tracking" element={<Tracking />} />
        <Route path="/history" element={<History />} />
        <Route path="/favorites" element={<Favorites />} />
        <Route path="/profile" element={<Profile />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/terms" element={<Legal doc="terms" />} />
        <Route path="/privacy" element={<Legal doc="privacy" />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Layout>
  );
}
