import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { GMP_QUOTA_EVENT } from './lib/mapsQuota.ts';
import './index.css';

// Tier 1 Demo Key quota defense — installed before React renders
declare global {
  interface Window {
    gm_authFailure?: () => void;
  }
}

const dispatchQuotaExceeded = () => {
  window.dispatchEvent(new CustomEvent(GMP_QUOTA_EVENT));
};

window.gm_authFailure = () => {
  dispatchQuotaExceeded();
};

const originalConsoleError = console.error.bind(console);
console.error = (...args: unknown[]) => {
  const joined = args
    .map((arg) => (typeof arg === 'string' ? arg : arg instanceof Error ? arg.message : ''))
    .join(' ');
  if (/OverQuotaMapError|QuotaExceededError|OVER_QUERY_LIMIT|RESOURCE_EXHAUSTED/i.test(joined)) {
    dispatchQuotaExceeded();
  }
  originalConsoleError(...args);
};

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>
);
