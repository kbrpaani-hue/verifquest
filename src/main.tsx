import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ProgressProvider } from './state/ProgressContext';
import { LockProvider } from './state/LockContext';
import { CloudProvider } from './state/CloudContext';
import { TimerProvider } from './state/TimerContext';
import { isNativeApp } from './lib/native';
import './styles.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <ProgressProvider>
        <LockProvider>
          <CloudProvider>
            <TimerProvider>
              <App />
            </TimerProvider>
          </CloudProvider>
        </LockProvider>
      </ProgressProvider>
    </ErrorBoundary>
  </StrictMode>,
);

// Offline app-shell cache for the browser/desktop build. Skipped in the Android APK
// (its assets are already on-device) and in dev mode.
if (
  import.meta.env.PROD &&
  /^https?:$/.test(window.location.protocol) &&
  !isNativeApp() &&
  'serviceWorker' in navigator
) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {
      /* offline cache is optional */
    });
  });
}
