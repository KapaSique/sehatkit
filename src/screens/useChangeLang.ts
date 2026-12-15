import { useSettings } from '../core/settings';
import type { Lang } from '../core/types';
import { loadLocale, useT } from '../i18n';
import { toast } from './toast';

let latest: Lang | undefined;

/**
 * Switch the app's language: its strings load first, so the screen changes once and never flashes English.
 * Resolves false when the language did not change: it could not be loaded, or another one was picked meanwhile.
 */
export function useChangeLang(): (lang: Lang) => Promise<boolean> {
  const t = useT();
  const { update } = useSettings();
  return async (lang) => {
    latest = lang;
    try {
      await loadLocale(lang);
    } catch {
      toast(t('lang.failed'), { ms: 7000, failed: true });
      return false;
    }
    if (latest !== lang) return false;
    update({ lang });
    return true;
  };
}
