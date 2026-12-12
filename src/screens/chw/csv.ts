import type { Screening, TestId } from '../../core/types';
import { needsReferral, screeningWorst } from '../triage';

/**
 * CSV export of the community health worker register (RFC 4180).
 * One row per person; for each test a status column plus one column per metric key seen in the data.
 * Column names stay in English so district spreadsheets / DHIS2 imports are stable whatever the UI language.
 */

export type Cell = string | number | boolean | null | undefined;

/** Characters that make spreadsheet apps evaluate a cell as a formula (CSV injection). */
const FORMULA_START = /^[=+\-@\t\r]/;

export function csvCell(v: Cell): string {
  if (v === null || v === undefined) return '';
  if (typeof v === 'number') return Number.isFinite(v) ? String(v) : '';
  if (typeof v === 'boolean') return v ? 'yes' : 'no';
  let s = v;
  if (FORMULA_START.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) || s !== s.trim() ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv(rows: Cell[][]): string {
  return rows.map((r) => r.map(csvCell).join(',')).join('\r\n') + '\r\n';
}

/** Byte-order mark so Excel opens UTF-8 (Urdu, Hindi, Arabic names) correctly. */
export const UTF8_BOM = '\uFEFF';

const pad = (n: number) => String(n).padStart(2, '0');
/** Local date-time, sortable: 2026-12-13 09:30 */
export function formatDateTime(ms: number): string {
  const d = new Date(ms);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function registerToCsv(list: Screening[], testIds: readonly TestId[]): string {
  // union of metric keys per test, in first-seen order
  const metricKeys = new Map<TestId, string[]>(testIds.map((id) => [id, []]));
  for (const s of list) {
    for (const id of testIds) {
      const keys = metricKeys.get(id)!;
      for (const k of Object.keys(s.results[id]?.metrics ?? {})) if (!keys.includes(k)) keys.push(k);
    }
  }

  const header: Cell[] = ['id', 'date', 'name', 'age_years', 'sex', 'place', 'overall', 'needs_referral', 'tests_done'];
  for (const id of testIds) {
    header.push(`${id}_status`);
    for (const k of metricKeys.get(id)!) header.push(`${id}_${k}`);
  }

  const rows: Cell[][] = [header];
  for (const s of list) {
    const worst = screeningWorst(s);
    const p = s.person;
    const row: Cell[] = [
      s.id,
      formatDateTime(s.updatedAt),
      p.name ?? '',
      p.age === undefined ? '' : Math.round(p.age * 100) / 100,
      p.sex ?? '',
      p.place ?? '',
      worst ?? '',
      needsReferral(worst),
      Object.keys(s.results).length,
    ];
    for (const id of testIds) {
      const r = s.results[id];
      row.push(r?.status ?? '');
      for (const k of metricKeys.get(id)!) row.push(r?.metrics[k]);
    }
    rows.push(row);
  }
  return toCsv(rows);
}
