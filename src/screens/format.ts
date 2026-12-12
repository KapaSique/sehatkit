import { useSettings } from '../core/settings';
import type { Lang, Person, Status } from '../core/types';
import { translate } from '../i18n';
import { ageLabel } from './triage';

/** Formatting helpers shared by the shell screens. */

/** Status glyphs — every status is shown as glyph + words, never colour alone. */
export const STATUS_GLYPH: Record<Status, string> = { pass: '✓', monitor: '•', refer: '!', urgent: '‼', inconclusive: '?' };

export function useLang(): Lang {
  return useSettings().settings.lang;
}

export function formatDate(ms: number, lang: Lang, withTime = true): string {
  try {
    return new Intl.DateTimeFormat(lang, withTime ? { dateStyle: 'medium', timeStyle: 'short' } : { dateStyle: 'medium' }).format(ms);
  } catch {
    return new Date(ms).toISOString().slice(0, 16).replace('T', ' ');
  }
}

/**
 * Label for a metric key. Modules may register `metric.<key>` in their namespace for a readable label;
 * otherwise the short key itself is shown.
 */
export function metricLabel(lang: Lang, ns: string, key: string): string {
  const k = `metric.${key}`;
  const s = translate(lang, ns, k);
  return s === k ? key : s;
}

export function formatMetric(v: number | string, lang: Lang): string {
  if (typeof v === 'string') return v;
  try {
    return new Intl.NumberFormat(lang, { maximumFractionDigits: 2 }).format(v);
  } catch {
    return String(v);
  }
}

/** "Amina · 34 years · Female · Camp 4" — only the parts that are known. */
export function personParts(p: Pick<Person, 'name' | 'age' | 'sex' | 'place'>, t: (k: string, params?: Record<string, string | number>) => string): string[] {
  const parts: string[] = [];
  if (p.name) parts.push(p.name);
  const age = ageLabel(p.age);
  if (age) parts.push(t(age.key, { n: age.n }));
  if (p.sex) parts.push(t(`sex.${p.sex}`));
  if (p.place) parts.push(p.place);
  return parts;
}
