/// <reference types="vite-plugin-pwa/vanillajs" />
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import './index.css';
import { SettingsProvider } from './core/settings';
import { registerStrings } from './i18n';
import { common } from './i18n/common';
import { ErrorBoundary } from './screens/ErrorBoundary';
import { markOfflineReady } from './screens/pwa';
import App from './App';

registerStrings('common', common);

// Precache the whole app so every screen and test works with no network. Updates apply silently on next load.
registerSW({ immediate: true, onOfflineReady: markOfflineReady });

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <SettingsProvider>
      <ErrorBoundary>
        <App />
      </ErrorBoundary>
    </SettingsProvider>
  </StrictMode>,
);
