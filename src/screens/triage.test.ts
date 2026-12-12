import { describe, expect, it } from 'vitest';
import { ageLabel, needsReferral, screeningWorst, severity, worstStatus } from './triage';

describe('triage', () => {
  it('orders severity urgent > refer > monitor > inconclusive > pass', () => {
    expect(severity('urgent')).toBeGreaterThan(severity('refer'));
    expect(severity('refer')).toBeGreaterThan(severity('monitor'));
    expect(severity('monitor')).toBeGreaterThan(severity('inconclusive'));
    expect(severity('inconclusive')).toBeGreaterThan(severity('pass'));
  });

  it('finds the worst status', () => {
    expect(worstStatus([])).toBeNull();
    expect(worstStatus(['pass', 'pass'])).toBe('pass');
    expect(worstStatus(['pass', 'inconclusive'])).toBe('inconclusive');
    expect(worstStatus(['monitor', 'urgent', 'refer'])).toBe('urgent');
  });

  it('works on a screening', () => {
    const r = (status: 'pass' | 'refer') => ({ testId: 'vision' as const, status, completedAt: 0, summary: 'x', metrics: {} });
    expect(screeningWorst({ results: {} })).toBeNull();
    expect(screeningWorst({ results: { vision: r('pass'), hearing: { ...r('refer'), testId: 'hearing' } } })).toBe('refer');
  });

  it('flags referral', () => {
    expect(needsReferral('urgent')).toBe(true);
    expect(needsReferral('refer')).toBe(true);
    expect(needsReferral('monitor')).toBe(false);
    expect(needsReferral(null)).toBe(false);
  });

  it('labels ages in months for babies', () => {
    expect(ageLabel(undefined)).toBeNull();
    expect(ageLabel(0.5)).toEqual({ key: 'age.months', n: 6 });
    expect(ageLabel(1.99)).toEqual({ key: 'age.months', n: 24 });
    expect(ageLabel(34.7)).toEqual({ key: 'age.years', n: 34 });
  });
});
