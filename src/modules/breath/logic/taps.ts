import { median } from '../../pulse/logic/dsp';

/**
 * Tap counting. IMCI counts breaths for one FULL minute (infants breathe irregularly, so shorter counts are less
 * reliable). The timer starts on the first tap (= breath 1 at t = 0); breaths in the window [0, 60 s) are counted.
 * For a regular rhythm this is unbiased: at 40/min, breaths fall at 0, 1.5, …, 58.5 s → 40 taps.
 */

export const COUNT_MS = 60_000;

/** Breaths per minute from tap timestamps (ms), counting taps within `durationMs` of the first tap. */
export function rateFromTaps(taps: number[], durationMs = COUNT_MS): number {
  if (!taps.length || durationMs <= 0) return 0;
  const t0 = taps[0];
  const n = taps.filter((t) => t - t0 < durationMs).length;
  return Math.round((n * 60_000) / durationMs);
}

/** Breaths per minute from the median interval between taps (null with fewer than 4 taps). */
export function intervalRate(taps: number[]): number | null {
  if (taps.length < 4) return null;
  const d: number[] = [];
  for (let i = 1; i < taps.length; i++) d.push(taps[i] - taps[i - 1]);
  const m = median(d);
  return m > 0 ? 60_000 / m : null;
}

/**
 * Taps that disagree strongly with their own rhythm (count vs median interval differ by > 30 %) suggest missed
 * or doubled taps — we then suggest counting again. Babies' breathing is irregular, so the margin is generous.
 */
export function tapsLookUneven(taps: number[], durationMs = COUNT_MS): boolean {
  const ir = intervalRate(taps);
  const r = rateFromTaps(taps, durationMs);
  return ir != null && r > 0 && Math.abs(ir - r) / r > 0.3;
}

/**
 * Rate to use after one or more counts. WHO IMCI: when the first count is uncertain (close to the cut-off, or the
 * child moved), count again and use the REPEAT count — not an average, which would pull a truly fast second count
 * back under the cut-off. Returns the latest count, or undefined when nothing was counted yet.
 */
export function recountRate(counts: readonly number[]): number | undefined {
  return counts.length ? counts[counts.length - 1] : undefined;
}
