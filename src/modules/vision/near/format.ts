import type { MetricFormatter, ScreeningModule } from '../../../core/types';
import type { TFn } from '../../../i18n';
import { nPoint } from '../logic/acuity';
import { formatAdd } from '../logic/readingAdd';
import { decodeAcuity, effectiveLogMAR, type EyeAcuity } from '../logic/staircase';
import { NEAR_N6, readersFailed } from '../logic/triage';
import type { ScaleRow } from '../components/AcuityScale';

/** "N8"; "N5 or better"; "worse than N32". */
export function nearText(e: EyeAcuity, t: TFn): string {
  const n = `N${nPoint(e.logMAR)}`;
  if (e.worse) return t('vision:res.worseThan', { v: n });
  if (e.capped) return t('vision:res.orBetter', { v: n });
  return n;
}

export function nearCategory(e: EyeAcuity, t: TFn): string {
  if (e.worse) return t('near:cat.cant');
  return t(effectiveLogMAR(e) <= NEAR_N6 + 1e-6 ? 'near:cat.good' : 'near:cat.hard');
}

/** Near acuity as "N8"; reading-glasses power as "+2.25 D" (never rounded to one decimal); others: generic. */
export const formatNearMetric: MetricFormatter = (key, value, _metrics, t) => {
  if (key === 'nv' || key === 'nr') {
    const e = decodeAcuity(value);
    return e ? nearText(e, t) : undefined;
  }
  if (key === 'add') {
    const add = Number(value);
    return Number.isFinite(add) && add > 0 ? `${formatAdd(add)} D` : t('metric.add.0');
  }
  return undefined;
};

/** Readers that did not help are named as tried, so their power does not read as advice to buy them. */
export const nearMetricLabel: ScreeningModule['metricLabel'] = (key, metrics) =>
  key === 'add' && readersFailed(metrics) ? 'addTried' : undefined;

/** Rows + facts for the near result view, from stored metrics. */
export function nearRows(
  m: Record<string, number | string>,
  t: TFn,
): { rows: ScaleRow[]; facts: { k: string; v: string }[]; add: number | undefined } | null {
  const nv = decodeAcuity(m.nv);
  if (!nv) return null;
  const rows: ScaleRow[] = [{ label: t('near:res.nv'), value: nv, text: nearText(nv, t), category: nearCategory(nv, t) }];
  const nr = decodeAcuity(m.nr);
  if (nr) rows.push({ label: t('near:res.withReaders'), value: nr, text: nearText(nr, t), category: nearCategory(nr, t) });
  // a missing metric (e.g. dropped from a size-limited QR referral) hides its fact instead of showing a default
  const addN = m.add === undefined || m.add === '' ? NaN : Number(m.add);
  const add = Number.isFinite(addN) ? addN : undefined;
  const fmt = (e: EyeAcuity) => (e.worse ? `>${e.logMAR.toFixed(1)}` : e.logMAR.toFixed(1));
  const facts = [{ k: 'logMAR (40 cm)', v: nr ? `${fmt(nv)} → ${fmt(nr)}` : fmt(nv) }];
  if (add !== undefined) facts.push({ k: t(readersFailed(m) ? 'near:metric.addTried' : 'near:res.lens'), v: add > 0 ? formatAdd(add) : '—' });
  if (m.age !== undefined) facts.push({ k: t('near:age.label'), v: String(m.age) });
  if (m.gl !== undefined) facts.push({ k: t('near:res.ownGlasses'), v: t(m.gl === 1 ? 'common:yes' : 'common:no') });
  if (m.cal !== undefined) {
    facts.push({ k: t('vision:res.screen'), v: t(m.cal === 1 ? 'vision:res.calCard' : 'vision:res.calGuess') });
  }
  return { rows, facts, add };
}
