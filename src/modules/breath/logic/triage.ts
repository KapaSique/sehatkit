import type { Status } from '../../../core/types';

/**
 * Breathing-rate thresholds and triage.
 *
 * Under 5 years — WHO IMCI (Integrated Management of Childhood Illness, chart booklet 2014) "fast breathing":
 *   - young infant < 2 months:   ≥ 60 breaths/min  (sign of possible serious bacterial infection)
 *   - 2–11 months:               ≥ 50 breaths/min
 *   - 12 months – 5 years:       ≥ 40 breaths/min
 *   Fast breathing in a child with cough is the IMCI sign of pneumonia, the leading infectious killer of
 *   children under 5 (WHO). Here it is treated as urgent: "see a health worker today".
 * Older children and adults (no IMCI cut-off; conservative age norms):
 *   - 5–12 years: fast if > 30/min (above the APLS normal range 20–25 for 5–12 y, with margin).
 *   - ≥ 13 years / adults: fast if > 24/min (NEWS2, Royal College of Physicians 2017, scores ≥ 25 as the
 *     highest risk band; qSOFA (Seymour et al., JAMA 2016) flags ≥ 22 as a sepsis warning sign — that region,
 *     22–24, falls in our "borderline / re-count" band).
 * Danger signs — IMCI general danger signs (not able to drink or breastfeed, vomits everything, convulsions,
 * lethargic or unconscious) plus chest indrawing and stridor in a calm child → urgent referral regardless of rate.
 * Slow breathing (well below age norms) is also a warning sign of a very sick child (or a counting error) → refer.
 */

/** Rate at or above which breathing is "fast" for this age (breaths per minute). */
export function fastThreshold(ageMonths: number): number {
  if (ageMonths < 2) return 60;
  if (ageMonths < 12) return 50;
  if (ageMonths < 60) return 40;
  if (ageMonths < 156) return 31; // 5–12 y: > 30
  return 25; // ≥ 13 y: > 24
}

/** Rate below which breathing is "slow" (APLS lower normal limits roughly halved; NEWS2 ≤ 8 for adults). */
export function slowThreshold(ageMonths: number): number {
  if (ageMonths < 12) return 20;
  if (ageMonths < 60) return 15;
  if (ageMonths < 156) return 12;
  return 9;
}

/** How close to the threshold (below it) counts as borderline. */
export const BORDERLINE = 3;
/** Offer a second count when the first is this close to the threshold (either side). */
export const RECOUNT_MARGIN = 5;

export const isUnder5 = (ageMonths: number): boolean => ageMonths < 60;

export function needsRecount(rate: number, ageMonths: number): boolean {
  return Math.abs(rate - fastThreshold(ageMonths)) <= RECOUNT_MARGIN;
}

export interface BreathInput {
  /** Breaths per minute, or null when not counted. */
  rate: number | null;
  ageMonths: number;
  dangerSign: boolean;
}

export interface BreathTriage {
  status: Status;
  summary: string;
  advice: string[];
  threshold: number;
  fast: boolean;
  slow: boolean;
}

export function triageBreath({ rate, ageMonths, dangerSign }: BreathInput): BreathTriage {
  const threshold = fastThreshold(ageMonths);
  const under5 = isUnder5(ageMonths);
  const fast = rate != null && rate >= threshold;
  const slow = rate != null && rate < slowThreshold(ageMonths);
  const base = { threshold, fast, slow };

  if (dangerSign) {
    return {
      ...base,
      status: 'urgent',
      summary: rate == null ? 'result.dangerNoCount' : 'result.danger',
      advice: ['advice.goNow', 'advice.keepWarm', ...(under5 ? ['advice.feed'] : [])],
    };
  }
  if (rate == null) {
    return { ...base, status: 'inconclusive', summary: 'result.notCounted', advice: ['advice.countAgain'] };
  }
  if (fast && under5) {
    return { ...base, status: 'urgent', summary: 'result.fastChild', advice: ['advice.today', 'advice.watch', 'advice.feed'] };
  }
  if (fast) {
    return { ...base, status: 'refer', summary: 'result.fastOlder', advice: ['advice.seeWorker', 'advice.watch'] };
  }
  if (slow) {
    return { ...base, status: 'refer', summary: 'result.slow', advice: ['advice.slowCheck', 'advice.watch'] };
  }
  if (rate >= threshold - BORDERLINE) {
    return { ...base, status: 'monitor', summary: 'result.borderline', advice: ['advice.recount', 'advice.watch'] };
  }
  return { ...base, status: 'pass', summary: 'result.normal', advice: ['advice.normal', 'advice.watch'] };
}
