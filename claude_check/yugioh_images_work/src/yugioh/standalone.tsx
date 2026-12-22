import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import '../styles.css';
import App from './App';

/**
 * Offline / Capacitor entry point.
 *
 * The web deployment is served by TanStack Start (SSR + Nitro). A WebView inside
 * an APK has no server, so the Android build must mount the very same
 * `<App />` directly from a static HTML file. Nothing in src/yugioh imports the
 * router or the platform `src/lib`, which is what makes this possible.
 */
function Standalone() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    setReady(true);
  }, []);

  if (!ready) {
    return (
      <main className="min-h-screen flex flex-col items-center justify-center gap-3 bg-[#050310] text-amber-200">
        <div className="text-2xl font-black">مبارزة يوغي يو</div>
        <p className="text-sm text-stone-400">جاري تجهيز الحلبة والبطاقات...</p>
      </main>
    );
  }

  return <App />;
}

const container = document.getElementById('root');
if (container) {
  createRoot(container).render(
    <StrictMode>
      <Standalone />
    </StrictMode>,
  );
}
