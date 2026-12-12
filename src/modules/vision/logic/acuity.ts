/**
 * Visual-acuity notation helpers.
 *
 * logMAR = log10(minimum angle of resolution, in arcminutes) — Bailey & Lovie (1976), used by the ETDRS chart
 * (Ferris et al., 1982) and ISO 8596. One "line" on a logMAR chart is 0.1 log units.
 *   Snellen fraction  d/D  with  D = d × 10^logMAR      (6/12 ⇔ logMAR 0.30, 20/40 ⇔ 0.30)
 *   decimal acuity    10^(−logMAR)
 */

/** Float tolerance for comparisons of 0.1-step logMAR values. */
export const EPS = 1e-6;

/** Snellen 6/12 — WHO ICD-11 upper limit of "no distance vision impairment". */
export const LOGMAR_6_12 = Math.log10(12 / 6);
/** Snellen 6/9. */
export const LOGMAR_6_9 = Math.log10(9 / 6);
/** Snellen 6/18 — limit between mild and moderate impairment. */
export const LOGMAR_6_18 = Math.log10(18 / 6);
/** Snellen 6/60 — limit between moderate and severe impairment. */
export const LOGMAR_6_60 = 1;
/** Snellen 3/60 — limit between severe impairment and blindness. */
export const LOGMAR_3_60 = Math.log10(60 / 3);

/** Round to one decimal (the logMAR line step) and normalise −0 to 0. */
export function r1(x: number): number {
  const v = Math.round(x * 10) / 10;
  return v === 0 ? 0 : v;
}

// Standard chart denominators (ETDRS / BS 4274-1) for logMAR −0.3 … 1.3 in 0.1 steps.
const SNELLEN_6 = [3, 3.8, 4.8, 6, 7.5, 9.5, 12, 15, 19, 24, 30, 38, 48, 60, 75, 95, 120];
const SNELLEN_20 = [10, 12.5, 16, 20, 25, 32, 40, 50, 63, 80, 100, 125, 160, 200, 250, 320, 400];

/** Snellen denominator for a test distance of 6 m (metric) or 20 ft (imperial). */
export function snellenDenominator(logMAR: number, numerator: 6 | 20 = 6): number {
  const idx = Math.round((logMAR + 0.3) * 10);
  const onGrid = Math.abs(logMAR - r1(logMAR)) < EPS;
  if (onGrid && idx >= 0 && idx < SNELLEN_6.length) return (numerator === 6 ? SNELLEN_6 : SNELLEN_20)[idx];
  return Number((numerator * 10 ** logMAR).toPrecision(2));
}

/** "6/12" or "20/40". */
export function snellen(logMAR: number, numerator: 6 | 20 = 6): string {
  return `${numerator}/${snellenDenominator(logMAR, numerator)}`;
}

export function logMARFromSnellen(numerator: number, denominator: number): number {
  return Math.log10(denominator / numerator);
}

export function decimalAcuity(logMAR: number): number {
  return 10 ** -logMAR;
}

/**
 * WHO ICD-11 (9D90) categories of distance vision impairment (presenting acuity):
 *   mild      worse than 6/12 to 6/18
 *   moderate  worse than 6/18 to 6/60
 *   severe    worse than 6/60 to 3/60
 *   blindness worse than 3/60
 * WHO, World report on vision (2019), Box 1.
 */
export type WhoCategory = 'none' | 'mild' | 'moderate' | 'severe' | 'blind';

export function whoCategory(logMAR: number): WhoCategory {
  if (logMAR > LOGMAR_3_60 + EPS) return 'blind';
  if (logMAR > LOGMAR_6_60 + EPS) return 'severe';
  if (logMAR > LOGMAR_6_18 + EPS) return 'moderate';
  if (logMAR > LOGMAR_6_12 + EPS) return 'mild';
  return 'none';
}

/**
 * Equivalent N-point print size at a reading distance.
 * Sloan M-units: 1 M is a letter subtending 5′ at 1 m and is about the size of 8-point print (N8).
 * At distance d (m) a letter of logMAR L is M = d × 10^L, so N ≈ 8 × M.  At 40 cm: N ≈ 3.2 × 10^L
 * (logMAR 0.3 ≈ N6, 0.4 ≈ N8, 1.0 ≈ N32).
 */
export function nPoint(logMAR: number, distanceM = 0.4): number {
  return Math.round(8 * distanceM * 10 ** logMAR);
}

/** CSS font size (px) for N-point print: N is the body size in typographic points (1 pt = 25.4/72 mm). */
export function nPointFontPx(n: number, pxPerMm: number): number {
  return ((n * 25.4) / 72) * pxPerMm;
}
