import type { TFn } from '../../../i18n';
import { snellen, whoCategory } from '../logic/acuity';
import { decodeAcuity, effectiveLogMAR, type EyeAcuity } from '../logic/staircase';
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

/** Rows for the scale and a small fact list for health workers, from stored metrics. */
export function distanceRows(
  m: Record<string, number | string>,
  t: TFn,
): { rows: ScaleRow[]; facts: { k: string; v: string }[] } | null {
  const r = decodeAcuity(m.r);
  const l = decodeAcuity(m.l);
  if (!r || !l) return null;
  const row = (label: string, e: EyeAcuity): ScaleRow => ({
    label,
    value: e,
    text: acuityLong(e, t),
    category: t(`vision:cat.${whoCategory(effectiveLogMAR(e))}`),
  });
  const rows = [row(t('vision:eye.right'), r), row(t('vision:eye.left'), l)];
  const pr = decodeAcuity(m.pr);
  const pl = decodeAcuity(m.pl);
  if (pr) rows.push(row(`${t('vision:eye.right')} · ${t('vision:pin.short')}`, pr));
  if (pl) rows.push(row(`${t('vision:eye.left')} · ${t('vision:pin.short')}`, pl));
  const fmt = (e: EyeAcuity) => (e.worse ? `>${e.logMAR.toFixed(1)}` : e.logMAR.toFixed(1));
  const facts = [
    { k: 'logMAR', v: `${t('vision:eye.rShort')} ${fmt(r)} · ${t('vision:eye.lShort')} ${fmt(l)}` },
    { k: t('vision:res.distance'), v: `${m.d ?? 2} m` },
    { k: t('vision:res.screen'), v: t(m.cal === 1 ? 'vision:res.calCard' : 'vision:res.calGuess') },
  ];
  return { rows, facts };
}
