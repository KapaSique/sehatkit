/**
 * Screen calibration maths. The user lays a real ID-1 card (ISO/IEC 7810: 85.60 × 53.98 mm — any bank, ID or
 * SIM-carrier card) across the screen and resizes an on-screen outline until its edges match the card.
 * The card is drawn landscape and is usually wider than a phone, so the user matches its SHORT side
 * (53.98 mm, top and bottom edges) — that fits every phone and gives ~0.3 % precision per pixel.
 */
import { ID1_CARD_MM } from '../../../core/calibration';

/** Plausible CSS px/mm range (old desktop monitors ≈ 3, dense phones ≈ 7). */
export const PX_PER_MM_MIN = 2.5;
export const PX_PER_MM_MAX = 9;
/** One tap of the fine buttons (≈ 1 px change of the card's short side on a typical phone). */
export const FINE_STEP = 0.02;

export function clampPxPerMm(x: number): number {
  return Math.min(PX_PER_MM_MAX, Math.max(PX_PER_MM_MIN, x));
}

export function isPlausiblePxPerMm(x: number): boolean {
  return Number.isFinite(x) && x >= PX_PER_MM_MIN && x <= PX_PER_MM_MAX;
}

/** px/mm from the on-screen size (CSS px) matched to a real card edge of `edgeMm`. */
export function pxPerMmFromCard(matchedPx: number, edgeMm: number = ID1_CARD_MM.height): number {
  return matchedPx / edgeMm;
}

/** On-screen card size (CSS px) for a given calibration. */
export function cardSizePx(pxPerMm: number): { width: number; height: number } {
  return { width: ID1_CARD_MM.width * pxPerMm, height: ID1_CARD_MM.height * pxPerMm };
}

/** New px/mm after a two-finger pinch changed the finger distance from `from` to `to`. */
export function pinchScale(pxPerMm: number, from: number, to: number): number {
  if (from <= 0 || to <= 0) return pxPerMm;
  return clampPxPerMm(pxPerMm * (to / from));
}

/**
 * Best guess before the user measures (also stored when they skip).
 * Phones (touch, ≤ 600 CSS px wide) have screens about 68 mm wide; tablets ≈ 4.8 px/mm;
 * otherwise the CSS reference pixel (96 px per inch).
 */
export function initialGuessPxPerMm(screenWidthCss: number, coarsePointer: boolean): number {
  if (coarsePointer && screenWidthCss > 0 && screenWidthCss <= 600) return clampPxPerMm(screenWidthCss / 68);
  if (coarsePointer) return 4.8;
  return 96 / 25.4;
}
