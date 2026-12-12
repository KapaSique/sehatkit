/**
 * Physical size of a tumbling-E optotype.
 *
 * ISO 8596 / ETDRS: a letter of logMAR L is 5 × MAR high, MAR = 10^L arcminutes, and each stroke and gap is
 * one MAR (5 × 5 grid). At viewing distance D:
 *   height_mm = 5 × D_mm × tan(1′) × 10^L          stroke_mm = height_mm / 5
 * Example: 6/6 (logMAR 0) at 2 m → 2.909 mm high; logMAR 1.0 at 2 m → 29.09 mm.
 */
import { EPS, r1 } from './acuity';

/** One arcminute in radians. */
export const ARCMIN_RAD = Math.PI / (180 * 60);

export function optotypeHeightMm(logMAR: number, distanceMm: number): number {
  return 5 * distanceMm * Math.tan(ARCMIN_RAD) * 10 ** logMAR;
}

export function strokeMm(logMAR: number, distanceMm: number): number {
  return optotypeHeightMm(logMAR, distanceMm) / 5;
}

export function optotypeHeightPx(logMAR: number, distanceMm: number, pxPerMm: number): number {
  return optotypeHeightMm(logMAR, distanceMm) * pxPerMm;
}

/**
 * Smallest logMAR on the 0.1 grid whose stroke is at least `minStrokePx` CSS pixels.
 * Below about one pixel a stroke can no longer be drawn at its true size, so the test must stop there.
 */
export function minRenderableLogMAR(distanceMm: number, pxPerMm: number, minStrokePx = 1): number {
  const exact = Math.log10(minStrokePx / (distanceMm * Math.tan(ARCMIN_RAD) * pxPerMm));
  return r1(Math.ceil(exact * 10 - EPS) / 10);
}

/** Largest logMAR on the 0.1 grid whose letter still fits in `maxPx` CSS pixels. */
export function maxRenderableLogMAR(distanceMm: number, pxPerMm: number, maxPx: number): number {
  const exact = Math.log10(maxPx / (5 * distanceMm * Math.tan(ARCMIN_RAD) * pxPerMm));
  return r1(Math.floor(exact * 10 + EPS) / 10);
}

/**
 * Outline of a tumbling E in a 5 × 5 unit box with its three legs pointing right (the open side).
 * Spine is the left column; bars occupy rows 0, 2 and 4 — stroke = gap = 1 unit = 1 MAR.
 */
export const E_PATH = 'M0 0H5V1H1V2H5V3H1V4H5V5H0Z';

/** Rotation (degrees, clockwise in screen coordinates) that turns the right-facing E to face `dir`. */
export function rotationFor(dir: 'up' | 'right' | 'down' | 'left'): number {
  return { right: 0, down: 90, left: 180, up: 270 }[dir];
}
