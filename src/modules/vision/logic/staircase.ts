/**
 * Descending line-by-line tumbling-E procedure (ETDRS-style line assignment, 4-alternative forced choice).
 *
 * - Start at a large size (logMAR 1.0 = 6/60) and go down 0.1 logMAR (one chart line) at a time.
 * - Each line shows up to `trialsPerLevel` (5) E's in random directions, never the same direction twice in a row.
 * - A line is passed with ≥ `passCount` (3) correct — i.e. a majority of 5 — and the line ends as soon as the
 *   outcome is decided (3 right, or 3 wrong).
 * - The first failed line stops the procedure. Threshold = smallest line passed.
 * - Nothing passed → acuity is worse than the start line ("cannot see the largest letter").
 * Chance of passing a line by pure guessing (p = 0.25): P(≥3 of 5) ≈ 10 %.
 */
import { EPS, r1 } from './acuity';

export type Dir = 'up' | 'right' | 'down' | 'left';
export const DIRS: readonly Dir[] = ['up', 'right', 'down', 'left'];

/** Random source in [0, 1). Injected so tests are deterministic. */
export type Rng = () => number;

/** mulberry32 — tiny seeded PRNG for reproducible tests. */
export function mulberry32(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Random direction, different from `prev` when given (no repeats in a row). */
export function nextDirection(rng: Rng, prev?: Dir): Dir {
  const pool = prev ? DIRS.filter((d) => d !== prev) : DIRS;
  const i = Math.min(pool.length - 1, Math.floor(rng() * pool.length));
  return pool[i];
}

export interface StaircaseConfig {
  /** First (largest) line, logMAR. */
  start: number;
  /** Smallest line that will be shown, logMAR. */
  floor: number;
  step?: number;
  trialsPerLevel?: number;
  passCount?: number;
}

export interface Trial {
  level: number;
  shown: Dir;
  /** null = "cannot see" (scored as wrong). */
  answer: Dir | null;
  correct: boolean;
}

export interface StaircaseState {
  start: number;
  floor: number;
  step: number;
  trialsPerLevel: number;
  passCount: number;
  /** Line being shown now. */
  level: number;
  /** Direction of the E being shown now. */
  current: Dir;
  correct: number;
  wrong: number;
  /** Smallest line passed so far. */
  passed: number | null;
  done: boolean;
  trials: Trial[];
}

/** Measured acuity of one eye (or both eyes together for near vision). */
export interface EyeAcuity {
  /** Threshold logMAR; when `worse`, the largest line shown (true acuity is worse than this). */
  logMAR: number;
  /** Could not see even the largest letter. */
  worse: boolean;
  /** Passed the smallest line shown — true acuity may be better than `logMAR`. */
  capped: boolean;
}

export function startStaircase(config: StaircaseConfig, rng: Rng): StaircaseState {
  const start = r1(config.start);
  const floor = Math.min(start, r1(config.floor));
  return {
    start,
    floor,
    step: config.step ?? 0.1,
    trialsPerLevel: config.trialsPerLevel ?? 5,
    passCount: config.passCount ?? 3,
    level: start,
    current: nextDirection(rng),
    correct: 0,
    wrong: 0,
    passed: null,
    done: false,
    trials: [],
  };
}

/** Number of the E within the current line (0-based). */
export function trialInLevel(s: StaircaseState): number {
  return s.correct + s.wrong;
}

/** Total lines between start and floor, and how many are already behind us (for a progress bar). */
export function levelProgress(s: StaircaseState): { index: number; total: number } {
  return {
    index: Math.round((s.start - s.level) / s.step),
    total: Math.round((s.start - s.floor) / s.step) + 1,
  };
}

export function answerStaircase(s: StaircaseState, answer: Dir | null, rng: Rng): StaircaseState {
  if (s.done) return s;
  const ok = answer === s.current;
  const trials = [...s.trials, { level: s.level, shown: s.current, answer, correct: ok }];
  const correct = s.correct + (ok ? 1 : 0);
  const wrong = s.wrong + (ok ? 0 : 1);
  // Once this many are wrong, `passCount` correct can no longer be reached within the line.
  const failAt = s.trialsPerLevel - s.passCount + 1;

  if (correct >= s.passCount) {
    const nextLevel = r1(s.level - s.step);
    if (nextLevel < s.floor - EPS) return { ...s, correct, wrong, trials, passed: s.level, done: true };
    return {
      ...s,
      level: nextLevel,
      correct: 0,
      wrong: 0,
      passed: s.level,
      trials,
      current: nextDirection(rng, s.current),
    };
  }
  if (wrong >= failAt) return { ...s, correct, wrong, trials, done: true };
  return { ...s, correct, wrong, trials, current: nextDirection(rng, s.current) };
}

export function staircaseResult(s: StaircaseState): EyeAcuity {
  if (s.passed === null) return { logMAR: s.start, worse: true, capped: false };
  return { logMAR: s.passed, worse: false, capped: s.passed <= s.floor + EPS };
}

/** Acuity used for decisions: "worse than L" counts as one line worse than L. */
export function effectiveLogMAR(e: EyeAcuity): number {
  return e.worse ? r1(e.logMAR + 0.1) : e.logMAR;
}

/** Compact QR/CSV encoding: a number, or ">1.0" when the largest letter was not seen. */
export function encodeAcuity(e: EyeAcuity): number | string {
  return e.worse ? `>${e.logMAR.toFixed(1)}` : r1(e.logMAR);
}

export function decodeAcuity(v: number | string | undefined): EyeAcuity | null {
  if (v === undefined || v === '') return null;
  if (typeof v === 'number') return Number.isFinite(v) ? { logMAR: v, worse: false, capped: false } : null;
  const worse = v.startsWith('>');
  const n = Number(worse ? v.slice(1) : v);
  return Number.isFinite(n) ? { logMAR: n, worse, capped: false } : null;
}
