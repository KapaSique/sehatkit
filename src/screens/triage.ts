import type { Screening, Status, TestId, TestResult } from '../core/types';

/**
 * Overall triage across several screening results.
 * Severity order (most → least): urgent > refer > monitor > inconclusive > pass.
 * "inconclusive" ranks above "pass" on purpose: a test that could not be completed is never reassurance.
 */
export const SEVERITY: readonly Status[] = ['urgent', 'refer', 'monitor', 'inconclusive', 'pass'];

/** Higher number = more serious. */
export function severity(s: Status): number {
  return SEVERITY.length - 1 - SEVERITY.indexOf(s);
}

/** Worst status of a set of results, or null when there are none. */
export function worstStatus(statuses: Iterable<Status>): Status | null {
  let worst: Status | null = null;
  for (const s of statuses) if (worst === null || severity(s) > severity(worst)) worst = s;
  return worst;
}

/** Results of a screening as an array, in the given test order. */
export function orderedResults(s: Pick<Screening, 'results'>, order: readonly TestId[]): TestResult[] {
  return order.map((id) => s.results[id]).filter((r): r is TestResult => !!r);
}

export function screeningWorst(s: Pick<Screening, 'results'>): Status | null {
  return worstStatus(Object.values(s.results).flatMap((r) => (r ? [r.status] : [])));
}

/** A person should be referred when any result is "refer" or "urgent". */
export function needsReferral(s: Status | null | undefined): boolean {
  return s === 'refer' || s === 'urgent';
}

/** Human age: babies in months, everyone else in whole years. Returns i18n key + params for `common`. */
export function ageLabel(age: number | undefined): { key: string; n: number } | null {
  if (age === undefined || !Number.isFinite(age) || age < 0) return null;
  if (age < 2) return { key: 'age.months', n: Math.round(age * 12) };
  return { key: 'age.years', n: Math.floor(age) };
}
