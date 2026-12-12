import type { Screening, TestId } from '../../core/types';
import { needsReferral, screeningWorst } from '../triage';

/**
 * CSV export of the community health worker register (RFC 4180).
 * One row per person; for each test a status column plus one column per metric key seen in the data
 * (hearing columns are split by test mode, see `csvMetrics`).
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

type CsvMetrics = Record<string, Cell>;

const HEARING_MODE: Record<string, string> = { q: 'quick', f: 'full', n: 'no_sound' };
/** Quick-screen pattern "110" → "YYN" (heard/missed at 1, 2, 4 kHz): letters, so spreadsheets keep leading zeros. */
const quickPattern = (v: Cell) => (typeof v === 'string' ? v.replace(/1/g, 'Y').replace(/0/g, 'N') : v);

/**
 * Metrics as CSV columns (without the `<test>_` prefix). Most metrics map 1:1. Hearing r/l/rt/lt mean different
 * things per mode — beeps heard (of 3) and a heard/missed pattern in the quick screen, average threshold (dB HL est.)
 * and per-frequency thresholds in the full check — so they get separate, explicitly named columns (the one that does
 * not apply stays empty) plus a `mode` column.
 */
export function csvMetrics(testId: TestId, m: Readonly<Record<string, number | string>>): CsvMetrics {
  if (testId !== 'hearing') return { ...m };
  const { m: mode, r, l, rt, lt, ...rest } = m;
  const quick = mode === 'q';
  const full = mode === 'f';
  return {
    mode: mode === undefined ? undefined : (HEARING_MODE[mode] ?? mode),
    r_pass_count: quick ? r : undefined,
    l_pass_count: quick ? l : undefined,
    r_pta_db: full ? r : undefined,
    l_pta_db: full ? l : undefined,
    r_quick_1k2k4k: quick ? quickPattern(rt) : undefined,
    l_quick_1k2k4k: quick ? quickPattern(lt) : undefined,
    r_thresholds_db: full ? rt : undefined,
    l_thresholds_db: full ? lt : undefined,
    ...rest,
  };
}

export function registerToCsv(list: Screening[], testIds: readonly TestId[]): string {
  const cells = (s: Screening, id: TestId): CsvMetrics => {
    const r = s.results[id];
    return r ? csvMetrics(id, r.metrics) : {};
  };
  // union of metric columns per test, in first-seen order
  const metricKeys = new Map<TestId, string[]>(testIds.map((id) => [id, []]));
  for (const s of list) {
    for (const id of testIds) {
      const keys = metricKeys.get(id)!;
      for (const k of Object.keys(cells(s, id))) if (!keys.includes(k)) keys.push(k);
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
      row.push(s.results[id]?.status ?? '');
      const m = cells(s, id);
      for (const k of metricKeys.get(id)!) row.push(m[k]);
    }
    rows.push(row);
  }
  return toCsv(rows);
}
