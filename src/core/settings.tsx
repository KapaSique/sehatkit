import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { safeSetItem } from './safeStorage';
import type { Lang } from './types';

export interface Settings {
  lang: Lang;
  /** Read instructions aloud with the device's speech engine. */
  voice: boolean;
  textSize: 'normal' | 'large';
  contrast: 'normal' | 'high';
  /** Community health worker mode: screen many people, keep a local register. */
  chw: boolean;
  /** Has the first-run onboarding been completed? */
  onboarded: boolean;
}

export const RTL_LANGS: Lang[] = ['ur', 'ar'];

/** `short`: compact native label for the header on narrow phones (the full name stays in the aria-label). */
export const LANGS: { code: Lang; native: string; short: string; english: string; bcp47: string }[] = [
  { code: 'en', native: 'English', short: 'EN', english: 'English', bcp47: 'en-US' },
  { code: 'ur', native: 'اردو', short: 'اردو', english: 'Urdu', bcp47: 'ur-PK' },
  { code: 'hi', native: 'हिन्दी', short: 'हिं', english: 'Hindi', bcp47: 'hi-IN' },
  { code: 'ar', native: 'العربية', short: 'عربي', english: 'Arabic', bcp47: 'ar-SA' },
  { code: 'es', native: 'Español', short: 'ES', english: 'Spanish', bcp47: 'es-ES' },
  { code: 'fr', native: 'Français', short: 'FR', english: 'French', bcp47: 'fr-FR' },
  { code: 'sw', native: 'Kiswahili', short: 'SW', english: 'Swahili', bcp47: 'sw-KE' },
];

const KEY = 'sehatkit.settings.v1';

function detectLang(): Lang {
  const nav = (typeof navigator !== 'undefined' ? navigator.language : 'en').slice(0, 2) as Lang;
  return LANGS.some((l) => l.code === nav) ? nav : 'en';
}

const defaults = (): Settings => ({
  lang: detectLang(),
  voice: true,
  textSize: 'normal',
  contrast: 'normal',
  chw: false,
  onboarded: false,
});

export function loadSettings(): Settings {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return { ...defaults(), ...JSON.parse(raw) };
  } catch {
    /* ignore corrupt storage */
  }
  return defaults();
}

interface Ctx {
  settings: Settings;
  update: (patch: Partial<Settings>) => void;
}

const SettingsContext = createContext<Ctx | null>(null);

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<Settings>(loadSettings);

  useEffect(() => {
    // never throws: settings keep working in memory when storage is blocked or full
    safeSetItem(KEY, JSON.stringify(settings));
    const root = document.documentElement;
    root.lang = settings.lang;
    root.dir = RTL_LANGS.includes(settings.lang) ? 'rtl' : 'ltr';
    root.dataset.textsize = settings.textSize;
    root.dataset.contrast = settings.contrast;
  }, [settings]);

  const value = useMemo<Ctx>(
    () => ({ settings, update: (patch) => setSettings((s) => ({ ...s, ...patch })) }),
    [settings],
  );
  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings(): Ctx {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error('useSettings outside SettingsProvider');
  return ctx;
}
