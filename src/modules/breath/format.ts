import type { MetricFormatter } from '../../core/types';

type T = (k: string, p?: Record<string, string | number>) => string;

/** Child's age in words, from months: "Under 1 month", "6 months", "3 years", "13 years or older". */
export function ageLabel(t: T, ageMonths: number): string {
  if (ageMonths < 1) return t('age.m0');
  if (ageMonths < 12) return t('age.mAria', { n: ageMonths });
  if (ageMonths >= 156) return t('age.adult');
  return t('age.yAria', { n: Math.floor(ageMonths / 12) });
}

/** Age in words for the results / referral rows; other metrics use the generic formatting. */
export const formatBreathMetric: MetricFormatter = (key, value, _metrics, t) => {
  if (key !== 'am') return undefined;
  const am = Number(value);
  return Number.isFinite(am) ? ageLabel(t, am) : undefined;
};
