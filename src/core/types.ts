import type { ComponentType } from 'react';

/** Supported UI languages. `ur` and `ar` are right-to-left. */
export type Lang = 'en' | 'ur' | 'hi' | 'ar' | 'es' | 'fr' | 'sw';

export type Dict = Record<string, string>;

export type TestId = 'vision' | 'near' | 'hearing' | 'color' | 'pulse' | 'breath';

/**
 * Triage outcome of one screening test.
 * - pass: nothing found
 * - monitor: borderline, re-screen later / self-care advice
 * - refer: see a health worker / clinic when possible
 * - urgent: go to a clinic today
 * - inconclusive: test could not be completed reliably
 */
export type Status = 'pass' | 'monitor' | 'refer' | 'urgent' | 'inconclusive';

export interface Person {
  id: string;
  name?: string;
  age?: number;
  sex?: 'f' | 'm' | 'x';
  /** Village / camp / school — used by community health worker mode. */
  place?: string;
  createdAt: number;
}

export interface TestResult {
  testId: TestId;
  status: Status;
  completedAt: number;
  /** i18n key inside the module's namespace: one-line finding, e.g. "result.mild". */
  summary: string;
  summaryParams?: Record<string, string | number>;
  /** Machine-readable measurements. Included in the QR referral card and CSV export. Keep keys short. */
  metrics: Record<string, number | string>;
  /** i18n keys (module namespace) of advice lines shown on the results screen. */
  advice?: string[];
}

export interface Screening {
  id: string;
  person: Person;
  results: Partial<Record<TestId, TestResult>>;
  startedAt: number;
  updatedAt: number;
}

export interface ModuleProps {
  person: Person;
  onComplete: (result: TestResult) => void;
  onExit: () => void;
}

/**
 * Readable value of one metric for people (results screen, referral card/viewer), e.g. logMAR 0.3 → "6/12".
 * `t` translates in the module's namespace. Return undefined to use the generic formatting.
 */
export type MetricFormatter = (
  key: string,
  value: number | string,
  metrics: Readonly<Record<string, number | string>>,
  t: (key: string, params?: Record<string, string | number>) => string,
) => string | undefined;

export type Need = 'headphones' | 'camera' | 'card' | 'quiet' | 'helper' | 'light';

export interface ScreeningModule {
  id: TestId;
  /** i18n namespace; strings are registered under it. */
  ns: string;
  /** Emoji for the plain-text referral message; screens draw `ModuleIcon` instead. */
  icon: string;
  /** i18n keys inside `ns`. */
  title: string;
  blurb: string;
  minutes: number;
  needs: Need[];
  /** English strings. The other languages sit next to them and load through src/i18n/locales. */
  strings: Dict;
  Component: ComponentType<ModuleProps>;
  /** Optional rich view of a finished result (charts etc.) on the results screen. */
  ResultView?: ComponentType<{ result: TestResult }>;
  /**
   * The 2–3 metrics people see (results screen, referral card and viewer), most important first. Each needs a
   * `metric.<key>` label in `strings` — unlabelled metrics are never shown (they stay in the QR code and CSV).
   * Values are formatted by `formatMetric`, else by an optional `metric.<key>.<value>` label (codes, yes/no),
   * else as a number with an optional `metric.<key>.unit` ("{v} bpm"; without {v} the unit is appended).
   * Default: labelled metrics in stored order.
   */
  keyMetrics?: readonly string[];
  formatMetric?: MetricFormatter;
  /** Another `metric.<key>` label when the result gives the value another meaning; undefined keeps the usual one. */
  metricLabel?: (key: string, metrics: Readonly<Record<string, number | string>>) => string | undefined;
}
