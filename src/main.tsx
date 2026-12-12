import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import { SettingsProvider } from './core/settings';
import { registerStrings } from './i18n';
import { common } from './i18n/common';
import App from './App';

registerStrings('common', common);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <SettingsProvider>
      <App />
    </SettingsProvider>
  </StrictMode>,
);
