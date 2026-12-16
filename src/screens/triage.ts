import type { Screening, Status, TestId, TestResult } from '../core/types';
import { formatAdd } from '../modules/vision/logic/readingAdd';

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

/** One text of the verdict: an i18n key (namespace `common` unless it names another) with its params. */
export interface VerdictText {
  key: string;
  params?: Record<string, string | number>;
}

export interface Verdict {
  status: Status;
  /** Nothing was found, but some checks are still open: never "all looks fine". */
  partial: boolean;
  title: string;
  /** What to do, most important first. */
  lines: VerdictText[];
}

type VerdictResult = Pick<TestResult, 'testId' | 'status' | 'metrics'> & { summary?: string };

/** Ready-made reading glasses the near check suggests as the fix, in dioptres (0 = none). */
function suggestedReaders(results: readonly VerdictResult[]): number {
  const near = results.find((r) => r.testId === 'near');
  // "monitor" is the near check's "glasses will likely help"; worse results send the person to an eye worker instead
  if (near?.status !== 'monitor' || near.summary === 'result.notCalibrated') return 0;
  const add = Number(near.metrics.add);
  return Number.isFinite(add) ? Math.max(0, add) : 0;
}

/**
 * What the results say together, for the results screen, the referral card and its viewer. `total` = checks the app
 * offers: with some of them open, good results are reported as "so far", without "check again in a year".
 */
export function overallVerdict(results: readonly VerdictResult[], total: number): Verdict | null {
  const status = worstStatus(results.map((r) => r.status));
  if (!status) return null;
  const left = Math.max(0, total - results.length);
  const open: VerdictText[] = left > 0 ? [{ key: 'overall.partial.next', params: { done: results.length, left } }] : [];
  if (status === 'pass' && left > 0) return { status, partial: true, title: 'overall.partial.title', lines: open };

  const next: VerdictText = { key: `overall.${status}.next` };
  const add = suggestedReaders(results);
  const readers: VerdictText[] = add > 0 ? [{ key: 'near:res.addLead', params: { p: formatAdd(add) } }] : [];
  let lines = [next];
  if (status === 'monitor') lines = [...readers, next, ...open];
  else if (status === 'refer') lines = [next, ...readers];
  return { status, partial: false, title: `overall.${status}.title`, lines };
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
