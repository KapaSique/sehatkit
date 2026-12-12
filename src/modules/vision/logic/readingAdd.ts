/**
 * Ready-made reading-glasses ("readers") power estimate.
 *
 * Presbyopia: the eye's focusing range (amplitude of accommodation) shrinks steadily with age — Hofstetter's
 * formulas (1950): average amplitude ≈ 18.5 − 0.3 × age dioptres. Reading at 40 cm needs 2.5 D, and comfortable
 * reading keeps about half the amplitude in reserve, which gives the typical clinical "add by age" table:
 *   40–44 → +1.00   45–49 → +1.50   50–54 → +2.00   55–59 → +2.25   60+ → +2.50
 * Ready-made readers are sold from +1.00 to about +3.00 in 0.25 D steps (WHO, World report on vision 2019,
 * recommends them as a low-cost fix for near-vision impairment).
 *
 * The age estimate is then adjusted by the measured near acuity at 40 cm:
 *   N5 or better (logMAR ≤ 0.2)  → no readers needed now
 *   about N6     (logMAR 0.3)    → 0.50 D weaker than the age table (only if still ≥ +1.00)
 *   N8–N12       (0.4 – 0.6)     → the age table power
 *   N16 or worse (≥ 0.7)         → 0.50 D stronger (often uncorrected long sight as well)
 */
import { EPS } from './acuity';
import { effectiveLogMAR, type EyeAcuity } from './staircase';

export const ADD_MIN = 1;
export const ADD_MAX = 3;
/** Below this age, poor near vision is not typical presbyopia (see triage). */
export const PRESBYOPIA_MIN_AGE = 38;

export function ageBasedAdd(age: number): number {
  if (age < 40) return 0;
  if (age < 45) return 1;
  if (age < 50) return 1.5;
  if (age < 55) return 2;
  if (age < 60) return 2.25;
  return 2.5;
}

/** Round to the 0.25 D steps readers are sold in. */
export function roundToQuarter(p: number): number {
  return Math.round(p * 4) / 4;
}

/** Suggested readers power in dioptres; 0 = readers not needed (or not the right fix). */
export function estimateReadingAdd(age: number, nv: EyeAcuity): number {
  if (age < PRESBYOPIA_MIN_AGE || nv.capped) return 0;
  const e = effectiveLogMAR(nv);
  if (e <= 0.2 + EPS) return 0;
  let p = Math.max(ADD_MIN, ageBasedAdd(age));
  if (e <= 0.3 + EPS) {
    p -= 0.5;
    if (p < ADD_MIN - EPS) return 0;
  } else if (e >= 0.7 - EPS) {
    p += 0.5;
  }
  return Math.min(ADD_MAX, Math.max(ADD_MIN, roundToQuarter(p)));
}

/** "+2.00" style label. */
export function formatAdd(p: number): string {
  return `+${p.toFixed(2)}`;
}
