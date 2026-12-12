import type { ComponentType } from 'react';

/** Supported UI languages. `ur` and `ar` are right-to-left. */
export type Lang = 'en' | 'ur' | 'hi' | 'ar' | 'es' | 'fr' | 'sw';

export type Dict = Record<string, string>;
/** Per-language string tables. English is mandatory and is the fallback. */
export type Strings = { en: Dict } & Partial<Record<Lang, Dict>>;

export type TestId = 'vision' | 'near' | 'hearing' | 'color' | 'pulse' | 'breath';

/**
 * Triage outcome of one screening test.
 * - pass: nothing found
 * - monitor: borderline, re-screen later / self-care advice
 * - refer: see a health worker / clinic when possible
 * - urgent: see a clinic soon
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

export type Need = 'headphones' | 'camera' | 'card' | 'quiet' | 'helper' | 'light';

export interface ScreeningModule {
  id: TestId;
  /** i18n namespace; strings are registered under it. */
  ns: string;
  /** Emoji used as the tile icon. */
  icon: string;
  /** i18n keys inside `ns`. */
  title: string;
  blurb: string;
  minutes: number;
  needs: Need[];
  strings: Strings;
  Component: ComponentType<ModuleProps>;
  /** Optional rich view of a finished result (charts etc.) on the results screen. */
  ResultView?: ComponentType<{ result: TestResult }>;
}
