import { describe, expect, it } from 'vitest';
import {
  maxRenderableLogMAR,
  minRenderableLogMAR,
  optotypeHeightMm,
  optotypeHeightPx,
  rotationFor,
  strokeMm,
} from './optotype';

describe('optotype size (ISO 8596: height = 5 × MAR)', () => {
  it('6/6 at 6 m is 8.73 mm high', () => {
    expect(optotypeHeightMm(0, 6000)).toBeCloseTo(8.727, 2);
  });

  it('scales with distance and 10^logMAR', () => {
    expect(optotypeHeightMm(0, 2000)).toBeCloseTo(2.909, 3);
    expect(optotypeHeightMm(1, 2000)).toBeCloseTo(29.09, 1);
    expect(optotypeHeightMm(1, 3000)).toBeCloseTo(43.63, 1);
    expect(optotypeHeightMm(0.3, 400)).toBeCloseTo(1.161, 2);
  });

  it('stroke is one fifth of the height', () => {
    expect(strokeMm(0.5, 2000) * 5).toBeCloseTo(optotypeHeightMm(0.5, 2000), 9);
  });

  it('converts to pixels with the calibration', () => {
    expect(optotypeHeightPx(0, 2000, 6)).toBeCloseTo(17.45, 1);
  });
});

describe('renderable range', () => {
  it('distance test at 2 m can always reach 6/6 on a phone', () => {
    expect(minRenderableLogMAR(2000, 6)).toBeLessThanOrEqual(0);
    expect(minRenderableLogMAR(2000, 96 / 25.4)).toBeLessThanOrEqual(0);
  });

  it('near test at 40 cm is limited by the 1 px stroke rule', () => {
    // stroke at logMAR 0.2, 40 cm = 0.1845 mm → 1.1 px at 6 px/mm → OK; 0.1 → 0.88 px → too thin
    expect(minRenderableLogMAR(400, 6)).toBe(0.2);
    expect(minRenderableLogMAR(400, 5)).toBe(0.3);
  });

  it('returned minimum really has a stroke of ≥ 1 px and the line below does not', () => {
    for (const p of [3, 4.5, 6, 7.5]) {
      const m = minRenderableLogMAR(400, p);
      expect(strokeMm(m, 400) * p).toBeGreaterThanOrEqual(1 - 1e-9);
      expect(strokeMm(m - 0.1, 400) * p).toBeLessThan(1);
    }
  });

  it('largest letter that fits', () => {
    // logMAR 1.0 at 3 m = 43.6 mm → 262 px at 6 px/mm
    expect(maxRenderableLogMAR(3000, 6, 300)).toBe(1);
    expect(maxRenderableLogMAR(3000, 6, 200)).toBe(0.8);
    expect(optotypeHeightPx(maxRenderableLogMAR(3000, 6, 200), 3000, 6)).toBeLessThanOrEqual(200);
  });
});

describe('E orientation', () => {
  it('rotates clockwise from the right-facing E', () => {
    expect(rotationFor('right')).toBe(0);
    expect(rotationFor('down')).toBe(90);
    expect(rotationFor('left')).toBe(180);
    expect(rotationFor('up')).toBe(270);
  });
});
