import { describe, expect, it } from 'vitest';
import { ageBasedAdd, estimateReadingAdd, formatAdd, roundToQuarter } from './readingAdd';
import type { EyeAcuity } from './staircase';

const nv = (logMAR: number, extra: Partial<EyeAcuity> = {}): EyeAcuity => ({ logMAR, worse: false, capped: false, ...extra });

describe('age-based reading add', () => {
  it('follows the clinical table', () => {
    expect(ageBasedAdd(35)).toBe(0);
    expect(ageBasedAdd(40)).toBe(1);
    expect(ageBasedAdd(44)).toBe(1);
    expect(ageBasedAdd(45)).toBe(1.5);
    expect(ageBasedAdd(52)).toBe(2);
    expect(ageBasedAdd(57)).toBe(2.25);
    expect(ageBasedAdd(60)).toBe(2.5);
    expect(ageBasedAdd(85)).toBe(2.5);
  });
});

describe('readers estimate adjusted by near acuity', () => {
  it('no readers when near vision is good (N5 or better)', () => {
    expect(estimateReadingAdd(60, nv(0.2))).toBe(0);
    expect(estimateReadingAdd(60, nv(0))).toBe(0);
  });

  it('age table power for N8–N12', () => {
    expect(estimateReadingAdd(42, nv(0.4))).toBe(1);
    expect(estimateReadingAdd(47, nv(0.5))).toBe(1.5);
    expect(estimateReadingAdd(62, nv(0.6))).toBe(2.5);
  });

  it('weaker power at borderline N6, none if it would drop below +1.00', () => {
    expect(estimateReadingAdd(52, nv(0.3))).toBe(1.5);
    expect(estimateReadingAdd(42, nv(0.3))).toBe(0);
  });

  it('stronger power for very poor near vision, clamped to +3.00', () => {
    expect(estimateReadingAdd(52, nv(0.8))).toBe(2.5);
    expect(estimateReadingAdd(70, nv(1, { worse: true }))).toBe(3);
  });

  it('38–39 with poor near vision gets the minimum +1.00', () => {
    expect(estimateReadingAdd(38, nv(0.5))).toBe(1);
  });

  it('never under 38', () => {
    expect(estimateReadingAdd(30, nv(0.8))).toBe(0);
  });

  it('screen-capped result means no readers needed', () => {
    expect(estimateReadingAdd(60, nv(0.3, { capped: true }))).toBe(0);
  });

  it('always lands on the 0.25 D grid within +1.00…+3.00', () => {
    for (let age = 38; age <= 90; age++) {
      for (let l = 0.3; l <= 1.0; l += 0.1) {
        const p = estimateReadingAdd(age, nv(Math.round(l * 10) / 10));
        if (p === 0) continue;
        expect(p).toBeGreaterThanOrEqual(1);
        expect(p).toBeLessThanOrEqual(3);
        expect(roundToQuarter(p)).toBe(p);
      }
    }
  });

  it('formats like a lens label', () => {
    expect(formatAdd(2)).toBe('+2.00');
    expect(formatAdd(2.25)).toBe('+2.25');
  });
});
