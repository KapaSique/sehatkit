import { useCallback } from 'react';
import { useSettings } from '../core/settings';
import type { Lang, Strings } from '../core/types';

/**
 * Tiny namespaced i18n.
 * Every feature registers its own string table under a namespace, so features never edit a shared file.
 *   registerStrings('vision', { en: {...}, ur: {...} })
 *   const t = useT('vision'); t('title'); t('common:next'); t('result.score', { n: 3 })
 * Lookup order: current language → English → the key itself.
 */
const registry = new Map<string, Strings>();

export function registerStrings(ns: string, strings: Strings): void {
  registry.set(ns, strings);
}

export type TFn = (key: string, params?: Record<string, string | number>) => string;

export function translate(lang: Lang, defaultNs: string, key: string, params?: Record<string, string | number>): string {
  let ns = defaultNs;
  let k = key;
  const idx = key.indexOf(':');
  if (idx > 0) {
    ns = key.slice(0, idx);
    k = key.slice(idx + 1);
  }
  const table = registry.get(ns);
  let s = table?.[lang]?.[k] ?? table?.en[k] ?? key;
  if (params) {
    for (const [p, v] of Object.entries(params)) s = s.split(`{${p}}`).join(String(v));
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
