import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { safeSetItem } from './safeStorage';
import { loadSettings, RTL_LANGS, SETTINGS_KEY, SettingsContext, type Settings, type SettingsCtx } from './settings';

/** Holds the settings, saves them, and puts language, direction, text size and contrast on <html>. */
export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<Settings>(loadSettings);

  useEffect(() => {
    // never throws: settings keep working in memory when storage is blocked or full
    safeSetItem(SETTINGS_KEY, JSON.stringify(settings));
    const root = document.documentElement;
    root.lang = settings.lang;
    root.dir = RTL_LANGS.includes(settings.lang) ? 'rtl' : 'ltr';
    root.dataset.textsize = settings.textSize;
    root.dataset.contrast = settings.contrast;
  }, [settings]);

  const value = useMemo<SettingsCtx>(
    () => ({ settings, update: (patch) => setSettings((s) => ({ ...s, ...patch })) }),
    [settings],
  );
  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}
