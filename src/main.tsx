/// <reference types="vite-plugin-pwa/vanillajs" />
import './ui/layers.css';
import '@astryxdesign/core/reset.css';
import '@astryxdesign/core/astryx.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import './index.css';
import './ui/sehat.css';
import { loadSettings } from './core/settings';
import { SettingsProvider } from './core/SettingsProvider';
import { loadLocale, registerStrings } from './i18n';
import common from './i18n/common/en';
import { ErrorBoundary } from './screens/ErrorBoundary';
import { markOfflineReady, markUpdateReady } from './screens/pwa';
import { AppTheme } from './ui/theme';
import App from './App';

registerStrings('common', common);

/** Chrome/WebView older than 134.0.6998.88 can hang on the Noto Nastaliq Urdu v3.007 system font. */
function nastaliqUnsafe(ua: string): boolean {
  const m = /Chrome\/(\d+)\.(\d+)\.(\d+)\.(\d+)/.exec(ua);
  if (!m || !/Android/.test(ua)) return false;
  const v = m.slice(1).map(Number);
  const min = [134, 0, 6998, 88];
  for (let i = 0; i < 4; i++) if (v[i] !== min[i]) return v[i] < min[i];
  return false;
}
if (nastaliqUnsafe(navigator.userAgent)) document.documentElement.dataset.nastaliq = 'off';

// Precache the whole app so every screen and test works with no network. A new version downloads in the background
// and waits: App switches to it (with a reload) only on a screen where no test or form is in progress.
const activateUpdate = registerSW({
  immediate: true,
  onOfflineReady: markOfflineReady,
  // Not at once: Chrome never finishes the switch when the old worker gets a fetch in the same instant, and a screen
  // that has just opened is still loading its chunks. The reload that follows comes without delay.
  onNeedRefresh: () => markUpdateReady(() => void activateUpdate(), 1500),
  // another tab switched versions: this one has to reload too, but not in the middle of a test
  onNeedReload: () => markUpdateReady(() => location.reload()),
});

const root = createRoot(document.getElementById('root')!);
const render = () =>
  root.render(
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
// the saved language first, so the app never flashes English; if it cannot be fetched, English is the fallback
loadLocale(loadSettings().lang).then(render, render);
