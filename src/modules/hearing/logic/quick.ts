/**
 * Quick-screen scoring. Each ear hears 1, 2 and 4 kHz at 25 dB HL (est.); each frequency passes with 2 responses
 * out of up to 3 presentations (see ScreenItem). An ear "fails" if any frequency fails — the usual pass/refer rule
 * for pure-tone screening (ASHA school screening guidance).
 *
 * Patterns:
 * - pass:    both ears heard everything
 * - left / right: only one ear missed sounds → asymmetry (calibration-robust) → refer
 * - both-hf: both ears missed ONLY 4 kHz → typical early noise / age pattern → monitor + full check
 * - both:    both ears missed sounds → refer
 */
import { QUICK_FREQS, type Ear } from './constants';
import type { QuickResults } from './procedure';

export type QuickPattern = 'pass' | 'left' | 'right' | 'both-hf' | 'both';

export interface QuickScore {
  pattern: QuickPattern;
  passCount: Record<Ear, number>;
  failed: Record<Ear, number[]>;
}

export function scoreQuick(r: QuickResults): QuickScore {
  const failed: Record<Ear, number[]> = { R: [], L: [] };
  const passCount: Record<Ear, number> = { R: 0, L: 0 };
  for (const ear of ['R', 'L'] as Ear[]) {
    for (const f of QUICK_FREQS) {
      const v = r[ear][f];
      if (v === true) passCount[ear]++;
      // Untested frequencies count as failed: never reassure on missing data.
      else failed[ear].push(f);
    }
  }
  const rf = failed.R.length > 0;
  const lf = failed.L.length > 0;
  let pattern: QuickPattern = 'pass';
  if (rf && lf) {
    const onlyHigh = (xs: number[]) => xs.length === 1 && xs[0] === 4000;
    pattern = onlyHigh(failed.R) && onlyHigh(failed.L) ? 'both-hf' : 'both';
  } else if (lf) pattern = 'left';
  else if (rf) pattern = 'right';
  return { pattern, passCount, failed };
}
