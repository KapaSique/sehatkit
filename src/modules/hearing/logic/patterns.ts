/**
 * Calibration-robust audiogram findings.
 *
 * 1. Interaural asymmetry. Both ears are tested with the same phone and earphones, so device calibration errors
 *    cancel out in the difference between ears. Criterion (commonly used referral rule for asymmetric
 *    sensorineural loss, cf. AAO-HNS / "rule of 15–20"): a difference ≥ 15 dB at two ADJACENT test frequencies, or
 *    ≥ 20 dB at any one frequency, with the same ear worse. Asymmetric loss can signal a treatable or serious cause
 *    (sudden sensorineural loss, Ménière's disease, vestibular schwannoma, chronic ear disease).
 *    If the worse ear is still inside the normal band at every flagged frequency we call it a "within-normal"
 *    asymmetry: often earphone fit, so we advise a re-check rather than a referral.
 *
 * 2. High-frequency pattern relative to 1–2 kHz (relative, so it is robust to an overall level offset):
 *    - "notch": 4 kHz at least 10 dB worse than 1 or 2 kHz AND recovery of ≥ 10 dB at 8 kHz — the classic
 *      noise-induced hearing-loss notch (Coles, Lutman & Buffin, Clin Otolaryngol 2000).
 *    - "slope": 4 kHz at least 15 dB worse than 1 kHz with no recovery at 8 kHz (age-related or noise).
 *    - "hf-drop": 4 kHz at least 15 dB worse than 1 kHz, 8 kHz not tested (cannot tell notch from slope).
 *    Only reported when 4 kHz is outside the normal band (≥ 25 dB HL est.).
 */
import { AUDIOGRAM_FREQS, NORMAL_LIMIT_HL, type Ear } from './constants';
import { effectiveThreshold } from './grading';
import type { EarThresholds } from './procedure';

export interface AsymmetryFinding {
  asymmetric: boolean;
  /** Ear with the worse thresholds at the flagged frequencies. */
  worseEar: Ear | null;
  /** Largest interaural difference at any frequency tested in both ears, dB. */
  maxDiff: number;
  /** Frequencies that met the criterion. */
  freqs: number[];
  /** All flagged points have the worse ear ≤ 20 dB HL est. (likely fit/noise rather than disease). */
  withinNormal: boolean;
}

/** Signed difference L − R at every frequency tested in both ears (positive = left ear worse). */
export function interauralDiffs(R: EarThresholds, L: EarThresholds): { freq: number; d: number }[] {
  return AUDIOGRAM_FREQS.filter((f) => R[f] && L[f]).map((f) => ({
    freq: f,
    d: effectiveThreshold(L[f]) - effectiveThreshold(R[f]),
  }));
}

export function detectAsymmetry(R: EarThresholds, L: EarThresholds): AsymmetryFinding {
  const diffs = interauralDiffs(R, L);
  const maxDiff = diffs.reduce((m, x) => Math.max(m, Math.abs(x.d)), 0);
  const flagged = new Set<number>();
  diffs.forEach((x, i) => {
    if (Math.abs(x.d) >= 20) flagged.add(x.freq);
    const n = diffs[i + 1];
    if (n && Math.abs(x.d) >= 15 && Math.abs(n.d) >= 15 && Math.sign(x.d) === Math.sign(n.d)) {
      flagged.add(x.freq);
      flagged.add(n.freq);
    }
  });
  const freqs = [...flagged].sort((a, b) => a - b);
  if (!freqs.length) return { asymmetric: false, worseEar: null, maxDiff, freqs, withinNormal: true };

  const sum = diffs.filter((x) => flagged.has(x.freq)).reduce((s, x) => s + x.d, 0);
  const worseEar: Ear = sum > 0 ? 'L' : 'R';
  const worse = worseEar === 'L' ? L : R;
  const withinNormal = freqs.every((f) => effectiveThreshold(worse[f]) <= NORMAL_LIMIT_HL);
  return { asymmetric: true, worseEar, maxDiff, freqs, withinNormal };
}

export type HfPattern = 'none' | 'notch' | 'slope' | 'hf-drop';

export interface HfFinding {
  pattern: HfPattern;
  /** 4 kHz threshold minus the better of 1 / 2 kHz, dB. */
  depth: number;
  /** 4 kHz threshold, dB HL est. */
  t4k: number;
}

export function detectHighFrequencyPattern(th: EarThresholds): HfFinding {
  const p1 = th[1000];
  const p2 = th[2000];
  const p4 = th[4000];
  if (!p1 || !p2 || !p4) return { pattern: 'none', depth: 0, t4k: 0 };
  const t1 = effectiveThreshold(p1);
  const t2 = effectiveThreshold(p2);
  const t4 = effectiveThreshold(p4);
  const t8 = th[8000] ? effectiveThreshold(th[8000]) : null;
  const depth = t4 - Math.min(t1, t2);
  const none: HfFinding = { pattern: 'none', depth, t4k: t4 };
  if (t4 < 25) return none;
  if (depth >= 10 && t8 !== null && t4 - t8 >= 10) return { pattern: 'notch', depth, t4k: t4 };
  if (t4 - t1 >= 15) return { pattern: t8 === null ? 'hf-drop' : 'slope', depth, t4k: t4 };
  return none;
}
