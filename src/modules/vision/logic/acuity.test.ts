import { describe, expect, it } from 'vitest';
import {
  decimalAcuity,
  LOGMAR_6_12,
  logMARFromSnellen,
  nPoint,
  nPointFontPx,
  r1,
  snellen,
  snellenDenominator,
  whoCategory,
} from './acuity';

describe('logMAR ↔ Snellen', () => {
  it('maps chart lines to standard 6 m and 20 ft fractions', () => {
    expect(snellen(0)).toBe('6/6');
    expect(snellen(0.3)).toBe('6/12');
    expect(snellen(0.5)).toBe('6/19');
    expect(snellen(1)).toBe('6/60');
    expect(snellen(0, 20)).toBe('20/20');
    expect(snellen(0.3, 20)).toBe('20/40');
    expect(snellen(1, 20)).toBe('20/200');
    expect(snellen(-0.1, 20)).toBe('20/16');
  });

  it('handles values off the 0.1 grid', () => {
    expect(snellenDenominator(0.25)).toBe(11);
  });

  it('converts Snellen back to logMAR', () => {
    expect(logMARFromSnellen(6, 12)).toBeCloseTo(0.301, 3);
    expect(logMARFromSnellen(20, 200)).toBeCloseTo(1, 6);
    expect(logMARFromSnellen(6, 6)).toBe(0);
  });

  it('round-trips grid values', () => {
    for (let l = -0.3; l <= 1.3; l += 0.1) {
      const back = logMARFromSnellen(6, snellenDenominator(r1(l)));
      expect(Math.abs(back - r1(l))).toBeLessThan(0.03);
    }
  });

  it('decimal acuity', () => {
    expect(decimalAcuity(0)).toBe(1);
    expect(decimalAcuity(1)).toBeCloseTo(0.1, 9);
  });

  it('r1 rounds and removes negative zero', () => {
    expect(r1(0.30000000004)).toBe(0.3);
    expect(Object.is(r1(-0.00001), 0)).toBe(true);
  });
});

describe('WHO ICD-11 categories', () => {
  it('uses strict "worse than" boundaries', () => {
    expect(whoCategory(0.3)).toBe('none'); // 6/12 itself is not impaired
    expect(whoCategory(LOGMAR_6_12)).toBe('none');
    expect(whoCategory(0.4)).toBe('mild');
    expect(whoCategory(0.5)).toBe('moderate'); // worse than 6/18 (0.477)
    expect(whoCategory(1)).toBe('moderate'); // 6/60 itself
    expect(whoCategory(1.1)).toBe('severe');
    expect(whoCategory(1.3)).toBe('severe'); // 3/60 itself
    expect(whoCategory(1.4)).toBe('blind');
  });
});

describe('N-point equivalents at 40 cm', () => {
  it('matches the usual clinical table', () => {
    expect(nPoint(0.2)).toBe(5);
    expect(nPoint(0.3)).toBe(6);
    expect(nPoint(0.4)).toBe(8);
    expect(nPoint(0.5)).toBe(10);
    expect(nPoint(1)).toBe(32);
  });

  it('computes print size in pixels', () => {
    // N10 = 10 pt = 3.528 mm em; at 6 px/mm ≈ 21.2 px
    expect(nPointFontPx(10, 6)).toBeCloseTo(21.17, 1);
  });
});
