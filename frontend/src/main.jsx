import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MotionConfig } from 'framer-motion';
import { Toaster } from 'sonner';
import './locales/index.js';
import './styles/index.css';
import App from './App.jsx';
import { AuthProvider } from './features/auth/AuthContext.jsx';
import { ErrorBoundary } from './components/ui/states.jsx';
import { DemoBanner } from './components/layout/DemoBanner.jsx';
import { API_URL, DEMO_MODE } from './lib/config.js';

if (DEMO_MODE) document.documentElement.classList.add('demo');

// The free API server sleeps. Wake it now, before any page asks for data.
// no-cors: the answer is not needed, and this way it never logs an error.
fetch(`${API_URL}/api/health`, { mode: 'no-cors', credentials: 'omit' }).catch(() => {});

// After a new deploy, an open tab may ask for files that no longer exist.
window.addEventListener('vite:preloadError', (e) => {
  const last = Number(sessionStorage.getItem('sp-reload') ?? 0);
  if (Date.now() - last < 60_000) return;
  sessionStorage.setItem('sp-reload', String(Date.now()));
  e.preventDefault();
  window.location.reload();
});

const client = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 20_000,
      refetchOnWindowFocus: false,
      // Retry network trouble (a sleeping free-tier server), not 4xx answers.
      retry: (n, err) => n < 2 && !(err.status >= 400 && err.status < 500),
    },
  },
});

createRoot(document.getElementById('root')).render(
  <StrictMode>
    {DEMO_MODE && <DemoBanner />}
    <ErrorBoundary>
    <QueryClientProvider client={client}>
      <MotionConfig reducedMotion="user">
        <BrowserRouter><AuthProvider><App /></AuthProvider></BrowserRouter>
        <Toaster position="top-center" offset={{ top: 'calc(var(--demo-h, 0px) + 24px)' }} mobileOffset={{ top: 'calc(var(--demo-h, 0px) + 16px)' }} toastOptions={{ style: { background: 'var(--c-surface)', color: 'var(--c-ink)', border: '1px solid var(--c-line)', borderRadius: 14 } }} />
      </MotionConfig>
    </QueryClientProvider>
    </ErrorBoundary>
  </StrictMode>,
);
