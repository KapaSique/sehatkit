import type { TFn } from '../../../i18n';
import { nPoint } from '../logic/acuity';
import { formatAdd } from '../logic/readingAdd';
import { decodeAcuity, effectiveLogMAR, type EyeAcuity } from '../logic/staircase';
import { NEAR_N6 } from '../logic/triage';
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

/** Rows + facts for the near result view, from stored metrics. */
export function nearRows(
  m: Record<string, number | string>,
  t: TFn,
): { rows: ScaleRow[]; facts: { k: string; v: string }[]; add: number } | null {
  const nv = decodeAcuity(m.nv);
  if (!nv) return null;
  const rows: ScaleRow[] = [{ label: t('near:res.nv'), value: nv, text: nearText(nv, t), category: nearCategory(nv, t) }];
  const nr = decodeAcuity(m.nr);
  if (nr) rows.push({ label: t('near:res.withReaders'), value: nr, text: nearText(nr, t), category: nearCategory(nr, t) });
  const add = typeof m.add === 'number' ? m.add : Number(m.add) || 0;
  const fmt = (e: EyeAcuity) => (e.worse ? `>${e.logMAR.toFixed(1)}` : e.logMAR.toFixed(1));
  const facts = [
    { k: 'logMAR (40 cm)', v: nr ? `${fmt(nv)} → ${fmt(nr)}` : fmt(nv) },
    { k: t('near:res.lens'), v: add > 0 ? formatAdd(add) : '—' },
    { k: t('near:age.label'), v: m.age !== undefined ? String(m.age) : '—' },
    { k: t('near:res.ownGlasses'), v: t(m.gl === 1 ? 'common:yes' : 'common:no') },
    { k: t('vision:res.screen'), v: t(m.cal === 1 ? 'vision:res.calCard' : 'vision:res.calGuess') },
  ];
  return { rows, facts, add };
}
