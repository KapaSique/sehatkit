import { describe, expect, it } from 'vitest';
import {
  cardSizePx,
  clampPxPerMm,
  initialGuessPxPerMm,
  isPlausiblePxPerMm,
  pinchScale,
  PX_PER_MM_MAX,
  PX_PER_MM_MIN,
  pxPerMmFromCard,
} from './calibration';

describe('card calibration', () => {
  it('px/mm from the matched short side of an ID-1 card (53.98 mm)', () => {
    expect(pxPerMmFromCard(323.88)).toBeCloseTo(6, 3);
    expect(pxPerMmFromCard(513.6, 85.6)).toBeCloseTo(6, 3);
  });

  it('card size round-trips', () => {
    const { width, height } = cardSizePx(5.5);
    expect(width).toBeCloseTo(470.8, 1);
    expect(pxPerMmFromCard(height)).toBeCloseTo(5.5, 9);
  });

  it('clamps to a plausible range', () => {
    expect(clampPxPerMm(1)).toBe(PX_PER_MM_MIN);
    expect(clampPxPerMm(50)).toBe(PX_PER_MM_MAX);
    expect(isPlausiblePxPerMm(6)).toBe(true);
    expect(isPlausiblePxPerMm(20)).toBe(false);
    expect(isPlausiblePxPerMm(Number.NaN)).toBe(false);
  });

  it('pinch scales proportionally', () => {
    expect(pinchScale(5, 100, 120)).toBeCloseTo(6, 9);
    expect(pinchScale(5, 0, 120)).toBe(5);
    expect(pinchScale(8, 100, 300)).toBe(PX_PER_MM_MAX);
  });

  it('initial guess: phone, tablet, desktop', () => {
    expect(initialGuessPxPerMm(390, true)).toBeCloseTo(5.74, 2);
    expect(initialGuessPxPerMm(820, true)).toBe(4.8);
    expect(initialGuessPxPerMm(1440, false)).toBeCloseTo(3.78, 2);
  });
});
