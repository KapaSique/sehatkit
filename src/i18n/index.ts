import { useCallback } from 'react';
import { RTL_LANGS, useSettings } from '../core/settings';
import type { Dict, Lang, TestId } from '../core/types';

/**
 * Tiny namespaced i18n.
 * Every feature keeps its own string tables, one file per language, under a namespace.
 *   const t = useT('vision'); t('title'); t('common:next'); t('result.score', { n: 3 })
 * Lookup order: current language → English → the key itself.
 *
 * English ships with the app. Every other language is one chunk (src/i18n/locales/<lang>.ts) that main.tsx loads
 * before the first render and useChangeLang before a switch; the service worker stores all of them for offline use.
 */
const tables = new Map<Lang, Map<string, Dict>>();

export function registerStrings(ns: string, dict: Dict, lang: Lang = 'en'): void {
  const table = tables.get(lang) ?? new Map<string, Dict>();
  table.set(ns, dict);
  tables.set(lang, table);
}

/** Every namespace in one language. */
export type Locale = Record<'common' | TestId, Dict>;

const LOCALES: Record<Exclude<Lang, 'en'>, () => Promise<{ default: Locale }>> = {
  ur: () => import('./locales/ur'),
  hi: () => import('./locales/hi'),
  ar: () => import('./locales/ar'),
  es: () => import('./locales/es'),
  fr: () => import('./locales/fr'),
  sw: () => import('./locales/sw'),
};

/** Load a language's strings. Rejects when the chunk cannot be fetched (no network before the app is stored offline). */
export async function loadLocale(lang: Lang): Promise<void> {
  if (lang === 'en' || tables.has(lang)) return;
  const { default: locale } = await LOCALES[lang]();
  for (const [ns, dict] of Object.entries(locale)) registerStrings(ns, dict, lang);
}

export type TFn = (key: string, params?: Record<string, string | number>) => string;

/**
 * A value that opens with a sign ("+2.00", "<6/60") keeps its own left-to-right order inside Urdu and Arabic text:
 * without the isolate the bidi algorithm draws the sign on the other side of the number ("2.00+").
 */
const isolateSigned = (v: string | number): string => (/^[+\-−<>]/.test(String(v)) ? `\u2066${v}\u2069` : String(v));

export function translate(lang: Lang, defaultNs: string, key: string, params?: Record<string, string | number>): string {
  let ns = defaultNs;
  let k = key;
  const idx = key.indexOf(':');
  if (idx > 0) {
    ns = key.slice(0, idx);
    k = key.slice(idx + 1);
  }
  let s = tables.get(lang)?.get(ns)?.[k] ?? tables.get('en')?.get(ns)?.[k] ?? key;
  if (params) {
    const show = RTL_LANGS.includes(lang) ? isolateSigned : String;
    for (const [p, v] of Object.entries(params)) s = s.split(`{${p}}`).join(show(v));
  }
  return s;
}

export function useT(ns = 'common'): TFn {
  const { settings } = useSettings();
  const lang = settings.lang;
  return useCallback((key, params) => translate(lang, ns, key, params), [lang, ns]);
}

/** Number formatting in the user's language (Urdu/Arabic/Hindi digits where the platform supports it). */
export function useFormatNumber(): (n: number, digits?: number) => string {
  const { settings } = useSettings();
  return useCallback(
    (n, digits = 0) =>
      new Intl.NumberFormat(settings.lang, { maximumFractionDigits: digits, minimumFractionDigits: digits }).format(n),
    [settings.lang],
  );
}
