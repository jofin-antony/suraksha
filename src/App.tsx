import { useCallback, useEffect, useState } from 'react';
import { Footer } from './components/Footer.tsx';
import { Header, type AppRoute } from './components/Header.tsx';
import { OfflineIndicator } from './components/PWAInstallBanner.tsx';
import { DatasetPage } from './pages/DatasetPage.tsx';
import { GuidePage } from './pages/GuidePage.tsx';
import { HomePage } from './pages/HomePage.tsx';
import { ScamSlugPage } from './pages/ScamSlugPage.tsx';

function parseRoute(pathname: string): AppRoute {
  const clean = pathname.replace(/\/+$/, '') || '/';
  if (clean === '/dataset') return { name: 'dataset' };
  if (clean === '/guide') return { name: 'guide' };
  const scamMatch = clean.match(/^\/scam\/([a-z0-9-]+)$/i);
  if (scamMatch) return { name: 'scam', slug: scamMatch[1] };
  return { name: 'home' };
}

export default function App() {
  const [route, setRoute] = useState<AppRoute>(() =>
    parseRoute(typeof window !== 'undefined' ? window.location.pathname : '/'),
  );
  const [sampleForScanner, setSampleForScanner] = useState<string>('');

  const navigate = useCallback((path: string) => {
    if (typeof window !== 'undefined') {
      window.history.pushState({}, '', path);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
    setRoute(parseRoute(path));
  }, []);

  useEffect(() => {
    const onPopState = () => {
      setRoute(parseRoute(window.location.pathname));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const handleTestSample = useCallback(
    (sampleText: string) => {
      setSampleForScanner(sampleText);
      navigate('/');
    },
    [navigate],
  );

  return (
    <div className="min-h-screen flex flex-col bg-[#FAFAF8] text-slate-950">
      <Header currentRoute={route} onNavigate={navigate} />

      <main className="flex-1">
        {route.name === 'home' && (
          <HomePage
            initialSampleMessage={sampleForScanner}
            onConsumeInitialSample={() => setSampleForScanner('')}
            onNavigate={navigate}
          />
        )}
        {route.name === 'dataset' && <DatasetPage />}
        {route.name === 'guide' && <GuidePage onNavigate={navigate} />}
        {route.name === 'scam' && (
          <ScamSlugPage
            slug={route.slug}
            onNavigate={navigate}
            onTestSample={handleTestSample}
          />
        )}
      </main>

      <Footer onNavigate={navigate} />
      <OfflineIndicator />
    </div>
  );
}
