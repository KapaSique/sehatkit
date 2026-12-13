/// <reference types="vite-plugin-pwa/vanillajs" />
import './ui/layers.css';
import '@astryxdesign/core/reset.css';
import '@astryxdesign/core/astryx.css';
import '@astryxdesign/theme-neutral/fonts.css';
import '@fontsource-variable/bricolage-grotesque';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import './index.css';
import './ui/sehat.css';
import { SettingsProvider } from './core/settings';
import { registerStrings } from './i18n';
import { common } from './i18n/common';
import { ErrorBoundary } from './screens/ErrorBoundary';
import { markOfflineReady } from './screens/pwa';
import { AppTheme } from './ui/theme';
import App from './App';

registerStrings('common', common);

// Precache the whole app so every screen and test works with no network. Updates apply silently on next load.
registerSW({ immediate: true, onOfflineReady: markOfflineReady });

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <SettingsProvider>
      <AppTheme>
        <ErrorBoundary>
          <App />
        </ErrorBoundary>
      </AppTheme>
    </SettingsProvider>
  </StrictMode>,
);
