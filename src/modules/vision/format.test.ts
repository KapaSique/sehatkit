import { describe, expect, it } from 'vitest';
import { distanceRows, formatDistanceMetric } from './distance/format';
import { formatNearMetric, nearRows } from './near/format';

const t = (k: string, p?: Record<string, string | number>) => (p ? `${k}${JSON.stringify(p)}` : k);
const keys = (facts: { k: string }[]) => facts.map((f) => f.k);

describe('vision result facts never show defaults for missing metrics', () => {
  it('distance: all facts when complete', () => {
    const r = distanceRows({ r: 0.3, l: 0.1, d: 3, cal: 1 }, t)!;
    expect(keys(r.facts)).toEqual(['logMAR', 'vision:res.distance', 'vision:res.screen']);
    expect(r.facts[1].v).toBe('3 m');
  });

  it('distance: no "2 m" / "estimated" when distance or calibration were dropped', () => {
    const r = distanceRows({ r: 0.3, l: 0.1 }, t)!;
    expect(keys(r.facts)).toEqual(['logMAR']);
  });

  it('distance: notes the 1 m re-test', () => {
    expect(distanceRows({ r: 1.3, l: 0.1, d: 3, cal: 1, m1: 1 }, t)!.facts[1].v).toBe('3 m · vision:res.closer');
  });

  it('near: missing add / glasses / calibration rows are hidden, not "no" / "estimated"', () => {
    const full = nearRows({ nv: 0.6, add: 2.25, age: 52, gl: 0, cal: 1 }, t)!;
    expect(full.facts).toHaveLength(5);
    expect(full.add).toBe(2.25);
    const lean = nearRows({ nv: 0.6 }, t)!;
    expect(keys(lean.facts)).toEqual(['logMAR (40 cm)']);
    expect(lean.add).toBeUndefined();
  });

  it('formats the eye and lens metrics for people', () => {
    expect(formatDistanceMetric('r', 0, {}, t)).toBe('6/6 · logMAR 0.0');
    expect(formatDistanceMetric('d', 3, {}, t)).toBeUndefined();
    expect(formatNearMetric('add', 2.25, {}, t)).toBe('+2.25 D');
    expect(formatNearMetric('add', 1.5, {}, t)).toBe('+1.50 D');
    expect(formatNearMetric('add', 0, {}, t)).toBe('metric.add.0');
  });
});
