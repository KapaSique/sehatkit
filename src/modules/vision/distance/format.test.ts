import { describe, expect, it } from 'vitest';
import { distanceRows } from './format';

describe('category shown next to each eye', () => {
  const t = (k: string) => k;
  const rows = (r: number | string, l: number | string) => distanceRows({ r, l }, t)!.rows.map((x) => x.category);

  it('never says "normal" where the verdict says "a little below normal"', () => {
    expect(rows(0, 0.1)).toEqual(['vision:cat.none', 'vision:cat.none']); // 6/6, 6/7.5
    expect(rows(0.2, 0.3)).toEqual(['vision:cat.slight', 'vision:cat.slight']); // 6/9.5, 6/12
  });

  it('keeps the WHO categories beyond 6/12', () => {
    expect(rows(0.4, 0.5)).toEqual(['vision:cat.mild', 'vision:cat.moderate']);
    expect(rows(1.1, '>1.3')).toEqual(['vision:cat.severe', 'vision:cat.blind']);
  });
});
