/**
 * Test procedures: the ordered list of (ear, frequency) conditions, each driven by an adaptive item, with silent
 * catch trials mixed in. No timers and no audio here — the UI asks `next()` for a trial, presents it, and reports
 * back with `record()`. That makes whole test runs simulable in unit tests with a virtual listener.
 */
import { maxTestLevel, MIN_TEST_LEVEL, type Calibration, DEFAULT_CALIBRATION } from './calibration';
import {
  CATCH_RATE,
  FIRST_EAR,
  FULL_ORDER,
  FULL_ORDER_8K,
  MIN_CATCH_TRIALS,
  QUICK_FREQS,
  QUICK_LEVEL_HL,
  TIMING,
  otherEar,
  type Ear,
} from './constants';
import type { ResponseStats } from './reliability';
import { uniform, type Rng } from './rng';
import { ScreenItem, Staircase, type AdaptiveItem, type StaircaseResult } from './staircase';

export interface PlannedTrial {
  id: number;
  /** 'catch' = no sound is played; any press is a false alarm. Looks identical to the user. */
  kind: 'tone' | 'catch';
  ear: Ear;
  freq: number;
  /** Presentation level, dB HL (estimated). */
  level: number;
  /** Tone onset after the listening window opens (random jitter). Catch trials draw it the same way. */
  onsetMs: number;
}

export interface TrialResponse {
  /** Tone trial: pressed inside the response window. Catch trial: pressed at all (false alarm). */
  heard: boolean;
  /** Presses before the tone could have been heard (anticipations). */
  earlyPresses: number;
}

export interface Condition<T extends AdaptiveItem> {
  ear: Ear;
  freq: number;
  item: T;
  /** Re-test of an earlier condition (test–retest reliability check). */
  retest?: boolean;
}

export interface ProcedureProgress {
  ear: Ear;
  freq: number;
  /** 0-based index of the current condition. */
  index: number;
  count: number;
  /** Rough completion 0..1 for the progress bar. */
  fraction: number;
}

export interface ProcedureOptions {
  rng: Rng;
  catchRate?: number;
  minCatch?: number;
}

export class TestProcedure<T extends AdaptiveItem> {
  readonly conditions: Condition<T>[];
  readonly stats: ResponseStats = { toneTrials: 0, catchTrials: 0, catchFalseAlarms: 0, earlyPresses: 0 };
  private rng: Rng;
  private catchRate: number;
  private minCatch: number;
  private pending: PlannedTrial | null = null;
  /** Condition index the pending tone trial belongs to (−1 for top-up catch trials). */
  private pendingIndex = -1;
  private lastWasCatch = false;
  private nextId = 1;

  constructor(conditions: Condition<T>[], opts: ProcedureOptions) {
    this.conditions = conditions;
    this.rng = opts.rng;
    this.catchRate = opts.catchRate ?? CATCH_RATE;
    this.minCatch = opts.minCatch ?? MIN_CATCH_TRIALS;
  }

  private currentIndex(): number {
    return this.conditions.findIndex((c) => !c.item.done);
  }

  /** Ear/frequency the next trial will use (no randomness consumed). Null when finished. */
  upcoming(): { ear: Ear; freq: number } | null {
    if (this.pending) return { ear: this.pending.ear, freq: this.pending.freq };
    const i = this.currentIndex();
    if (i >= 0) return { ear: this.conditions[i].ear, freq: this.conditions[i].freq };
    if (this.stats.catchTrials < this.minCatch && this.conditions.length) {
      const last = this.conditions[this.conditions.length - 1];
      return { ear: last.ear, freq: last.freq };
    }
    return null;
  }

  get finished(): boolean {
    return this.upcoming() === null;
  }

  /**
   * The trial to present now. Idempotent until `record()` is called, so an interrupted trial (pause, phone call)
   * is simply presented again.
   */
  next(): PlannedTrial | null {
    if (this.pending) return this.pending;
    const i = this.currentIndex();
    const onsetMs = uniform(this.rng, TIMING.minOnsetMs, TIMING.maxOnsetMs);
    if (i < 0) {
      // All conditions done: top up catch trials so the false-alarm rate has a minimum sample.
      const up = this.upcoming();
      if (!up) return null;
      this.pending = { id: this.nextId++, kind: 'catch', ear: up.ear, freq: up.freq, level: 0, onsetMs };
      this.pendingIndex = -1;
      return this.pending;
    }
    const c = this.conditions[i];
    const isCatch = !this.lastWasCatch && this.rng() < this.catchRate;
    this.pending = {
      id: this.nextId++,
      kind: isCatch ? 'catch' : 'tone',
      ear: c.ear,
      freq: c.freq,
      level: c.item.level,
      onsetMs,
    };
    this.pendingIndex = i;
    return this.pending;
  }

  record(r: TrialResponse): void {
    const t = this.pending;
    if (!t) return;
    this.pending = null;
    this.stats.earlyPresses += r.earlyPresses;
    if (t.kind === 'catch') {
      this.stats.catchTrials++;
      if (r.heard) this.stats.catchFalseAlarms++;
      this.lastWasCatch = true;
      return;
    }
    this.lastWasCatch = false;
    this.stats.toneTrials++;
    this.conditions[this.pendingIndex]?.item.respond(r.heard);
  }

  progress(): ProcedureProgress {
    const count = this.conditions.length;
    const i = this.currentIndex();
    const index = i < 0 ? Math.max(0, count - 1) : i;
    const up = this.upcoming() ?? { ear: this.conditions[index]?.ear ?? FIRST_EAR, freq: this.conditions[index]?.freq ?? 1000 };
    return { ear: up.ear, freq: up.freq, index, count, fraction: i < 0 ? 1 : i / count };
  }

  /** Number of conditions for one ear, and the 1-based position of the current one within its ear. */
  earProgress(): { n: number; total: number } {
    const p = this.progress();
    const sameEar = this.conditions.filter((c) => c.ear === p.ear);
    const pos = sameEar.indexOf(this.conditions[p.index]);
    return { n: Math.max(1, pos + 1), total: sameEar.length };
  }
}

/* ---------------------------------------------------------------- full check */

export type FullProcedure = TestProcedure<Staircase>;

/**
 * Full check: thresholds at 1, 2, 4, (8), 0.5 kHz in each ear, plus a 1 kHz re-test in the first ear
 * (standard test–retest check; a large difference lowers reliability).
 */
export function createFullProcedure(opts: {
  rng: Rng;
  include8k?: boolean;
  cal?: Calibration;
  firstEar?: Ear;
}): FullProcedure {
  const cal = opts.cal ?? DEFAULT_CALIBRATION;
  const first = opts.firstEar ?? FIRST_EAR;
  const order = opts.include8k ? FULL_ORDER_8K : FULL_ORDER;
  const mk = (freq: number) => new Staircase({ max: maxTestLevel(freq, cal), min: MIN_TEST_LEVEL });
  const conditions: Condition<Staircase>[] = [];
  for (const ear of [first, otherEar(first)]) {
    for (const freq of order) conditions.push({ ear, freq, item: mk(freq) });
    if (ear === first) conditions.push({ ear, freq: 1000, item: mk(1000), retest: true });
  }
  return new TestProcedure(conditions, { rng: opts.rng });
}

export interface ThresholdPoint {
  /** dB HL (estimated). For no-response points: the highest level presented. */
  t: number;
  /** Not heard at the highest safe level. */
  nr: boolean;
  /** Staircase converged by the 2-ascending-responses rule. */
  ok: boolean;
}

/** Frequency (Hz) → threshold. */
export type EarThresholds = Record<number, ThresholdPoint>;

export interface FullResults {
  R: EarThresholds;
  L: EarThresholds;
  /** |test − retest| at 1 kHz in the first ear, dB (null if not available). */
  retestDiff: number | null;
}

const toPoint = (r: StaircaseResult): ThresholdPoint => ({ t: r.threshold, nr: r.noResponse, ok: r.converged });

/**
 * Collect thresholds. For the 1 kHz test/retest pair: if they agree within 10 dB keep the better (lower) one —
 * the first run often includes learning (ASHA); otherwise average them (rounded to 5 dB) and report the mismatch.
 */
export function fullResults(proc: FullProcedure): FullResults {
  const out: FullResults = { R: {}, L: {}, retestDiff: null };
  for (const c of proc.conditions) {
    const r = c.item.result;
    if (!r || c.retest) continue;
    out[c.ear][c.freq] = toPoint(r);
  }
  const re = proc.conditions.find((c) => c.retest);
  const rr = re?.item.result;
  if (re && rr) {
    const first = out[re.ear][re.freq];
    if (first) {
      const diff = Math.abs(first.t - rr.threshold);
      out.retestDiff = first.nr || rr.noResponse ? null : diff;
      if (!first.nr && !rr.noResponse) {
        const t = diff <= 10 ? Math.min(first.t, rr.threshold) : Math.round((first.t + rr.threshold) / 10) * 5;
        out[re.ear][re.freq] = { t, nr: false, ok: first.ok && rr.converged };
      }
    }
  }
  return out;
}

/* --------------------------------------------------------------- quick screen */

export type QuickProcedure = TestProcedure<ScreenItem>;

export function createQuickProcedure(opts: { rng: Rng; firstEar?: Ear; level?: number }): QuickProcedure {
  const first = opts.firstEar ?? FIRST_EAR;
  const level = opts.level ?? QUICK_LEVEL_HL;
  const conditions: Condition<ScreenItem>[] = [];
  for (const ear of [first, otherEar(first)]) {
    for (const freq of QUICK_FREQS) conditions.push({ ear, freq, item: new ScreenItem(level) });
  }
  return new TestProcedure(conditions, { rng: opts.rng });
}

/** Ear → frequency → passed. */
export type QuickResults = Record<Ear, Record<number, boolean>>;

export function quickResults(proc: QuickProcedure): QuickResults {
  const out: QuickResults = { R: {}, L: {} };
  for (const c of proc.conditions) if (c.item.done) out[c.ear][c.freq] = c.item.passed;
  return out;
}
