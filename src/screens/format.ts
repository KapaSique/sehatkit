import { useSettings } from '../core/settings';
import type { Lang, Person, ScreeningModule, Status } from '../core/types';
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

/** Most metrics shown per test: the rest stays in the QR code / CSV for health workers. */
export const MAX_VISIBLE_METRICS = 3;

export function formatNumber(v: number, lang: Lang): string {
  try {
    return new Intl.NumberFormat(lang, { maximumFractionDigits: 2 }).format(v);
  } catch {
    return String(v);
  }
}

export interface MetricRow {
  key: string;
  label: string;
  value: string;
}

type MetricModule = Pick<ScreeningModule, 'keyMetrics' | 'formatMetric' | 'metricLabel'>;

/**
 * Readable value of one metric: module formatter → `metric.<key>.<value>` label (codes, yes/no) → number with
 * `metric.<key>.unit` ("{v} bpm", or a plain suffix) → the raw value.
 */
export function metricValue(
  lang: Lang,
  ns: string,
  key: string,
  metrics: Readonly<Record<string, number | string>>,
  mod?: MetricModule,
): string {
  const v = metrics[key];
  const tr = (k: string, p?: Record<string, string | number>) => translate(lang, ns, k, p);
  const has = (k: string) => tr(k) !== k;
  const custom = mod?.formatMetric?.(key, v, metrics, tr);
  if (custom !== undefined) return custom;
  const valueKey = `metric.${key}.${v}`;
  if (has(valueKey)) return tr(valueKey);
  const text = typeof v === 'number' ? formatNumber(v, lang) : v;
  const unitKey = `metric.${key}.unit`;
  if (!has(unitKey)) return text;
  const unit = tr(unitKey);
  return unit.includes('{v}') ? tr(unitKey, { v: text }) : `${text} ${unit}`;
}

/**
 * The few labelled metrics people see for one result, most important first. A metric without a `metric.<key>`
 * label in the module namespace is hidden (a raw key like "ty" means nothing to a patient), and so is every metric
 * of an inconclusive result.
 */
export function metricRows(
  lang: Lang,
  ns: string,
  metrics: Readonly<Record<string, number | string>>,
  mod?: MetricModule,
  status?: Status,
  max = MAX_VISIBLE_METRICS,
): MetricRow[] {
  // numbers of a test that could not be completed are not reliable facts (e.g. colour type "normal" by default)
  if (status === 'inconclusive') return [];
  const keys = mod?.keyMetrics ?? Object.keys(metrics);
  const rows: MetricRow[] = [];
  for (const key of keys) {
    if (rows.length >= max) break;
    const v = metrics[key];
    if (v === undefined || v === '') continue;
    const labelKey = `metric.${mod?.metricLabel?.(key, metrics) ?? key}`;
    const label = translate(lang, ns, labelKey);
    if (label === labelKey) continue;
    rows.push({ key, label, value: metricValue(lang, ns, key, metrics, mod) });
  }
  return rows;
}

/**
 * Display parts of a formatted value: "45 per minute" → 45 + "per minute"; "6/7.5 · logMAR 0.1" → 6/7.5 and a second
 * line "logMAR 0.1". Only a leading number is set large; words ("normal", "no") stay at reading size.
 * So a string must never open with a number that is not the result itself ("6 में से 0" would show a large 6).
 */
export function splitValue(value: string): { num?: string; unit?: string; sub?: string } {
  const m = /^([+\-−]?\p{Nd}[\p{Nd}.,/:]*)(?:\s+(.+))?$/u.exec(value);
  if (!m) return {};
  const rest = m[2]?.trim();
  if (rest?.startsWith('·')) return { num: m[1], sub: rest.slice(1).trim() };
  return { num: m[1], unit: rest };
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

/** Parts on one line. Each keeps its own direction, so "52" stays with its "سنة" next to a Latin name. */
export const joinParts = (parts: readonly string[]): string => parts.map((p) => `\u2068${p}\u2069`).join(' · ');
