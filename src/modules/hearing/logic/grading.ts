/**
 * WHO hearing-loss grades — World Report on Hearing (WHO, 2021), Table 1.
 * Based on the 4-frequency pure-tone average (PTA4: 0.5, 1, 2, 4 kHz) in the BETTER ear:
 *   < 20 normal · 20–<35 mild · 35–<50 moderate · 50–<65 moderately severe · 65–<80 severe ·
 *   80–<95 profound · ≥ 95 complete (total)
 * Unilateral hearing loss: better ear < 20 dB and worse ear ≥ 35 dB.
 */
import { NORMAL_LIMIT_HL, PTA_FREQS, type Ear } from './constants';
import type { EarThresholds } from './procedure';

export type WhoGrade = 'normal' | 'mild' | 'moderate' | 'modsevere' | 'severe' | 'profound' | 'complete';

export const WHO_GRADES: { grade: WhoGrade; from: number }[] = [
  { grade: 'normal', from: -Infinity },
  { grade: 'mild', from: 20 },
  { grade: 'moderate', from: 35 },
  { grade: 'modsevere', from: 50 },
  { grade: 'severe', from: 65 },
  { grade: 'profound', from: 80 },
  { grade: 'complete', from: 95 },
];

export function whoGrade(pta: number): WhoGrade {
  let g: WhoGrade = 'normal';
  for (const row of WHO_GRADES) if (pta >= row.from) g = row.grade;
  return g;
}

/** Index of the grade (0 = normal … 6 = complete), used in compact metrics. */
export const gradeIndex = (g: WhoGrade): number => WHO_GRADES.findIndex((r) => r.grade === g);

/**
 * Threshold value used in averages. A "no response" point only tells us the threshold is ABOVE the highest level
 * presented; we use that level + 5 dB as a (conservative, lower-bound) estimate.
 */
export function effectiveThreshold(p: { t: number; nr: boolean }): number {
  return p.nr ? p.t + 5 : p.t;
}

/** PTA4 for one ear, or null if any of the four frequencies is missing. */
export function pta4(th: EarThresholds): number | null {
  let sum = 0;
  for (const f of PTA_FREQS) {
    const p = th[f];
    if (!p) return null;
    sum += effectiveThreshold(p);
  }
  return sum / PTA_FREQS.length;
}

export interface HearingGrade {
  grade: WhoGrade;
  betterEar: Ear;
  betterPta: number;
  worsePta: number;
  /** WHO definition: better ear < 20 dB and worse ear ≥ 35 dB. */
  unilateral: boolean;
}

export function classifyHearing(ptaR: number, ptaL: number): HearingGrade {
  const betterEar: Ear = ptaR <= ptaL ? 'R' : 'L';
  const betterPta = Math.min(ptaR, ptaL);
  const worsePta = Math.max(ptaR, ptaL);
  return {
    grade: whoGrade(betterPta),
    betterEar,
    betterPta,
    worsePta,
    unilateral: betterPta < NORMAL_LIMIT_HL && worsePta >= 35,
  };
}
