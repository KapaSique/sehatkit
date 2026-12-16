import type { MetricFormatter } from '../../../core/types';
import type { TFn } from '../../../i18n';
import { snellen, whoCategory } from '../logic/acuity';
import { decodeAcuity, effectiveLogMAR, type EyeAcuity } from '../logic/staircase';
import { belowNormal } from '../logic/triage';
import type { ScaleRow } from '../components/AcuityScale';

/** Short Snellen text for summaries: "6/12", "<6/60" (could not see the largest). */
export function acuityText(e: EyeAcuity): string {
  return e.worse ? `<${snellen(e.logMAR)}` : snellen(e.logMAR);
}

/** "6/12 · 20/40", with words for "or better" / "worse than". */
export function acuityLong(e: EyeAcuity, t: TFn): string {
  const both = `${snellen(e.logMAR)} · ${snellen(e.logMAR, 20)}`;
  if (e.worse) return t('vision:res.worseThan', { v: both });
  if (e.capped) return t('vision:res.orBetter', { v: both });
  return both;
}

/** Eye metrics as "6/12 · logMAR 0.3" (Snellen for people, logMAR for health workers); others: generic. */
export const formatDistanceMetric: MetricFormatter = (key, value) => {
  if (key !== 'r' && key !== 'l' && key !== 'pr' && key !== 'pl') return undefined;
  const e = decodeAcuity(value);
  if (!e) return undefined;
  return `${acuityText(e)} · logMAR ${e.worse ? '>' : ''}${e.logMAR.toFixed(1)}`;
};

/** Rows for the scale and a small fact list for health workers, from stored metrics. */
export function distanceRows(
  m: Record<string, number | string>,
  t: TFn,
): { rows: ScaleRow[]; facts: { k: string; v: string }[] } | null {
  const r = decodeAcuity(m.r);
  const l = decodeAcuity(m.l);
  if (!r || !l) return null;
  const row = (label: string, e: EyeAcuity): ScaleRow => {
    const logMAR = effectiveLogMAR(e);
    const who = whoCategory(logMAR);
    // 6/9 to 6/12 is no vision loss for the WHO, but the verdict calls it "a little below normal": so does the eye
    const slight = who === 'none' && belowNormal(logMAR);
    return {
      label,
      value: e,
      text: acuityLong(e, t),
      category: t(`vision:cat.${slight ? 'slight' : who}`),
      tone: slight ? 'monitor' : undefined,
    };
  };
  const rows = [row(t('vision:eye.right'), r), row(t('vision:eye.left'), l)];
  const pr = decodeAcuity(m.pr);
  const pl = decodeAcuity(m.pl);
  if (pr) rows.push(row(`${t('vision:eye.right')} · ${t('vision:pin.short')}`, pr));
  if (pl) rows.push(row(`${t('vision:eye.left')} · ${t('vision:pin.short')}`, pl));
  const fmt = (e: EyeAcuity) => (e.worse ? `>${e.logMAR.toFixed(1)}` : e.logMAR.toFixed(1));
  // facts whose metric is missing (e.g. dropped from a size-limited QR referral) are left out, never guessed
  const facts = [{ k: 'logMAR', v: `${t('vision:eye.rShort')} ${fmt(r)} · ${t('vision:eye.lShort')} ${fmt(l)}` }];
  if (m.d !== undefined) {
    facts.push({ k: t('vision:res.distance'), v: m.m1 === 1 ? `${m.d} m · ${t('vision:res.closer')}` : `${m.d} m` });
  }
  if (m.cal !== undefined) {
    facts.push({ k: t('vision:res.screen'), v: t(m.cal === 1 ? 'vision:res.calCard' : 'vision:res.calGuess') });
  }
  return { rows, facts };
}
