/**
 * Adaptive threshold search: modified Hughson–Westlake procedure
 * (Carhart & Jerger 1959; ASHA "Guidelines for Manual Pure-Tone Threshold Audiometry", 2005).
 *
 * 1. Familiarisation: start at `start` (40 dB HL est.). If not heard, go up in 20 dB steps until heard.
 * 2. Search: after every response go DOWN 10 dB; after every miss go UP 5 dB ("down 10, up 5").
 * 3. A presentation is "ascending" when the previous one was missed (we arrived by going up).
 *    Threshold = the lowest level heard on at least 2 ascending presentations, and on at least half of them
 *    (ASHA: "2 out of 2, 2 out of 3, or 2 out of 4").
 * 4. Safety / effort limits: never above `max`; two misses at `max` → "no response" (threshold above max);
 *    two responses at the floor → threshold = floor; at most `maxTrials` presentations, after which we take the
 *    best available estimate and mark the result as not converged.
 *
 * Pure and deterministic: drive it with `respond(heard)` and read `level` / `done` / `result`.
 */

/** Anything the test procedure can run: a current level, a response, and a finished flag. */
export interface AdaptiveItem {
  readonly level: number;
  readonly done: boolean;
  respond(heard: boolean): void;
}

export interface StaircaseConfig {
  start: number;
  min: number;
  max: number;
  stepDown: number;
  stepUp: number;
  familiarizationStep: number;
  maxTrials: number;
  requiredAscendingHits: number;
}

export const DEFAULT_STAIRCASE: StaircaseConfig = {
  start: 40,
  min: -10,
  max: 80,
  stepDown: 10,
  stepUp: 5,
  familiarizationStep: 20,
  maxTrials: 16,
  requiredAscendingHits: 2,
};

export interface StaircaseResult {
  /** Estimated threshold, dB HL. When `noResponse`, the highest level presented (true threshold is above it). */
  threshold: number;
  noResponse: boolean;
  /** False when the trial cap was reached before the 2-ascending-responses rule was met. */
  converged: boolean;
  trials: number;
}

export interface StaircaseStep {
  level: number;
  heard: boolean;
  ascending: boolean;
}

export class Staircase implements AdaptiveItem {
  readonly config: StaircaseConfig;
  readonly history: StaircaseStep[] = [];
  private current: number;
  private phase: 'familiarize' | 'search' = 'familiarize';
  private lastHeard = true;
  private ascPresented = new Map<number, number>();
  private ascHeard = new Map<number, number>();
  private missesAtMax = 0;
  private hitsAtFloor = 0;
  private outcome: StaircaseResult | null = null;

  constructor(config: Partial<StaircaseConfig> = {}) {
    this.config = { ...DEFAULT_STAIRCASE, ...config };
    this.current = this.clamp(this.config.start);
  }

  get level(): number {
    return this.current;
  }

  get done(): boolean {
    return this.outcome !== null;
  }

  get result(): StaircaseResult | null {
    return this.outcome;
  }

  get trials(): number {
    return this.history.length;
  }

  respond(heard: boolean): void {
    if (this.outcome) return;
    const c = this.config;
    const L = this.current;
    const ascending = this.phase === 'search' && !this.lastHeard;
    this.history.push({ level: L, heard, ascending });

    if (ascending) {
      const p = (this.ascPresented.get(L) ?? 0) + 1;
      const h = (this.ascHeard.get(L) ?? 0) + (heard ? 1 : 0);
      this.ascPresented.set(L, p);
      this.ascHeard.set(L, h);
      if (heard && h >= c.requiredAscendingHits && h / p >= 0.5) return this.finish(L, false, true);
    }
    if (heard && L <= c.min && ++this.hitsAtFloor >= 2) return this.finish(c.min, false, true);
    if (!heard && L >= c.max && ++this.missesAtMax >= 2) return this.finish(c.max, true, true);
    if (this.history.length >= c.maxTrials) return this.finishUnconverged();

    if (this.phase === 'familiarize') {
      if (heard) {
        this.phase = 'search';
        this.current = this.clamp(L - c.stepDown);
      } else {
        this.current = this.clamp(L + c.familiarizationStep);
      }
    } else {
      this.current = this.clamp(heard ? L - c.stepDown : L + c.stepUp);
    }
    this.lastHeard = heard;
  }

  private clamp(level: number): number {
    return Math.min(this.config.max, Math.max(this.config.min, level));
  }

  private finish(threshold: number, noResponse: boolean, converged: boolean): void {
    this.outcome = { threshold, noResponse, converged, trials: this.history.length };
  }

  /**
   * Best estimate when the trial cap is reached:
   * 1) lowest level heard on ≥ half of its ascending presentations;
   * 2) else the lowest level that was heard every time it was presented;
   * 3) else "no response" at the highest level presented.
   */
  private finishUnconverged(): void {
    const asc = [...this.ascHeard.entries()]
      .filter(([lvl, h]) => h >= 1 && h / (this.ascPresented.get(lvl) ?? 1) >= 0.5)
      .map(([lvl]) => lvl);
    if (asc.length) return this.finish(Math.min(...asc), false, false);

    const byLevel = new Map<number, { n: number; h: number }>();
    for (const s of this.history) {
      const e = byLevel.get(s.level) ?? { n: 0, h: 0 };
      e.n++;
      if (s.heard) e.h++;
      byLevel.set(s.level, e);
    }
    const always = [...byLevel.entries()].filter(([, e]) => e.h === e.n).map(([lvl]) => lvl);
    if (always.length) return this.finish(Math.min(...always), false, false);

    const highest = Math.max(...this.history.map((s) => s.level));
    this.finish(highest, true, false);
  }
}

/**
 * Quick-screen item: fixed level, "2 of up to 3" rule.
 * Present until two responses (pass) or two misses (fail). A single lapse or a single lucky tap cannot decide the
 * result, yet a clear listener needs only 2 presentations.
 */
export class ScreenItem implements AdaptiveItem {
  readonly level: number;
  hits = 0;
  misses = 0;

  constructor(level: number) {
    this.level = level;
  }

  get done(): boolean {
    return this.hits >= 2 || this.misses >= 2;
  }

  get passed(): boolean {
    return this.hits >= 2;
  }

  respond(heard: boolean): void {
    if (this.done) return;
    if (heard) this.hits++;
    else this.misses++;
  }
}
